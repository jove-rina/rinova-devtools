import { afterEach, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import {
  RdtButton, RdtCheckbox, RdtCheckboxGroup, RdtCodeEditor, RdtContextMenu, RdtDatePicker, RdtDialog, RdtEmpty,
  RdtField, RdtInput, RdtJsonView, RdtKeyValue, RdtMultiSelect, RdtPopover, RdtRadio, RdtRadioGroup, RdtScrollArea,
  RdtSection, RdtSegmented, RdtSelect, RdtSideNav, RdtSplitter, RdtStatusBar, RdtSwitch, RdtTable, RdtTabs, RdtTag, RdtTextarea,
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
    h(RdtToolbar, { title: '工具' }, { default: () => '主体' }),
    h(RdtSection, { title: '区块' }, { default: () => '内容' }),
    h(RdtField, { label: '字段' }, { default: () => h(RdtSwitch, { ariaLabel: '字段开关' }) }),
    h(RdtScrollArea, { ariaLabel: '滚动', content: '滚动内容' }),
    h(RdtSplitter, { first: '左', second: '右', height: 80 }),
    h(RdtStatusBar, { status: '就绪' }),
    h(RdtTitleBar, { appName: 'App', envLabel: '本地' }),
    h(RdtWindowControls, { collapsed: false, maximized: false }),
    h(RdtSideNav, { ariaLabel: '导航' }),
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
