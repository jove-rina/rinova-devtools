import { getState, subscribeState, updatePreferences, type FrameworkTab } from '../state'

export interface ElAttrs {
  className?: string
  text?: string
  onClick?: (e: MouseEvent) => void
  [attr: string]: unknown
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: ElAttrs,
  children?: Array<Node | string | null | undefined | false>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue
      if (k === 'className') {
        node.className = String(v)
      } else if (k === 'text') {
        node.textContent = String(v)
      } else if (k === 'onClick' && typeof v === 'function') {
        node.addEventListener('click', v as EventListener)
      } else if (v === true) {
        node.setAttribute(k, '')
      } else {
        node.setAttribute(k, String(v))
      }
    }
  }
  if (children) {
    for (const c of children) {
      if (c === undefined || c === null || c === false) continue
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)
    }
  }
  return node
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

const copyTimers = new WeakMap<HTMLElement, number>()

export function triggerCopyFeedback(btn: HTMLElement, restoreText: string): void {
  const prev = copyTimers.get(btn)
  if (prev) window.clearTimeout(prev)
  btn.textContent = '✓ 已复制'
  btn.classList.add('is-copied')
  const id = window.setTimeout(() => {
    btn.classList.remove('is-copied')
    btn.textContent = restoreText
    copyTimers.delete(btn)
  }, 1400)
  copyTimers.set(btn, id)
}

export interface SlidingIndicatorHandle {
  update(instant?: boolean): void
}

export function attachSlidingIndicator(
  container: HTMLElement,
  activeSelector: string,
  bottomOffset = 0,
  initialFrom?: { left: number; width: number } | null
): SlidingIndicatorHandle {
  const indicator = el('span', { className: 'pg-tab-indicator' })
  if (bottomOffset !== 0) indicator.style.bottom = `${bottomOffset}px`
  container.appendChild(indicator)

  const sync = (instant = false) => {
    const active = container.querySelector<HTMLElement>(activeSelector)
    if (!active || active.offsetWidth === 0) {
      indicator.style.opacity = '0'
      return
    }
    if (instant) {
      indicator.style.transition = 'none'
    } else {
      indicator.style.transition = ''
    }
    indicator.style.opacity = '1'
    indicator.style.width = `${active.offsetWidth}px`
    indicator.style.transform = `translateX(${active.offsetLeft}px)`
    if (instant) {
      void indicator.offsetWidth
      indicator.style.transition = ''
    }
  }

  requestAnimationFrame(() => {
    if (initialFrom) {
      indicator.style.transition = 'none'
      indicator.style.opacity = '1'
      indicator.style.width = `${initialFrom.width}px`
      indicator.style.transform = `translateX(${initialFrom.left}px)`
      void indicator.offsetWidth
      indicator.style.transition = ''
      requestAnimationFrame(() => sync(false))
    } else {
      sync(true)
    }
  })
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => sync(true))
    ro.observe(container)
  }

  return {
    update: (instant = false) => sync(instant)
  }
}

const KEYWORDS = new Set([
  'import',
  'from',
  'export',
  'const',
  'let',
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
  'undefined'
])

const TOKEN_RE =
  /(\/\/.*$|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|<\/?[A-Za-z][A-Za-z0-9]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b(?=\s*:)|\b[A-Za-z_$][A-Za-z0-9_$]*\b(?=\s*\()|\b[A-Za-z_$][A-Za-z0-9_$]*\b)/gm

function renderHighlightedLine(line: string, isHighlighted: boolean): HTMLElement {
  const row = el('div', {
    className: isHighlighted ? 'pg-code-line pg-code-line--hl' : 'pg-code-line'
  })
  if (!line) {
    row.textContent = ' '
    return row
  }

  let cursor = 0
  TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = TOKEN_RE.exec(line)) !== null) {
    const start = match.index
    if (start > cursor) {
      row.appendChild(document.createTextNode(line.slice(cursor, start)))
    }
    const tok = match[0]
    let cls = ''
    if (tok.startsWith('//')) {
      cls = 'pg-tok-cmt'
    } else if (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith('`')) {
      cls = 'pg-tok-str'
    } else if (tok.startsWith('<')) {
      cls = 'pg-tok-fn'
    } else if (/^\d/.test(tok)) {
      cls = 'pg-tok-num'
    } else if (KEYWORDS.has(tok)) {
      cls = 'pg-tok-kw'
    } else if (line.slice(start + tok.length).match(/^\s*:/)) {
      cls = 'pg-tok-key'
    } else if (line.slice(start + tok.length).match(/^\s*\(/)) {
      cls = 'pg-tok-fn'
    }

    if (cls) {
      row.appendChild(el('span', { className: cls, text: tok }))
    } else {
      row.appendChild(document.createTextNode(tok))
    }
    cursor = start + tok.length
  }
  if (cursor < line.length) {
    row.appendChild(document.createTextNode(line.slice(cursor)))
  }
  return row
}

export interface CodeBlockOptions {
  title?: string
  code: string
  highlightLines?: number[]
}

export function renderCodeBlock(opts: CodeBlockOptions): HTMLElement {
  const restoreLabel = '复制'
  const copyBtn = el('button', {
    className: 'pg-copy-link',
    type: 'button',
    text: restoreLabel,
    onClick: async () => {
      if (await copyToClipboard(opts.code)) {
        triggerCopyFeedback(copyBtn, restoreLabel)
      }
    }
  })

  const lines = opts.code.replace(/\n$/, '').split('\n')
  const hlSet = new Set(opts.highlightLines ?? [])
  const pre = el(
    'pre',
    { className: 'pg-code-card__pre' },
    lines.map((line, i) => renderHighlightedLine(line, hlSet.has(i + 1)))
  )

  return el('div', { className: 'pg-code-card' }, [
    opts.title
      ? el('div', { className: 'pg-code-card__head' }, [
          el('span', { style: 'font-family:var(--rdt-font-mono);font-size:11px;color:var(--rdt-text-secondary);', text: opts.title }),
          copyBtn
        ])
      : null,
    pre
  ])
}

export interface FrameworkCodeCardOptions {
  code: Record<FrameworkTab, string>
  highlightLines?: Record<FrameworkTab, number[]>
  rightMeta?: string
  showCopy?: boolean
  onFrameworkChange?: (fw: FrameworkTab) => void
}

export function renderFrameworkCodeCard(opts: FrameworkCodeCardOptions): HTMLElement {
  let activeFw: FrameworkTab = getState().framework
  const pre = el('pre', { className: 'pg-code-card__pre' })
  const restoreLabel = '复制代码'
  const copyBtn =
    opts.showCopy === false
      ? null
      : el('button', {
          type: 'button',
          className: 'pg-copy-link',
          text: restoreLabel,
          onClick: async () => {
            if (await copyToClipboard(opts.code[activeFw])) {
              triggerCopyFeedback(copyBtn!, restoreLabel)
            }
          }
        })

  const fwLabels: Array<{ id: FrameworkTab; label: string }> = [
    { id: 'native', label: 'Native' },
    { id: 'vue', label: 'Vue 3' },
    { id: 'react', label: 'React 18+' }
  ]

  const tabBtns: HTMLButtonElement[] = []
  const tabList = el('div', { className: 'pg-code-card__tabs', role: 'tablist' })

  const paintCode = (animateFade = false) => {
    const lines = opts.code[activeFw].replace(/\n$/, '').split('\n')
    const hlSet = new Set(opts.highlightLines?.[activeFw] ?? [])
    pre.replaceChildren(...lines.map((line, i) => renderHighlightedLine(line, hlSet.has(i + 1))))
    if (animateFade) {
      pre.classList.remove('pg-code-fade')
      void pre.offsetWidth
      pre.classList.add('pg-code-fade')
    }
    tabBtns.forEach((b, i) => {
      b.setAttribute('aria-selected', String(fwLabels[i].id === activeFw))
    })
  }

  for (const fw of fwLabels) {
    const btn = el('button', {
      type: 'button',
      className: 'pg-code-card__tab',
      'aria-selected': String(fw.id === activeFw),
      text: fw.label,
      onClick: () => {
        if (activeFw === fw.id) return
        activeFw = fw.id
        updatePreferences({ framework: fw.id })
        opts.onFrameworkChange?.(fw.id)
        paintCode(true)
        slider.update(false)
      }
    })
    tabBtns.push(btn)
    tabList.appendChild(btn)
  }

  paintCode(false)
  const slider = attachSlidingIndicator(tabList, "[aria-selected='true']")

  const card = el('div', { className: 'pg-code-card' }, [
    el('div', { className: 'pg-code-card__head' }, [
      tabList,
      el('div', { className: 'pg-code-card__meta' }, [
        opts.rightMeta ? el('span', { text: opts.rightMeta }) : null,
        copyBtn
      ])
    ]),
    pre
  ])

  const offSub = subscribeState((next, changed) => {
    if (!card.isConnected) {
      offSub()
      return
    }
    if (changed.framework && next.framework !== activeFw) {
      activeFw = next.framework
      paintCode(true)
      slider.update(false)
    }
  })

  return card
}
