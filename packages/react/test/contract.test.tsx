import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import {
  RdtButton, RdtCheckbox, RdtCheckboxGroup, RdtCodeEditor, RdtContextMenu, RdtDatePicker, RdtDialog, RdtEmpty,
  RdtField, RdtInput, RdtJsonView, RdtKeyValue, RdtMultiSelect, RdtPopover, RdtRadio, RdtRadioGroup, RdtScrollArea,
  RdtSection, RdtSegmented, RdtSelect, RdtSideNav, RdtSplitter, RdtStatusBar, RdtSwitch, RdtTable, RdtTabs, RdtTag, RdtTextarea,
  RdtTitleBar, RdtToolbar, RdtTooltip, RdtWindowControls
} from '../src/index'

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(node: ReactNode): HTMLDivElement {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => { root!.render(node) })
  return container
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
  document.body.innerHTML = ''
})

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]

it('covers official React wrappers with props, slots and events', () => {
  const inputEvents: string[] = []
  const segmentedEvents: string[] = []
  const switchEvents: boolean[] = []
  const node = render(
    <div>
      <RdtButton label="Go" className="probe-btn" />
      <RdtInput placeholder="filter" clearable defaultValue="x" className="probe-input" onInput={(value: string) => inputEvents.push(value)} />
      <RdtTextarea defaultValue="note" rows={3} ariaLabel="备注" />
      <RdtTag text="稳定" tone="ok" />
      <RdtSegmented items={options} defaultValue="a" ariaLabel="视图" onChange={(value: string) => segmentedEvents.push(value)} />
      <RdtSwitch ariaLabel="开关" defaultValue onChange={(value: boolean) => switchEvents.push(value)} />
      <RdtCheckbox label="缓存" />
      <RdtRadio label="标准" name="mode" />
      <RdtRadioGroup label="环境" options={options} defaultValue="a" />
      <RdtCheckboxGroup label="多选环境" options={options} defaultValue={['a']} />
      <RdtSelect ariaLabel="状态" options={options} defaultValue="a" />
      <RdtMultiSelect ariaLabel="多选" options={options} defaultValue={['a']} />
      <RdtTooltip label="提示" text="悬停" />
      <RdtPopover label="属性" content="弹层内容" />
      <RdtContextMenu label="菜单" items={[{ value: 'edit', label: '编辑' }]} />
      <RdtTable ariaLabel="表" columns={[{ key: 'id', title: 'ID' }]} rows={[{ id: 1 }]} />
      <RdtJsonView value={{ a: 1 }} />
      <RdtKeyValue items={[{ key: 'status', value: 200 }]} compact />
      <RdtTabs items={[{ key: 'one', label: 'One', content: '面板' }]} />
      <RdtToolbar title="工具">主体</RdtToolbar>
      <RdtSection title="区块">内容</RdtSection>
      <RdtField label="字段"><RdtSwitch ariaLabel="字段开关" /></RdtField>
      <RdtScrollArea ariaLabel="滚动">滚动内容</RdtScrollArea>
      <RdtSplitter height={80} second="右">左</RdtSplitter>
      <RdtStatusBar status="就绪" />
      <RdtTitleBar appName="App" envLabel="本地" />
      <RdtWindowControls collapsed={false} maximized={false} />
      <RdtSideNav ariaLabel="导航" />
      <RdtEmpty text="暂无" compact />
      <RdtDialog label="打开" title="标题">正文</RdtDialog>
      <RdtDatePicker ariaLabel="日期" />
      <RdtCodeEditor code={'{"a":1}'} language="json" toolbar={false} />
    </div>
  )

  expect(node.querySelector('.probe-btn')?.classList.contains('rdt-btn')).toBe(true)
  expect(node.querySelector('.rdt-input')).not.toBeNull()
  expect(node.querySelector('textarea.rdt-textarea')).not.toBeNull()
  expect(node.querySelector('.rdt-tag--ok')?.textContent).toBe('稳定')
  expect(node.querySelector('.rdt-segmented')).not.toBeNull()
  expect(node.querySelector('[role="switch"]')).not.toBeNull()
  expect(node.querySelectorAll('fieldset').length).toBeGreaterThanOrEqual(2)
  expect(node.querySelector('.rdt-table')).not.toBeNull()
  expect(node.querySelector('.rdt-json-view')).not.toBeNull()
  expect(node.querySelector('.rdt-key-value')?.classList.contains('is-compact')).toBe(true)
  expect(node.querySelector('.rdt-tabs')).not.toBeNull()
  expect(node.querySelector('.rdt-layout-bar:not(.rdt-layout-bar--status)')).not.toBeNull()
  expect(node.querySelector('.rdt-layout-section')).not.toBeNull()
  expect(node.querySelector('.rdt-field')).not.toBeNull()
  expect(node.querySelector('.rdt-scroll')).not.toBeNull()
  expect(node.querySelector('.rdt-splitter')).not.toBeNull()
  expect(node.querySelector('.rdt-layout-bar--status')?.textContent).toContain('就绪')
  expect(node.querySelector('.rdt-title-bar')).not.toBeNull()
  expect(node.querySelector('.rdt-window-controls')).not.toBeNull()
  expect(node.querySelector('.rdt-rail')).not.toBeNull()
  expect(node.querySelector('.rdt-empty--compact')?.textContent).toContain('暂无')
  expect(node.querySelector('.rdt-dialog-trigger')).not.toBeNull()
  expect(node.querySelector('.rdt-code-editor')?.classList.contains('is-bare')).toBe(true)
  expect(node.querySelectorAll('.rdt-select-trigger').length).toBeGreaterThanOrEqual(2)

  const field = node.querySelector<HTMLInputElement>('.probe-input input, .rdt-input-wrap input')!
  act(() => {
    field.value = 'ab'
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(inputEvents).toContain('ab')

  act(() => { node.querySelectorAll<HTMLButtonElement>('.rdt-segmented__item')[1].click() })
  expect(segmentedEvents).toContain('b')

  act(() => { node.querySelectorAll<HTMLElement>('[role="switch"]')[0].click() })
  expect(switchEvents).toContain(false)
})

it('Table 列设置第二入口随 React 包装透传，columnSettings=false 关闭全部入口', () => {
  const columns = [{ key: 'a', title: 'A', sortable: true }, { key: 'b', title: 'B' }]
  const rows = [{ id: 1, a: 1, b: 2 }]
  const node = render(
    <div className="rdt-root">
      <RdtTable ariaLabel="表一" columns={columns} rows={rows} />
      <RdtTable ariaLabel="表二" columns={columns} rows={rows} columnSettings={false} />
    </div>
  )
  const tables = [...node.querySelectorAll<HTMLElement>('.rdt-table')]
  expect(tables).toHaveLength(2)
  const [enabled, off] = tables
  const menu = () => node.querySelector<HTMLElement>('.rdt-table__column-menu')
  const escape = (target: EventTarget) => target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
  const settings = enabled.querySelector<HTMLButtonElement>('.rdt-table__settings')!
  expect(settings).not.toBeNull()
  expect(settings.getAttribute('aria-label')).toBe('列设置')
  expect(settings.getAttribute('aria-haspopup')).toBe('dialog')
  expect(settings.getAttribute('aria-expanded')).toBe('false')
  ;(settings as HTMLElement & { getClientRects(): DOMRectList }).getClientRects = () => [new DOMRect(0, 0, 28, 28)] as unknown as DOMRectList
  // 可见按钮入口
  act(() => { settings.click() })
  expect(menu()).not.toBeNull()
  expect(settings.getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(menu()!.querySelector('input'))
  act(() => { escape(document.activeElement!) })
  expect(menu()).toBeNull()
  expect(document.activeElement).toBe(settings)
  // 表头键盘入口：Shift+F10
  const header = enabled.querySelector<HTMLButtonElement>('thead button')!
  act(() => {
    header.focus()
    header.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
  })
  expect(menu()).not.toBeNull()
  expect(document.activeElement).toBe(menu()!.querySelector('input'))
  act(() => { escape(document.activeElement!) })
  // columnSettings=false：常驻按钮、右键、快捷键一并关闭
  expect(off.querySelector('.rdt-table__settings')).toBeNull()
  const contextMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
  off.querySelector('th')!.dispatchEvent(contextMenu)
  expect(contextMenu.defaultPrevented).toBe(false)
  expect(menu()).toBeNull()
  const offHeader = off.querySelector<HTMLButtonElement>('thead button')!
  act(() => {
    offHeader.focus()
    offHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
  })
  expect(menu()).toBeNull()
})

it('N-B JsonView 复制反馈与 N-A 禁用 Switch 状态随 React 包装透传', async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
  const writeText = vi.fn(async (text: string) => { if (text === 'fail') throw new Error('clipboard denied') })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) })
  const copies: Array<{ text: string; ok: boolean }> = []
  try {
    const node = render(
      <div className="rdt-root">
        <RdtJsonView value="test value" onCopy={(result: { text: string; ok: boolean }) => copies.push(result)} />
        <RdtJsonView value="fail" onCopy={(result: { text: string; ok: boolean }) => copies.push(result)} />
        <RdtSwitch ariaLabel="禁用开关（关）" disabled />
        <RdtSwitch ariaLabel="禁用开关（开）" defaultValue disabled />
      </div>
    )
    const views = [...node.querySelectorAll<HTMLElement>('.rdt-json-view')]
    expect(views).toHaveLength(2)
    const shown = (button: HTMLButtonElement) => button.querySelector('.rdt-btn__label:not([aria-hidden="true"])')?.textContent
    const success = views[0].querySelector<HTMLButtonElement>('button[aria-label="复制值"]')!
    const failure = views[1].querySelector<HTMLButtonElement>('button[aria-label="复制值"]')!
    act(() => { success.click() })
    await vi.waitFor(() => {
      expect(shown(success)).toBe('已复制')
      expect(views[0].querySelector('[role="status"]')?.textContent).toBe('已复制值')
    }, { timeout: 2000 })
    expect(success.getAttribute('aria-label')).toBe('复制值')
    expect(success.classList.contains('is-copied')).toBe(true)
    act(() => { failure.click() })
    await vi.waitFor(() => {
      expect(shown(failure)).toBe('复制失败')
      expect(views[1].querySelector('[role="status"]')?.textContent).toBe('复制失败')
    }, { timeout: 2000 })
    expect(failure.classList.contains('is-copy-failed')).toBe(true)
    expect(writeText.mock.calls).toEqual([['test value'], ['fail']])
    expect(copies).toEqual([{ text: 'test value', ok: true }, { text: 'fail', ok: false }])

    const off = node.querySelector<HTMLButtonElement>('button[aria-label="禁用开关（关）"]')!
    const on = node.querySelector<HTMLButtonElement>('button[aria-label="禁用开关（开）"]')!
    expect(off.disabled && on.disabled).toBe(true)
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(on.getAttribute('aria-checked')).toBe('true')
    expect(on.classList.contains('is-readonly')).toBe(false)
    expect(on.getAttribute('aria-readonly')).toBe('false')
    expect(off.matches(':disabled:not([aria-checked="true"])')).toBe(true)
    expect(on.matches(':disabled:not([aria-checked="true"])')).toBe(false)
    act(() => { off.click() })
    act(() => { on.click() })
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(on.getAttribute('aria-checked')).toBe('true')
  } finally {
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
    if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
    else Reflect.deleteProperty(document, 'execCommand')
  }
})
