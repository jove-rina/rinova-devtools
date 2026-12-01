import { copyText } from '../core/storage'
import { defineComponent } from './component'
import { button, h } from './dom'
import type { CopyResult } from './inspectors'

export interface CodeEditorProps {
  code: string
  language?: 'text' | 'json' | 'js' | 'css' | 'html'
  ariaLabel?: string
  lineNumbers?: boolean
  onCopy?: (result: CopyResult) => void
}

const patterns = {
  json: /"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi,
  js: /\/\/.*|\/\*.*?\*\/|(["'`])(?:\\.|(?!\1).)*\1|\b(?:const|let|var|function|return|if|else|new|async|await|import|export|true|false|null|undefined|class)\b|\b\d+(?:\.\d+)?/g,
  css: /\/\*.*?\*\/|(["'])(?:\\.|(?!\1).)*\1|#[a-f\d]{3,8}\b|[-\w]+(?=\s*:)|-?\b\d+(?:\.\d+)?(?:%|px|rem|em)?/gi,
  html: /<!--.*?-->|<\/?[a-z][^>]*>/gi
}

function highlight(line: string, language: CodeEditorProps['language']): Node[] {
  if (!language || language === 'text') return [document.createTextNode(line)]
  const parts: Node[] = []
  let cursor = 0
  for (const match of line.matchAll(patterns[language])) {
    const index = match.index
    const token = match[0]
    parts.push(document.createTextNode(line.slice(cursor, index)))
    const tone = token.startsWith('//') || token.startsWith('/*') || token.startsWith('<!--') ? 'comment'
      : /^["'`]/.test(token) ? 'string' : /^[-\d#]/.test(token) ? 'number' : 'keyword'
    parts.push(h('span', { class: `rdt-code-token--${tone}`, text: token }))
    cursor = index + token.length
  }
  parts.push(document.createTextNode(line.slice(cursor)))
  return parts
}

export const CodeEditor = defineComponent<CodeEditorProps, { copy: CopyResult }>({
  name: 'CodeEditor',
  create(props, emit) {
    let disposed = false
    let hits: HTMLElement[] = []
    let hit = -1
    let lines: string[] = []
    const search = h('input', { type: 'search', class: 'rdt-input', placeholder: '搜索代码', 'aria-label': '搜索代码' })
    const status = h('span', { role: 'status' })
    const previous = button('↑', { ariaLabel: '上一个结果', size: 'sm' })
    const next = button('↓', { ariaLabel: '下一个结果', size: 'sm' })
    const copy = button('复制代码', { size: 'sm' })
    const view = h('pre', { class: 'rdt-code-editor__view rdt-scroll', tabIndex: 0 })
    const code = h('code')
    view.append(code)
    const el = h('div', { class: 'rdt-code-editor' }, [
      h('div', { class: 'rdt-code-editor__toolbar' }, [search, previous, next, status, copy]), view
    ])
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
      const query = search.value.toLowerCase()
      hits = []
      hit = -1
      Array.from(code.children).forEach((el, i) => {
        const match = Boolean(query && lines[i].toLowerCase().includes(query))
        el.classList.remove('is-current')
        el.classList.toggle('is-match', match)
        if (match) hits.push(el as HTMLElement)
      })
      locate(0)
    }
    function render() {
      lines = props.code.split(/\r\n?|\n/)
      const fragment = document.createDocumentFragment()
      lines.forEach((line, index) => fragment.append(h('span', {
        class: 'rdt-code-editor__line',
        dataset: props.lineNumbers === false ? undefined : { line: String(index + 1) }
      }, highlight(line, props.language))))
      code.replaceChildren(fragment)
      find()
    }
    search.oninput = find
    search.onkeydown = (event) => {
      if (event.key === 'Enter') { event.preventDefault(); locate(hit + (event.shiftKey ? -1 : 1)) }
    }
    previous.onclick = () => locate(hit - 1)
    next.onclick = () => locate(hit + 1)
    copy.onclick = async () => {
      const text = props.code
      const ok = await copyText(text)
      if (disposed) return
      props.onCopy?.({ text, ok })
      emit('copy', { text, ok })
    }
    const update = (next: CodeEditorProps) => {
      const changed = props.code !== next.code || props.language !== next.language || props.lineNumbers !== next.lineNumbers
      props = next
      view.setAttribute('aria-label', props.ariaLabel ?? '只读代码')
      if (changed || !lines.length) render()
    }
    update(props)
    return { el, update, dispose() {
      disposed = true
      search.oninput = search.onkeydown = previous.onclick = next.onclick = copy.onclick = null
    } }
  }
})
