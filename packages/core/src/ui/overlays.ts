import { defineComponent } from './component'
import { button, h, icon } from './dom'
import { createPopup, type PopupCloseReason, type PopupPlacement } from './popup'
import type { IconName } from '../types'

type PopupEvents = { open: undefined; close: PopupCloseReason }

interface OverlayProps {
  label: string
  placement?: PopupPlacement
  onOpen?: () => void
  onClose?: (reason: PopupCloseReason) => void
}

let nextId = 0

function showState(trigger: HTMLElement, id: string, open: boolean): void {
  trigger.setAttribute('aria-expanded', String(open))
  if (open) trigger.setAttribute('aria-controls', id)
  else trigger.removeAttribute('aria-controls')
}

export interface TooltipProps extends OverlayProps {
  text: string
  delay?: number
  maxWidth?: number
}

export const Tooltip = defineComponent<TooltipProps, PopupEvents, HTMLButtonElement>({
  name: 'Tooltip',
  create(props, emit) {
    const trigger = button(props.label, { tone: 'ghost' })
    const id = `rdt-tooltip-${++nextId}`
    const content = h('div', { id, role: 'tooltip', class: 'rdt-tooltip' })
    let timer: ReturnType<typeof setTimeout> | undefined
    let focused = false
    let hovering = false
    let overContent = false
    let disposed = false
    const options = {
      placement: props.placement ?? ('top' as PopupPlacement),
      maxWidth: props.maxWidth ?? 260,
      onClose(reason: PopupCloseReason) {
        overContent = false
        trigger.removeAttribute('aria-describedby')
        if (disposed) return
        props.onClose?.(reason)
        emit('close', reason)
      }
    }
    const popup = createPopup(trigger, content, options)

    function cancel() {
      clearTimeout(timer)
      timer = undefined
    }
    function show(wait: number) {
      cancel()
      if (!props.text || popup.isOpen()) return
      const open = () => {
        if (!popup.open()) return
        trigger.setAttribute('aria-describedby', id)
        props.onOpen?.()
        emit('open', undefined)
      }
      if (wait > 0) timer = setTimeout(open, wait)
      else open()
    }
    function hide() {
      cancel()
      if (!focused && !hovering && !overContent) timer = setTimeout(() => popup.close(), 120)
    }
    trigger.onpointerenter = (event) => {
      if (event.pointerType === 'touch') return
      hovering = true
      show(props.delay ?? 300)
    }
    trigger.onpointerleave = () => { hovering = false; hide() }
    trigger.onfocus = () => { focused = true; show(0) }
    trigger.onblur = () => { focused = false; hide() }
    content.onpointerenter = () => { overContent = true; cancel() }
    content.onpointerleave = () => { overContent = false; hide() }
    const update = (next: TooltipProps) => {
      props = next
      trigger.textContent = props.label
      trigger.title = ''
      trigger.setAttribute('aria-label', props.label)
      content.textContent = props.text
      options.placement = props.placement ?? 'top'
      options.maxWidth = props.maxWidth ?? 260
      if (!props.text) {
        cancel()
        popup.close()
      }
    }
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposed = true
        cancel()
        popup.dispose()
        trigger.onpointerenter = trigger.onpointerleave = trigger.onfocus = trigger.onblur = null
        content.onpointerenter = content.onpointerleave = null
      }
    }
  }
})

export interface PopoverProps extends OverlayProps {
  content?: string | Node
  ariaLabel?: string
  closeOnOutside?: boolean
}

export const Popover = defineComponent<PopoverProps, PopupEvents, HTMLButtonElement>({
  name: 'Popover',
  create(props, emit) {
    const trigger = button(props.label)
    const id = `rdt-popover-${++nextId}`
    const content = h('div', { id, role: 'dialog', tabIndex: -1, class: 'rdt-popover' })
    const body = h('div')
    const closeButton = button('', { icon: 'x', tone: 'ghost', ariaLabel: '关闭浮层' })
    content.append(closeButton, body)
    let disposed = false
    const options = {
      placement: props.placement,
      closeOnOutside: props.closeOnOutside,
      onClose(reason: PopupCloseReason) {
        showState(trigger, id, false)
        if (disposed) return
        if (reason === 'escape') trigger.focus()
        props.onClose?.(reason)
        emit('close', reason)
      }
    }
    const popup = createPopup(trigger, content, options)
    trigger.setAttribute('aria-haspopup', 'dialog')
    showState(trigger, id, false)
    trigger.onclick = () => {
      if (popup.isOpen()) popup.close()
      else if (popup.open()) {
        showState(trigger, id, true)
        content.focus()
        props.onOpen?.()
        emit('open', undefined)
      }
    }
    closeButton.onclick = () => { popup.close(); trigger.focus() }
    const update = (next: PopoverProps) => {
      if (props.content !== next.content || !body.hasChildNodes()) body.replaceChildren(next.content ?? '')
      props = next
      options.placement = props.placement
      options.closeOnOutside = props.closeOnOutside
      trigger.textContent = props.label
      trigger.title = props.label
      trigger.setAttribute('aria-label', props.label)
      content.setAttribute('aria-label', props.ariaLabel ?? props.label)
    }
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposed = true
        popup.dispose()
        trigger.onclick = closeButton.onclick = null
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

export const ContextMenu = defineComponent<ContextMenuProps, PopupEvents & { select: string }, HTMLButtonElement>({
  name: 'ContextMenu',
  create(props, emit) {
    const trigger = button(props.label)
    const id = `rdt-menu-${++nextId}`
    const menu = h('div', { id, role: 'menu', tabIndex: -1, class: 'rdt-context-menu' })
    let disposed = false
    const options = {
      placement: props.placement,
      onClose(reason: PopupCloseReason) {
        showState(trigger, id, false)
        if (disposed) return
        if (reason === 'escape') trigger.focus()
        props.onClose?.(reason)
        emit('close', reason)
      }
    }
    const popup = createPopup(trigger, menu, options)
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

    function open(point?: { x: number; y: number }, last = false) {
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
    trigger.setAttribute('aria-haspopup', 'menu')
    showState(trigger, id, false)
    trigger.onclick = () => popup.isOpen() ? popup.close() : open()
    trigger.oncontextmenu = (event) => {
      event.preventDefault()
      open(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined)
    }
    trigger.onkeydown = (event) => {
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10') ||
        event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        open(undefined, event.key === 'ArrowUp')
      }
    }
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
      trigger.textContent = props.label
      trigger.title = props.label
      trigger.setAttribute('aria-label', props.label)
      menu.setAttribute('aria-label', props.label)
      if (changed && popup.isOpen()) {
        const value = (current() as HTMLElement | null)?.dataset.value
        render()
        const enabled = items()
        ;(enabled.find((item) => item.dataset.value === value) ?? enabled[0] ?? menu).focus()
      }
    }
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposed = true
        popup.dispose()
        trigger.onclick = trigger.oncontextmenu = trigger.onkeydown = menu.onkeydown = null
        menu.replaceChildren()
      }
    }
  }
})
