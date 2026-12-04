import { afterEach, expect, it, vi } from 'vitest'
import { CODE_EDITOR_HIGHLIGHT_MAX_CHARS, CODE_EDITOR_PREVIEW_CHARS, CodeEditor, mount } from '../src/index'

const LINE_HEIGHT = 20

/** jsdom 没有布局：给视口一个高度、给行一个行高，并让 scrollTop 可读写 */
function fakeLayout(view: HTMLElement, height = 200) {
  let top = 0
  Object.defineProperty(view, 'clientHeight', { configurable: true, get: () => height })
  Object.defineProperty(view, 'scrollTop', { configurable: true, get: () => top, set: (value: number) => { top = value } })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { height: this.classList.contains('rdt-code-editor__line') ? LINE_HEIGHT : 0 } as DOMRect
  })
  return { scrollTo(value: number) { top = value; view.dispatchEvent(new Event('scroll')) } }
}

const rendered = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.rdt-code-editor__line')]
const status = (root: HTMLElement) => root.querySelector('.rdt-code-editor__toolbar [role="status"]')?.textContent
const rows = (count: number) => Array.from({ length: count }, (_, index) => `row ${index}`).join('\n')

afterEach(() => vi.restoreAllMocks())

it('shows only a preview of a large read-only document, marked with the truncated size', () => {
  const text = rows(6000)
  expect(text.length).toBeGreaterThan(CODE_EDITOR_PREVIEW_CHARS)
  const editor = mount(CodeEditor, { code: text })
  try {
    const shown = editor.el.textContent ?? ''
    expect(shown).toContain(`… [truncated ${text.length - CODE_EDITOR_PREVIEW_CHARS} chars]`)
    expect(shown).not.toContain('row 5999')
    expect(editor.el.classList.contains('is-plain')).toBe(true)
  } finally {
    editor.dispose()
  }
})

it('copies the full text even though only a preview is shown', async () => {
  const writeText = vi.fn(async (text: string) => text)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const text = rows(6000)
  const copied = vi.fn()
  const editor = mount(CodeEditor, { code: text, onCopy: copied })
  try {
    const copy = [...editor.el.querySelectorAll('button')].find((button) => button.textContent?.includes('复制代码'))!
    copy.click()
    await vi.waitFor(() => expect(copied).toHaveBeenCalled())
    expect(writeText).toHaveBeenCalledWith(text)
    expect(copied.mock.calls[0][0]).toEqual({ text, ok: true })
  } finally {
    editor.dispose()
  }
})

it('keeps the full text in the textarea when editable', () => {
  const text = rows(6000)
  const editor = mount(CodeEditor, { code: text, editable: true })
  try {
    expect(editor.el.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe(text)
    expect(editor.el.textContent).not.toContain('[truncated')
  } finally {
    editor.dispose()
  }
})

it('renders only the visible window of a plain document and keeps the full scroll height', () => {
  const total = 2000
  const editor = mount(CodeEditor, { code: rows(total) })
  try {
    const view = editor.el.querySelector<HTMLElement>('.rdt-code-editor__view')!
    const code = view.querySelector('code')!
    expect(rendered(editor.el)).toHaveLength(1000)

    const layout = fakeLayout(view)
    layout.scrollTo(0)
    expect(rendered(editor.el)).toHaveLength(10 + 40)
    expect(code.style.paddingTop).toBe('0px')
    expect(code.style.paddingBottom).toBe(`${(total - 50) * LINE_HEIGHT}px`)

    layout.scrollTo(1000 * LINE_HEIGHT)
    const lines = rendered(editor.el)
    expect(lines[0].dataset.line).toBe(String(1000 - 40 + 1))
    expect(lines.some((line) => line.textContent === 'row 1005')).toBe(true)
  } finally {
    editor.dispose()
  }
})

it('searches the visible preview and scrolls an off-window hit into the window', () => {
  const editor = mount(CodeEditor, { code: rows(2000) })
  try {
    const view = editor.el.querySelector<HTMLElement>('.rdt-code-editor__view')!
    const layout = fakeLayout(view)
    layout.scrollTo(0)
    const search = editor.el.querySelector('input')!

    search.value = 'ROW 1500'
    search.dispatchEvent(new Event('input'))
    expect(status(editor.el)).toBe('1 / 1')
    expect(view.scrollTop).toBe(1500 * LINE_HEIGHT)
    const current = editor.el.querySelector<HTMLElement>('.is-current')!
    expect(current.dataset.line).toBe('1501')
    expect(current.querySelector('mark')?.textContent).toBe('row 1500')

    search.value = 'row 1'
    search.dispatchEvent(new Event('input'))
    expect(status(editor.el)).toBe(`1 / ${1 + 10 + 100 + 1000}`)
    expect(rendered(editor.el).length).toBeLessThan(200)
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }))
    expect(status(editor.el)).toBe(`${1 + 10 + 100 + 1000} / ${1 + 10 + 100 + 1000}`)
    expect(editor.el.querySelectorAll('.is-current')).toHaveLength(1)
  } finally {
    editor.dispose()
  }
})

it('shows a preview of a single oversized line and caps the marks it creates', () => {
  const code = `{"v":"${'a'.repeat(CODE_EDITOR_HIGHLIGHT_MAX_CHARS)}"}`
  const editor = mount(CodeEditor, { code, language: 'json' })
  try {
    expect(editor.el.textContent).toContain(`… [truncated ${code.length - CODE_EDITOR_PREVIEW_CHARS} chars]`)
    const search = editor.el.querySelector('input')!
    search.value = 'aaaa'
    search.dispatchEvent(new Event('input'))
    expect(status(editor.el)).toBe('1 / 1')
    // 每段最多 1000 个命中；分段边界上被切开的命中会多出几个 mark 片段，因此只断言数量级
    expect(editor.el.querySelectorAll('mark.rdt-code-editor__hit').length).toBeLessThan(1100)
  } finally {
    editor.dispose()
  }
})

it('restores highlighted lines between searches without fragmenting their text nodes', () => {
  const editor = mount(CodeEditor, { language: 'js', code: 'const hello = "world"\nplain line' })
  try {
    const first = rendered(editor.el)[0]
    const nodes = first.childNodes.length
    const search = editor.el.querySelector('input')!
    for (const query of ['o', 'l', 'or', 'pl', '']) {
      search.value = query
      search.dispatchEvent(new Event('input'))
    }
    expect(first.childNodes.length).toBe(nodes)
    expect(first.textContent).toBe('const hello = "world"')
    expect(editor.el.querySelectorAll('.is-match, mark')).toHaveLength(0)
  } finally {
    editor.dispose()
  }
})
