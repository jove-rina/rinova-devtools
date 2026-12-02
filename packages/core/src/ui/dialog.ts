import { defineComponent } from './component'
import { button, h, paintButton } from './dom'
import { resolveTrigger } from './overlays'
import { watchLayout, type LayoutWatch } from './layout-watch'
import { closeDialogPopups } from './popup'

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
  /** `page` uses `showModal()` and locks the host page; `panel` scopes the backdrop to the DevTools panel. */
  modal?: 'page' | 'panel'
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
    const body = h('div')
    const cancel = button('')
    const confirm = button('', { tone: 'primary' })
    const error = h('p', { class: 'rdt-dialog__error', role: 'alert' })
    error.hidden = true
    const dialog = h('dialog', { class: 'rdt-dialog', 'aria-labelledby': title.id }, [
      h('div', { class: 'rdt-dialog__body' }, [title, body, error, h('footer', null, [cancel, confirm])])
    ])
    // Keep an already-mounted custom trigger where it is; only wrap unmounted / default triggers.
    const keepTriggerInPlace = Boolean(!defaultTrigger && trigger.isConnected)
    const el = h('span', { class: 'rdt-dialog-trigger' }, keepTriggerInPlace ? [dialog] : [trigger, dialog])
    let backdrop: HTMLElement | undefined
    let escapeRoot: HTMLElement | undefined
    let backdropDown = false
    let watch: LayoutWatch | undefined
    let submitting = false

    function setConfirmError(reason?: unknown) {
      let text = ''
      if (reason !== undefined && reason !== null) {
        if (reason instanceof Error) text = reason.message.trim()
        else if (typeof reason === 'string') text = reason.trim()
        if (!text) text = '操作失败，请重试'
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
      paintButton(confirm, props.confirmLabel ?? '确定', {
        tone,
        loading,
        disabled: loading || Boolean(props.confirmDisabled)
      })
      confirm.title = props.confirmLabel ?? '确定'
    }

    function layerHost(): HTMLElement {
      return (el.closest('.rdt-panel') ?? el.closest('.rdt-root') ?? el) as HTMLElement
    }

    function showDialog() {
      if (props.modal === 'panel') {
        const layer = layerHost()
        backdrop = h('div', { class: 'rdt-dialog-backdrop' })
        backdrop.addEventListener('click', onBackdropClick)
        dialog.classList.add('is-local')
        layer.append(backdrop, dialog)
        escapeRoot = layer
        escapeRoot.addEventListener('keydown', onPanelEscape, true)
        if (typeof dialog.show === 'function') dialog.show()
        else dialog.open = true
      } else if (typeof dialog.showModal === 'function') {
        dialog.showModal()
      } else dialog.open = true
    }

    function hideDialog() {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.open = false
      if (backdrop) {
        backdrop.removeEventListener('click', onBackdropClick)
        backdrop.remove()
        backdrop = undefined
      }
      if (escapeRoot) {
        escapeRoot.removeEventListener('keydown', onPanelEscape, true)
        escapeRoot = undefined
      }
      dialog.classList.remove('is-local')
      if (dialog.parentElement !== el) el.append(dialog)
    }

    function onBackdropClick() {
      if (props.closeOnBackdrop !== false && !submitting) finish('cancel')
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
      if (restoreFocus) trigger.focus()
      if (notify) {
        props.onOpenChange?.(false)
        props.onClose?.(result)
        emit('close', result)
      }
    }

    function openDialog() {
      if (dialog.open || !el.isConnected) return
      resetSubmitState()
      showDialog()
      ;(props.hideCancel ? confirm : cancel).focus()
      watch?.stop()
      watch = watchLayout([trigger, el, dialog, el.closest('.rdt-panel')], checkAnchor)
    }

    const checkAnchor = () => {
      const panel = el.closest('.rdt-panel')
      if (!dialog.open) return
      if (!trigger.getClientRects().length || (panel &&
        (!panel.classList.contains('is-open') || panel.getAttribute('data-collapsed') === 'true'))) {
        finish('cancel', true, false)
      }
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

    trigger.addEventListener('click', requestOpen)
    dialog.oncancel = (event) => { event.preventDefault(); finish('cancel') }
    dialog.onpointerdown = (event) => { backdropDown = event.target === dialog }
    dialog.onclick = (event) => {
      if (backdropDown && event.target === dialog && props.closeOnBackdrop !== false) finish('cancel')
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
      cancel.textContent = cancel.title = props.cancelLabel ?? '取消'
      cancel.hidden = Boolean(props.hideCancel)
      cancel.removeAttribute('aria-label')
      paintConfirm(submitting)
      if (props.open === true) openDialog()
      else if (props.open === false && dialog.open) finish('cancel', true, true)
    }
    update(props)
    return { el, update, dispose: () => {
      finish('cancel', false, false)
      trigger.removeEventListener('click', requestOpen)
      cancel.onclick = confirm.onclick = dialog.onclick = dialog.oncancel = dialog.onpointerdown = null
    } }
  }
})
