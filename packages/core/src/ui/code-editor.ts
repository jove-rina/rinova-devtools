import { copyText } from '../core/storage'
import { defineComponent, mount } from './component'
import { button, flashCopied, h } from './dom'
import { Input } from './form-controls'
import type { CopyResult } from './inspectors'
import { isProbablyJSON, minifyJSON, prettyJSON } from '../utils/format'
import { tr } from '../i18n/active'

/** 超过该行数时不再做语法高亮，只保留纯文本与行号 */
export const CODE_EDITOR_HIGHLIGHT_MAX_LINES = 500
/** 字符数超过该值时同样不做语法高亮，避免单行超长内容（如压缩 JSON）生成海量高亮节点 */
export const CODE_EDITOR_HIGHLIGHT_MAX_CHARS = 50_000

/** 只读且内容超过该字符数时只展示前面一段，其余以截断提示代替，复制仍取全文 */
export const CODE_EDITOR_PREVIEW_CHARS = 20_000

/** 纯文本模式按可视区渲染；视口尺寸未知（未挂载 / 隐藏）时先渲染的行数 */
const INITIAL_WINDOW = 1000
/** 可视区上下额外渲染的行数，减少滚动时的重建次数 */
const OVERSCAN = 40
/** 单个文本片段最多标记的命中数，避免超长行一次生成海量 mark */
const MAX_MARKS = 1000
/** 超长行切分渲染的片段长度 */
const LONG_LINE_CHUNK = 1024

export interface CodeEditorProps {
  code: string
  language?: 'text' | 'json' | 'js' | 'css' | 'html'
  ariaLabel?: string
  lineNumbers?: boolean
  toolbar?: boolean
  searchable?: boolean
  editable?: boolean
  disabled?: boolean
  onChange?: (code: string) => void
  onCopy?: (result: CopyResult) => void
}

const patterns = {
  json: /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi,
  js: /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(["'`])(?:\\.|(?!\1)[\s\S])*?\1|\b(?:const|let|var|function|return|if|else|new|async|await|import|export|class)\b|\b(?:true|false|null|undefined)\b|\b\d+(?:\.\d+)?/g,
  css: /\/\*[\s\S]*?\*\/|(["'])(?:\\.|(?!\1)[\s\S])*?\1|#[a-f\d]{3,8}\b|[-\w]+(?=\s*:)|-?\b\d+(?:\.\d+)?(?:%|px|rem|em)?/gi,
  html: /<!--[\s\S]*?-->|<\/?[a-z][^>]*>/gi
}

function toneOf(language: Exclude<CodeEditorProps['language'], undefined | 'text'>, token: string, keySuffix?: string): string {
  if (language === 'json') {
    if (token.startsWith('"')) return keySuffix ? 'key' : 'string'
    if (token === 'true' || token === 'false') return 'boolean'
    if (token === 'null') return 'null'
    return 'number'
  }
  if (token.startsWith('//') || token.startsWith('/*') || token.startsWith('<!--')) return 'comment'
  if (/^["'`]/.test(token)) return 'string'
  if (language === 'js' && /^(true|false)$/.test(token)) return 'boolean'
  if (language === 'js' && /^(null|undefined)$/.test(token)) return 'null'
  if (/^[-\d#]/.test(token)) return 'number'
  return 'keyword'
}

function tokenize(text: string, language: CodeEditorProps['language']): Array<{ text: string; tone?: string }> {
  if (!language || language === 'text') return [{ text }]
  const pieces: Array<{ text: string; tone?: string }> = []
  const pattern = patterns[language]
  pattern.lastIndex = 0
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    const index = match.index
    if (index > cursor) pieces.push({ text: text.slice(cursor, index) })
    if (language === 'json' && match[1]?.startsWith('"')) {
      pieces.push({ text: match[1], tone: toneOf('json', match[1], match[2]) })
      if (match[2]) pieces.push({ text: match[2], tone: 'punct' })
    } else {
      pieces.push({ text: match[0], tone: toneOf(language, match[0]) })
    }
    cursor = index + match[0].length
  }
  if (cursor < text.length) pieces.push({ text: text.slice(cursor) })
  return pieces
}

function highlightDocument(text: string, language: CodeEditorProps['language']): Node[][] {
  const lines: Node[][] = [[]]
  for (const piece of tokenize(text, language)) {
    const parts = piece.text.split(/(\r\n|\n|\r)/)
    for (const part of parts) {
      if (part === '\n' || part === '\r' || part === '\r\n') {
        lines.push([])
        continue
      }
      if (!part) continue
      lines[lines.length - 1].push(piece.tone
        ? h('span', { class: `rdt-code-token--${piece.tone}`, text: part })
        : document.createTextNode(part))
    }
  }
  return lines
}

/**
 * 生成带命中标记的文本。超长行按 LONG_LINE_CHUNK 切成多个 span：浏览器对单个超长文本片段
 * 只能整体排版与绘制，切开后才能只处理可视部分（横向滚动 / 重绘从秒级降到毫秒级）。
 */
function markedText(raw: string, lower?: string, needle = ''): DocumentFragment {
  const starts: number[] = []
  if (lower && needle) {
    for (let index = lower.indexOf(needle); index >= 0 && starts.length < MAX_MARKS; index = lower.indexOf(needle, index + needle.length)) starts.push(index)
  }
  const fragment = document.createDocumentFragment()
  let next = 0
  const appendRange = (parent: Node, from: number, to: number) => {
    let cursor = from
    while (next < starts.length && starts[next] + needle.length <= from) next++
    for (let i = next; i < starts.length && starts[i] < to; i++) {
      const start = Math.max(starts[i], from)
      const end = Math.min(starts[i] + needle.length, to)
      if (start > cursor) parent.appendChild(document.createTextNode(raw.slice(cursor, start)))
      parent.appendChild(h('mark', { class: 'rdt-code-editor__hit', text: raw.slice(start, end) }))
      cursor = end
    }
    if (cursor < to) parent.appendChild(document.createTextNode(raw.slice(cursor, to)))
  }
  if (raw.length <= LONG_LINE_CHUNK) appendRange(fragment, 0, raw.length)
  else {
    for (let from = 0; from < raw.length; from += LONG_LINE_CHUNK) {
      const chunk = h('span')
      appendRange(chunk, from, Math.min(raw.length, from + LONG_LINE_CHUNK))
      fragment.appendChild(chunk)
    }
  }
  return fragment
}

function markHits(root: HTMLElement, needle: string): void {
  const texts: Text[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let current = walker.nextNode(); current; current = walker.nextNode()) texts.push(current as Text)
  for (const node of texts) {
    const lower = node.data.toLowerCase()
    if (lower.includes(needle)) node.replaceWith(markedText(node.data, lower, needle))
  }
}

function unmarkHits(root: HTMLElement): void {
  root.classList.remove('is-match', 'is-current')
  const marks = root.querySelectorAll('mark.rdt-code-editor__hit')
  if (!marks.length) return
  marks.forEach((mark) => mark.replaceWith(...mark.childNodes))
  // 合并拆开的文本节点，避免反复搜索后节点越拆越碎
  root.normalize()
}

function previewOf(text: string): string {
  if (text.length <= CODE_EDITOR_PREVIEW_CHARS) return text
  return `${text.slice(0, CODE_EDITOR_PREVIEW_CHARS)}\n… [truncated ${text.length - CODE_EDITOR_PREVIEW_CHARS} chars]`
}

/** 估算等宽字体下的显示宽度（CJK / 全角按 2 列），只用来挑出最宽的一行 */
function displayWidth(line: string): number {
  let width = 0
  for (let i = 0; i < line.length; i++) {
    const char = line.charCodeAt(i)
    width += char === 9 || char >= 0x2e80 ? 2 : 1
  }
  return width
}

function widestLine(lines: string[]): string {
  let maxLength = 0
  for (const line of lines) if (line.length > maxLength) maxLength = line.length
  let widest = ''
  let best = -1
  for (const line of lines) {
    if (line.length * 2 < maxLength || line.length * 2 <= best) continue
    const width = displayWidth(line)
    if (width > best) {
      best = width
      widest = line
    }
  }
  return widest
}

export const CodeEditor = defineComponent<CodeEditorProps, { copy: CopyResult; change: string }>({
  name: 'CodeEditor',
  create(props, emit) {
    let disposed = false
    let value = props.code
    let lines: string[] = []
    let lowered: string[] | undefined
    let plain = false
    let needle = ''
    let hits: number[] = []
    let hitMask = new Uint8Array(0)
    let hit = -1
    /** 高亮模式：全部行节点 */
    let lineEls: HTMLElement[] = []
    /** 纯文本模式：已渲染的行区间 [first, last)，以及绘制时测得的行高 */
    let first = 0
    let last = 0
    let paintedLineHeight = -1
    /** 视口尺寸未知时，围绕该行渲染初始窗口 */
    let anchor = 0
    const searchField = mount(Input, {
      type: 'search',
      placeholder: tr('component.codeEditor.search'),
      ariaLabel: tr('component.codeEditor.search'),
      clearable: true,
      onInput: () => find()
    })
    const search = searchField.el.querySelector('input')!
    const status = h('span', { role: 'status' })
    const previous = button('↑', { ariaLabel: tr('component.codeEditor.prevMatch'), size: 'md' })
    const next = button('↓', { ariaLabel: tr('component.codeEditor.nextMatch'), size: 'md' })
    const copy = button('', {
      icon: 'copy',
      size: 'md',
      title: tr('component.codeEditor.copy'),
      ariaLabel: tr('component.codeEditor.copy')
    })
    const format = button('', {
      icon: 'sparkles',
      size: 'md',
      title: tr('component.codeEditor.formatJson'),
      ariaLabel: tr('component.codeEditor.formatJson')
    })
    const view = h('pre', { class: 'rdt-code-editor__view', tabIndex: 0 })
    const code = h('code')
    // 纯文本模式只渲染可视区的行，用不可见的最宽行撑开横向滚动范围
    const probe = h('span', { class: 'rdt-code-editor__probe', 'aria-hidden': 'true' })
    const stage = h('div', { class: 'rdt-code-editor__stage' }, [code])
    const input = h('textarea', { class: 'rdt-code-editor__input', wrap: 'off' })
    input.spellcheck = false
    view.append(stage)
    const toolbar = h('div', { class: 'rdt-code-editor__toolbar' }, [searchField.el, previous, next, status, copy, format])
    const el = h('div', { class: 'rdt-code-editor' }, [toolbar, view])
    const lowerLines = () => (lowered ??= lines.map((line) => line.toLowerCase()))
    const lineData = (index: number) => props.lineNumbers === false ? undefined : { line: String(index + 1) }
    function lineHeight(): number {
      const line = code.firstElementChild
      return line && line !== probe ? line.getBoundingClientRect().height : 0
    }
    function plainLine(index: number): HTMLElement {
      const line = h('span', { class: 'rdt-code-editor__line', dataset: lineData(index) })
      const text = lines[index]
      if (hitMask[index]) {
        line.classList.add('is-match')
        line.append(markedText(text, lowerLines()[index], needle))
      } else if (text.length > LONG_LINE_CHUNK) line.append(markedText(text))
      else if (text) line.textContent = text
      if (hit >= 0 && hits[hit] === index) line.classList.add('is-current')
      return line
    }
    /** 纯文本模式：只渲染可视区（含上下缓冲）的行，其余高度用 padding 占位 */
    function paintWindow(force = false) {
      const total = lines.length
      const height = view.clientHeight
      const unit = lineHeight()
      let start: number
      let end: number
      if (!height || !unit) {
        start = Math.max(0, Math.min(anchor - INITIAL_WINDOW / 2, total - INITIAL_WINDOW))
        end = Math.min(total, start + INITIAL_WINDOW)
      } else {
        const top = view.scrollTop - code.offsetTop
        const visibleStart = Math.min(total, Math.max(0, Math.floor(top / unit)))
        const visibleEnd = Math.min(total, Math.ceil((top + height) / unit))
        if (!force && unit === paintedLineHeight && visibleStart >= first && visibleEnd <= last) return
        start = Math.max(0, visibleStart - OVERSCAN)
        end = Math.min(total, visibleEnd + OVERSCAN)
      }
      const fragment = document.createDocumentFragment()
      for (let index = start; index < end; index++) fragment.append(plainLine(index))
      if (start > 0 || end < total) fragment.append(probe)
      code.style.paddingTop = `${start * unit}px`
      code.style.paddingBottom = `${(total - end) * unit}px`
      code.replaceChildren(fragment)
      first = start
      last = end
      paintedLineHeight = unit
    }
    function renderedLine(index: number): HTMLElement | undefined {
      if (!plain) return lineEls[index]
      return index >= first && index < last ? code.children[index - first] as HTMLElement : undefined
    }
    function locate(index: number) {
      if (hit >= 0) renderedLine(hits[hit])?.classList.remove('is-current')
      hit = hits.length ? (index + hits.length) % hits.length : -1
      const target = hit >= 0 ? hits[hit] : undefined
      if (target !== undefined && plain) {
        anchor = target
        const unit = lineHeight()
        if (unit) view.scrollTop = code.offsetTop + target * unit
        paintWindow()
        renderedLine(target)?.classList.add('is-current')
      } else if (target !== undefined) {
        const line = lineEls[target]
        line.classList.add('is-current')
        view.scrollTop = line.offsetTop
      }
      status.textContent = search.value ? `${hit + 1} / ${hits.length}` : ''
      previous.disabled = next.disabled = hits.length === 0
    }
    /** 命中只在内存字符串上计算；DOM 只改前后两次命中涉及的行，纯文本模式只重绘可视区 */
    function find() {
      const before = plain ? [] : hits
      needle = search.value.toLowerCase()
      hits = []
      hitMask = new Uint8Array(lines.length)
      hit = -1
      if (needle) {
        const lower = lowerLines()
        for (let index = 0; index < lower.length; index++) {
          if (!lower[index].includes(needle)) continue
          hits.push(index)
          hitMask[index] = 1
        }
      }
      if (plain) paintWindow(true)
      else {
        for (const index of before) unmarkHits(lineEls[index])
        for (const index of hits) {
          lineEls[index].classList.add('is-match')
          markHits(lineEls[index], needle)
        }
      }
      locate(0)
    }
    function render() {
      const shown = props.editable ? value : previewOf(value)
      lines = shown.split(/\r\n?|\n/)
      lowered = undefined
      hits = []
      hit = -1
      plain = lines.length > CODE_EDITOR_HIGHLIGHT_MAX_LINES || shown.length > CODE_EDITOR_HIGHLIGHT_MAX_CHARS
      el.classList.toggle('is-plain', plain)
      if (plain) {
        lineEls = []
        probe.textContent = widestLine(lines)
        anchor = Math.min(anchor, lines.length - 1)
      } else {
        const painted = highlightDocument(shown, props.language)
        lineEls = lines.map((_, index) => h('span', { class: 'rdt-code-editor__line', dataset: lineData(index) }, painted[index] ?? []))
        code.style.paddingTop = code.style.paddingBottom = ''
        const fragment = document.createDocumentFragment()
        fragment.append(...lineEls)
        code.replaceChildren(fragment)
      }
      paintFormat()
      find()
    }
    function paintFormat() {
      format.hidden = false
      // 按钮始终常驻；仅在无工具栏、禁用或非 JSON 时置灰
      const json = !(props.toolbar === false || Boolean(props.disabled)) && isProbablyJSON(value)
      const formatted = json && value.includes('\n') && value === prettyJSON(value)
      format.disabled = !json
      format.classList.toggle('is-active', formatted)
      format.setAttribute('aria-pressed', String(formatted))
      format.title = formatted ? tr('component.codeEditor.minifyJson') : tr('component.codeEditor.formatJson')
    }
    function formatCode() {
      if (props.toolbar === false || props.disabled || !isProbablyJSON(value)) return
      const formatted = value.includes('\n') && value === prettyJSON(value)
      const next = formatted ? minifyJSON(value) : prettyJSON(value)
      if (next === value) return
      if (props.editable) {
        input.value = next
        commitInput()
      } else {
        value = next
        render()
      }
    }
    function paintChrome() {
      el.classList.toggle('is-bare', props.toolbar === false)
      el.classList.toggle('is-editable', Boolean(props.editable))
      el.classList.toggle('is-disabled', Boolean(props.disabled))
      el.classList.toggle('is-numbered', props.lineNumbers !== false)
      const showSearch = props.toolbar !== false && props.searchable !== false
      search.hidden = searchField.el.hidden = previous.hidden = next.hidden = status.hidden = !showSearch
      toolbar.hidden = props.toolbar === false
      input.disabled = Boolean(props.disabled)
      if (props.editable) {
        if (!input.isConnected) stage.append(input)
      } else input.remove()
      view.tabIndex = props.editable ? -1 : 0
      paintFormat()
    }
    function commitInput() {
      value = input.value
      render()
      props.onChange?.(value)
      emit('change', value)
    }
    view.addEventListener('mousedown', (event) => {
      if (!props.editable || props.disabled || event.target === input) return
      event.preventDefault()
      input.focus()
    })
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); locate(hit + (event.shiftKey ? -1 : 1)) }
    })
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      const indent = '  '
      const text = input.value
      const start = input.selectionStart
      const end = input.selectionEnd
      if (!event.shiftKey && start === end) {
        input.value = `${text.slice(0, start)}${indent}${text.slice(end)}`
        input.selectionStart = input.selectionEnd = start + indent.length
        commitInput()
        return
      }
      const lineStart = text.lastIndexOf('\n', start - 1) + 1
      const lineEnd = text.indexOf('\n', end)
      const blockEnd = lineEnd < 0 ? text.length : lineEnd
      const block = text.slice(lineStart, blockEnd)
      const blockLines = block.split('\n')
      let firstDelta = 0
      let totalDelta = 0
      const nextLines = blockLines.map((line, index) => {
        if (event.shiftKey) {
          const remove = line.startsWith(indent) ? indent.length : (line.startsWith('\t') || line.startsWith(' ') ? 1 : 0)
          if (index === 0) firstDelta = -remove
          totalDelta -= remove
          return line.slice(remove)
        }
        if (index === 0) firstDelta = indent.length
        totalDelta += indent.length
        return `${indent}${line}`
      })
      input.value = `${text.slice(0, lineStart)}${nextLines.join('\n')}${text.slice(blockEnd)}`
      input.selectionStart = Math.max(lineStart, start + firstDelta)
      input.selectionEnd = Math.max(input.selectionStart, end + totalDelta)
      commitInput()
    })
    input.addEventListener('input', commitInput)
    view.addEventListener('scroll', () => { if (plain) paintWindow() }, { passive: true })
    // 挂载、显示或尺寸变化后按真实视口重算窗口（未挂载时只能先渲染初始窗口）
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (plain) paintWindow() }) : undefined
    resize?.observe(view)
    previous.onclick = () => locate(hit - 1)
    next.onclick = () => locate(hit + 1)
    format.onclick = formatCode
    copy.onclick = async () => {
      const text = value
      const ok = await copyText(text)
      if (disposed) return
      if (ok) flashCopied(copy)
      props.onCopy?.({ text, ok })
      emit('copy', { text, ok })
    }
    const update = (next: CodeEditorProps) => {
      const changed = value !== next.code || props.language !== next.language || props.lineNumbers !== next.lineNumbers || Boolean(props.editable) !== Boolean(next.editable)
      props = next
      if (next.code !== value) value = next.code
      if (input.value !== value) input.value = value
      view.setAttribute('aria-label', props.ariaLabel ?? tr('component.codeEditor.readonlyLabel'))
      input.setAttribute('aria-label', props.ariaLabel ?? tr('component.codeEditor.editLabel'))
      paintChrome()
      if (changed || !lines.length) render()
    }
    update(props)
    return { el, update, dispose() {
      disposed = true
      resize?.disconnect()
      previous.onclick = next.onclick = copy.onclick = format.onclick = null
      searchField.dispose()
    } }
  }
})
