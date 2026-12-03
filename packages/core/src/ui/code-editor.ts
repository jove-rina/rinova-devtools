import { copyText } from '../core/storage'
import { defineComponent, mount } from './component'
import { button, flashCopied, h } from './dom'
import { Input } from './form-controls'
import type { CopyResult } from './inspectors'

/** 超过该行数时不再做语法高亮，只保留纯文本与行号 */
export const CODE_EDITOR_HIGHLIGHT_MAX_LINES = 500

export interface CodeEditorProps {
  code: string
  language?: 'text' | 'json' | 'js' | 'css' | 'html'
  ariaLabel?: string
  lineNumbers?: boolean
  toolbar?: boolean
  searchable?: boolean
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

function markHits(root: HTMLElement, query: string): void {
  if (!query) return
  const needle = query.toLowerCase()
  const texts: Text[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let current = walker.nextNode()
  while (current) {
    texts.push(current as Text)
    current = walker.nextNode()
  }
  for (const node of texts) {
    const raw = node.data
    const lower = raw.toLowerCase()
    if (!lower.includes(needle)) continue
    const fragment = document.createDocumentFragment()
    let cursor = 0
    while (cursor < raw.length) {
      const index = lower.indexOf(needle, cursor)
      if (index < 0) {
        fragment.append(document.createTextNode(raw.slice(cursor)))
        break
      }
      if (index > cursor) fragment.append(document.createTextNode(raw.slice(cursor, index)))
      fragment.append(h('mark', { class: 'rdt-code-editor__hit', text: raw.slice(index, index + query.length) }))
      cursor = index + query.length
    }
    node.replaceWith(fragment)
  }
}

export const CodeEditor = defineComponent<CodeEditorProps, { copy: CopyResult }>({
  name: 'CodeEditor',
  create(props, emit) {
    let disposed = false
    let hits: HTMLElement[] = []
    let hit = -1
    let lines: string[] = []
    const searchField = mount(Input, {
      type: 'search',
      placeholder: '搜索代码',
      ariaLabel: '搜索代码',
      clearable: true,
      onInput: () => find()
    })
    const search = searchField.el.querySelector('input')!
    const status = h('span', { role: 'status' })
    const previous = button('↑', { ariaLabel: '上一个结果', size: 'md' })
    const next = button('↓', { ariaLabel: '下一个结果', size: 'md' })
    const copy = button('复制代码', { icon: 'copy', size: 'md' })
    const notice = h('span', { class: 'rdt-code-editor__notice', text: '内容较大，已用纯文本展示', hidden: true })
    const view = h('pre', { class: 'rdt-code-editor__view rdt-scroll', tabIndex: 0 })
    const code = h('code')
    view.append(code)
    const toolbar = h('div', { class: 'rdt-code-editor__toolbar' }, [searchField.el, previous, next, status, copy, notice])
    const el = h('div', { class: 'rdt-code-editor' }, [toolbar, view])
    function locate(index: number) {
      hits[hit]?.classList.remove('is-current')
      hit = hits.length ? (index + hits.length) % hits.length : -1
      const line = hits[hit]
      if (line) {
        line.classList.add('is-current')
        view.scrollTop = line.offsetTop
      }
      status.textContent = search.value ? `${hit + 1} / ${hits.length}` : ''
      previous.disabled = next.disabled = hits.length === 0
    }
    function find() {
      const query = search.value
      hits = []
      hit = -1
      Array.from(code.children).forEach((item, i) => {
        const match = Boolean(query && lines[i].toLowerCase().includes(query.toLowerCase()))
        item.classList.remove('is-current')
        item.classList.toggle('is-match', match)
        item.querySelectorAll('mark.rdt-code-editor__hit').forEach((mark) => mark.replaceWith(...mark.childNodes))
        if (match) {
          markHits(item as HTMLElement, query)
          hits.push(item as HTMLElement)
        }
      })
      locate(0)
    }
    function render() {
      lines = props.code.split(/\r\n?|\n/)
      const highlight = lines.length <= CODE_EDITOR_HIGHLIGHT_MAX_LINES
      el.classList.toggle('is-plain', !highlight)
      notice.hidden = highlight || props.toolbar === false
      const painted = highlight
        ? highlightDocument(props.code, props.language)
        : lines.map((line) => [document.createTextNode(line)])
      const fragment = document.createDocumentFragment()
      lines.forEach((_, index) => fragment.append(h('span', {
        class: 'rdt-code-editor__line',
        dataset: props.lineNumbers === false ? undefined : { line: String(index + 1) }
      }, painted[index] ?? [])))
      code.replaceChildren(fragment)
      find()
    }
    function paintChrome() {
      el.classList.toggle('is-bare', props.toolbar === false)
      const showSearch = props.toolbar !== false && props.searchable !== false
      search.hidden = searchField.el.hidden = previous.hidden = next.hidden = status.hidden = !showSearch
      if (props.toolbar === false) notice.hidden = true
      toolbar.hidden = props.toolbar === false
    }
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); locate(hit + (event.shiftKey ? -1 : 1)) }
    })
    previous.onclick = () => locate(hit - 1)
    next.onclick = () => locate(hit + 1)
    copy.onclick = async () => {
      const text = props.code
      const ok = await copyText(text)
      if (disposed) return
      if (ok) flashCopied(copy)
      props.onCopy?.({ text, ok })
      emit('copy', { text, ok })
    }
    const update = (next: CodeEditorProps) => {
      const changed = props.code !== next.code || props.language !== next.language || props.lineNumbers !== next.lineNumbers
      props = next
      view.setAttribute('aria-label', props.ariaLabel ?? '只读代码')
      paintChrome()
      if (changed || !lines.length) render()
    }
    update(props)
    return { el, update, dispose() {
      disposed = true
      previous.onclick = next.onclick = copy.onclick = null
      searchField.dispose()
    } }
  }
})
