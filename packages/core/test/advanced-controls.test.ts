import { expect, it, vi } from 'vitest'
import { BUTTON_CONFIRM_MS, Button, CODE_EDITOR_HIGHLIGHT_MAX_LINES, CodeEditor, DatePicker, Dialog, mount } from '../src/index'
import { mountDevtools, press, q, shadow } from './helpers'

it('confirms and cancels a native dialog, restoring focus without closing DevTools', () => {
  const devtools = mountDevtools()
  devtools.open()
  const closed = vi.fn()
  const component = mount(Dialog, { label: 'Open', title: 'Confirm', onClose: closed }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  // jsdom does not implement the native modal methods.
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    dialog.querySelector<HTMLButtonElement>('footer button:last-child')!.click()
    expect(closed).toHaveBeenLastCalledWith('confirm')
    trigger.click()
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(closed).toHaveBeenLastCalledWith('cancel')
    expect(shadow().activeElement).toBe(trigger)
    expect(devtools.isOpen()).toBe(true)
  } finally {
    component.dispose()
  }
})

it('selects a date range in chronological order regardless of click order', () => {
  mountDevtools().open()
  const changed = vi.fn()
  const picker = mount(DatePicker, {
    ariaLabel: 'Range', range: true, defaultValue: ['2024-02-02', '2024-02-08'], onChange: changed
  }, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    picker.el.click()
    q<HTMLButtonElement>('[data-date="2024-02-29"]').click()
    expect(changed).not.toHaveBeenCalled()
    q<HTMLButtonElement>('[data-date="2024-02-03"]').click()
    expect(changed).toHaveBeenCalledWith(['2024-02-03', '2024-02-29'])
    expect(picker.el.getAttribute('aria-expanded')).toBe('false')
  } finally {
    picker.dispose()
  }
})

it('highlights escaped code and advances through matching lines', () => {
  const editor = mount(CodeEditor, {
    language: 'html', code: '<img src="demo">\nplain\n<strong>demo</strong>'
  })
  const search = editor.el.querySelector('input')!
  expect(editor.el.querySelector('img')).toBeNull()
  expect(editor.el.querySelector('[data-line="1"]')?.textContent).toBe('<img src="demo">')
  expect(editor.el.querySelector('.rdt-code-token--keyword')).not.toBeNull()
  search.value = 'demo'
  search.dispatchEvent(new Event('input'))
  expect(editor.el.querySelectorAll('.is-match')).toHaveLength(2)
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  expect(editor.el.querySelector('.is-current')?.getAttribute('data-line')).toBe('3')
  editor.dispose()
})

it('hides the CodeEditor toolbar and highlights a cross-line comment plus the matched word', () => {
  const editor = mount(CodeEditor, {
    language: 'js',
    toolbar: false,
    code: 'const a = 1\n/* line\nstill */\nconst b = 2'
  })
  expect(editor.el.classList.contains('is-bare')).toBe(true)
  expect(editor.el.querySelector<HTMLElement>('.rdt-code-editor__toolbar')?.hidden).toBe(true)
  const comment = [...editor.el.querySelectorAll('.rdt-code-token--comment')].map((item) => item.textContent).join('')
  expect(comment).toContain('line')
  expect(comment).toContain('still')
  editor.setProps({ language: 'js', toolbar: true, searchable: true, code: 'hello demo\nplain\nhello' })
  const search = editor.el.querySelector('input')!
  expect(editor.el.querySelector<HTMLElement>('.rdt-code-editor__toolbar')?.hidden).toBe(false)
  search.value = 'hello'
  search.dispatchEvent(new Event('input'))
  expect(editor.el.querySelectorAll('.rdt-code-editor__hit')).toHaveLength(2)
  editor.dispose()
})

it('toggles JSON formatting and minification from the toolbar in both editable and read-only modes', () => {
  const changed = vi.fn()
  const editor = mount(CodeEditor, { language: 'json', editable: true, code: '{"a":[1,2],"b":{}}', onChange: changed })
  const format = editor.el.querySelector<HTMLButtonElement>('button[aria-label="格式化 JSON"]')!
  expect(format.textContent).toBe('')
  expect(format.hidden).toBe(false)
  expect(format.disabled).toBe(false)
  expect(format.getAttribute('aria-pressed')).toBe('false')
  format.click()
  const area = editor.el.querySelector<HTMLTextAreaElement>('textarea')!
  expect(area.value).toBe('{\n  "a": [\n    1,\n    2\n  ],\n  "b": {}\n}')
  expect(format.getAttribute('aria-pressed')).toBe('true')
  expect(format.classList.contains('is-active')).toBe(true)
  expect(changed).toHaveBeenLastCalledWith(area.value)
  // 反向操作：再次点击压缩回单行 JSON
  format.click()
  expect(area.value).toBe('{"a":[1,2],"b":{}}')
  expect(format.getAttribute('aria-pressed')).toBe('false')
  expect(changed).toHaveBeenCalledTimes(2)
  editor.patchProps({ code: 'plain text' })
  expect(format.disabled).toBe(true)
  // 只读态仍可使用格式化/压缩切换，但不触发 onChange
  editor.patchProps({ code: '{"a":[1,2]}', editable: false })
  expect(format.hidden).toBe(false)
  expect(format.disabled).toBe(false)
  format.click()
  expect(format.getAttribute('aria-pressed')).toBe('true')
  expect(changed).toHaveBeenCalledTimes(2)
  editor.dispose()
})

it('supports danger confirm, view-only mode, async submit and a panel-local modal', async () => {
  const confirmed = vi.fn()
  const devtools = mountDevtools()
  devtools.open()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => { finish = resolve })
  const component = mount(Dialog, {
    label: 'Open',
    title: 'Delete',
    confirmTone: 'danger',
    confirmLabel: '删除',
    modal: 'panel',
    onConfirm: () => pending,
    onClose: confirmed
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  const rect = new DOMRect(20, 20, 80, 24)
  vi.spyOn(trigger, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    expect(dialog.classList.contains('is-local')).toBe(true)
    expect(q('.rdt-dialog-backdrop')).toBeTruthy()
    const confirm = [...dialog.querySelectorAll('button')].find((button) => button.textContent === '删除')!
    expect(confirm.className).toContain('rdt-btn--danger')
    confirm.click()
    expect(confirm.getAttribute('aria-busy')).toBe('true')
    expect(dialog.open).toBe(true)
    finish()
    await vi.waitFor(() => expect(confirmed).toHaveBeenCalledWith('confirm'))
    expect(dialog.open).toBe(false)
    component.patchProps({ hideCancel: true, confirmDisabled: true, confirmLabel: '关闭', title: '只读' })
    component.el.querySelectorAll('button')[0].click()
    expect(dialog.open).toBe(true)
    const cancel = [...dialog.querySelectorAll('footer button')].find((button) => button.textContent === '取消')
    expect((cancel as HTMLButtonElement | undefined)?.hidden).toBe(true)
    expect(dialog.querySelector<HTMLButtonElement>('footer button:not([hidden])')?.disabled).toBe(true)
  } finally {
    component.dispose()
  }
})

it('shows a date placeholder, clear control and distinct range classes', () => {
  mountDevtools().open()
  const changed = vi.fn()
  const picker = mount(DatePicker, {
    ariaLabel: 'Range',
    range: true,
    clearable: true,
    placeholder: '选择日期',
    onChange: changed
  }, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    expect(picker.el.textContent).toContain('选择日期')
    expect(picker.el.querySelector('svg')).not.toBeNull()
    picker.setProps({
      ariaLabel: 'Range', range: true, clearable: true, placeholder: '选择日期',
      value: ['2024-02-03', '2024-02-05'], onChange: changed
    })
    expect(picker.el.textContent).toContain('2024-02-03')
    picker.el.click()
    expect(q('[data-date="2024-02-03"]').classList.contains('is-range-start')).toBe(true)
    expect(q('[data-date="2024-02-05"]').classList.contains('is-range-end')).toBe(true)
    expect(q('[data-date="2024-02-04"]').classList.contains('is-in-range')).toBe(true)
    expect(q('[data-date="2024-02-03"]').classList.contains('is-in-range')).toBe(false)
    picker.el.querySelector<HTMLElement>('.rdt-date-clear')!.click()
    expect(changed).toHaveBeenLastCalledWith(null)
  } finally {
    picker.dispose()
  }
})

it('does not move an already-mounted custom dialog trigger into the wrapper', () => {
  const opened = vi.fn()
  mountDevtools().open()
  const trigger = document.createElement('button')
  trigger.textContent = 'Open from row'
  const root = q<HTMLElement>('.rdt-root')
  const row = document.createElement('div')
  row.append(trigger)
  root.append(row)
  const component = mount(Dialog, {
    trigger,
    title: 'Confirm',
    open: false,
    onOpenChange: opened
  }, root)
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  try {
    expect(trigger.parentElement).toBe(row)
    expect(component.el.contains(trigger)).toBe(false)
    trigger.click()
    expect(opened).toHaveBeenCalledWith(true)
    expect(dialog.open).toBe(false)
    component.patchProps({ open: true })
    expect(dialog.open).toBe(true)
    expect(trigger.parentElement).toBe(row)
    component.dispose()
    expect(trigger.isConnected).toBe(true)
    expect(trigger.parentElement).toBe(row)
  } finally {
    row.remove()
  }
})

it('keeps a dialog open and clears loading when async onConfirm rejects', async () => {
  const closed = vi.fn()
  mountDevtools().open()
  let fail!: (reason?: unknown) => void
  const pending = new Promise<void>((_, reject) => { fail = reject })
  const component = mount(Dialog, {
    label: 'Open',
    title: 'Delete',
    confirmLabel: '删除',
    onConfirm: () => pending,
    onClose: closed
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  const rect = new DOMRect(30, 30, 40, 24)
  vi.spyOn(trigger, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  try {
    trigger.click()
    const confirm = [...dialog.querySelectorAll('button')].find((button) => button.textContent === '删除')!
    confirm.click()
    expect(confirm.getAttribute('aria-busy')).toBe('true')
    expect(dialog.open).toBe(true)
    fail(new Error('磁盘已满'))
    await vi.waitFor(() => expect(confirm.getAttribute('aria-busy')).toBeNull())
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    const alert = dialog.querySelector<HTMLElement>('.rdt-dialog__error')!
    expect(alert.hidden).toBe(false)
    expect(alert.textContent).toBe('磁盘已满')
  } finally {
    component.dispose()
  }
})

it('moves the date picker calendar focus with arrow keys', () => {
  mountDevtools().open()
  const picker = mount(DatePicker, {
    ariaLabel: 'Day',
    defaultValue: '2024-02-03'
  }, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    picker.el.click()
    const start = q<HTMLButtonElement>('[data-date="2024-02-03"]')
    start.focus()
    press('ArrowRight', {}, start)
    expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-02-04')
    press('ArrowDown', {}, shadow().activeElement!)
    expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-02-11')
    press('ArrowLeft', {}, shadow().activeElement!)
    expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-02-10')
    press('ArrowUp', {}, shadow().activeElement!)
    expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-02-03')
  } finally {
    picker.dispose()
  }
})

it('resets confirm loading when an async dialog is reopened after success', async () => {
  const closed = vi.fn()
  mountDevtools().open()
  let resolve!: () => void
  const component = mount(Dialog, {
    label: 'Open',
    title: 'Save',
    confirmLabel: '保存',
    onConfirm: () => new Promise<void>((next) => { resolve = next }),
    onClose: closed
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  const rect = new DOMRect(30, 30, 40, 24)
  vi.spyOn(trigger, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  try {
    trigger.click()
    const confirm = [...dialog.querySelectorAll('button')].find((button) => button.textContent === '保存')!
    confirm.click()
    expect(confirm.getAttribute('aria-busy')).toBe('true')
    resolve()
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith('confirm'))
    expect(dialog.open).toBe(false)
    trigger.click()
    expect(dialog.open).toBe(true)
    expect(confirm.getAttribute('aria-busy')).not.toBe('true')
    expect((confirm as HTMLButtonElement).disabled).toBe(false)
    expect(dialog.querySelector<HTMLElement>('.rdt-dialog__error')?.hidden).toBe(true)
  } finally {
    component.dispose()
  }
})

it('closes a panel-local dialog with Escape and visually hides the cancel button', () => {
  const closed = vi.fn()
  mountDevtools().open()
  const component = mount(Dialog, {
    label: 'Open',
    title: '只读',
    confirmLabel: '知道了',
    hideCancel: true,
    modal: 'panel',
    onClose: closed
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  const rect = new DOMRect(30, 30, 40, 24)
  vi.spyOn(trigger, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    const cancel = [...dialog.querySelectorAll<HTMLButtonElement>('footer button')].find((button) => button.textContent === '取消')!
    expect(cancel.hidden).toBe(true)
    expect(getComputedStyle(cancel).display).toBe('none')
    press('Escape', { composed: true }, dialog)
    expect(closed).toHaveBeenCalledWith('cancel')
    expect(dialog.open).toBe(false)
  } finally {
    component.dispose()
  }
})

it('skips highlighting when the document exceeds the line threshold', () => {
  const short = Array.from({ length: CODE_EDITOR_HIGHLIGHT_MAX_LINES }, (_, index) => `const n${index} = ${index}`).join('\n')
  const editor = mount(CodeEditor, { language: 'js', code: short })
  try {
    expect(editor.el.classList.contains('is-plain')).toBe(false)
    expect(editor.el.querySelector('.rdt-code-token--keyword')).not.toBeNull()
    expect(editor.el.querySelectorAll('.rdt-code-editor__line')).toHaveLength(CODE_EDITOR_HIGHLIGHT_MAX_LINES)
    editor.setProps({ language: 'js', code: `${short}\nconst extra = 1` })
    expect(editor.el.classList.contains('is-plain')).toBe(true)
    expect(editor.el.querySelector('.rdt-code-token--keyword')).toBeNull()
    expect(editor.el.querySelectorAll('.rdt-code-editor__line')).toHaveLength(CODE_EDITOR_HIGHLIGHT_MAX_LINES + 1)
    expect(editor.el.querySelector('[data-line="501"]')?.textContent).toBe('const extra = 1')
  } finally {
    editor.dispose()
  }
})

it('页面级遮罩点击可关闭，closeOnBackdrop 为 false 时不关，Escape 与 Tab 在对话内循环', () => {
  const devtools = mountDevtools({ storagePrefix: 'dialog-page-trap' })
  devtools.open()
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '页面级',
    modal: 'page',
    content: '正文',
    onClose: closed
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    const cancel = [...dialog.querySelectorAll('footer button')].find((button) => button.textContent === '取消') as HTMLButtonElement
    const confirm = [...dialog.querySelectorAll('footer button')].find((button) => button.textContent === '确定') as HTMLButtonElement
    confirm.focus()
    press('Tab', {}, shadow())
    expect(shadow().activeElement).toBe(cancel)
    cancel.focus()
    press('Tab', { shiftKey: true }, shadow())
    expect(shadow().activeElement).toBe(confirm)

    const header = q('.rdt-panel__header')
    header.dispatchEvent(new FocusEvent('focusin', { bubbles: true, composed: true }))
    expect(dialog.open).toBe(true)

    component.dispose()
  } finally {
    if (dialog.isConnected) component.dispose()
  }

  const blocked = vi.fn()
  const locked = mount(Dialog, {
    label: '锁定',
    title: '不可点遮罩',
    modal: 'page',
    closeOnBackdrop: false,
    onClose: blocked
  }, q<HTMLElement>('.rdt-root'))
  const lockedDialog = locked.el.querySelector('dialog')!
  Object.defineProperties(lockedDialog, {
    show: { value: () => { lockedDialog.open = true } },
    showModal: { value: () => { lockedDialog.open = true } },
    close: { value: () => { lockedDialog.open = false } }
  })
  try {
    locked.el.querySelector('button')!.click()
    expect(lockedDialog.open).toBe(true)
    q('.rdt-dialog-backdrop.is-page').click()
    expect(lockedDialog.open).toBe(true)
    expect(blocked).not.toHaveBeenCalled()
    press('Escape', {}, shadow())
    expect(blocked).toHaveBeenCalledWith('cancel')
  } finally {
    locked.dispose()
  }

  const closable = vi.fn()
  const openable = mount(Dialog, {
    label: '可关',
    title: '点遮罩关闭',
    modal: 'page',
    onClose: closable
  }, q<HTMLElement>('.rdt-root'))
  const openDialog = openable.el.querySelector('dialog')!
  Object.defineProperties(openDialog, {
    show: { value: () => { openDialog.open = true } },
    showModal: { value: () => { openDialog.open = true } },
    close: { value: () => { openDialog.open = false } }
  })
  try {
    openable.el.querySelector('button')!.click()
    q('.rdt-dialog-backdrop.is-page').click()
    expect(closable).toHaveBeenCalledWith('cancel')
    expect(openDialog.open).toBe(false)
  } finally {
    openable.dispose()
  }
})

it('async onConfirm 拒绝字符串或空白文案时展示对应错误', async () => {
  mountDevtools().open()
  let fail!: (reason?: unknown) => void
  const pending = new Promise<void>((_, reject) => { fail = reject })
  const component = mount(Dialog, {
    label: 'Open',
    title: 'Delete',
    confirmLabel: '删除',
    onConfirm: () => pending
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  try {
    component.el.querySelector('button')!.click()
    const confirm = [...dialog.querySelectorAll('button')].find((button) => button.textContent === '删除')!
    confirm.click()
    fail('网络超时')
    await vi.waitFor(() => expect(dialog.querySelector('.rdt-dialog__error')?.textContent).toBe('网络超时'))
  } finally {
    component.dispose()
  }

  let failBlank!: (reason?: unknown) => void
  const pendingBlank = new Promise<void>((_, reject) => { failBlank = reject })
  const blank = mount(Dialog, {
    label: 'Open',
    title: 'Delete',
    confirmLabel: '删除',
    onConfirm: () => pendingBlank
  }, q<HTMLElement>('.rdt-root'))
  const blankDialog = blank.el.querySelector('dialog')!
  Object.defineProperties(blankDialog, {
    show: { value: () => { blankDialog.open = true } },
    showModal: { value: () => { blankDialog.open = true } },
    close: { value: () => { blankDialog.open = false } }
  })
  try {
    blank.el.querySelector('button')!.click()
    const confirm = [...blankDialog.querySelectorAll('button')].find((button) => button.textContent === '删除')!
    confirm.click()
    failBlank('   ')
    await vi.waitFor(() => expect(blankDialog.querySelector('.rdt-dialog__error')?.textContent).toBe('操作失败，请重试'))
  } finally {
    blank.dispose()
  }
})

it('面板级对话框在锚点从文档卸载后关闭', () => {
  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  const flush = () => {
    const list = queued.splice(0)
    for (const cb of list) cb(0)
  }
  const host = document.createElement('div')
  document.body.append(host)
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '面板级',
    modal: 'panel',
    onClose: closed
  }, host)
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  try {
    component.el.querySelector('button')!.click()
    expect(dialog.open).toBe(true)
    component.el.remove()
    window.dispatchEvent(new Event('resize'))
    flush()
    expect(closed).toHaveBeenCalledWith('cancel')
    expect(dialog.open).toBe(false)
  } finally {
    component.dispose()
    host.remove()
    raf.mockRestore()
  }
})

it('selects a single day, jumps year and month, and blocks days outside min and max', () => {
  mountDevtools().open()
  const changed = vi.fn()
  const picker = mount(DatePicker, {
    ariaLabel: 'Day',
    defaultValue: '2024-02-10',
    min: '2024-02-05',
    max: '2024-02-20',
    onChange: changed
  }, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    expect(picker.el.textContent).toContain('2024-02-10')
    picker.el.click()
    expect(q<HTMLButtonElement>('[data-date="2024-02-04"]').disabled).toBe(true)
    expect(q<HTMLButtonElement>('[data-date="2024-02-21"]').disabled).toBe(true)
    const title = q<HTMLButtonElement>('.rdt-calendar__title')
    title.click()
    expect(q('[data-month="1"]')).not.toBeNull()
    title.click()
    expect(q('[data-year="2024"]')).not.toBeNull()
    expect(q<HTMLButtonElement>('[data-year="2023"]').disabled).toBe(true)
    q<HTMLButtonElement>('[data-year="2024"]').click()
    q<HTMLButtonElement>('[data-month="1"]').click()
    q<HTMLButtonElement>('[data-date="2024-02-12"]').click()
    expect(changed).toHaveBeenCalledWith('2024-02-12')
    expect(picker.el.getAttribute('aria-expanded')).toBe('false')
  } finally {
    picker.dispose()
  }
})

it('keeps a readonly DatePicker openable but unchanged', () => {
  mountDevtools().open()
  const changed = vi.fn()
  const picker = mount(DatePicker, {
    ariaLabel: 'Day',
    defaultValue: '2024-02-10',
    clearable: true,
    readonly: true,
    onChange: changed
  }, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    expect(picker.el.getAttribute('aria-readonly')).toBe('true')
    expect(picker.el.querySelector('.rdt-date-clear')?.hasAttribute('hidden')).toBe(true)
    picker.el.click()
    expect(picker.el.getAttribute('aria-expanded')).toBe('true')
    q<HTMLButtonElement>('[data-date="2024-02-12"]').click()
    expect(changed).not.toHaveBeenCalled()
    expect(picker.el.getAttribute('aria-expanded')).toBe('true')
  } finally {
    picker.dispose()
  }
})

it('arms an official Button confirm and only runs on the second click', () => {
  vi.useFakeTimers()
  const clicked = vi.fn()
  const button = mount(Button, { label: '删除', confirm: true, onClick: clicked })
  try {
    button.el.click()
    expect(clicked).not.toHaveBeenCalled()
    expect(button.el.dataset.armed).toBe('true')
    expect(button.el.getAttribute('aria-label')).toBe('确认执行？')
    expect(button.el.querySelector('.rdt-btn__label')?.textContent).toBe('确认执行？')
    vi.advanceTimersByTime(BUTTON_CONFIRM_MS)
    expect(button.el.dataset.armed).toBe('false')
    expect(button.el.getAttribute('aria-label')).toBe('删除')
    expect(button.el.querySelector('.rdt-btn__label')?.textContent).toBe('删除')
    button.el.click()
    button.el.click()
    expect(clicked).toHaveBeenCalledTimes(1)
  } finally {
    button.dispose()
    vi.useRealTimers()
  }
})

it('keeps CodeEditor toolbar controls the same height after a downgrade', () => {
  const short = 'const ok = 1'
  const long = Array.from({ length: CODE_EDITOR_HIGHLIGHT_MAX_LINES + 1 }, (_, index) => `const n${index} = ${index}`).join('\n')
  const editor = mount(CodeEditor, { language: 'js', code: short })
  try {
    editor.setProps({ language: 'js', code: long })
    expect(editor.el.classList.contains('is-plain')).toBe(true)
    expect(editor.el.querySelector('.rdt-code-editor__notice')).toBeNull()
    const search = editor.el.querySelector('input')!
    const copy = editor.el.querySelector<HTMLButtonElement>('button[aria-label="复制代码"]')!
    expect(search.hidden).toBe(false)
    expect(copy.textContent).toBe('')
    // jsdom layout is often 0, so compare the intended control size class rather than pixels when needed
    expect(copy.className).toMatch(/rdt-btn--icon-only/)
    expect(copy.className).not.toMatch(/rdt-btn--sm/)
  } finally {
    editor.dispose()
  }
})
