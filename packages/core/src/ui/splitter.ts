import { defineComponent } from './component'
import { h } from './dom'
import { createLayoutSlot } from './layout'
import { tr } from '../i18n/active'

export interface SplitterProps {
  first?: Node | string
  second?: Node | string
  direction?: 'horizontal' | 'vertical'
  /** Optional height in pixels, particularly useful for stacked panes. */
  height?: number
  size?: number
  defaultSize?: number
  minSize?: number
  maxSize?: number
  ariaLabel?: string
  onResize?: (size: number) => void
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const finite = (n: number | undefined, fallback: number) => n !== undefined && Number.isFinite(n) ? n : fallback
let nextId = 0

export const Splitter = defineComponent<SplitterProps, { resize: number }>({
  name: 'Splitter',
  create(props, emit) {
    const first = h('div', { class: 'rdt-splitter__pane', id: `rdt-split-${++nextId}` })
    const second = h('div', { class: 'rdt-splitter__pane' })
    const handle = h('div', { class: 'rdt-splitter__handle', role: 'separator', tabIndex: 0, 'aria-controls': first.id })
    const el = h('div', { class: 'rdt-splitter' }, [first, handle, second])
    const setFirst = createLayoutSlot(first)
    const setSecond = createLayoutSlot(second)
    let local = finite(props.defaultSize, 50)
    let current = local
    let min = 10
    let max = 90
    let vertical = false
    let stopDrag: (() => void) | undefined

    const paint = () => {
      current = clamp(finite(props.size, local), min, max)
      el.style.setProperty('--rdt-split-first', `${current}fr`)
      el.style.setProperty('--rdt-split-second', `${100 - current}fr`)
      handle.setAttribute('aria-valuenow', String(current))
      handle.setAttribute('aria-valuetext', `${current}%`)
    }
    const resize = (size: number) => {
      const next = clamp(Math.round(size), min, max)
      if (next === current) return
      if (props.size === undefined) {
        local = next
        paint()
      }
      props.onResize?.(next)
      emit('resize', next)
    }

    handle.ondblclick = (event) => {
      event.preventDefault()
      resize(finite(props.defaultSize, 50))
    }
    handle.onkeydown = (event) => {
      const previous = vertical ? 'ArrowUp' : 'ArrowLeft'
      const next = vertical ? 'ArrowDown' : 'ArrowRight'
      if (![previous, next, 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const step = event.shiftKey ? 10 : 2
      resize(event.key === 'Home' ? min : event.key === 'End' ? max : current + (event.key === previous ? -step : step))
    }
    handle.onpointerdown = (event) => {
      const win = el.ownerDocument.defaultView
      if (!win || event.button !== 0 || stopDrag) return
      const span = (vertical ? el.clientHeight - handle.offsetHeight : el.clientWidth - handle.offsetWidth)
      if (span <= 0) return
      event.preventDefault()
      handle.focus()
      const pointer = event.pointerId
      const coordinate = (e: PointerEvent) => vertical ? e.clientY : e.clientX
      const start = coordinate(event)
      const initial = current
      const move = (e: PointerEvent) => {
        if (e.pointerId === pointer) resize(initial + (coordinate(e) - start) * 100 / span)
      }
      const end = (e: PointerEvent) => { if (e.pointerId === pointer) stopDrag?.() }
      const cleanup = () => {
        win.removeEventListener('pointermove', move)
        win.removeEventListener('pointerup', end)
        win.removeEventListener('pointercancel', end)
        win.removeEventListener('blur', cleanup)
        handle.removeEventListener('lostpointercapture', end)
        stopDrag = undefined
        if (handle.hasPointerCapture?.(pointer)) handle.releasePointerCapture(pointer)
        el.classList.remove('is-dragging')
      }
      stopDrag = cleanup
      el.classList.add('is-dragging')
      win.addEventListener('pointermove', move)
      win.addEventListener('pointerup', end)
      win.addEventListener('pointercancel', end)
      win.addEventListener('blur', cleanup)
      handle.addEventListener('lostpointercapture', end)
      try {
        handle.setPointerCapture?.(pointer)
      } catch {
        // Window listeners still track the drag if pointer capture is unavailable.
      }
    }

    const update = (next: SplitterProps) => {
      props = next
      const nextVertical = props.direction === 'vertical'
      if (vertical !== nextVertical) stopDrag?.()
      vertical = nextVertical
      min = clamp(finite(props.minSize, 10), 0, 100)
      max = clamp(finite(props.maxSize, 90), min, 100)
      el.classList.toggle('is-vertical', vertical)
      el.style.height = props.height === undefined ? '' : `${Math.max(0, finite(props.height, 0))}px`
      handle.setAttribute('aria-orientation', vertical ? 'horizontal' : 'vertical')
      handle.setAttribute('aria-label', props.ariaLabel ?? tr('component.splitter.resize'))
      handle.setAttribute('aria-valuemin', String(min))
      handle.setAttribute('aria-valuemax', String(max))
      setFirst(props.first)
      setSecond(props.second)
      paint()
    }
    update(props)
    return {
      el,
      update,
      dispose() {
        stopDrag?.()
        handle.onkeydown = handle.onpointerdown = handle.ondblclick = null
      }
    }
  }
})
