import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { RdtToggle } from '../src/index'

/** 里程碑 3 需求 7：Vue 适配器 RdtToggle，口径与 RdtSwitch 一致（v-model 绑 value）。 */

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

describe('M3 RdtToggle（Vue）', () => {
  it('渲染 button.rdt-toggle，点击切换 aria-pressed 并回调 onChange', async () => {
    const onChange = vi.fn()
    const container = mount(() => h(RdtToggle, { label: '保持日志', icon: 'terminal', onChange }))
    await nextTick()
    const el = container.querySelector<HTMLButtonElement>('.rdt-toggle')!
    expect(el).not.toBeNull()
    expect(el.getAttribute('aria-pressed')).toBe('false')
    expect(el.querySelector('svg.rdt-icon')).not.toBeNull()
    el.click()
    await nextTick()
    expect(onChange).toHaveBeenCalledWith(true)
    expect(el.getAttribute('aria-pressed')).toBe('true')
  })

  it('v-model 受控：点击触发 update:modelValue，外部值回写 aria-pressed', async () => {
    const pressed = ref(false)
    const container = mount(() => h(RdtToggle, {
      label: '受控',
      modelValue: pressed.value,
      'onUpdate:modelValue': (value: boolean) => { pressed.value = value }
    }))
    await nextTick()
    const el = container.querySelector<HTMLButtonElement>('.rdt-toggle')!
    el.click()
    await nextTick()
    expect(pressed.value).toBe(true)
    expect(el.getAttribute('aria-pressed')).toBe('true')
    // 外部再改回，组件跟随
    pressed.value = false
    await nextTick()
    expect(el.getAttribute('aria-pressed')).toBe('false')
  })

  it('defaultValue 布尔简写与 disabled / readonly 透传', async () => {
    const onChange = vi.fn()
    const container = mount(() => h('div', [
      h(RdtToggle, { label: '初始开', defaultValue: true }),
      h(RdtToggle, { label: '禁用', disabled: true, onChange }),
      h(RdtToggle, { label: '只读', readonly: true, onChange })
    ]))
    await nextTick()
    const [initial, disabled, readonly] = [...container.querySelectorAll<HTMLButtonElement>('.rdt-toggle')]
    expect(initial.getAttribute('aria-pressed')).toBe('true')
    disabled.click()
    readonly.click()
    await nextTick()
    expect(onChange).not.toHaveBeenCalled()
    expect(disabled.disabled).toBe(true)
    expect(readonly.disabled).toBe(false)
    expect(readonly.classList.contains('is-readonly')).toBe(true)
    expect(readonly.getAttribute('aria-pressed')).toBe('false')
  })
})
