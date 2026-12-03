import { expect, it, vi } from 'vitest'
import {
  CODE_EDITOR_HIGHLIGHT_MAX_LINES,
  CodeEditor,
  Dialog,
  PANEL_MOVE_EVENT,
  mount
} from '../src/index'
import { click, mountDevtools, q, qa } from './helpers'

function sizeTrigger(el: HTMLElement, rect = new DOMRect(20, 100, 80, 24)) {
  vi.spyOn(el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
}

function stubClipboard() {
  const writeText = vi.fn(async (text: string) => text)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText }
  })
  return writeText
}

function prepareDialog(host: HTMLElement) {
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '确认',
    modal: 'panel',
    onClose: closed
  }, host)
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  sizeTrigger(trigger)
  return { component, dialog, trigger, closed }
}

function flushQueued(queued: FrameRequestCallback[]) {
  expect(queued.length).toBeGreaterThan(0)
  let guard = 0
  while (queued.length && guard < 20) {
    guard += 1
    queued.shift()!(0)
  }
  expect(queued).toHaveLength(0)
}

it('keeps a panel dialog open when collapsed or the anchor rect is empty, and closes it when the panel closes', () => {
  const devtools = mountDevtools({ storagePrefix: 'p3-dialog' })
  devtools.open()
  const panel = q('.rdt-panel')
  expect(panel.classList.contains('is-open')).toBe(true)

  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  const flushIfQueued = () => {
    if (queued.length) flushQueued(queued)
  }
  const { component, dialog, trigger, closed } = prepareDialog(panel)

  try {
    trigger.click()
    expect(dialog.open).toBe(true)

    vi.spyOn(trigger, 'getClientRects').mockReturnValue([] as unknown as DOMRectList)
    document.dispatchEvent(new Event('scroll'))
    flushIfQueued()
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()

    sizeTrigger(trigger)
    closed.mockClear()
    panel.setAttribute('data-collapsed', 'true')
    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true }))
    flushIfQueued()
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()

    panel.removeAttribute('data-collapsed')
    closed.mockClear()
    panel.classList.remove('is-open')
    window.dispatchEvent(new Event('resize'))
    flushIfQueued()
    expect(dialog.open).toBe(false)
    expect(closed).toHaveBeenCalledWith('cancel')
  } finally {
    component.dispose()
    raf.mockRestore()
  }
})

it('keeps a page-level dialog open when the panel is minimized or closed', () => {
  const devtools = mountDevtools({ storagePrefix: 'p3-page-dialog' })
  devtools.open()
  const panel = q('.rdt-panel')
  const pageHost = document.createElement('div')
  document.body.append(pageHost)
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '页面级',
    modal: 'page',
    onClose: closed
  }, pageHost)
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  sizeTrigger(trigger)

  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    panel.setAttribute('data-collapsed', 'true')
    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true }))
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    panel.classList.remove('is-open')
    window.dispatchEvent(new Event('resize'))
    devtools.close()
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
  } finally {
    component.dispose()
    pageHost.remove()
  }
})

it('keeps a downgraded CodeEditor readable, searchable and copyable without turning on editing', async () => {
  const writeText = stubClipboard()
  const copied = vi.fn()
  const lines = Array.from({ length: CODE_EDITOR_HIGHLIGHT_MAX_LINES + 1 }, (_, index) => `const n${index} = ${index}`)
  const editor = mount(CodeEditor, { language: 'js', code: lines.join('\n'), onCopy: copied })

  try {
    expect(editor.el.classList.contains('is-plain')).toBe(true)
    expect(editor.el.querySelector('.rdt-code-editor__notice')?.textContent).toBe('内容较大，已用纯文本展示')
    expect(editor.el.querySelector('.rdt-code-token--keyword')).toBeNull()
    expect(editor.el.querySelector('textarea')).toBeNull()
    expect(editor.el.querySelector('[contenteditable]')).toBeNull()
    expect(editor.el.querySelector('[data-line="1"]')?.textContent).toBe('const n0 = 0')
    expect(editor.el.querySelector('[data-line="501"]')?.textContent).toBe(`const n${CODE_EDITOR_HIGHLIGHT_MAX_LINES} = ${CODE_EDITOR_HIGHLIGHT_MAX_LINES}`)
    expect(editor.el.querySelectorAll('.rdt-code-editor__line')).toHaveLength(CODE_EDITOR_HIGHLIGHT_MAX_LINES + 1)

    const search = editor.el.querySelector('input')!
    expect(search.hidden).toBe(false)
    search.value = `const n${CODE_EDITOR_HIGHLIGHT_MAX_LINES}`
    search.dispatchEvent(new Event('input'))
    expect(editor.el.querySelectorAll('.is-match')).toHaveLength(1)
    expect(editor.el.querySelector('.is-current')?.getAttribute('data-line')).toBe('501')
    expect(editor.el.querySelector('.rdt-code-editor__toolbar [role="status"]')?.textContent).toBe('1 / 1')

    const copy = [...editor.el.querySelectorAll('button')].find((button) => button.textContent?.includes('复制代码'))!
    copy.click()
    await vi.waitFor(() => expect(copied).toHaveBeenCalled())
    expect(copied.mock.calls[0][0]).toEqual({ text: lines.join('\n'), ok: true })
    expect(writeText).toHaveBeenCalledWith(lines.join('\n'))
  } finally {
    editor.dispose()
    delete (navigator as { clipboard?: unknown }).clipboard
  }
})

it('reuses official components in the six built-in panels and keeps allowCustom as the original combo input', () => {
  localStorage.setItem('biz-key', 'old')
  const devtools = mountDevtools({
    storagePrefix: 'p3-panels',
    groups: [{ id: 'iface', label: '接口' }],
    config: [
      {
        key: 'gateway',
        type: 'select',
        label: '网关',
        group: 'iface',
        allowCustom: true,
        options: [
          { label: '本地', value: 'http://local' },
          { label: 'Mock', value: 'http://mock' }
        ],
        defaultValue: 'http://local'
      },
      {
        key: 'env',
        type: 'select',
        label: '环境',
        group: 'iface',
        options: [
          { label: '开发', value: 'dev' },
          { label: '生产', value: 'prod' }
        ],
        defaultValue: 'dev'
      },
      { key: 'token', type: 'text', label: 'TOKEN', group: 'iface', copyable: true, defaultValue: 'secret' },
      { key: 'mock', type: 'switch', label: 'Mock', group: 'iface', defaultValue: false },
      { key: 'temp', type: 'text', label: '临时', group: 'iface', persist: false, defaultValue: 'tmp' },
      { key: 'note', type: 'textarea', label: '备注', group: 'iface', defaultValue: 'hello' }
    ]
  })

  devtools.open('config')
  const configView = q('.rdt-plugin-view[data-plugin="config"]')
  expect(configView.querySelector('.rdt-scroll.rdt-layout-scroll')).not.toBeNull()
  expect(configView.querySelector('.rdt-layout-section')).not.toBeNull()
  expect(configView.querySelector('.rdt-field')).not.toBeNull()
  expect(configView.querySelector('.rdt-input')).not.toBeNull()
  expect(configView.querySelector('.rdt-textarea')).not.toBeNull()
  expect(configView.querySelector('.rdt-switch')).not.toBeNull()
  expect(configView.querySelector('.rdt-select-trigger')).not.toBeNull()
  const tempTag = configView.querySelector('.rdt-tag')
  expect(tempTag).not.toBeNull()
  expect(tempTag?.textContent).toBe('仅本页')
  expect(tempTag?.classList.contains('rdt-field__badge')).toBe(true)
  const combo = configView.querySelector('.rdt-combo')
  expect(combo).not.toBeNull()
  expect(combo?.querySelector('.rdt-input')).not.toBeNull()
  expect(combo?.querySelector('.rdt-input-addon')).not.toBeNull()
  expect(combo?.querySelector('.rdt-select-trigger')).toBeNull()
  const gateway = qa('.rdt-field').find((item) => item.querySelector('.rdt-field__label')?.textContent === '网关')
  expect(gateway?.querySelector('.rdt-combo')).not.toBeNull()
  expect(gateway?.querySelector('.rdt-select-trigger')).toBeNull()
  const env = qa('.rdt-field').find((item) => item.querySelector('.rdt-field__label')?.textContent === '环境')
  expect(env?.querySelector('.rdt-select-trigger')).not.toBeNull()
  expect(env?.querySelector('.rdt-combo')).toBeNull()

  devtools.open('storage')
  const storageView = q('.rdt-plugin-view[data-plugin="storage"]')
  expect(storageView.querySelector('.rdt-layout-bar.rdt-toolbar')).not.toBeNull()
  // 存储列表改用官方 Table + Splitter 两栏（交互设计 6.4）
  expect(storageView.querySelector('.rdt-master-detail .rdt-table')).not.toBeNull()
  expect(storageView.querySelector('.rdt-input')).not.toBeNull()
  const row = qa('.rdt-store__list tbody tr[data-row-key]').find((item) => item.textContent?.includes('biz-key'))
  expect(row).toBeTruthy()
  click(row!)
  expect(storageView.querySelector('.rdt-field')).not.toBeNull()
  expect(storageView.querySelector('.rdt-textarea')).not.toBeNull()

  devtools.open('settings')
  const settingsView = q('.rdt-plugin-view[data-plugin="settings"]')
  expect(settingsView.querySelector('.rdt-scroll.rdt-layout-scroll')).not.toBeNull()
  expect(settingsView.querySelector('.rdt-field.rdt-setting')).not.toBeNull()
  expect(settingsView.querySelector('.rdt-segmented')).not.toBeNull()
  expect(settingsView.querySelector('.rdt-switch')).not.toBeNull()

  devtools.open('console')
  const consoleView = q('.rdt-plugin-view[data-plugin="console"]')
  expect(consoleView.querySelector('.rdt-layout-bar.rdt-toolbar')).not.toBeNull()
  expect(consoleView.querySelector('.rdt-input')).not.toBeNull()
  expect(consoleView.querySelector('.rdt-scroll.rdt-layout-scroll')).not.toBeNull()
  expect(consoleView.querySelector('.rdt-empty')).not.toBeNull()

  devtools.open('network')
  const networkView = q('.rdt-plugin-view[data-plugin="network"]')
  expect(networkView.querySelector('.rdt-layout-bar.rdt-toolbar')).not.toBeNull()
  expect(networkView.querySelector('.rdt-input')).not.toBeNull()
  expect(networkView.querySelector('.rdt-switch')).not.toBeNull()
  // 网络列表改用官方 Table + Splitter 两栏（交互设计 6.4）
  expect(networkView.querySelector('.rdt-master-detail .rdt-table')).not.toBeNull()
  expect(networkView.querySelector('.rdt-empty')).not.toBeNull()

  devtools.open('actions')
  const actionsView = q('.rdt-plugin-view[data-plugin="actions"]')
  expect(actionsView.querySelector('.rdt-scroll.rdt-layout-scroll')).not.toBeNull()
  expect(actionsView.querySelector('.rdt-empty')).not.toBeNull()
})


it('页面级遮罩挖空只包住打开面板的标题栏，关面板后清除挖空', () => {
  const devtools = mountDevtools({ storagePrefix: 'p3-page-cutout' })
  devtools.open()
  const panel = q('.rdt-panel')
  const header = q('.rdt-panel__header')
  vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 80, 200, 36))

  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  const flushIfQueued = () => {
    if (queued.length) flushQueued(queued)
  }

  const pageHost = document.createElement('div')
  document.body.append(pageHost)
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '页面级',
    modal: 'page',
    onClose: closed
  }, pageHost)
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  sizeTrigger(trigger)

  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    const overlay = document.getElementById('rdt-page-overlays')
    const backdrop = (overlay?.shadowRoot?.querySelector('.rdt-dialog-backdrop.is-page')
      ?? document.querySelector('.rdt-dialog-backdrop.is-page')) as HTMLElement | null
    expect(backdrop).not.toBeNull()
    vi.spyOn(backdrop!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1024, 768))
    window.dispatchEvent(new Event('resize'))
    flushIfQueued()
    const path = backdrop!.style.clipPath
    expect(path).toContain('evenodd')
    expect(path).toContain('0 0, 1024px 0, 1024px 768px, 0 768px, 0 0')
    expect(path).toContain('40px 80px, 240px 80px, 240px 116px, 40px 116px, 40px 80px')
    expect(path.endsWith('40px 80px)')).toBe(true)

    panel.classList.remove('is-open')
    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true }))
    window.dispatchEvent(new Event('resize'))
    flushIfQueued()
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    expect(backdrop!.style.clipPath).toBe('')
  } finally {
    component.dispose()
    pageHost.remove()
    raf.mockRestore()
  }
})

it('页面级对话框从面板内打开后，关面板仍保持打开并清除挖空', () => {
  const devtools = mountDevtools({ storagePrefix: 'p3-page-dialog-in-panel' })
  devtools.open()
  const panel = q('.rdt-panel')
  const header = q('.rdt-panel__header')
  vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 80, 200, 36))

  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  const flushIfQueued = () => {
    if (queued.length) flushQueued(queued)
  }

  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '页面级',
    modal: 'page',
    onClose: closed
  }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  sizeTrigger(trigger)

  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    const backdrop = (document.querySelector('.rdt-dialog-backdrop.is-page')
      ?? q('.rdt-dialog-backdrop.is-page')) as HTMLElement
    expect(backdrop).toBeTruthy()
    vi.spyOn(backdrop, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1024, 768))
    window.dispatchEvent(new Event('resize'))
    flushIfQueued()
    expect(backdrop.style.clipPath).toContain('evenodd')

    devtools.close()
    window.dispatchEvent(new Event('resize'))
    flushIfQueued()
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    expect(panel.classList.contains('is-open')).toBe(false)
    expect(backdrop.style.clipPath).toBe('')
    expect(backdrop.isConnected).toBe(true)
  } finally {
    component.dispose()
    raf.mockRestore()
  }
})
