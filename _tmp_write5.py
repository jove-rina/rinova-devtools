from pathlib import Path

def patch(path, replacements):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    for old, new in replacements:
        count = text.count(old)
        if count != 1:
            raise SystemExit(f'EXPECTED 1 got {count} in {path}:\n{old[:220]!r}')
        text = text.replace(old, new)
    p.write_text(text, encoding='utf-8', newline='\n')
    print('patched', path)

# dialog.ts
src = Path('packages/core/src/ui/dialog.ts').read_text(encoding='utf-8')

old = '''  closeOnBackdrop?: boolean
  /** `page` uses `showModal()` and locks the host page; `panel` scopes the backdrop to the DevTools panel. */
  modal?: 'page' | 'panel'
'''
new = '''  closeOnBackdrop?: boolean
  /** `page` uses `showModal()` and locks the host page; `panel` scopes the backdrop to the DevTools panel. */
  modal?: 'page' | 'panel'
  /**
   * 是否显示遮罩，默认 true。与 `modal`、`closeOnBackdrop` 独立。
   * 无遮罩时不可点遮罩关闭；若仍是模态，焦点仍锁在对话框内。
   */
  mask?: boolean
'''
if src.count(old) != 1:
    raise SystemExit('prop block not found')
src = src.replace(old, new)

old = '''    const title = h('h3', { id: `rdt-dialog-title-${++nextId}` })
    const body = h('div')
    const cancel = button('')
    const confirm = button('', { tone: 'primary' })
    const error = h('p', { class: 'rdt-dialog__error', role: 'alert' })
    error.hidden = true
    const dialog = h('dialog', { class: 'rdt-dialog', 'aria-labelledby': title.id }, [
      h('div', { class: 'rdt-dialog__body' }, [title, body, error, h('footer', null, [cancel, confirm])])
    ])
'''
new = '''    const title = h('h3', { id: `rdt-dialog-title-${++nextId}` })
    const titlebar = h('div', { class: 'rdt-dialog__titlebar', title: '按住标题可拖动' }, [title])
    const body = h('div')
    const cancel = button('')
    const confirm = button('', { tone: 'primary' })
    const error = h('p', { class: 'rdt-dialog__error', role: 'alert' })
    error.hidden = true
    const dialog = h('dialog', { class: 'rdt-dialog', 'aria-labelledby': title.id }, [
      h('div', { class: 'rdt-dialog__body' }, [titlebar, body, error, h('footer', null, [cancel, confirm])])
    ])
'''
if src.count(old) != 1:
    raise SystemExit('dialog structure not found')
src = src.replace(old, new)

old = '''    let backdrop: HTMLElement | undefined
    let escapeRoot: HTMLElement | undefined
    let backdropDown = false
    let watch: LayoutWatch | undefined
    let submitting = false
'''
new = '''    let backdrop: HTMLElement | undefined
    let escapeRoot: HTMLElement | undefined
    let backdropDown = false
    let watch: LayoutWatch | undefined
    let submitting = false
    let dragOffset: { x: number; y: number } | null = null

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
      dialog.style.margin = ''
      dialog.style.position = ''
      dialog.style.transform = ''
    }
'''
if src.count(old) != 1:
    raise SystemExit('locals not found')
src = src.replace(old, new)

old = '''    function showDialog() {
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
'''
new = '''    function showDialog() {
      dialog.classList.toggle('is-unmasked', !maskEnabled())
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
        if (typeof dialog.show === 'function') dialog.show()
        else dialog.open = true
      } else if (typeof dialog.showModal === 'function') {
        dialog.showModal()
      } else dialog.open = true
    }
'''
if src.count(old) != 1:
    raise SystemExit('showDialog not found')
src = src.replace(old, new)

old = '''    function hideDialog() {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.open = false
'''
new = '''    function hideDialog() {
      resetDialogPos()
      dialog.classList.remove('is-unmasked')
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.open = false
'''
if src.count(old) != 1:
    raise SystemExit('hideDialog not found')
src = src.replace(old, new)

old = '''    function onBackdropClick() {
      if (props.closeOnBackdrop !== false && !submitting) finish('cancel')
    }
'''
new = '''    function onBackdropClick() {
      if (canCloseOnBackdrop()) finish('cancel')
    }
'''
if src.count(old) != 1:
    raise SystemExit('onBackdropClick not found')
src = src.replace(old, new)

old = '''    const checkAnchor = () => {
      const panel = el.closest('.rdt-panel')
      if (!dialog.open) return
      if (!trigger.getClientRects().length || (panel &&
        (!panel.classList.contains('is-open') || panel.getAttribute('data-collapsed') === 'true'))) {
        finish('cancel', true, false)
      }
    }
'''
new = '''    const checkAnchor = () => {
      if (!dialog.open) return
      // 页面级对话框锚在页面上：缩小不进胶囊，关面板也不关掉。
      if (props.modal !== 'panel') return
      const panel = dialog.closest('.rdt-panel') ?? el.closest('.rdt-panel')
      if (panel) {
        if (!panel.isConnected || !panel.classList.contains('is-open')) {
          finish('cancel', true, false)
        }
        return
      }
      if (!el.isConnected || !trigger.isConnected) finish('cancel', true, false)
    }
'''
if src.count(old) != 1:
    raise SystemExit('checkAnchor not found')
src = src.replace(old, new)

old = '''    trigger.addEventListener('click', requestOpen)
    dialog.oncancel = (event) => { event.preventDefault(); finish('cancel') }
    dialog.onpointerdown = (event) => { backdropDown = event.target === dialog }
    dialog.onclick = (event) => {
      if (backdropDown && event.target === dialog && props.closeOnBackdrop !== false) finish('cancel')
      backdropDown = false
    }
'''
new = '''    const onTitleDown = (event: PointerEvent) => {
      if (event.button !== 0 || submitting) return
      if ((event.target as Element | null)?.closest('button')) return
      event.preventDefault()
      const rect = dialog.getBoundingClientRect()
      dialog.classList.add('is-dragging')
      dialog.style.margin = '0'
      dialog.style.transform = 'none'
      dialog.style.position = 'fixed'
      dialog.style.left = `${rect.left}px`
      dialog.style.top = `${rect.top}px`
      dragOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      titlebar.setPointerCapture(event.pointerId)
    }
    const onTitleMove = (event: PointerEvent) => {
      if (!dragOffset) return
      const width = dialog.offsetWidth
      const height = dialog.offsetHeight
      const maxX = Math.max(8, window.innerWidth - Math.min(width, window.innerWidth - 8) )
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
'''
if src.count(old) != 1:
    raise SystemExit('listeners not found')
src = src.replace(old, new)

old = '''    update(props)
    return { el, update, dispose: () => {
      finish('cancel', false, false)
      trigger.removeEventListener('click', requestOpen)
      cancel.onclick = confirm.onclick = dialog.onclick = dialog.oncancel = dialog.onpointerdown = null
    } }
'''
new = '''    update(props)
    return { el, update, dispose: () => {
      finish('cancel', false, false)
      trigger.removeEventListener('click', requestOpen)
      titlebar.removeEventListener('pointerdown', onTitleDown)
      titlebar.removeEventListener('pointermove', onTitleMove)
      titlebar.removeEventListener('pointerup', onTitleUp)
      titlebar.removeEventListener('pointercancel', onTitleUp)
      cancel.onclick = confirm.onclick = dialog.onclick = dialog.oncancel = dialog.onpointerdown = null
    } }
'''
if src.count(old) != 1:
    raise SystemExit('dispose not found')
src = src.replace(old, new)

Path('packages/core/src/ui/dialog.ts').write_text(src, encoding='utf-8', newline='\n')
print('patched dialog.ts')

# CSS for dialog
patch('packages/core/src/styles/advanced-controls.less', [
(
'''.rdt-dialog::backdrop {
  background: var(--rdt-overlay, rgba(0, 0, 0, 0.36));
}
''',
'''.rdt-dialog::backdrop {
  background: var(--rdt-overlay, rgba(0, 0, 0, 0.36));
}

.rdt-dialog.is-unmasked::backdrop {
  background: transparent;
  pointer-events: none;
}

.rdt-dialog__titlebar {
  cursor: move;
  user-select: none;
  margin: calc(var(--rdt-space-3) * -1) calc(var(--rdt-space-3) * -1) var(--rdt-space-2);
  padding: var(--rdt-space-3) var(--rdt-space-3) var(--rdt-space-2);
}

.rdt-dialog__titlebar h3 {
  margin: 0;
}

.rdt-dialog.is-dragging {
  position: fixed !important;
  margin: 0 !important;
  transform: none !important;
}
'''
),
(
'''.rdt-dialog-backdrop {
  position: absolute;
  inset: 0;
  background: var(--rdt-overlay, rgba(0, 0, 0, 0.36));
  z-index: var(--rdt-z-popover);
}
''',
'''.rdt-dialog-backdrop {
  position: absolute;
  inset: 0;
  background: var(--rdt-overlay, rgba(0, 0, 0, 0.36));
  z-index: var(--rdt-z-popover);
}

.rdt-panel[data-collapsed='true'] .rdt-dialog,
.rdt-panel[data-collapsed='true'] .rdt-dialog-backdrop {
  display: none !important;
}
'''
),
])

# vue mask prop
patch('packages/vue/src/form-controls.ts', [
(
'''  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, Select, Switch, Table, Tabs, Tag, Textarea, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Segmented, Splitter, StatusBar, Toolbar,
''',
'''  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, Select, Switch, Table, Tabs, Tag, Textarea, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Segmented, SideNav, Splitter, StatusBar, TitleBar, Toolbar, WindowControls,
'''
),
(
'''  'confirmDisabled', 'hideCancel', 'closeOnBackdrop', 'modal', 'onConfirm', 'onClose'
], {
  booleans: ['closeOnBackdrop', 'open', 'confirmDisabled', 'hideCancel'],
''',
'''  'confirmDisabled', 'hideCancel', 'closeOnBackdrop', 'modal', 'mask', 'onConfirm', 'onClose'
], {
  booleans: ['closeOnBackdrop', 'mask', 'open', 'confirmDisabled', 'hideCancel'],
'''
),
(
'''export const RdtCodeEditor = wrap(CodeEditor, ['code', 'language', 'ariaLabel', 'lineNumbers', 'toolbar', 'searchable', 'onCopy'], { booleans: ['lineNumbers', 'toolbar', 'searchable'] })
''',
'''export const RdtCodeEditor = wrap(CodeEditor, ['code', 'language', 'ariaLabel', 'lineNumbers', 'toolbar', 'searchable', 'onCopy'], { booleans: ['lineNumbers', 'toolbar', 'searchable'] })
export const RdtTitleBar = wrap(TitleBar, [
  'appName', 'envLabel', 'envLocal', 'pageTitle', 'pageSubtitle', 'actions', 'collapsed', 'maximized', 'onDblClick'
], {
  booleans: ['envLocal', 'collapsed', 'maximized'],
  project: (props, target) => ({ ...props, actions: target('actions') ?? props.actions })
})
export const RdtWindowControls = wrap(WindowControls, [
  'collapsed', 'maximized', 'onMinimize', 'onExpand', 'onToggleMaximize', 'onClose'
], { booleans: ['collapsed', 'maximized'] })
export const RdtSideNav = wrap(SideNav, [
  'ariaLabel', 'expanded', 'expandable', 'items', 'footer', 'indicator', 'onToggleExpand'
], {
  booleans: ['expanded', 'expandable'],
  project: (props, target) => ({
    ...props,
    items: target('default') ?? props.items,
    footer: target('footer') ?? props.footer
  })
})
'''
),
])

patch('packages/vue/src/index.ts', [
(
'''export { RdtDialog, RdtDatePicker, RdtCodeEditor } from './form-controls'
''',
'''export { RdtDialog, RdtDatePicker, RdtCodeEditor } from './form-controls'
export { RdtTitleBar, RdtWindowControls, RdtSideNav } from './form-controls'
'''
),
])

patch('packages/react/src/form-controls.ts', [
(
'''  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Segmented, Splitter, StatusBar, Toolbar,
''',
'''  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Segmented, SideNav, Splitter, StatusBar, TitleBar, Toolbar, WindowControls,
'''
),
(
'''export const RdtDatePicker = wrap(DatePicker)
export const RdtCodeEditor = wrap(CodeEditor)
''',
'''export const RdtDatePicker = wrap(DatePicker)
export const RdtCodeEditor = wrap(CodeEditor)
export const RdtTitleBar = wrap(TitleBar)
export const RdtWindowControls = wrap(WindowControls)
export const RdtSideNav = wrap(SideNav)
'''
),
])

patch('packages/react/src/index.tsx', [
(
'''export { RdtDialog, RdtDatePicker, RdtCodeEditor } from './form-controls'
''',
'''export { RdtDialog, RdtDatePicker, RdtCodeEditor } from './form-controls'
export { RdtTitleBar, RdtWindowControls, RdtSideNav } from './form-controls'
'''
),
])

print('dialog, css, vue, react ok')
