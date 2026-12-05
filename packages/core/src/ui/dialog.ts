import { defineComponent } from './component'
import { button, deepActiveElement, h, paintButton } from './dom'
import { resolveTrigger } from './overlays'
import { watchLayout, type LayoutWatch } from './layout-watch'
import { closeDialogPopups } from './popup'
import { pageOverlayRoot } from './page-layer'
import { tr } from '../i18n/active'

export type DialogResult = 'confirm' | 'cancel'

export interface DialogProps {
  label?: string
  title: string
  content?: Node | string
  trigger?: Node
  open?: boolean
  onOpenChange?: (open: boolean) => void
  confirmLabel?: string
  cancelLabel?: string
  confirmTone?: 'primary' | 'danger'
  confirmDisabled?: boolean
  hideCancel?: boolean
  closeOnBackdrop?: boolean
  /** `page` locks the host page without `showModal()` so window chrome stays usable; `panel` scopes the backdrop to the panel content area. */
  modal?: 'page' | 'panel'
  /**
   * 是否显示遮罩，默认 true。与 `modal`、`closeOnBackdrop` 独立。
   * 无遮罩时不可点遮罩关闭；若仍是模态，焦点仍锁在对话框内。
   */
  mask?: boolean
  onConfirm?: () => void | Promise<void>
  onClose?: (result: DialogResult) => void
}

let nextId = 0

export const Dialog = defineComponent<DialogProps, { close: DialogResult }>({
  name: 'Dialog',
  create(props, emit) {
    const { trigger, defaultTrigger } = resolveTrigger(props)
    trigger.setAttribute('aria-haspopup', 'dialog')
    const title = h('h3', { id: `rdt-dialog-title-${++nextId}` })
    const titlebar = h('div', { class: 'rdt-dialog__titlebar', title: tr('component.dialog.dragHint') }, [title])
    const body = h('div')
    // 取消与确定走同一条文字按钮绘制路径（里程碑 4 需求 1）：不再以空文案创建，避免残留 icon-only
    const cancel = button(tr('common.cancel'))
    const confirm = button('', { tone: 'primary' })
    const error = h('p', { class: 'rdt-dialog__error', role: 'alert' })
    error.hidden = true
    const dialog = h('dialog', { class: 'rdt-dialog', 'aria-labelledby': title.id }, [
      h('div', { class: 'rdt-dialog__body' }, [titlebar, body, error, h('footer', { class: 'rdt-dialog__footer' }, [cancel, confirm])])
    ])
    // Keep an already-mounted custom trigger where it is; only wrap unmounted / default triggers.
    const keepTriggerInPlace = Boolean(!defaultTrigger && trigger.isConnected)
    const el = h('span', { class: 'rdt-dialog-trigger' }, keepTriggerInPlace ? [dialog] : [trigger, dialog])
    let backdrop: HTMLElement | undefined
    let escapeRoot: HTMLElement | undefined
    let backdropDown = false
    let watch: LayoutWatch | undefined
    /** 打开前的深层焦点元素（命令面板等程序化唤起路径的焦点恢复目标） */
    let preOpenActive: HTMLElement | null = null
    let submitting = false
    let dragOffset: { x: number; y: number } | null = null
    const inerted: HTMLElement[] = []
    let trapTargets: Array<Document | ShadowRoot> = []

    function maskEnabled(): boolean {
      return props.mask !== false
    }

    function canCloseOnBackdrop(): boolean {
      return maskEnabled() && props.closeOnBackdrop !== false && !submitting
    }

    function resetDialogPos(): void {
      dragOffset = null
      dialog.classList.remove('is-dragging')
      dialog.style.left = ''
      dialog.style.top = ''
      dialog.style.right = ''
      dialog.style.bottom = ''
      dialog.style.margin = ''
      dialog.style.position = ''
      dialog.style.transform = ''
    }

    function setConfirmError(reason?: unknown) {
      let text = ''
      if (reason !== undefined && reason !== null) {
        if (reason instanceof Error) text = reason.message.trim()
        else if (typeof reason === 'string') text = reason.trim()
        if (!text) text = tr('common.actionFailed')
      }
      error.textContent = text
      error.hidden = !text
    }

    function resetSubmitState() {
      submitting = false
      setConfirmError()
      paintConfirm(false)
    }

    function paintConfirm(loading = false) {
      const tone = props.confirmTone === 'danger' ? 'danger' : 'primary'
      paintButton(confirm, props.confirmLabel ?? tr('common.confirm'), {
        tone,
        loading,
        disabled: loading || Boolean(props.confirmDisabled)
      })
      confirm.title = props.confirmLabel ?? tr('common.confirm')
      confirm.classList.add('rdt-dialog__action')
      paintCancel()
    }

    function paintCancel() {
      // 提交中取消呈禁用态（设计规范 §2.9 页脚按钮口径第 7 条）
      paintButton(cancel, props.cancelLabel ?? tr('common.cancel'), { disabled: submitting })
      cancel.classList.add('rdt-dialog__action')
      cancel.hidden = Boolean(props.hideCancel)
    }

    function layerHost(): HTMLElement {
      return (el.closest('.rdt-panel') ?? el.closest('.rdt-root') ?? el) as HTMLElement
    }

    function pageLayerHost(): HTMLElement {
      const root = (el.closest('.rdt-root') ?? (trigger as Element).closest?.('.rdt-root')) as HTMLElement | null
      if (root) return root
      return pageOverlayRoot(el.ownerDocument ?? document)
    }

    function ownerDoc(): Document {
      return el.ownerDocument ?? document
    }

    function findPanel(): HTMLElement | null {
      const direct = (dialog.closest('.rdt-panel')
        ?? el.closest('.rdt-panel')
        ?? (trigger as Element).closest?.('.rdt-panel')) as HTMLElement | null
      if (direct) return direct
      const visit = (root: Document | ShadowRoot): HTMLElement | null => {
        const found = root.querySelector('.rdt-panel')
        if (found instanceof HTMLElement) return found
        for (const node of root.querySelectorAll('*')) {
          if (node.shadowRoot) {
            const inner = visit(node.shadowRoot)
            if (inner) return inner
          }
        }
        return null
      }
      return visit(ownerDoc())
    }

    function findPanelHeader(): HTMLElement | null {
      return findPanel()?.querySelector('.rdt-panel__header') ?? null
    }

    function isPanelChrome(node: EventTarget | null): boolean {
      const target = node instanceof Element ? node : (node as Node | null)?.parentElement
      if (!target) return false
      return Boolean(target.closest('.rdt-panel__header') || target.closest('.rdt-window-controls'))
    }

    function isPanelChromeEvent(event: Event): boolean {
      return event.composedPath().some((item) => isPanelChrome(item))
    }

    function clearPageInert(): void {
      for (const node of inerted) node.removeAttribute('inert')
      inerted.length = 0
    }

    function markInert(node: Element | null): void {
      if (!(node instanceof HTMLElement) || node.hasAttribute('inert')) return
      if (node === dialog || node === backdrop) return
      node.setAttribute('inert', '')
      inerted.push(node)
    }

    function setPageInert(on: boolean): void {
      clearPageInert()
      if (!on) return
      const panel = findPanel()
      const header = findPanelHeader()
      const layer = pageLayerHost()
      for (const child of [...layer.children]) {
        if (child === dialog || child === backdrop) continue
        if (panel && child === panel) {
          for (const part of [...panel.children]) {
            if (part !== header && part !== dialog && part !== backdrop) markInert(part)
          }
          continue
        }
        markInert(child)
      }
      const rootNode = layer.getRootNode()
      const host = rootNode instanceof ShadowRoot ? rootNode.host : null
      const body = ownerDoc().body
      if (body) {
        for (const child of [...body.children]) {
          if (host && (child === host || child.contains(host))) continue
          if (child === dialog || child === backdrop || child.contains(dialog)) continue
          markInert(child)
        }
      }
      if (host?.parentElement) {
        for (const child of [...host.parentElement.children]) {
          if (child !== host) markInert(child)
        }
      }
    }

    function openNonModal(): void {
      try {
        if (typeof dialog.show === 'function') dialog.show()
        else dialog.open = true
      } catch {
        dialog.open = true
      }
    }

    function syncPageBackdropCutout(): void {
      if (!backdrop || !backdrop.classList.contains('is-page')) return
      const panel = findPanel()
      const header = findPanelHeader()
      const panelOpen = Boolean(panel?.isConnected && panel.classList.contains('is-open'))
      if (!panelOpen || !header) {
        backdrop.style.clipPath = ''
        return
      }
      const rect = header.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) {
        backdrop.style.clipPath = ''
        return
      }
      const origin = backdrop.getBoundingClientRect()
      const left = rect.left - origin.left
      const top = rect.top - origin.top
      const right = rect.right - origin.left
      const bottom = rect.bottom - origin.top
      const w = origin.width
      const h = origin.height
      backdrop.style.clipPath = `polygon(evenodd, 0 0, ${w}px 0, ${w}px ${h}px, 0 ${h}px, 0 0, ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px, ${left}px ${top}px)`
    }

    function focusables(): HTMLElement[] {
      return [...dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )].filter((item) => !item.hidden && !('disabled' in item && (item as HTMLButtonElement).disabled) && item.tabIndex >= 0)
    }

    function onPageFocusIn(event: FocusEvent) {
      if (!dialog.open || props.modal === 'panel') return
      const path = event.composedPath()
      if (path.includes(dialog)) return
      if (isPanelChromeEvent(event)) return
      if (path.some((item) => item instanceof Element && (item.closest?.('.rdt-popup') || item.classList.contains('rdt-popup')))) return
      const target = event.target
      if (target instanceof Node && dialog.contains(target)) return
      ;(focusables()[0] ?? dialog).focus({ preventScroll: true })
    }

    function onPageKeydown(event: KeyboardEvent) {
      if (!dialog.open || props.modal === 'panel') return
      if (event.key === 'Escape') {
        if (dialog.querySelector('[role="listbox"], .rdt-popup')) return
        event.preventDefault()
        event.stopPropagation()
        if (!submitting) finish('cancel')
        return
      }
      if (event.key !== 'Tab') return
      const list = focusables()
      if (!list.length) {
        event.preventDefault()
        return
      }
      const first = list[0]
      const last = list[list.length - 1]
      const active = (event.target instanceof Element ? event.target : null)
        ?? ((ownerDoc().activeElement instanceof Element ? ownerDoc().activeElement : null))
      const inDialog = active ? dialog.contains(active) : false
      if (event.shiftKey && (active === first || !inDialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !inDialog)) {
        event.preventDefault()
        first.focus()
      }
    }

    function bindPageTrap() {
      const roots: Array<Document | ShadowRoot> = [ownerDoc()]
      const node = dialog.getRootNode()
      if (node instanceof ShadowRoot) roots.push(node)
      trapTargets = roots
      for (const root of roots) {
        root.addEventListener('keydown', onPageKeydown as EventListener, true)
        root.addEventListener('focusin', onPageFocusIn as EventListener, true)
      }
      setPageInert(true)
    }

    function unbindPageTrap() {
      for (const root of trapTargets) {
        root.removeEventListener('keydown', onPageKeydown as EventListener, true)
        root.removeEventListener('focusin', onPageFocusIn as EventListener, true)
      }
      trapTargets = []
      clearPageInert()
    }

    function showDialog() {
      dialog.classList.toggle('is-unmasked', !maskEnabled())
      dialog.setAttribute('aria-modal', 'true')
      resetDialogPos()
      if (props.modal === 'panel') {
        const layer = layerHost()
        if (maskEnabled()) {
          backdrop = h('div', { class: 'rdt-dialog-backdrop' })
          backdrop.addEventListener('click', onBackdropClick)
          layer.append(backdrop)
        }
        dialog.classList.add('is-local')
        layer.append(dialog)
        escapeRoot = layer
        escapeRoot.addEventListener('keydown', onPanelEscape, true)
        openNonModal()
      } else {
        const layer = pageLayerHost()
        if (maskEnabled()) {
          backdrop = h('div', { class: 'rdt-dialog-backdrop is-page' })
          backdrop.addEventListener('click', onBackdropClick)
          layer.append(backdrop)
        }
        dialog.classList.add('is-page')
        layer.append(dialog)
        openNonModal()
        bindPageTrap()
        syncPageBackdropCutout()
        const panel = findPanel()
        panel?.addEventListener('transitionend', syncPageBackdropCutout)
        const win = ownerDoc().defaultView
        win?.requestAnimationFrame(() => {
          win.requestAnimationFrame(() => {
            if (dialog.open) syncPageBackdropCutout()
          })
        })
      }
    }

    function hideDialog() {
      resetDialogPos()
      dialog.classList.remove('is-unmasked')
      dialog.removeAttribute('aria-modal')
      if (typeof dialog.close === 'function') {
        try { dialog.close() } catch { dialog.open = false }
      } else dialog.open = false
      if (backdrop) {
        backdrop.removeEventListener('click', onBackdropClick)
        backdrop.style.clipPath = ''
        backdrop.remove()
        backdrop = undefined
      }
      if (escapeRoot) {
        escapeRoot.removeEventListener('keydown', onPanelEscape, true)
        escapeRoot = undefined
      }
      unbindPageTrap()
      findPanel()?.removeEventListener('transitionend', syncPageBackdropCutout)
      dialog.classList.remove('is-local', 'is-page')
      if (dialog.parentElement !== el) el.append(dialog)
    }

    function onBackdropClick() {
      if (canCloseOnBackdrop()) finish('cancel')
    }

    function onPanelEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (!submitting) finish('cancel')
    }

    const finish = (result: DialogResult, notify = true, restoreFocus = true) => {
      if (!dialog.open) return
      if (submitting && result === 'cancel' && notify) return
      watch?.stop()
      watch = undefined
      hideDialog()
      resetSubmitState()
      closeDialogPopups(dialog)
      if (restoreFocus) {
        // 优先恢复打开前的真实焦点（穿越 Shadow DOM）：命令面板等程序化唤起没有先点触发器，
        // 回到触发器会跳焦点。body / 已脱节 / 对话框内部元素都视为无效，回退触发器（沿用现行行为）。
        const pre = preOpenActive
        const validPre = pre && pre !== ownerDoc().body && pre.isConnected && !dialog.contains(pre) ? pre : null
        ;(validPre ?? trigger).focus()
      }
      preOpenActive = null
      if (notify) {
        props.onOpenChange?.(false)
        props.onClose?.(result)
        emit('close', result)
      }
    }

    function openDialog() {
      if (dialog.open || !el.isConnected) return
      preOpenActive = deepActiveElement(ownerDoc())
      resetSubmitState()
      showDialog()
      ;(props.hideCancel ? confirm : cancel).focus()
      watch?.stop()
      watch = watchLayout([trigger, el, dialog, findPanel()], checkAnchor)
    }

    const checkAnchor = () => {
      if (!dialog.open) return
      // 页面级对话框锚在页面上：缩小不进胶囊，关面板也不关掉。
      if (props.modal !== 'panel') {
        syncPageBackdropCutout()
        return
      }
      const panel = dialog.closest('.rdt-panel') ?? el.closest('.rdt-panel')
      if (panel) {
        if (!panel.isConnected || !panel.classList.contains('is-open')) {
          finish('cancel', true, false)
        }
        return
      }
      if (!el.isConnected || !trigger.isConnected) finish('cancel', true, false)
    }

    function requestOpen() {
      if (dialog.open || !el.isConnected) return
      if (props.open !== undefined) {
        props.onOpenChange?.(true)
        return
      }
      openDialog()
      if (dialog.open) props.onOpenChange?.(true)
    }

    async function submit() {
      if (props.confirmDisabled || submitting) return
      setConfirmError()
      const run = props.onConfirm
      if (run) {
        const result = run()
        if (result && typeof result.then === 'function') {
          submitting = true
          paintConfirm(true)
          try {
            await result
          } catch (reason) {
            submitting = false
            paintConfirm(false)
            setConfirmError(reason)
            return
          }
          submitting = false
          paintConfirm(false)
        }
      }
      finish('confirm')
    }

    function headerOffset(box: DOMRect): number {
      const header = layerHost().querySelector('.rdt-panel__header')
      if (!(header instanceof HTMLElement)) return 0
      return Math.max(0, header.getBoundingClientRect().bottom - box.top)
    }

    const onTitleDown = (event: PointerEvent) => {
      if (event.button !== 0 || submitting) return
      if ((event.target as Element | null)?.closest('button')) return
      event.preventDefault()
      const rect = dialog.getBoundingClientRect()
      dialog.classList.add('is-dragging')
      dialog.style.margin = '0'
      dialog.style.transform = 'none'
      dialog.style.right = 'auto'
      dialog.style.bottom = 'auto'
      if (props.modal === 'panel') {
        const box = layerHost().getBoundingClientRect()
        dialog.style.position = 'absolute'
        dialog.style.left = `${rect.left - box.left}px`
        dialog.style.top = `${rect.top - box.top}px`
      } else {
        dialog.style.position = 'fixed'
        dialog.style.left = `${rect.left}px`
        dialog.style.top = `${rect.top}px`
      }
      dragOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      titlebar.setPointerCapture(event.pointerId)
    }
    const onTitleMove = (event: PointerEvent) => {
      if (!dragOffset) return
      const width = dialog.offsetWidth
      const height = dialog.offsetHeight
      if (props.modal === 'panel') {
        const box = layerHost().getBoundingClientRect()
        const minX = 8
        const minY = headerOffset(box)
        const maxX = Math.max(minX, box.width - width - 8)
        const maxY = Math.max(minY, box.height - height - 8)
        const x = Math.max(minX, Math.min(maxX, event.clientX - dragOffset.x - box.left))
        const y = Math.max(minY, Math.min(maxY, event.clientY - dragOffset.y - box.top))
        dialog.style.left = `${x}px`
        dialog.style.top = `${y}px`
        return
      }
      const maxX = Math.max(8, window.innerWidth - Math.min(width, window.innerWidth - 8))
      const maxY = Math.max(8, window.innerHeight - Math.min(height, window.innerHeight - 8))
      const x = Math.max(8, Math.min(maxX, event.clientX - dragOffset.x))
      const y = Math.max(8, Math.min(maxY, event.clientY - dragOffset.y))
      dialog.style.left = `${x}px`
      dialog.style.top = `${y}px`
    }
    const onTitleUp = (event: PointerEvent) => {
      if (titlebar.hasPointerCapture(event.pointerId)) titlebar.releasePointerCapture(event.pointerId)
      dragOffset = null
    }
    titlebar.addEventListener('pointerdown', onTitleDown)
    titlebar.addEventListener('pointermove', onTitleMove)
    titlebar.addEventListener('pointerup', onTitleUp)
    titlebar.addEventListener('pointercancel', onTitleUp)

    trigger.addEventListener('click', requestOpen)
    dialog.oncancel = (event) => { event.preventDefault(); finish('cancel') }
    dialog.onpointerdown = (event) => { backdropDown = event.target === dialog }
    dialog.onclick = (event) => {
      if (backdropDown && event.target === dialog && canCloseOnBackdrop()) finish('cancel')
      backdropDown = false
    }
    cancel.onclick = () => finish('cancel')
    confirm.onclick = () => { void submit() }
    const update = (next: DialogProps) => {
      if (next.content !== props.content || !body.hasChildNodes()) body.replaceChildren(next.content ?? '')
      props = next
      if (defaultTrigger) {
        trigger.textContent = trigger.title = props.label ?? ''
        if (props.label) trigger.setAttribute('aria-label', props.label)
      }
      title.textContent = props.title
      paintConfirm(submitting)
      if (props.open === true) openDialog()
      else if (props.open === false && dialog.open) finish('cancel', true, true)
    }
    update(props)
    return { el, update, dispose: () => {
      finish('cancel', false, false)
      trigger.removeEventListener('click', requestOpen)
      titlebar.removeEventListener('pointerdown', onTitleDown)
      titlebar.removeEventListener('pointermove', onTitleMove)
      titlebar.removeEventListener('pointerup', onTitleUp)
      titlebar.removeEventListener('pointercancel', onTitleUp)
      cancel.onclick = confirm.onclick = dialog.onclick = dialog.oncancel = dialog.onpointerdown = null
    } }
  }
})
