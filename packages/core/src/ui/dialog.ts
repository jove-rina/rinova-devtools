import { defineComponent } from './component'
import { button, h } from './dom'
import { closeDialogPopups } from './popup'

export type DialogResult = 'confirm' | 'cancel'

export interface DialogProps {
  label: string
  title: string
  content?: Node | string
  confirmLabel?: string
  cancelLabel?: string
  closeOnBackdrop?: boolean
  onClose?: (result: DialogResult) => void
}

let nextId = 0

export const Dialog = defineComponent<DialogProps, { close: DialogResult }>({
  name: 'Dialog',
  create(props, emit) {
    const trigger = button(props.label)
    trigger.setAttribute('aria-haspopup', 'dialog')
    const title = h('h3', { id: `rdt-dialog-title-${++nextId}` })
    const body = h('div')
    const cancel = button('')
    const confirm = button('', { tone: 'primary' })
    const dialog = h('dialog', { class: 'rdt-dialog', 'aria-labelledby': title.id }, [
      h('div', { class: 'rdt-dialog__body' }, [title, body, h('footer', null, [cancel, confirm])])
    ])
    const el = h('span', { class: 'rdt-dialog-trigger' }, [trigger, dialog])
    let backdropDown = false
    let frame = 0
    const win = el.ownerDocument.defaultView

    const finish = (result: DialogResult, notify = true, restoreFocus = true) => {
      if (!dialog.open) return
      win?.cancelAnimationFrame(frame)
      dialog.close()
      closeDialogPopups(dialog)
      if (restoreFocus) trigger.focus()
      if (notify) {
        props.onClose?.(result)
        emit('close', result)
      }
    }
    const checkAnchor = () => {
      const panel = el.closest('.rdt-panel')
      if (!dialog.open) return
      if (!trigger.getClientRects().length || (panel &&
        (!panel.classList.contains('is-open') || panel.getAttribute('data-collapsed') === 'true'))) {
        finish('cancel', true, false)
      } else if (win) frame = win.requestAnimationFrame(checkAnchor)
    }
    trigger.onclick = () => {
      if (dialog.open || !dialog.isConnected) return
      dialog.showModal()
      cancel.focus()
      if (win) frame = win.requestAnimationFrame(checkAnchor)
    }
    dialog.oncancel = (event) => { event.preventDefault(); finish('cancel') }
    dialog.onpointerdown = (event) => { backdropDown = event.target === dialog }
    dialog.onclick = (event) => {
      if (backdropDown && event.target === dialog && props.closeOnBackdrop !== false) finish('cancel')
      backdropDown = false
    }
    cancel.onclick = () => finish('cancel')
    confirm.onclick = () => finish('confirm')
    const update = (next: DialogProps) => {
      if (next.content !== props.content || !body.hasChildNodes()) body.replaceChildren(next.content ?? '')
      props = next
      trigger.textContent = trigger.title = props.label
      trigger.setAttribute('aria-label', props.label)
      title.textContent = props.title
      cancel.textContent = cancel.title = props.cancelLabel ?? '取消'
      confirm.textContent = confirm.title = props.confirmLabel ?? '确定'
      cancel.removeAttribute('aria-label')
      confirm.removeAttribute('aria-label')
    }
    update(props)
    return { el, update, dispose: () => {
      finish('cancel', false, false)
      trigger.onclick = cancel.onclick = confirm.onclick = dialog.onclick = dialog.oncancel = dialog.onpointerdown = null
    } }
  }
})
