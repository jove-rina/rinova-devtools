import { afterEach, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import {
  RdtButton, RdtCheckbox, RdtCheckboxGroup, RdtCodeEditor, RdtContextMenu, RdtDatePicker, RdtDialog, RdtEmpty,
  RdtField, RdtInput, RdtJsonView, RdtKeyValue, RdtMascot, RdtMultiSelect, RdtPopover, RdtRadio, RdtRadioGroup, RdtScrollArea,
  RdtSection, RdtSegmented, RdtSegmentedTabs, RdtSelect, RdtSideNav, RdtSplitter, RdtStatusBar, RdtSwitch, RdtTable, RdtTabs, RdtTag, RdtTextarea,
  RdtTitleBar, RdtToolbar, RdtTooltip, RdtWindowControls
} from '../src/index'

const apps: Array<{ unmount(): void }> = []

afterEach(() => {
  while (apps.length) apps.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(render: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp(defineComponent({ setup: () => render }))
  app.mount(container)
  apps.push(app)
  return container
}

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]

it('covers official Vue wrappers with props, slots and events', async () => {
  const inputEvents: string[] = []
  const segmentedEvents: string[] = []
  const switchEvents: boolean[] = []
  const container = mount(() => h('div', [
    h(RdtButton, { label: 'Go', class: 'probe-btn' }),
    h(RdtInput, { placeholder: 'filter', clearable: true, defaultValue: 'x', class: 'probe-input', onInput: (value: string) => inputEvents.push(value) }),
    h(RdtTextarea, { defaultValue: 'note', rows: 3, ariaLabel: '备注' }),
    h(RdtTag, { text: '稳定', tone: 'ok' }),
    h(RdtSegmented, { items: options, defaultValue: 'a', ariaLabel: '视图', onChange: (value: string) => segmentedEvents.push(value) }),
    h(RdtSwitch, { ariaLabel: '开关', defaultValue: true, onChange: (value: boolean) => switchEvents.push(value) }),
    h(RdtCheckbox, { label: '缓存' }),
    h(RdtRadio, { label: '标准', name: 'mode' }),
    h(RdtRadioGroup, { label: '环境', options, defaultValue: 'a' }),
    h(RdtCheckboxGroup, { label: '多选环境', options, defaultValue: ['a'] }),
    h(RdtSelect, { ariaLabel: '状态', options, defaultValue: 'a' }),
    h(RdtMultiSelect, { ariaLabel: '多选', options, defaultValue: ['a'] }),
    h(RdtTooltip, { label: '提示', text: '悬停' }),
    h(RdtPopover, { label: '属性', content: '弹层内容' }),
    h(RdtContextMenu, { label: '菜单', items: [{ value: 'edit', label: '编辑' }] }),
    h(RdtTable, { ariaLabel: '表', columns: [{ key: 'id', title: 'ID' }], rows: [{ id: 1 }] }),
    h(RdtJsonView, { value: { a: 1 } }),
    h(RdtKeyValue, { items: [{ key: 'status', value: 200 }], compact: true }),
    h(RdtTabs, { items: [{ key: 'one', label: 'One', content: '面板' }] }),
    h(RdtSegmentedTabs, { items: [{ key: 'overview', label: '概览', badge: 2 }, { key: 'headers', label: '头信息' }], defaultActiveKey: 'overview' }),
    h(RdtToolbar, { title: '工具' }, { default: () => '主体' }),
    h(RdtSection, { title: '区块' }, { default: () => '内容' }),
    h(RdtField, { label: '字段' }, { default: () => h(RdtSwitch, { ariaLabel: '字段开关' }) }),
    h(RdtScrollArea, { ariaLabel: '滚动', content: '滚动内容' }),
    h(RdtSplitter, { first: '左', second: '右', height: 80 }),
    h(RdtStatusBar, { status: '就绪' }),
    h(RdtTitleBar, { appName: 'App', envLabel: '本地' }),
    h(RdtWindowControls, { maximized: false }),
    h(RdtSideNav, { ariaLabel: '导航' }),
    h(RdtMascot, { avatar: 'faye', size: 48, shadow: true }),
    h(RdtEmpty, { text: '暂无', compact: true }),
    h(RdtDialog, { label: '打开', title: '标题', content: '正文' }),
    h(RdtDatePicker, { ariaLabel: '日期' }),
    h(RdtCodeEditor, { code: '{"a":1}', language: 'json', toolbar: false })
  ]))
  await nextTick()

  expect(container.querySelector('.probe-btn')?.classList.contains('rdt-btn')).toBe(true)
  expect(container.querySelector('.rdt-input')).not.toBeNull()
  expect(container.querySelector('.rdt-textarea')?.textContent ?? container.querySelector('textarea')?.value).toBeDefined()
  expect(container.querySelector('.rdt-tag--ok')?.textContent).toBe('稳定')
  expect(container.querySelector('.rdt-segmented')).not.toBeNull()
  expect(container.querySelector('[role="switch"]')).not.toBeNull()
  expect(container.querySelectorAll('fieldset').length).toBeGreaterThanOrEqual(2)
  expect(container.querySelector('.rdt-table')).not.toBeNull()
  expect(container.querySelector('.rdt-json-view')).not.toBeNull()
  expect(container.querySelector('.rdt-key-value')?.classList.contains('is-compact')).toBe(true)
  expect(container.querySelector('.rdt-tabs')).not.toBeNull()
  expect(container.querySelector('.rdt-layout-bar:not(.rdt-layout-bar--status)')).not.toBeNull()
  expect(container.querySelector('.rdt-layout-section')).not.toBeNull()
  expect(container.querySelector('.rdt-field')).not.toBeNull()
  expect(container.querySelector('.rdt-scroll')).not.toBeNull()
  expect(container.querySelector('.rdt-splitter')).not.toBeNull()
  expect(container.querySelector('.rdt-layout-bar--status')?.textContent).toContain('就绪')
  expect(container.querySelector('.rdt-title-bar')).not.toBeNull()
  expect(container.querySelector('.rdt-window-controls')).not.toBeNull()
  expect(container.querySelector('.rdt-rail')).not.toBeNull()
  expect(container.querySelector('.rdt-mascot-host')).not.toBeNull()
  expect(container.querySelector('.rdt-empty--compact')?.textContent).toContain('暂无')
  expect(container.querySelector('.rdt-dialog-trigger')).not.toBeNull()
  expect(container.querySelector('.rdt-code-editor')?.classList.contains('is-bare')).toBe(true)
  expect(container.querySelectorAll('.rdt-select-trigger').length).toBeGreaterThanOrEqual(2)

  const field = container.querySelector<HTMLInputElement>('.probe-input input, .rdt-input-wrap input')!
  field.value = 'ab'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  expect(inputEvents).toContain('ab')

  const option = container.querySelectorAll<HTMLButtonElement>('.rdt-segmented__item')[1]
  option.click()
  expect(segmentedEvents).toContain('b')

  container.querySelector<HTMLElement>('[role="switch"]')!.click()
  expect(switchEvents).toContain(false)
})

it('N-B JsonView 复制反馈与 N-A 禁用 Switch 状态随 Vue 包装透传', async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
  const writeText = vi.fn(async (text: string) => { if (text === 'fail') throw new Error('clipboard denied') })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) })
  const copies: Array<{ text: string; ok: boolean }> = []
  const container = mount(() => h('div', { class: 'rdt-root' }, [
    h(RdtJsonView, { value: 'test value', onCopy: (result: { text: string; ok: boolean }) => copies.push(result) }),
    h(RdtJsonView, { value: 'fail', onCopy: (result: { text: string; ok: boolean }) => copies.push(result) }),
    h(RdtSwitch, { ariaLabel: '禁用开关（关）', disabled: true }),
    h(RdtSwitch, { ariaLabel: '禁用开关（开）', defaultValue: true, disabled: true })
  ]))
  try {
    await nextTick()
    const views = [...container.querySelectorAll<HTMLElement>('.rdt-json-view')]
    expect(views).toHaveLength(2)
    const [success, failure] = views.map((view) => ({
      button: view.querySelector<HTMLButtonElement>('button[aria-label="复制值"]')!,
      label: view.querySelector<HTMLElement>('[role="status"]')!,
      shown: (button: HTMLButtonElement) => button.querySelector('.rdt-btn__label:not([aria-hidden="true"])')?.textContent
    }))
    success.button.click()
    await vi.waitFor(() => {
      expect(success.shown(success.button)).toBe('已复制')
      expect(success.label.textContent).toBe('已复制值')
    }, { timeout: 2000 })
    expect(success.button.getAttribute('aria-label')).toBe('复制值')
    expect(success.button.classList.contains('is-copied')).toBe(true)
    failure.button.click()
    await vi.waitFor(() => {
      expect(failure.shown(failure.button)).toBe('复制失败')
      expect(failure.label.textContent).toBe('复制失败')
    }, { timeout: 2000 })
    expect(failure.button.classList.contains('is-copy-failed')).toBe(true)
    expect(writeText.mock.calls).toEqual([['test value'], ['fail']])
    expect(copies).toEqual([{ text: 'test value', ok: true }, { text: 'fail', ok: false }])

    const off = container.querySelector<HTMLButtonElement>('button[aria-label="禁用开关（关）"]')!
    const on = container.querySelector<HTMLButtonElement>('button[aria-label="禁用开关（开）"]')!
    expect(off.disabled && on.disabled).toBe(true)
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(on.getAttribute('aria-checked')).toBe('true')
    expect(on.classList.contains('is-readonly')).toBe(false)
    expect(on.getAttribute('aria-readonly')).toBe('false')
    expect(off.matches(':disabled:not([aria-checked="true"])')).toBe(true)
    expect(on.matches(':disabled:not([aria-checked="true"])')).toBe(false)
    off.click()
    on.click()
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(on.getAttribute('aria-checked')).toBe('true')
  } finally {
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
    if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
    else Reflect.deleteProperty(document, 'execCommand')
  }
})

it('Table 表头可见列设置按钮、右键与表头 Shift+F10 随 Vue 包装透传，columnSettings=false 关闭全部入口', async () => {
  const columns = [{ key: 'a', title: 'A', sortable: true }, { key: 'b', title: 'B' }]
  const rows = [{ id: 1, a: 1, b: 2 }]
  const container = mount(() => h('div', { class: 'rdt-root' }, [
    h(RdtTable, { ariaLabel: '表一', columns, rows }),
    h(RdtTable, { ariaLabel: '表二', columns, rows, columnSettings: false })
  ]))
  await nextTick()
  const tables = [...container.querySelectorAll<HTMLElement>('.rdt-table')]
  expect(tables).toHaveLength(2)
  const [enabled, off] = tables
  ;(enabled as HTMLElement & { getClientRects(): DOMRectList }).getClientRects = () => [new DOMRect(0, 0, 200, 60)] as unknown as DOMRectList
  const menu = () => container.querySelector<HTMLElement>('.rdt-table__column-menu')
  const escape = (target: EventTarget) => target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
  expect(enabled.querySelector<HTMLButtonElement>('.rdt-table__settings-btn[aria-label="列设置"]')?.hidden).toBe(false)
  expect(off.querySelector<HTMLButtonElement>('.rdt-table__settings-btn[aria-label="列设置"]')?.hidden).toBe(true)
  // 右键入口
  const contextOpen = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 })
  enabled.querySelector('th[data-key="b"]')!.dispatchEvent(contextOpen)
  await nextTick()
  expect(contextOpen.defaultPrevented).toBe(true)
  expect(menu()).not.toBeNull()
  escape(document.activeElement!)
  await nextTick()
  // 表头整行一个停靠点；方向键到不可排序列后 Shift+F10
  // 右键关闭后焦点回到 b，停靠点随焦点移动，整行仍只有一个停靠点
  expect([...enabled.querySelectorAll('thead th[tabindex="0"]')]).toEqual([enabled.querySelector('th[data-key="b"]')])
  const first = enabled.querySelector<HTMLElement>('th[data-key="a"]')!
  expect(first.getAttribute('aria-description')).toBe('右键或 Shift+F10 打开列设置')
  first.focus()
  first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  const second = enabled.querySelector<HTMLElement>('th[data-key="b"]')!
  expect(document.activeElement).toBe(second)
  second.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
  await nextTick()
  expect(menu()).not.toBeNull()
  expect(document.activeElement).toBe(menu()!.querySelector('input'))
  escape(document.activeElement!)
  await nextTick()
  expect(menu()).toBeNull()
  expect(document.activeElement).toBe(enabled.querySelector('th[data-key="b"]'))
  // columnSettings=false：右键、快捷键一并关闭
  const contextMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
  off.querySelector('th')!.dispatchEvent(contextMenu)
  expect(contextMenu.defaultPrevented).toBe(false)
  expect(menu()).toBeNull()
  const offHeader = off.querySelector<HTMLElement>('thead th')!
  offHeader.focus()
  offHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
  expect(menu()).toBeNull()
})

it('Table 虚拟滚动、填充列、不可拖/不可隐藏、行键盘激活与 rowClass 随 Vue 包装透传', async () => {
  const clicks: unknown[] = []
  const rows = Array.from({ length: 300 }, (_, id) => ({ id, url: `/r/${id}`, ok: id % 2 === 0 }))
  const container = mount(() => h('div', { class: 'rdt-root' }, [
    h(RdtTable, {
      ariaLabel: '虚拟',
      rows,
      columns: [
        { key: 'id', title: 'ID', width: '56px' },
        { key: 'url', title: '路径', fill: true, minWidth: 120 },
        { key: 'ok', title: '操作', width: '64px', resizable: false, hideable: false }
      ],
      virtual: { rowHeight: 24, overscan: 2 },
      maxHeight: 240,
      rowClass: (row: { ok: boolean }) => (row.ok ? undefined : 'is-failed'),
      onRowClick: (key: unknown) => clicks.push(key)
    })
  ]))
  await nextTick()
  const table = container.querySelector<HTMLElement>('.rdt-table')!
  expect(table.classList.contains('is-virtual')).toBe(true)
  expect(table.querySelectorAll('tbody tr[data-row-key]').length).toBeLessThan(40)
  expect([...table.querySelectorAll<HTMLElement>('.rdt-table__resizer')].map((item) => item.dataset.key)).toEqual(['id', 'url'])
  const row = table.querySelector<HTMLElement>('tbody tr[data-row-key="1"]')!
  expect(row.classList.contains('is-failed')).toBe(true)
  // M4 起数据行为 roving tabindex：首行是唯一 Tab 停靠点，其余行 -1；聚焦行上 Enter 仍触发行点击
  expect(table.querySelector<HTMLElement>('tbody tr[data-row-key="0"]')!.getAttribute('tabindex')).toBe('0')
  expect(row.getAttribute('tabindex')).toBe('-1')
  row.focus()
  row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  expect(clicks).toEqual([1])
})
