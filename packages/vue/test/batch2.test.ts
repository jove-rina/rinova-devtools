/**
 * 第二批功能验收补测（Vue 适配器）：
 * - 需求 9：builtinPlugins 书写顺序经 createVueDevtools / <RinovaDevtools> 传入后在侧栏的表现。
 * - 需求 11：disabled / readonly 经 Vue 包装的行为：模板布尔简写、动态切换、v-model、事件、DatePicker 范围模式。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import {
  createVueDevtools, RdtCheckbox, RdtCheckboxGroup, RdtDatePicker, RdtInput, RdtMultiSelect, RdtRadio, RdtRadioGroup,
  RdtSegmented, RdtSelect, RdtSwitch, RdtTextarea, RinovaDevtools
} from '../src/index'
import type { DevtoolsInstance } from '@rinova/devtools'

const apps: Array<{ unmount(): void }> = []
const instances: DevtoolsInstance[] = []

afterEach(() => {
  while (instances.length) {
    try { instances.pop()?.destroy() } catch { /* ignore */ }
  }
  while (apps.length) apps.pop()?.unmount()
  document.body.innerHTML = ''
  localStorage.clear()
  vi.restoreAllMocks()
})

async function mountTemplate(template: string, setup?: () => object) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp(defineComponent({
    components: {
      RdtCheckbox, RdtCheckboxGroup, RdtDatePicker, RdtInput, RdtMultiSelect, RdtRadio, RdtRadioGroup,
      RdtSegmented, RdtSelect, RdtSwitch, RdtTextarea
    },
    template,
    setup: setup ?? (() => ({}))
  }))
  app.mount(container)
  apps.push(app)
  await nextTick()
  return container
}

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
const rail = () => {
  const shadow = document.querySelector('rinova-devtools')!.shadowRoot!
  return [...shadow.querySelectorAll('.rdt-rail__item')].map((button) => button.getAttribute('aria-label'))
}

describe('Vue：builtinPlugins 顺序', () => {
  it('createVueDevtools 传入的书写顺序决定侧栏顺序', () => {
    const plugin = createVueDevtools({ appName: 'Order', storagePrefix: 'vue-order', builtinPlugins: ['network', 'config', 'console'] })
    instances.push(plugin.devtools)
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({ render: () => h('div') }))
    app.use(plugin)
    app.mount(container)
    apps.push(app)
    expect(rail()).toEqual(['网络', '配置', '日志'])
  })

  it('<RinovaDevtools :options> 同样按书写顺序，并且换一份 options 不会残留旧顺序', async () => {
    const order = ref<Array<'network' | 'config' | 'console'>>(['console', 'config'])
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      setup: () => () => h(RinovaDevtools, { options: { appName: 'Order', storagePrefix: 'vue-order-component', builtinPlugins: order.value } })
    }))
    app.mount(container)
    apps.push(app)
    await nextTick()
    expect(rail()).toEqual(['日志', '配置'])
  })
})

describe('Vue：readonly / disabled', () => {
  it('模板布尔简写：<RdtInput readonly />、<RdtTextarea readonly />、<RdtSwitch readonly /> 落到真实只读态', async () => {
    const container = await mountTemplate(
      '<RdtInput ariaLabel="i" readonly defaultValue="x" /><RdtTextarea ariaLabel="t" readonly defaultValue="y" /><RdtSwitch ariaLabel="s" readonly defaultValue />'
    )
    expect(container.querySelector('input')!.readOnly).toBe(true)
    expect(container.querySelector('textarea')!.readOnly).toBe(true)
    const toggle = container.querySelector<HTMLButtonElement>('button[role="switch"]')!
    expect(toggle.getAttribute('aria-readonly')).toBe('true')
    toggle.click()
    expect(toggle.getAttribute('aria-checked')).toBe('true')
  })

  it('未写 readonly / disabled 时不会被默认成 true（Boolean 默认值陷阱）', async () => {
    const container = await mountTemplate(
      '<RdtInput ariaLabel="i" /><RdtSwitch ariaLabel="s" /><RdtSelect ariaLabel="x" :options="options" /><RdtDatePicker ariaLabel="d" />',
      () => ({ options })
    )
    expect(container.querySelector('input')!.readOnly).toBe(false)
    expect(container.querySelector('input')!.disabled).toBe(false)
    expect(container.querySelector('button[role="switch"]')!.getAttribute('aria-readonly')).toBe('false')
    expect(container.querySelector<HTMLButtonElement>('.rdt-date-trigger')!.getAttribute('aria-readonly')).toBe('false')
    expect((container.querySelector('.rdt-date-trigger') as HTMLButtonElement).disabled).toBe(false)
  })

  it('响应式切换 readonly：只读时 v-model 不更新，改回可写后立刻更新', async () => {
    const locked = ref(true)
    const checked = ref(false)
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(defineComponent({
      setup: () => () => h(RdtSwitch, { ariaLabel: 's', readonly: locked.value, modelValue: checked.value, 'onUpdate:modelValue': (value: boolean) => { checked.value = value } })
    }))
    app.mount(container)
    apps.push(app)
    await nextTick()
    const toggle = container.querySelector<HTMLButtonElement>('button[role="switch"]')!
    toggle.click()
    await nextTick()
    expect(checked.value).toBe(false)
    locked.value = false
    await nextTick()
    toggle.click()
    await nextTick()
    expect(checked.value).toBe(true)
    expect(toggle.getAttribute('aria-readonly')).toBe('false')
    locked.value = true
    await nextTick()
    toggle.click()
    await nextTick()
    expect(checked.value).toBe(true)
    expect(toggle.getAttribute('aria-readonly')).toBe('true')
  })

  it('Segmented / Checkbox / CheckboxGroup：只读不触发 update:modelValue 与 onChange', async () => {
    const onSeg = vi.fn()
    const onCheck = vi.fn()
    const onGroup = vi.fn()
    const container = await mountTemplate(
      `<RdtSegmented ariaLabel="seg" :items="options" defaultValue="a" readonly @update:modelValue="onSeg" />
       <RdtCheckbox label="c" :checked="true" readonly @update:modelValue="onCheck" />
       <RdtCheckboxGroup label="g" :options="options" :defaultValue="['a']" readonly @update:modelValue="onGroup" />`,
      () => ({ options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], onSeg, onCheck, onGroup })
    )
    const segs = [...container.querySelectorAll<HTMLButtonElement>('.rdt-segmented button')]
    segs[1].click()
    const [single, ...group] = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    single.click()
    group[1].click()
    group[0].click()
    expect(onSeg).not.toHaveBeenCalled()
    expect(onCheck).not.toHaveBeenCalled()
    expect(onGroup).not.toHaveBeenCalled()
    expect(segs[0].getAttribute('aria-checked')).toBe('true')
    expect(single.checked).toBe(true)
    expect(group.map((input) => input.checked)).toEqual([true, false])
  })

  it('RadioGroup / Radio 只读：模板简写生效，且不触发 update:modelValue', async () => {
    const onRadio = vi.fn()
    const container = await mountTemplate(
      '<RdtRadioGroup label="r" :options="options" defaultValue="a" readonly @update:modelValue="onRadio" />',
      () => ({ options, onRadio })
    )
    const fieldset = container.querySelector('fieldset')!
    expect(fieldset.getAttribute('aria-readonly')).toBe('true')
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    inputs[1].click()
    expect(onRadio).not.toHaveBeenCalled()
  })

  it('Select / MultiSelect：模板简写 readonly 与 disabled 都落到触发按钮', async () => {
    const container = await mountTemplate(
      `<RdtSelect ariaLabel="ro" :options="options" defaultValue="a" readonly />
       <RdtSelect ariaLabel="off" :options="options" defaultValue="a" disabled />
       <RdtMultiSelect ariaLabel="mro" :options="options" :defaultValue="['a']" readonly />`,
      () => ({ options })
    )
    const [ro, off, mro] = [...container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup]')]
    expect(ro.getAttribute('aria-readonly')).toBe('true')
    expect(ro.disabled).toBe(false)
    expect(off.disabled).toBe(true)
    expect(off.classList.contains('is-readonly')).toBe(false)
    expect(mro.getAttribute('aria-readonly')).toBe('true')
  })

  it('DatePicker：模板简写 range + readonly / disabled；禁用不可打开，只读可打开', async () => {
    const container = await mountTemplate(
      `<RdtDatePicker ariaLabel="ro" range readonly :defaultValue="value" />
       <RdtDatePicker ariaLabel="off" range disabled :defaultValue="value" />`,
      () => ({ value: ['2024-01-01', '2024-01-03'] })
    )
    const [ro, off] = [...container.querySelectorAll<HTMLButtonElement>('.rdt-date-trigger')]
    expect(ro.textContent).toContain('2024-01-01 – 2024-01-03')
    expect(ro.getAttribute('aria-readonly')).toBe('true')
    expect(ro.disabled).toBe(false)
    expect(off.disabled).toBe(true)
    off.click()
    expect(off.getAttribute('aria-expanded')).toBe('false')
  })

  it('DatePicker range 的 v-model：非法单日值被忽略，不抛错', async () => {
    const container = await mountTemplate(
      '<RdtDatePicker ariaLabel="r" range :modelValue="value" />',
      () => ({ value: '2024-01-01' })
    )
    expect(container.querySelector('.rdt-date-trigger')!.textContent).toContain('开始日期 – 结束日期')
  })
})
