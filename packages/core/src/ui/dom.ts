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

/** 穿越 Shadow DOM 的深层焦点元素：document.activeElement 逐层下到最内层 shadow root */
export function deepActiveElement(doc: Document): HTMLElement | null {
  let active: Element | null = doc.activeElement
  for (;;) {
    const inner = active instanceof Element ? active.shadowRoot?.activeElement : null
    if (!inner) break
    active = inner
  }
  return active instanceof HTMLElement ? active : null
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

export const COPY_FEEDBACK_MS = 1400
const copyLabelTimers = new WeakMap<HTMLButtonElement, ReturnType<typeof setTimeout>>()

/** 复制反馈默认使用绿色对勾，也可以临时切换按钮中预留的文案。 */
export function flashCopied(btn: HTMLButtonElement, feedback?: { label: string; ok: boolean }): void {
  if (feedback) {
    clearTimeout(copyLabelTimers.get(btn))
    const labels = btn.querySelectorAll<HTMLElement>('[data-copy-label]')
    const showLabel = (label: string) => {
      for (const item of labels) {
        item.setAttribute('aria-hidden', String(item.dataset.copyLabel !== label))
      }
    }
    showLabel(feedback.label)
    btn.classList.toggle('is-copied', feedback.ok)
    btn.classList.toggle('is-copy-failed', !feedback.ok)
    copyLabelTimers.set(btn, setTimeout(() => {
      copyLabelTimers.delete(btn)
      btn.classList.remove('is-copied', 'is-copy-failed')
      showLabel('')
    }, COPY_FEEDBACK_MS))
    return
  }

  const svg = btn.querySelector('svg.rdt-icon')
  btn.classList.add('is-copied')
  if (svg) {
    const checkSvg = icon('check', 'sm', 2.2)
    svg.replaceWith(checkSvg)
    setTimeout(() => {
      btn.classList.remove('is-copied')
      if (checkSvg.isConnected) checkSvg.replaceWith(svg)
    }, COPY_FEEDBACK_MS)
  } else {
    setTimeout(() => btn.classList.remove('is-copied'), COPY_FEEDBACK_MS)
  }
}

export interface FieldOptions {
  hint?: string
  error?: string
  layout?: 'vertical' | 'horizontal'
}

const FIELD_FOCUSABLE = 'input,select,textarea,button,[role="combobox"],[role="switch"],[role="radio"],[role="checkbox"],[contenteditable="true"]'
let fieldSeq = 0

/** Associate a Field label with the first focusable control and mark error state. */
export function bindFieldControl(control: Node | undefined, options: {
  id: string
  invalid?: boolean
  describedBy?: string
}): string | undefined {
  if (!control || !(control instanceof Element)) return undefined
  const el = control instanceof HTMLElement && control.matches(FIELD_FOCUSABLE)
    ? control
    : control.querySelector<HTMLElement>(FIELD_FOCUSABLE)
  if (control instanceof HTMLElement && control !== el && control.id === options.id) {
    control.removeAttribute('id')
  }
  if (!el) return undefined
  for (const node of control.querySelectorAll(`#${CSS.escape(options.id)}`)) {
    if (node !== el) node.removeAttribute('id')
  }
  if (!el.id) el.id = options.id
  if (options.invalid) el.setAttribute('aria-invalid', 'true')
  else el.removeAttribute('aria-invalid')
  if (options.describedBy) el.setAttribute('aria-describedby', options.describedBy)
  else el.removeAttribute('aria-describedby')
  return el.id
}

export function field(label: string, control: Node, hint?: string | FieldOptions): HTMLElement {
  const options = (typeof hint === 'string' ? { hint } : hint) ?? {}
  const id = `rdt-field-${++fieldSeq}`
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = options.error ? errorId : options.hint ? hintId : undefined
  const controlId = bindFieldControl(control, { id, invalid: Boolean(options.error), describedBy }) ?? id
  const labelEl = h('label', { class: 'rdt-field__label', for: controlId, text: label })
  const hintEl = options.hint ? h('p', { class: 'rdt-field__hint', id: hintId, text: options.hint }) : null
  const errorEl = options.error ? h('div', { class: 'rdt-field__error', id: errorId, text: options.error }) : null
  const horizontal = options.layout === 'horizontal'
  const className = [
    'rdt-field',
    horizontal ? 'rdt-field--row' : '',
    options.error ? 'is-error' : ''
  ].filter(Boolean).join(' ')
  if (horizontal) {
    return h('div', { class: className }, [
      h('div', { class: 'rdt-field__text' }, [labelEl, hintEl]),
      control,
      errorEl
    ])
  }
  return h('div', { class: className }, [labelEl, control, hintEl, errorEl])
}

export interface EmptyOptions {
  icon?: IconName
  action?: Node
  compact?: boolean
}

export function empty(text: string, iconName?: IconName | EmptyOptions): HTMLElement {
  const options = typeof iconName === 'string' ? { icon: iconName } : iconName
  return h('div', { class: `rdt-empty${options?.compact ? ' rdt-empty--compact' : ''}` }, [
    options?.icon ? h('span', { class: 'rdt-empty__icon' }, icon(options.icon, options.compact ? 16 : 22, 1.6)) : null,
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
