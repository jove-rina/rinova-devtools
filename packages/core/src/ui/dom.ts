import { createIcon } from '../icons'
import type { IconName } from '../types'

type Child = Node | string | number | null | undefined | false
type Children = Child | Children[]

export interface ElementAttrs {
  class?: string
  text?: string
  html?: string
  title?: string
  type?: string
  value?: string
  placeholder?: string
  disabled?: boolean
  checked?: boolean
  style?: Partial<CSSStyleDeclaration> | Record<string, string>
  dataset?: Record<string, string>
  [key: string]: unknown
}

function applyAttrs(el: Element, attrs: ElementAttrs = {}): void {
  for (const [rawKey, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue
    if (rawKey === 'class') {
      el.setAttribute('class', String(value))
      continue
    }
    if (rawKey === 'text') {
      el.textContent = String(value)
      continue
    }
    if (rawKey === 'html') {
      el.innerHTML = String(value)
      continue
    }
    if (rawKey === 'style') {
      if (typeof value === 'string') {
        el.setAttribute('style', value)
      } else {
        Object.assign((el as HTMLElement).style, value)
      }
      continue
    }
    if (rawKey === 'dataset') {
      for (const [dk, dv] of Object.entries(value as Record<string, string>)) {
        ;(el as HTMLElement).dataset[dk] = dv
      }
      continue
    }
    if (rawKey.startsWith('on') && typeof value === 'function') {
      el.addEventListener(rawKey.slice(2).toLowerCase(), value as EventListener)
      continue
    }
    if (value === true) {
      el.setAttribute(rawKey, '')
      continue
    }
    el.setAttribute(rawKey, String(value))
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: ElementAttrs | null,
  children?: Children
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  applyAttrs(el, attrs ?? {})
  append(el, children)
  return el
}

export function append(parent: Element, children?: Children): void {
  if (children === undefined || children === null || children === false) return
  if (Array.isArray(children)) {
    for (const child of children) append(parent, child)
    return
  }
  parent.appendChild(typeof children === 'string' || typeof children === 'number'
    ? document.createTextNode(String(children))
    : children)
}

export function icon(name: IconName | undefined, size = 16, strokeWidth = 1.8): SVGSVGElement {
  return createIcon(name, size, strokeWidth)
}

export function clear(node: Element): void {
  while (node.firstChild) node.removeChild(node.firstChild)
}

export interface ButtonOptions {
  icon?: IconName
  tone?: 'default' | 'primary' | 'danger' | 'ghost'
  size?: 'sm' | 'md'
  disabled?: boolean
  loading?: boolean
  title?: string
  ariaLabel?: string
  onClick?: (event: MouseEvent) => void
}

export function paintButton(el: HTMLButtonElement, label: string, opts: ButtonOptions): void {
  const tone = opts.tone ?? 'default'
  el.className = `rdt-btn rdt-btn--${tone}${opts.size === 'sm' ? ' rdt-btn--sm' : ''}${label ? '' : ' rdt-btn--icon-only'}`
  el.title = opts.title ?? label
  el.setAttribute('aria-label', opts.ariaLabel ?? (label || el.title))
  el.disabled = Boolean(opts.disabled || opts.loading)
  if (opts.loading) el.setAttribute('aria-busy', 'true')
  else el.removeAttribute('aria-busy')
  el.replaceChildren(
    ...(opts.icon ? [icon(opts.icon, 13, 2)] : []),
    ...(label ? [h('span', { class: 'rdt-btn__label', text: label })] : [])
  )
}

export function button(label: string, opts: ButtonOptions = {}): HTMLButtonElement {
  const el = h('button', { type: 'button', onClick: opts.onClick })
  paintButton(el, label, opts)
  return el
}

/** 复制成功微交互：按钮短暂切换为绿色对勾并回弹还原 */
export function flashCopied(btn: HTMLButtonElement): void {
  const svg = btn.querySelector('svg.rdt-icon')
  btn.classList.add('is-copied')
  if (svg) {
    const checkSvg = icon('check', 13, 2.2)
    svg.replaceWith(checkSvg)
    setTimeout(() => {
      btn.classList.remove('is-copied')
      if (checkSvg.isConnected) checkSvg.replaceWith(svg)
    }, 1200)
  } else {
    setTimeout(() => btn.classList.remove('is-copied'), 1200)
  }
}

export interface FieldOptions {
  hint?: string
  error?: string
}

export function field(label: string, control: Node, hint?: string | FieldOptions): HTMLElement {
  const options = typeof hint === 'string' ? { hint } : hint
  return h('label', { class: 'rdt-field' }, [
    h('span', { class: 'rdt-field__label', text: label }),
    control,
    options?.hint ? h('span', { class: 'rdt-field__hint', text: options.hint }) : null,
    options?.error ? h('span', { class: 'rdt-field__error', text: options.error }) : null
  ])
}

export interface EmptyOptions {
  icon?: IconName
  action?: Node
}

export function empty(text: string, iconName?: IconName | EmptyOptions): HTMLElement {
  const options = typeof iconName === 'string' ? { icon: iconName } : iconName
  return h('div', { class: 'rdt-empty' }, [
    options?.icon ? h('span', { class: 'rdt-empty__icon' }, icon(options.icon, 22, 1.6)) : null,
    h('p', { class: 'rdt-empty__text', text }),
    options?.action
  ])
}

export function tag(text: string, tone: 'neutral' | 'ok' | 'warn' | 'error' | 'info' = 'neutral'): HTMLElement {
  return h('span', { class: `rdt-tag rdt-tag--${tone}`, text })
}

export function segmented<T extends string>(
  items: Array<{ value: T; label: string; icon?: IconName }>,
  value: T,
  onPick: (value: T) => void
): HTMLElement {
  const wrap = h('div', { class: 'rdt-segmented', role: 'tablist' })
  const buttons: HTMLButtonElement[] = []
  const paint = (current: T) => {
    buttons.forEach((b) => b.classList.toggle('is-active', b.dataset.value === current))
  }
  for (const item of items) {
    const btn = h(
      'button',
      {
        class: 'rdt-segmented__item',
        type: 'button',
        dataset: { value: item.value },
        onClick: () => {
          paint(item.value)
          onPick(item.value)
        }
      },
      [item.icon ? icon(item.icon, 13, 2) : null, h('span', { text: item.label })]
    )
    buttons.push(btn)
    wrap.appendChild(btn)
  }
  paint(value)
  return wrap
}
