import { watchLayout, type LayoutWatch } from './layout-watch'
import { pageOverlayRoot } from './page-layer'

export type PopupPlacement = 'top' | 'bottom' | 'left' | 'right' | 'auto'
export type PopupCloseReason = 'outside' | 'escape' | 'anchor-hidden' | 'program'


export interface PopupOptions {
  placement?: PopupPlacement
  offset?: number
  maxWidth?: number
  matchAnchorWidth?: boolean
  closeOnOutside?: boolean
  /** 锚点是点位弹出的大容器（如整个表格）时，锚点内弹层外的按下也算外部 */
  closeOnAnchorPress?: boolean
  closeOnEscape?: boolean
  onClose?: (reason: PopupCloseReason) => void
}

export interface PopupHandle {
  open(point?: PopupPoint): boolean
  isOpen(): boolean
  close(): void
  dispose(): void
}

export interface PopupPoint {
  x: number
  y: number
}

interface StackEntry {
  anchor: HTMLElement
  content: HTMLElement
  dialog: HTMLDialogElement | null
  options: PopupOptions
  close(reason: PopupCloseReason): void
}

const stacks = new WeakMap<Document, { entries: StackEntry[]; stop(): void }>()

export function closeDialogPopups(dialog: HTMLDialogElement): void {
  const entries = stacks.get(dialog.ownerDocument)?.entries ?? []
  for (const entry of [...entries].reverse()) {
    if (entry.dialog === dialog) entry.close('anchor-hidden')
  }
}

function push(doc: Document, entry: StackEntry): () => void {
  let stack = stacks.get(doc)
  if (!stack) {
    const entries: StackEntry[] = []
    const active = (path: EventTarget[]) => {
      const dialog = path.find((target) => target instanceof HTMLDialogElement && target.open)
      for (let i = entries.length - 1; i >= 0; i--) {
        if (entries[i].dialog === (dialog ?? null)) return entries[i]
      }
      return undefined
    }
    const onPointer = (event: PointerEvent) => {
      const path = event.composedPath()
      const top = active(path)
      if (!top || top.options.closeOnOutside === false) return
      if (path.includes(top.content) || (path.includes(top.anchor) && !top.options.closeOnAnchorPress)) return
      // Title-bar drag starts with pointerdown on `.rdt-panel__header`, which is
      // neither the anchor nor the popup. Treat it as chrome, not an outside click,
      // so the popup can follow `rdt-panel-move` and stay open after release.
      if (isPanelHeaderPointer(path)) return
      top.close('outside')
    }

    function isPanelHeaderPointer(path: EventTarget[]): boolean {
      return path.some((node) => node instanceof Element && Boolean(node.closest('.rdt-panel__header')))
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== 'Escape') return
      const top = active(event.composedPath())
      if (!top) return
      if (top.options.closeOnEscape === false && !top.dialog) return
      event.preventDefault()
      if (!event.repeat && top.options.closeOnEscape !== false) top.close('escape')
    }
    doc.addEventListener('pointerdown', onPointer, true)
    doc.addEventListener('keydown', onKey)
    stack = {
      entries,
      stop() {
        doc.removeEventListener('pointerdown', onPointer, true)
        doc.removeEventListener('keydown', onKey)
        stacks.delete(doc)
      }
    }
    stacks.set(doc, stack)
  }
  const current = stack
  current.entries.push(entry)
  return () => {
    const index = current.entries.indexOf(entry)
    if (index !== -1) current.entries.splice(index, 1)
    if (!current.entries.length) current.stop()
  }
}

const gap = 8
const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const

function position(rect: DOMRect, content: HTMLElement, options: PopupOptions, viewport: number[]): void {
  const [leftEdge, topEdge, viewportWidth, viewportHeight] = viewport
  const x = leftEdge + gap
  const y = topEdge + gap
  const width = Math.max(0, viewportWidth - 2 * gap)
  const height = Math.max(0, viewportHeight - 2 * gap)
  const offset = options.offset ?? 4
  const room = {
    top: rect.top - y - offset,
    bottom: y + height - rect.bottom - offset,
    left: rect.left - x - offset,
    right: x + width - rect.right - offset
  }
  const maxWidth = Math.min(width, options.maxWidth ?? width)
  const preferred = options.placement === 'auto'
    ? (Object.keys(room) as Array<keyof typeof room>).reduce((a, b) => room[a] >= room[b] ? a : b)
    : options.placement ?? 'bottom'
  const isHorizontalPreferred = preferred === 'left' || preferred === 'right'
  // Allow wrappable cards (e.g. Popover) to wrap inside available horizontal room when enough readable width exists.
  const measureMaxWidth = isHorizontalPreferred && room[preferred] >= 160
    ? Math.min(maxWidth, room[preferred])
    : maxWidth
  content.style.maxWidth = `${measureMaxWidth}px`
  content.style.minWidth = options.matchAnchorWidth ? `${Math.min(maxWidth, rect.width)}px` : ''
  const naturalHeight = Math.max(content.offsetHeight, content.scrollHeight + content.offsetHeight - content.clientHeight)
  const fits = preferred === 'top' || preferred === 'bottom' ? naturalHeight : content.offsetWidth
  const side = room[preferred] < fits && room[opposite[preferred]] > room[preferred]
    ? opposite[preferred] : preferred
  if (side === 'left' || side === 'right') {
    content.style.maxWidth = `${Math.max(0, Math.min(maxWidth, room[side]))}px`
  } else {
    content.style.maxWidth = `${maxWidth}px`
  }
  content.style.maxHeight = `${side === 'top' || side === 'bottom' ? Math.max(0, Math.min(height, room[side])) : height}px`
  const popupWidth = content.offsetWidth
  const popupHeight = content.offsetHeight
  const top = side === 'top' ? rect.top - popupHeight - offset
    : side === 'bottom' ? rect.bottom + offset : rect.top
  const left = side === 'left' ? rect.left - popupWidth - offset
    : side === 'right' ? rect.right + offset : rect.left
  content.style.top = `${Math.max(y, Math.min(top, y + height - popupHeight))}px`
  content.style.left = `${Math.max(x, Math.min(left, x + width - popupWidth))}px`
  content.dataset.placement = side
}

/** Floating content stays in the same DevTools ShadowRoot and theme as its trigger. */
export function createPopup(anchor: HTMLElement, content: HTMLElement, options: PopupOptions = {}): PopupHandle {
  const doc = anchor.ownerDocument
  const win = doc.defaultView
  let detach: (() => void) | undefined
  let watch: LayoutWatch | undefined
  let disposed = false
  let lastGeometry: Array<number | string | undefined> | undefined
  let point: PopupPoint | undefined

  const visible = () => {
    const panel = anchor.closest('.rdt-panel')
    const view = anchor.closest('.rdt-plugin-view')
    const dialog = anchor.closest('dialog')
    return anchor.isConnected && anchor.getClientRects().length > 0 &&
      (!dialog || dialog.open) &&
      (!panel || panel.classList.contains('is-open')) &&
      (!view || view.classList.contains('is-active'))
  }

  const close = (reason: PopupCloseReason) => {
    if (!detach) return
    detach()
    detach = undefined
    watch?.stop()
    watch = undefined
    lastGeometry = undefined
    point = undefined
    content.remove()
    options.onClose?.(reason)
  }

  const track = () => {
    if (!win || !detach) return
    if (!visible()) {
      close('anchor-hidden')
      return
    }
    const rect = point ? new DOMRect(point.x, point.y, 0, 0) : anchor.getBoundingClientRect()
    const viewport = [
      win.visualViewport?.offsetLeft ?? 0, win.visualViewport?.offsetTop ?? 0,
      win.visualViewport?.width ?? win.innerWidth, win.visualViewport?.height ?? win.innerHeight
    ]
    const geometry = [
      rect.top, rect.left, rect.width, rect.height, ...viewport, options.placement, options.maxWidth,
      content.offsetWidth, content.scrollHeight
    ]
    if (!lastGeometry || geometry.some((value, i) => value !== lastGeometry?.[i])) {
      position(rect, content, options, viewport)
      geometry[geometry.length - 2] = content.offsetWidth
      geometry[geometry.length - 1] = content.scrollHeight
      lastGeometry = geometry
    }
  }

  return {
    open(at) {
      if (detach) {
        point = at
        return true
      }
      if (!win || disposed || !visible()) return false
      const root = anchor.getRootNode()
      const parent = anchor.closest('.rdt-root')
      const dialog = anchor.closest<HTMLDialogElement>('dialog.rdt-dialog[open]')
      const shadowRoot = root instanceof ShadowRoot ? root : null
      const fallback = parent
        ?? (shadowRoot?.querySelector('.rdt-root') as HTMLElement | null)
        ?? shadowRoot
        ?? pageOverlayRoot(doc)
      const mountTo = dialog ?? fallback
      if (!mountTo) return false
      content.classList.add('rdt-popup')
      point = at
      mountTo.appendChild(content)
      detach = push(doc, { anchor, content, dialog, options, close })
      const panel = anchor.closest('.rdt-panel')
      watch = watchLayout([anchor, content, parent, panel], track)
      track()
      return Boolean(detach)
    },
    isOpen: () => Boolean(detach),
    close: () => close('program'),
    dispose() {
      disposed = true
      close('program')
    }
  }
}
