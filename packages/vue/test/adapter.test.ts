import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, inject, nextTick, provide, ref } from 'vue'
import { createVueDevtools, RdtDatePicker, RdtField, RdtInput, RdtJsonView, RdtSection, RdtSegmented, RdtSwitch, RdtTable, RdtTextarea, RdtTooltip, RinovaDevtools, useDevtools, type UseDevtoolsReturn } from '../src/index'
import type { DevtoolsInstance } from '@rinova/devtools'

const apps: Array<{ unmount(): void }> = []
const devtoolsInstances: DevtoolsInstance[] = []

afterEach(() => {
  while (devtoolsInstances.length) {
    try {
      devtoolsInstances.pop()?.destroy()
    } catch {
      // ignore
    }
  }
  while (apps.length) apps.pop()?.unmount()
  document.body.innerHTML = ''
  localStorage.clear()
  vi.restoreAllMocks()
})

function track<T extends { devtools: DevtoolsInstance }>(plugin: T): T {
  devtoolsInstances.push(plugin.devtools)
  return plugin
}

function mountApp(root: ReturnType<typeof defineComponent>, plugin: ReturnType<typeof createVueDevtools>) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const app = createApp(root)
  app.use(plugin)
  app.mount(container)
  apps.push(app)
  return app
}

it('Vue section slots retain injection and can be removed and restored', async () => {
  const shown = ref(true)
  const Child = defineComponent({
    setup() {
      const name = inject('name')
      return () => h('input', { value: name })
    }
  })
  const app = createApp(defineComponent({
    setup() {
      provide('name', 'context')
      return () => h(RdtSection, { title: 'Details', content: 'Fallback' },
        shown.value ? { default: () => h(Child) } : {})
    }
  }))
  const container = document.createElement('div')
  document.body.append(container)
  app.mount(container)
  apps.push(app)
  await nextTick()
  expect(container.querySelector('section input')?.value).toBe('context')
  shown.value = false
  await nextTick()
  expect(container.querySelector('input')).toBeNull()
  expect(container.querySelector('section')?.textContent).toContain('Fallback')
  shown.value = true
  await nextTick()
  expect(container.querySelector('section input')?.value).toBe('context')
})

it('Vue control forwards value changes and updates the existing input', async () => {
  const value = ref('a')
  const root = defineComponent({
    setup: () => () => h(RdtInput, {
      value: value.value,
      onInput: (text: string) => { value.value = text.toUpperCase() }
    })
  })
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp(root)
  apps.push(app)
  app.mount(container)
  const input = container.querySelector('input')!
  input.value = 'b'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  expect(value.value).toBe('B')
  expect(container.querySelector('input')).toBe(input)
  expect(input.value).toBe('B')
})

describe('createVueDevtools', () => {
  it('install 后自动挂载，并能读取 / 订阅配置值', async () => {
    const plugin = track(
      createVueDevtools({
        appName: 'Vue Test',
        storagePrefix: 'vue-adapter',
        builtinPlugins: ['config'],
        config: [{ key: 'gateway', type: 'text', label: '网关', defaultValue: 'a' }]
      })
    )
    let apiRef: UseDevtoolsReturn | null = null
    const api = () => {
      if (!apiRef) throw new Error('useDevtools not called')
      return apiRef
    }
    const Root = defineComponent({
      setup() {
        apiRef = useDevtools()
        return () => h('div', { class: 'root' }, api().values.value.gateway as string)
      }
    })
    const app = mountApp(Root, plugin)

    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
    expect(app.config.globalProperties.$devtools).toBe(plugin.devtools)
    expect(api().values.value.gateway).toBe('a')

    plugin.devtools.setValue('gateway', 'b')
    await nextTick()
    expect(api().values.value.gateway).toBe('b')
    expect(api().getValue('gateway')).toBe('b')

    api().open('config')
    await nextTick()
    expect(api().isOpen.value).toBe(true)
    api().close()
    await nextTick()
    expect(api().isOpen.value).toBe(false)
  })

  it('autoMount=false 时不挂载，手动 mount 后出现宿主', () => {
    const plugin = track(
      createVueDevtools({
        appName: 'No Auto',
        storagePrefix: 'vue-no-auto',
        autoMount: false,
        builtinPlugins: ['config']
      })
    )
    const Root = defineComponent({
      setup() {
        useDevtools()
        return () => h('div')
      }
    })
    mountApp(Root, plugin)
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(0)
    plugin.devtools.mount()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
    plugin.devtools.destroy()
  })

  it('devtools.destroy 后宿主移除，配置值仍可读取', () => {
    const plugin = track(
      createVueDevtools({
        appName: 'Destroy',
        storagePrefix: 'vue-destroy',
        builtinPlugins: ['config'],
        values: { x: 1 },
        config: [{ key: 'x', type: 'number', label: 'X' }]
      })
    )
    mountApp(defineComponent({ setup: () => () => h('div') }), plugin)
    plugin.devtools.destroy()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(0)
    expect(plugin.devtools.getValue('x')).toBe(1)
  })
})

describe('RinovaDevtools 组件', () => {
  it('挂载时创建、卸载时销毁实例', async () => {
    const show = ref(true)
    const Root = defineComponent({
      setup() {
        return () =>
          show.value
            ? h(RinovaDevtools, {
                options: { appName: 'Component', storagePrefix: 'vue-component', builtinPlugins: ['config'] }
              })
            : h('div')
      }
    })
    const container = document.createElement('div')
    document.body.appendChild(container)
    const app = createApp(Root)
    app.mount(container)
    apps.push(app)

    await nextTick()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)

    show.value = false
    await nextTick()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(0)
  })

  it('通过 ref 暴露 open / close / toggle', async () => {
    const instance = ref<{ open(id?: string): void; close(): void; toggle(): void } | null>(null)
    const Root = defineComponent({
      setup() {
        return () =>
          h(RinovaDevtools, {
            ref: instance,
            options: {
              appName: 'Expose',
              storagePrefix: 'vue-expose',
              builtinPlugins: ['config']
            }
          })
      }
    })
    const container = document.createElement('div')
    document.body.appendChild(container)
    const app = createApp(Root)
    app.mount(container)
    apps.push(app)
    await nextTick()

    instance.value?.open('config')
    await nextTick()
    const panel = document.querySelector('rinova-devtools')?.shadowRoot?.querySelector('.rdt-panel')
    expect(panel?.classList.contains('is-open')).toBe(true)
    instance.value?.close()
    await nextTick()
    expect(panel?.classList.contains('is-open')).toBe(false)
  })
})

describe('Vue 布尔 Props 简写', () => {
  async function mountTemplate(template: string, setup?: () => object) {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      components: { RdtDatePicker, RdtInput, RdtJsonView, RdtSection, RdtSwitch, RdtTable },
      template,
      setup: setup ?? (() => ({}))
    }))
    app.mount(container)
    apps.push(app)
    await nextTick()
    return container
  }

  it('将 <RdtInput disabled /> 简写编译为真正的禁用态', async () => {
    const container = await mountTemplate('<RdtInput disabled /><RdtInput />')
    const [disabled, enabled] = container.querySelectorAll('input')
    expect(disabled.disabled).toBe(true)
    expect(enabled.disabled).toBe(false)
  })

  it('将 <RdtDatePicker range /> 简写识别为范围选择', async () => {
    const container = await mountTemplate(
      '<RdtDatePicker ariaLabel="日期" range :defaultValue="value" />',
      () => ({ value: ['2024-01-01', '2024-01-03'] })
    )
    const trigger = container.querySelector('button')!
    expect(trigger.textContent).toBe('2024-01-01 – 2024-01-03')
  })

  it('将 <RdtTable selectable dense /> 简写落到选择列与紧凑样式', async () => {
    const container = await mountTemplate(
      '<RdtTable ariaLabel="表格" :columns="columns" :rows="rows" selectable dense />',
      () => ({
        columns: [{ key: 'id', title: 'ID' }],
        rows: [{ id: '1' }]
      })
    )
    const table = container.querySelector('.rdt-table')!
    expect(table.classList.contains('is-dense')).toBe(true)
    expect(table.querySelector('tbody input[type="checkbox"]')).toBeTruthy()
  })

  it('RdtTable 透传 onRowFocus 与 rowAriaLabel（M4 行键盘导航新 props）', async () => {
    const onRowFocus = vi.fn()
    const container = await mountTemplate(
      '<RdtTable ariaLabel="表格" :columns="columns" :rows="rows" rowKey="id" :onRowClick="onRowClick" :onRowFocus="onRowFocus" :rowAriaLabel="rowAriaLabel" />',
      () => ({
        columns: [{ key: 'v', title: 'V' }],
        rows: [{ id: 'a', v: 'a' }, { id: 'b', v: 'b' }],
        onRowClick: () => {},
        onRowFocus,
        rowAriaLabel: (row: { id: string }) => `行 ${row.id}`
      })
    )
    const rows = [...container.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    expect(rows).toHaveLength(2)
    expect(rows[0].getAttribute('aria-label')).toBe('行 a')
    expect(rows[1].getAttribute('aria-label')).toBe('行 b')
    rows[0].focus()
    rows[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    expect(document.activeElement).toBe(rows[1])
    expect(onRowFocus).toHaveBeenCalledWith('b', expect.objectContaining({ id: 'b' }))
  })

  it('将 <RdtJsonView collapsed /> 简写识别为折叠', async () => {
    const container = await mountTemplate(
      '<RdtJsonView collapsed :value="value" /><RdtJsonView :value="value" />',
      () => ({ value: { a: 1 } })
    )
    const [collapsed, expanded] = container.querySelectorAll('details')
    expect(collapsed.open).toBe(false)
    expect(expanded.open).toBe(true)
  })

  it('将 <RdtSwitch defaultValue /> 简写识别为开启', async () => {
    const container = await mountTemplate(
      '<RdtSwitch ariaLabel="开关" defaultValue /><RdtSwitch ariaLabel="关闭" />'
    )
    const [on, off] = container.querySelectorAll('button[role="switch"]')
    expect(on.getAttribute('aria-checked')).toBe('true')
    expect(off.getAttribute('aria-checked')).toBe('false')
  })

  it('未传入的可选布尔 props 不会被默认成 false', async () => {
    const container = await mountTemplate('<RdtSection title="详情">内容</RdtSection>')
    expect(container.querySelector('details')?.open).toBe(true)
  })
})


describe('Vue v-model, class 透传与单元格插槽', () => {
  it('v-model 同步输入值，并把 class 加到真实根节点', async () => {
    const value = ref('a')
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      setup: () => ({ value }),
      template: '<RdtInput v-model="value" class="host-input" />'
    }))
    app.component('RdtInput', RdtInput)
    app.mount(container)
    apps.push(app)
    await nextTick()
    const input = container.querySelector('input')!
    const root = input.closest('.rdt-input-wrap')!
    expect(root.classList.contains('host-input')).toBe(true)
    expect(root.parentElement?.style.display).toBe('contents')
    expect(root.parentElement?.classList.contains('host-input')).toBe(false)
    input.value = 'bc'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(value.value).toBe('bc')
  })

  it('v-model 同步 Textarea 与 Segmented', async () => {
    const text = ref('hello')
    const mode = ref('a')
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      setup: () => ({ text, mode, items: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }),
      template: '<RdtTextarea v-model="text" class="host-area" /><RdtSegmented v-model="mode" :items="items" />'
    }))
    app.component('RdtTextarea', RdtTextarea)
    app.component('RdtSegmented', RdtSegmented)
    app.mount(container)
    apps.push(app)
    await nextTick()
    const textarea = container.querySelector('textarea.rdt-textarea')!
    expect(textarea.classList.contains('host-area')).toBe(true)
    textarea.value = 'world'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(text.value).toBe('world')
    const option = [...container.querySelectorAll<HTMLButtonElement>('.rdt-segmented button')].find((btn) => btn.textContent === 'B')!
    option.click()
    await nextTick()
    expect(mode.value).toBe('b')
  })

  it('字符串 style 透传到真实根节点，更新时替换而不是追加', async () => {
    const style = ref('width: 180px')
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      setup: () => ({ style }),
      template: '<RdtInput :style="style" />'
    }))
    app.component('RdtInput', RdtInput)
    app.mount(container)
    apps.push(app)
    await nextTick()
    const root = container.querySelector('.rdt-input-wrap') as HTMLElement
    expect(root.style.width).toBe('180px')
    style.value = 'width: 240px'
    await nextTick()
    expect(root.style.width).toBe('240px')
    expect(root.getAttribute('style') ?? '').not.toMatch(/180px/)
    style.value = ''
    await nextTick()
    expect(root.style.width).toBe('')
  })

  it('通过单元格插槽渲染 Vue 节点', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      components: { RdtTable },
      setup: () => ({
        columns: [{ key: 'id', title: 'ID' }],
        rows: [{ id: 'row-1' }]
      }),
      template: `<RdtTable ariaLabel="表格" :columns="columns" :rows="rows">
        <template #cell-id="{ value }"><em>{{ value }}</em></template>
      </RdtTable>`
    }))
    app.mount(container)
    apps.push(app)
    await nextTick()
    await nextTick()
    expect(container.querySelector('td em')?.textContent).toBe('row-1')
  })

  it('用 #trigger 插槽挂自定义触发器', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      components: { RdtTooltip },
      template: '<RdtTooltip text="Hint"><template #trigger><button class="custom-tip">Tip</button></template></RdtTooltip>'
    }))
    app.mount(container)
    apps.push(app)
    await nextTick()
    await nextTick()
    const trigger = container.querySelector('button.custom-tip')
    expect(trigger?.textContent).toBe('Tip')
    expect(trigger).toBeTruthy()
  })
})

it('点击 Field 标签可切换内部的 Switch，且 id 不会落在包裹节点上', async () => {
  const on = ref(false)
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp(defineComponent({
    components: { RdtField, RdtSwitch },
    setup: () => ({ on }),
    template: '<RdtField label="采集开关"><RdtSwitch :value="on" @change="on = $event" /></RdtField>'
  }))
  app.mount(container)
  apps.push(app)
  await nextTick()
  await nextTick()
  const label = container.querySelector<HTMLLabelElement>('.rdt-field__label')!
  const toggle = container.querySelector<HTMLButtonElement>('button[role="switch"]')!
  expect(toggle.id).toBeTruthy()
  expect(label.htmlFor).toBe(toggle.id)
  expect(container.querySelectorAll(`#${CSS.escape(toggle.id)}`)).toHaveLength(1)
  expect(toggle.closest('span')?.id).toBeFalsy()
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  label.click()
  await nextTick()
  expect(toggle.getAttribute('aria-checked')).toBe('true')
  expect(on.value).toBe(true)
})

it('Vue useDevtools 暴露当前语言、切换与翻译（里程碑 4 需求 4）', async () => {
  let api: UseDevtoolsReturn | null = null
  const Root = defineComponent({
    setup() {
      api = useDevtools()
      return () => h('span', { id: 'loc' }, api!.locale.value)
    }
  })
  const plugin = track(createVueDevtools())
  mountApp(Root, plugin)
  expect(api!.locale.value).toBe('zh-CN')
  api!.setLocale('en-US')
  await nextTick()
  expect(api!.locale.value).toBe('en-US')
  expect(document.getElementById('loc')?.textContent).toBe('en-US')
  expect(api!.t('common.cancel')).toBe('Cancel')
})
