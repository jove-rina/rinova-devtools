import { defineComponent } from './component'
import { button, h, icon } from './dom'
import { createPopup, type PopupCloseReason, type PopupPlacement } from './popup'
import type { IconName } from '../types'
import { tr } from '../i18n/active'

type PopupEvents = { open: undefined; close: PopupCloseReason }

export interface OverlayProps {
  label?: string
  trigger?: Node
  open?: boolean
  onOpenChange?: (open: boolean) => void
  placement?: PopupPlacement
  onOpen?: () => void
  onClose?: (reason: PopupCloseReason) => void
}

let nextId = 0
const tooltipHide = new Set<() => void>()

function dismissOtherTooltips(except: () => void): void {
  for (const hide of [...tooltipHide]) {
    if (hide !== except) hide()
  }
}

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/** 零尺寸矩形（未布局）不参与命中，避免把原点误判为提示层 */
function within(box: Box, x: number, y: number): boolean {
  if (box.right <= box.left || box.bottom <= box.top) return false
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
}

function showState(trigger: HTMLElement, id: string, open: boolean): void {
  trigger.setAttribute('aria-expanded', String(open))
  if (open) trigger.setAttribute('aria-controls', id)
  else trigger.removeAttribute('aria-controls')
}

export function resolveTrigger(props: { label?: string; trigger?: Node }, tone?: 'ghost'): {
  trigger: HTMLElement
  defaultTrigger: boolean
} {
  if (props.trigger instanceof HTMLElement) return { trigger: props.trigger, defaultTrigger: false }
  if (props.trigger) {
    const wrap = h('span', { class: 'rdt-overlay-trigger' })
    wrap.append(props.trigger)
    return { trigger: wrap, defaultTrigger: false }
  }
  return { trigger: button(props.label ?? '', tone ? { tone } : undefined), defaultTrigger: true }
}

function paintTrigger(trigger: HTMLElement, defaultTrigger: boolean, label?: string) {
  if (!defaultTrigger) {
    if (label && !trigger.getAttribute('aria-label')) trigger.setAttribute('aria-label', label)
    return
  }
  trigger.textContent = label ?? ''
  trigger.title = label ?? ''
  if (label) trigger.setAttribute('aria-label', label)
}

export interface TooltipProps extends OverlayProps {
  text: string
  delay?: number
  maxWidth?: number
  /** 仅侧栏图标使用：指针或焦点离开即刻收起，不保留 120ms 尾巴。默认 'delayed'。 */
  dismiss?: 'delayed' | 'immediate'
}

export const Tooltip = defineComponent<TooltipProps, PopupEvents, HTMLElement>({
  name: 'Tooltip',
  create(props, emit) {
    const { trigger, defaultTrigger } = resolveTrigger(props, 'ghost')
    const id = `rdt-tooltip-${++nextId}`
    const content = h('div', { id, role: 'tooltip', class: 'rdt-tooltip' })
    let timer: ReturnType<typeof setTimeout> | undefined
    let focused = false
    let hovering = false
    let overContent = false
    let disposed = false
    let tracking: ((event: PointerEvent) => void) | undefined
    const dismissThis = () => {
      cancel()
      if (popup.isOpen()) popup.close()
    }
    const options = {
      placement: props.placement ?? ('top' as PopupPlacement),
      maxWidth: props.maxWidth ?? 260,
      onClose(reason: PopupCloseReason) {
        overContent = false
        untrack()
        tooltipHide.delete(dismissThis)
        trigger.removeAttribute('aria-describedby')
        if (disposed) return
        props.onOpenChange?.(false)
        props.onClose?.(reason)
        emit('close', reason)
      }
    }
    const popup = createPopup(trigger, content, options)

    function cancel() {
      clearTimeout(timer)
      timer = undefined
    }
    function actuallyOpen() {
      if (!props.text || popup.isOpen()) return
      dismissOtherTooltips(dismissThis)
      if (!popup.open()) return
      tooltipHide.add(dismissThis)
      trigger.setAttribute('aria-describedby', id)
      props.onOpen?.()
      emit('open', undefined)
    }
    function requestOpen(next: boolean, wait = 0) {
      cancel()
      if (next === popup.isOpen()) return
      const run = () => {
        if (props.open !== undefined) {
          props.onOpenChange?.(next)
          return
        }
        if (next) {
          actuallyOpen()
          if (popup.isOpen()) props.onOpenChange?.(true)
        } else popup.close()
      }
      if (next && wait > 0) timer = setTimeout(run, wait)
      else run()
    }
    function show(wait: number) {
      if (!props.text || popup.isOpen()) return
      dismissOtherTooltips(dismissThis)
      requestOpen(true, wait)
    }
    /** 指针仍落在图标、与提示层之间的连接区或提示层内 */
    function inside(x: number, y: number): boolean {
      if (!popup.isOpen()) return false
      const t = trigger.getBoundingClientRect()
      const c = content.getBoundingClientRect()
      if (within(t, x, y) || within(c, x, y)) return true
      const top = Math.max(t.top, c.top)
      const bottom = Math.min(t.bottom, c.bottom)
      const left = Math.max(t.left, c.left)
      const right = Math.min(t.right, c.right)
      const gap = content.dataset.placement === 'right' ? { left: t.right, right: c.left, top, bottom }
        : content.dataset.placement === 'left' ? { left: c.right, right: t.left, top, bottom }
          : content.dataset.placement === 'bottom' ? { left, right, top: t.bottom, bottom: c.top }
            : content.dataset.placement === 'top' ? { left, right, top: c.bottom, bottom: t.top } : null
      return gap !== null && within(gap, x, y)
    }
    // 立即收起模式下，指针离开图标后进入连接区：持续跟踪，完全离开图标、连接区与提示层才收起
    function track() {
      if (tracking) return
      tracking = (event: PointerEvent) => {
        if (focused || inside(event.clientX, event.clientY)) return
        untrack()
        requestOpen(false)
      }
      trigger.ownerDocument.addEventListener('pointermove', tracking)
    }
    function untrack() {
      if (!tracking) return
      trigger.ownerDocument.removeEventListener('pointermove', tracking)
      tracking = undefined
    }
    function hide(event?: PointerEvent) {
      cancel()
      if (focused || hovering || overContent) return
      if (props.dismiss === 'immediate') {
        if (event && inside(event.clientX, event.clientY)) track()
        else {
          untrack()
          requestOpen(false)
        }
        return
      }
      timer = setTimeout(() => requestOpen(false), 120)
    }
    trigger.addEventListener('pointerenter', onEnter)
    trigger.addEventListener('pointerleave', onLeave)
    trigger.addEventListener('focus', onFocus, true)
    trigger.addEventListener('blur', onBlur, true)
    function onEnter(event: PointerEvent) {
      if (event.pointerType === 'touch') return
      hovering = true
      show(props.delay ?? 300)
    }
    function onLeave(event: PointerEvent) { hovering = false; hide(event) }
    function onFocus() { focused = true; show(0) }
    function onBlur() { focused = false; hide() }
    content.onpointerenter = () => { overContent = true; cancel() }
    content.onpointerleave = (event) => { overContent = false; hide(event) }
    const update = (next: TooltipProps) => {
      props = next
      paintTrigger(trigger, defaultTrigger, props.label)
      if (defaultTrigger) trigger.removeAttribute('title')
      content.textContent = props.text
      options.placement = props.placement ?? 'top'
      options.maxWidth = props.maxWidth ?? 260
      if (!props.text) {
        cancel()
        if (popup.isOpen()) popup.close()
        return
      }
      if (props.open === true) actuallyOpen()
      else if (props.open === false && popup.isOpen()) popup.close()
    }
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposed = true
        tooltipHide.delete(dismissThis)
        untrack()
        cancel()
        popup.dispose()
        trigger.removeEventListener('pointerenter', onEnter)
        trigger.removeEventListener('pointerleave', onLeave)
        trigger.removeEventListener('focus', onFocus, true)
        trigger.removeEventListener('blur', onBlur, true)
        content.onpointerenter = content.onpointerleave = null
      }
    }
  }
})

export interface PopoverProps extends OverlayProps {
  title?: string
  content?: string | Node
  ariaLabel?: string
  maxWidth?: number
  closeOnOutside?: boolean
}

export const Popover = defineComponent<PopoverProps, PopupEvents, HTMLElement>({
  name: 'Popover',
  create(props, emit) {
    const { trigger, defaultTrigger } = resolveTrigger(props)
    const id = `rdt-popover-${++nextId}`
    const content = h('div', { id, role: 'dialog', tabIndex: -1, class: 'rdt-popover' })
    const titleEl = h('span', { class: 'rdt-popover__title' })
    const closeButton = button('', { icon: 'x', tone: 'ghost', size: 'sm', ariaLabel: tr('component.overlay.close') })
    const head = h('div', { class: 'rdt-popover__head' }, [titleEl, closeButton])
    const body = h('div', { class: 'rdt-popover__body' })
    content.append(head, body)
    let disposed = false
    const options = {
      placement: props.placement,
      maxWidth: props.maxWidth ?? 280,
      closeOnOutside: props.closeOnOutside,
      onClose(reason: PopupCloseReason) {
        showState(trigger, id, false)
        if (disposed) return
        if (reason === 'escape') trigger.focus()
        props.onOpenChange?.(false)
        props.onClose?.(reason)
        emit('close', reason)
      }
    }
    const popup = createPopup(trigger, content, options)
    trigger.setAttribute('aria-haspopup', 'dialog')
    showState(trigger, id, false)
    function actuallyOpen() {
      if (popup.isOpen()) return
      if (!popup.open()) return
      showState(trigger, id, true)
      content.focus({ preventScroll: true })
      props.onOpen?.()
      emit('open', undefined)
    }
    function requestToggle() {
      const next = !popup.isOpen()
      if (props.open !== undefined) {
        props.onOpenChange?.(next)
        return
      }
      if (next) {
        actuallyOpen()
        if (popup.isOpen()) props.onOpenChange?.(true)
      } else popup.close()
    }
    const onClick = () => requestToggle()
    trigger.addEventListener('click', onClick)
    closeButton.onclick = () => { popup.close(); trigger.focus() }
    const update = (next: PopoverProps) => {
      if (props.content !== next.content || !body.hasChildNodes()) body.replaceChildren(next.content ?? '')
      props = next
      const hasTitle = Boolean(props.title)
      titleEl.textContent = props.title ?? ''
      titleEl.hidden = !hasTitle
      content.classList.toggle('has-title', hasTitle)
      options.placement = props.placement
      options.maxWidth = props.maxWidth ?? 280
      options.closeOnOutside = props.closeOnOutside
      paintTrigger(trigger, defaultTrigger, props.label)
      content.setAttribute('aria-label', props.ariaLabel ?? props.title ?? props.label ?? tr('component.overlay.label'))
      if (props.open === true) actuallyOpen()
      else if (props.open === false && popup.isOpen()) popup.close()
    }
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposed = true
        popup.dispose()
        trigger.removeEventListener('click', onClick)
        closeButton.onclick = null
        body.replaceChildren()
      }
    }
  }
})

export type ContextMenuItem =
  | { value: string; label: string; icon?: IconName; danger?: boolean; disabled?: boolean; divider?: false }
  | { divider: true }

export interface ContextMenuProps extends OverlayProps {
  items: readonly ContextMenuItem[]
  onSelect?: (value: string) => void
}

export const ContextMenu = defineComponent<ContextMenuProps, PopupEvents & { select: string }, HTMLElement>({
  name: 'ContextMenu',
  create(props, emit) {
    const { trigger, defaultTrigger } = resolveTrigger(props)
    const id = `rdt-menu-${++nextId}`
    const menu = h('div', { id, role: 'menu', tabIndex: -1, class: 'rdt-context-menu' })
    let disposed = false
    const options = {
      placement: props.placement,
      onClose(reason: PopupCloseReason) {
        showState(trigger, id, false)
        if (disposed) return
        if (reason === 'escape') trigger.focus()
        props.onOpenChange?.(false)
        props.onClose?.(reason)
        emit('close', reason)
      }
    }
    const popup = createPopup(trigger, menu, options)
    let pendingPoint: { x: number; y: number } | undefined
    const items = () => Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    const current = () => (menu.getRootNode() as ShadowRoot).activeElement
    function render() {
      menu.replaceChildren(...props.items.map((item) => {
        if (item.divider) return h('div', { role: 'separator', class: 'rdt-context-menu__separator' })
        return h('button', {
          type: 'button', role: 'menuitem', tabIndex: -1, disabled: item.disabled,
          class: item.danger ? 'rdt-context-menu__item is-danger' : 'rdt-context-menu__item',
          dataset: { value: item.value },
          onClick: () => {
            if (item.disabled || !popup.isOpen()) return
            popup.close()
            if (disposed) return
            trigger.focus()
            props.onSelect?.(item.value)
            emit('select', item.value)
          }
        }, [item.icon ? icon(item.icon, 'sm') : null, item.label])
      }))
    }

    function actuallyOpen(point?: { x: number; y: number }, last = false) {
      const wasOpen = popup.isOpen()
      if (!wasOpen) render()
      if (!popup.open(point)) return
      showState(trigger, id, true)
      const enabled = items()
      ;((last ? enabled.at(-1) : enabled[0]) ?? menu).focus()
      if (!wasOpen) {
        props.onOpen?.()
        emit('open', undefined)
      }
    }
    function requestOpen(next: boolean, point?: { x: number; y: number }, last = false) {
      if (next === popup.isOpen() && next) {
        if (point) actuallyOpen(point, last)
        return
      }
      if (props.open !== undefined) {
        pendingPoint = next ? point : undefined
        props.onOpenChange?.(next)
        return
      }
      if (next) {
        actuallyOpen(point, last)
        if (popup.isOpen()) props.onOpenChange?.(true)
      } else popup.close()
    }
    trigger.setAttribute('aria-haspopup', 'menu')
    showState(trigger, id, false)
    const onClick = () => { if (defaultTrigger) requestOpen(!popup.isOpen()) }
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
      requestOpen(true, event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10') ||
        (defaultTrigger && (event.key === 'ArrowDown' || event.key === 'ArrowUp'))) {
        event.preventDefault()
        requestOpen(true, undefined, event.key === 'ArrowUp')
      }
    }
    trigger.addEventListener('click', onClick)
    trigger.addEventListener('contextmenu', onContextMenu)
    trigger.addEventListener('keydown', onKeyDown)
    menu.onkeydown = (event) => {
      if (event.key === 'Tab') {
        popup.close()
        trigger.focus()
        return
      }
      const enabled = items()
      if (!enabled.length) return
      const index = enabled.findIndex((item) => item === current())
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1
        : event.key === 'ArrowDown' ? (index + 1) % enabled.length
          : event.key === 'ArrowUp' ? (index <= 0 ? enabled.length - 1 : index - 1) : -1
      if (next < 0) return
      event.preventDefault()
      enabled[next].focus()
    }
    const update = (next: ContextMenuProps) => {
      const changed = props.items !== next.items
      props = next
      options.placement = props.placement
      paintTrigger(trigger, defaultTrigger, props.label)
      menu.setAttribute('aria-label', props.label ?? tr('component.overlay.menu'))
      if (changed && popup.isOpen()) {
        const value = (current() as HTMLElement | null)?.dataset.value
        render()
        const enabled = items()
        ;(enabled.find((item) => item.dataset.value === value) ?? enabled[0] ?? menu).focus()
      }
      if (props.open === true) {
        actuallyOpen(pendingPoint)
        pendingPoint = undefined
      } else if (props.open === false && popup.isOpen()) popup.close()
    }
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposed = true
        popup.dispose()
        trigger.removeEventListener('click', onClick)
        trigger.removeEventListener('contextmenu', onContextMenu)
        trigger.removeEventListener('keydown', onKeyDown)
        menu.onkeydown = null
        menu.replaceChildren()
      }
    }
  }
})
