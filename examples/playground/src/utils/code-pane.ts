import { getState, subscribeState, uiText, updatePreferences, type FrameworkTab } from '../state'
import { copyToClipboard, el } from './ui-helpers'

export interface CodePaneOptions {
  code: Record<FrameworkTab, string>
  filenames?: Partial<Record<FrameworkTab, string>>
  highlightLines?: Partial<Record<FrameworkTab, number[]>>
  flashLines?: Partial<Record<FrameworkTab, number[]>>
  fullHeight?: boolean
}

export interface CodePaneUpdateOptions {
  code?: Record<FrameworkTab, string>
  filenames?: Partial<Record<FrameworkTab, string>>
  highlightLines?: Partial<Record<FrameworkTab, number[]>>
  flashLines?: Partial<Record<FrameworkTab, number[]>>
  flashChanged?: boolean
  scrollToHighlight?: boolean
}

export interface CodePaneHandle {
  el: HTMLElement
  update(opts: CodePaneUpdateOptions): void
  syncBar(instant?: boolean): void
  dispose(): void
}

const KEYWORDS = new Set([
  'import',
  'from',
  'export',
  'default',
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'await',
  'async',
  'new',
  'true',
  'false',
  'null',
  'undefined',
  'type',
  'interface'
])

const TOKEN_RE =
  /(\/\/.*$|#.*$|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|<\/?[A-Za-z][A-Za-z0-9.-]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b(?=\s*=)|\b[A-Za-z_$][A-Za-z0-9_$]*\b(?=\s*:)|\b[A-Za-z_$][A-Za-z0-9_$]*\b(?=\s*\()|\b[A-Za-z_$][A-Za-z0-9_$]*\b|[<>{}()[\]=.,;:/]+)/gm

function appendHighlightedText(target: HTMLElement, line: string): void {
  if (!line) {
    target.textContent = ' '
    return
  }

  let cursor = 0
  TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = TOKEN_RE.exec(line)) !== null) {
    const start = match.index
    if (start > cursor) {
      target.appendChild(document.createTextNode(line.slice(cursor, start)))
    }
    const tok = match[0]
    const rest = line.slice(start + tok.length)
    let cls = ''

    if (tok.startsWith('//') || tok.startsWith('#')) {
      cls = 't-cm'
    } else if (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith('`')) {
      cls = 't-str'
    } else if (tok.startsWith('</')) {
      target.appendChild(el('span', { className: 't-punc', text: '</' }))
      target.appendChild(el('span', { className: 't-tag', text: tok.slice(2) }))
      cursor = start + tok.length
      continue
    } else if (tok.startsWith('<')) {
      target.appendChild(el('span', { className: 't-punc', text: '<' }))
      target.appendChild(el('span', { className: 't-tag', text: tok.slice(1) }))
      cursor = start + tok.length
      continue
    } else if (/^[<>{}()[\]=.,;:/]+$/.test(tok)) {
      cls = 't-punc'
    } else if (/^\d/.test(tok)) {
      cls = 't-fn'
    } else if (KEYWORDS.has(tok)) {
      cls = 't-kw'
    } else if (/^\s*=/.test(rest) && line.includes('<')) {
      cls = 't-attr'
    } else if (/^\s*:/.test(rest)) {
      cls = 't-attr'
    } else if (/^\s*\(/.test(rest)) {
      cls = 't-fn'
    }

    if (cls) {
      target.appendChild(el('span', { className: cls, text: tok }))
    } else {
      target.appendChild(document.createTextNode(tok))
    }
    cursor = start + tok.length
  }

  if (cursor < line.length) {
    target.appendChild(document.createTextNode(line.slice(cursor)))
  }
}

const DEFAULT_FILENAMES: Record<FrameworkTab, string> = {
  native: 'main.ts',
  vue: 'App.vue',
  react: 'App.tsx'
}

export function createCodePane(initial: CodePaneOptions): CodePaneHandle {
  let code = { ...initial.code }
  let filenames = { ...DEFAULT_FILENAMES, ...(initial.filenames ?? {}) }
  let highlightLines = initial.highlightLines ? { ...initial.highlightLines } : {}
  let flashLines = initial.flashLines ? { ...initial.flashLines } : {}

  const pane = el('div', {
    className: initial.fullHeight ? 'code-pane full-height' : 'code-pane'
  })

  const fwDefs: ReadonlyArray<{ id: FrameworkTab; label: string }> = [
    { id: 'native', label: 'Native' },
    { id: 'vue', label: 'Vue 3' },
    { id: 'react', label: 'React 18+' }
  ]

  const tabsWrap = el('div', { className: 'code-tabs', role: 'tablist' })
  const slideBar = el('div', { className: 'slide-bar' })

  const tabBtns = fwDefs.map((fw) =>
    el('button', {
      type: 'button',
      className: 'c-tab',
      'data-fw': fw.id,
      text: fw.label,
      onClick: () => {
        if (getState().framework === fw.id) return
        updatePreferences({ framework: fw.id })
      }
    })
  )
  tabsWrap.append(...tabBtns, slideBar)

  const fileLabel = el('span', { className: 'code-file' })
  const body = el('div', { className: 'code-body' })

  let wrapped = false
  const wrapBtn = el('button', {
    type: 'button',
    className: 'code-act',
    text: uiText('codeWrap'),
    onClick: () => {
      wrapped = body.classList.toggle('wrap')
      wrapBtn.classList.toggle('active', wrapped)
    }
  })

  let expanded = false
  const expandBtn = initial.fullHeight
    ? null
    : el('button', {
        type: 'button',
        className: 'code-act',
        text: uiText('codeExpand'),
        onClick: () => {
          expanded = pane.classList.toggle('expanded')
          expandBtn!.textContent = expanded ? uiText('codeCompact') : uiText('codeExpand')
          expandBtn!.classList.toggle('active', expanded)
        }
      })

  let copyTimer: number | null = null
  const copyBtn = el('button', {
    type: 'button',
    className: 'code-act',
    text: uiText('codeCopy'),
    onClick: async () => {
      const fw = getState().framework
      if (await copyToClipboard(code[fw] ?? '')) {
        if (copyTimer) window.clearTimeout(copyTimer)
        copyBtn.classList.add('copied')
        copyBtn.textContent = uiText('codeCopied')
        copyTimer = window.setTimeout(() => {
          copyBtn.classList.remove('copied')
          copyBtn.textContent = uiText('codeCopy')
          copyTimer = null
        }, 1300)
      }
    }
  })

  const tools = el('div', { className: 'code-tools' }, [fileLabel, wrapBtn, expandBtn, copyBtn])
  const toolbar = el('div', { className: 'code-toolbar' }, [tabsWrap, tools])
  pane.append(toolbar, body)

  const syncBar = (instant = false) => {
    const active = tabsWrap.querySelector<HTMLElement>('.c-tab.active')
    if (!active || active.offsetWidth === 0) return
    if (instant) slideBar.style.transition = 'none'
    slideBar.style.width = `${active.offsetWidth}px`
    slideBar.style.transform = `translateX(${active.offsetLeft}px)`
    if (instant) {
      void slideBar.offsetWidth
      slideBar.style.transition = ''
    }
  }

  const renderLines = (scrollToHighlight = false) => {
    const s = getState()
    const fw = s.framework
    tabBtns.forEach((btn) => {
      const isAct = btn.getAttribute('data-fw') === fw
      btn.classList.toggle('active', isAct)
      btn.setAttribute('aria-selected', String(isAct))
    })
    fileLabel.textContent = filenames[fw] ?? DEFAULT_FILENAMES[fw]

    const raw = (code[fw] ?? '').replace(/\n$/, '')
    const lines = raw.split('\n')
    const hlSet = new Set(highlightLines[fw] ?? [])
    const flashSet = new Set(flashLines[fw] ?? [])

    let firstHlEl: HTMLElement | null = null
    const rowNodes = lines.map((line, i) => {
      const num = i + 1
      const isHl = hlSet.has(num) || flashSet.has(num)
      const isFlash = flashSet.has(num)
      const cls = `code-line${isHl ? ' hl' : ''}${isFlash ? ' flash' : ''}`
      const textSpan = el('span', { className: 'cl-text' })
      appendHighlightedText(textSpan, line)
      const row = el('div', { className: cls }, [
        el('span', { className: 'cl-num', text: String(num) }),
        textSpan
      ])
      if (isHl && !firstHlEl) firstHlEl = row
      return row
    })

    body.replaceChildren(...rowNodes)
    if (scrollToHighlight && firstHlEl) {
      requestAnimationFrame(() => {
        firstHlEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      })
    }
  }

  renderLines(false)
  requestAnimationFrame(() => syncBar(true))

  let ro: ResizeObserver | null = null
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => syncBar(true))
    ro.observe(tabsWrap)
  }

  const offSub = subscribeState((_next, changed) => {
    if (!pane.isConnected) {
      dispose()
      return
    }
    if (changed.framework) {
      flashLines = {}
      renderLines(false)
      requestAnimationFrame(() => syncBar(false))
    }
    if (changed.locale) {
      wrapBtn.textContent = uiText('codeWrap')
      if (expandBtn) expandBtn.textContent = expanded ? uiText('codeCompact') : uiText('codeExpand')
      if (!copyBtn.classList.contains('copied')) copyBtn.textContent = uiText('codeCopy')
    }
  })

  function update(opts: CodePaneUpdateOptions): void {
    const prevCode = code
    if (opts.code) code = { ...opts.code }
    if (opts.filenames) filenames = { ...filenames, ...opts.filenames }
    if (opts.highlightLines !== undefined) highlightLines = { ...opts.highlightLines }

    if (opts.flashLines !== undefined) {
      flashLines = { ...opts.flashLines }
    } else if (opts.flashChanged && opts.code) {
      const fw = getState().framework
      const oldLines = (prevCode[fw] ?? '').replace(/\n$/, '').split('\n')
      const newLines = (code[fw] ?? '').replace(/\n$/, '').split('\n')
      const changedNums: number[] = []
      const maxLen = Math.max(oldLines.length, newLines.length)
      for (let i = 0; i < maxLen; i++) {
        if (oldLines[i] !== newLines[i]) changedNums.push(i + 1)
      }
      if (changedNums.length > 0) {
        highlightLines = { ...highlightLines, [fw]: changedNums }
        flashLines = { [fw]: changedNums }
      } else {
        flashLines = {}
      }
    } else {
      flashLines = {}
    }

    renderLines(Boolean(opts.scrollToHighlight))
  }

  function dispose(): void {
    offSub()
    if (copyTimer) {
      window.clearTimeout(copyTimer)
      copyTimer = null
    }
    ro?.disconnect()
    ro = null
  }

  return {
    el: pane,
    update,
    syncBar,
    dispose
  }
}
