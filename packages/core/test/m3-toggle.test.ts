import { describe, expect, it, vi } from 'vitest'
import { Toggle, mount, toggle } from '../src/index'

/**
 * 里程碑 3 需求 7：Toggle 按钮式开关。
 * 语义：aria-pressed 暴露开 / 关；disabled / readonly / loading 与表单控件同口径。
 */
describe('M3 Toggle 按钮式开关', () => {
  it('渲染为 button.rdt-toggle，aria-pressed 暴露开关态，名称取可见文案', () => {
    const handle = mount(Toggle, { label: '保持日志', defaultValue: true }, document.body)
    try {
      expect(handle.el.tagName).toBe('BUTTON')
      expect(handle.el.type).toBe('button')
      expect(handle.el.classList.contains('rdt-toggle')).toBe(true)
      expect(handle.el.getAttribute('aria-pressed')).toBe('true')
      // 有可见文案时以文案为无障碍名称
      expect(handle.el.getAttribute('aria-label')).toBe('保持日志')
      expect(handle.el.textContent).toContain('保持日志')
    } finally {
      handle.dispose()
    }
  })

  it('非受控：点击切换 aria-pressed 并回调 onChange / emit change', () => {
    const onChange = vi.fn()
    const handle = mount(Toggle, { label: '静音', onChange }, document.body)
    const emitted: boolean[] = []
    const off = handle.on('change', (value) => emitted.push(value))
    try {
      expect(handle.el.getAttribute('aria-pressed')).toBe('false')
      handle.el.click()
      expect(onChange).toHaveBeenCalledWith(true)
      expect(emitted).toEqual([true])
      expect(handle.el.getAttribute('aria-pressed')).toBe('true')
      handle.el.click()
      expect(onChange).toHaveBeenLastCalledWith(false)
      expect(emitted).toEqual([true, false])
      expect(handle.el.getAttribute('aria-pressed')).toBe('false')
    } finally {
      off()
      handle.dispose()
    }
  })

  it('受控：传 value 时点击只发事件不自切，setProps 同步外部状态', () => {
    const onChange = vi.fn()
    const handle = mount(Toggle, { label: '受控', value: false, onChange }, document.body)
    try {
      handle.el.click()
      expect(onChange).toHaveBeenCalledWith(true)
      expect(handle.el.getAttribute('aria-pressed')).toBe('false')
      handle.setProps({ label: '受控', value: true, onChange })
      expect(handle.el.getAttribute('aria-pressed')).toBe('true')
      handle.setProps({ label: '受控', value: false, onChange })
      expect(handle.el.getAttribute('aria-pressed')).toBe('false')
    } finally {
      handle.dispose()
    }
  })

  it('disabled 不可点击也不切换；readonly 不挂 disabled、可聚焦但不切换', () => {
    const disabledChange = vi.fn()
    const readonlyChange = vi.fn()
    const disabled = mount(Toggle, { label: '禁用', defaultValue: true, disabled: true, onChange: disabledChange }, document.body)
    const readonly = mount(Toggle, { label: '只读', readonly: true, onChange: readonlyChange }, document.body)
    try {
      disabled.el.click()
      readonly.el.click()
      expect(disabledChange).not.toHaveBeenCalled()
      expect(readonlyChange).not.toHaveBeenCalled()
      expect(disabled.el.disabled).toBe(true)
      // 禁用的开态仍可辨：aria-pressed 保持 true
      expect(disabled.el.getAttribute('aria-pressed')).toBe('true')
      // 只读保持可聚焦：不用 disabled，挂 is-readonly 虚线标记
      expect(readonly.el.disabled).toBe(false)
      expect(readonly.el.classList.contains('is-readonly')).toBe(true)
      expect(readonly.el.getAttribute('aria-readonly')).toBe('true')
      expect(readonly.el.getAttribute('aria-pressed')).toBe('false')
    } finally {
      disabled.dispose()
      readonly.dispose()
    }
  })

  it('disabled 与 readonly 同设按禁用处理：不挂 is-readonly', () => {
    const handle = mount(Toggle, { label: '禁用只读', disabled: true, readonly: true }, document.body)
    try {
      expect(handle.el.disabled).toBe(true)
      expect(handle.el.classList.contains('is-readonly')).toBe(false)
      expect(handle.el.getAttribute('aria-readonly')).toBe('true')
    } finally {
      handle.dispose()
    }
  })

  it('readonly 随 setProps 切换：改回可写后立即恢复切换', () => {
    const onChange = vi.fn()
    const handle = mount(Toggle, { label: '只读切换', readonly: true, onChange }, document.body)
    try {
      handle.el.click()
      expect(onChange).not.toHaveBeenCalled()
      handle.setProps({ label: '只读切换', readonly: false, onChange })
      expect(handle.el.classList.contains('is-readonly')).toBe(false)
      handle.el.click()
      expect(onChange).toHaveBeenCalledWith(true)
      expect(handle.el.getAttribute('aria-pressed')).toBe('true')
    } finally {
      handle.dispose()
    }
  })

  it('仅图标时由 ariaLabel 提供名称，渲染图标与方形类；sm 档挂尺寸类', () => {
    const iconOnly = mount(Toggle, { icon: 'eye', ariaLabel: '锁定滚动', title: '锁定滚动' }, document.body)
    const small = mount(Toggle, { label: '小号', size: 'sm' }, document.body)
    try {
      expect(iconOnly.el.getAttribute('aria-label')).toBe('锁定滚动')
      expect(iconOnly.el.title).toBe('锁定滚动')
      expect(iconOnly.el.classList.contains('rdt-toggle--icon-only')).toBe(true)
      expect(iconOnly.el.querySelector('svg.rdt-icon')).not.toBeNull()
      expect(iconOnly.el.textContent).toBe('')
      expect(small.el.classList.contains('rdt-toggle--sm')).toBe(true)
    } finally {
      iconOnly.dispose()
      small.dispose()
    }
  })

  it('loading 等价禁用：不可点击、置 aria-busy，图标换成 spinner', () => {
    const onChange = vi.fn()
    const handle = mount(Toggle, { label: '加载', icon: 'zap', loading: true, onChange }, document.body)
    try {
      expect(handle.el.disabled).toBe(true)
      expect(handle.el.getAttribute('aria-busy')).toBe('true')
      expect(handle.el.querySelector('.rdt-spinner')).not.toBeNull()
      expect(handle.el.querySelector('svg.rdt-icon')).toBeNull()
      handle.el.click()
      expect(onChange).not.toHaveBeenCalled()
    } finally {
      handle.dispose()
    }
  })

  it('toggle() 工厂把 value 映射为内部初值，返回可交互按钮', () => {
    const el = toggle({ label: '工厂', icon: 'terminal', value: true })
    document.body.append(el)
    try {
      expect(el.classList.contains('rdt-toggle')).toBe(true)
      expect(el.getAttribute('aria-pressed')).toBe('true')
      el.click()
      expect(el.getAttribute('aria-pressed')).toBe('false')
    } finally {
      el.remove()
    }
  })
})
