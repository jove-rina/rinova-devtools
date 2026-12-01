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

export function icon(name: IconName | undefined, size: number | 'sm' | 'md' = 16, strokeWidth = 1.8): SVGSVGElement {
  if (size === 'sm' || size === 'md') {
    const svg = createIcon(name, 16, strokeWidth)
    svg.removeAttribute('width')
    svg.removeAttribute('height')
    svg.style.width = `var(--rdt-icon-${size})`
    svg.style.height = `var(--rdt-icon-${size})`
    return svg
  }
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
    ...(opts.loading ? [h('span', { class: 'rdt-spinner', 'aria-hidden': 'true' })] : opts.icon ? [icon(opts.icon, 'sm', 2)] : []),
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
    const checkSvg = icon('check', 'sm', 2.2)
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
  onPick: (value: T) => void,
  options?: { ariaLabel?: string }
): HTMLElement {
  const wrap = h('div', {
    class: 'rdt-segmented',
    role: 'radiogroup',
    ...(options?.ariaLabel ? { 'aria-label': options.ariaLabel } : {})
  })
  const buttons: HTMLButtonElement[] = []
  const paint = (current: T) => {
    const selected = buttons.find((b) => b.dataset.value === current) ?? buttons[0]
    buttons.forEach((b) => {
      const isSelected = b === selected
      b.classList.toggle('is-active', isSelected)
      b.setAttribute('aria-checked', String(isSelected))
      b.tabIndex = isSelected ? 0 : -1
    })
  }
  const activate = (itemValue: T) => {
    paint(itemValue)
    onPick(itemValue)
  }
  for (const item of items) {
    const btn = h(
      'button',
      {
        class: 'rdt-segmented__item',
        type: 'button',
        role: 'radio',
        dataset: { value: item.value },
        onClick: () => activate(item.value)
      },
      [item.icon ? icon(item.icon, 'sm', 2) : null, h('span', { text: item.label })]
    )
    buttons.push(btn)
    wrap.appendChild(btn)
  }
  wrap.addEventListener('keydown', (event) => {
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (index + 1) % buttons.length
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (index + buttons.length - 1) % buttons.length : -1
    if (next < 0) return
    event.preventDefault()
    const itemValue = buttons[next].dataset.value as T
    activate(itemValue)
    // onPick 可能同步销毁并重建控件（如设置面板）；已断开的按钮不能再抢焦点
    if (buttons[next].isConnected) buttons[next].focus()
  })
  paint(value)
  return wrap
}
