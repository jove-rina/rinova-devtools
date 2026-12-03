/**
 * 第二批功能验收补测：需求 11 的 disabled / readonly 在内核各表单控件上的行为。
 * 已有测试只覆盖 Input / Select / Switch / DatePicker 的 readonly；这里补 Segmented、Checkbox、Radio、
 * CheckboxGroup、RadioGroup、Textarea、MultiSelect，以及 disabled 的对照。
 */
import { describe, expect, it, vi } from 'vitest'
import { Checkbox, CheckboxGroup, Input, MultiSelect, Radio, RadioGroup, Segmented, Select, Switch, Textarea, mount } from '../src/index'
import { mountDevtools, press, q, shadow, type } from './helpers'

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C', disabled: true }]
const checks = (root: Element) => [...root.querySelectorAll<HTMLInputElement>('input')].map((input) => input.checked)

/** jsdom 没有布局：弹层要求锚点可见（getClientRects 非空），所以挂在已打开的面板里并 mock 矩形。 */
function visibleIn(el: HTMLElement) {
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect)
}
const popupOption = (label: string) =>
  [...shadow().querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent === label)!

describe('readonly：可读、可聚焦、不改值、不触发 onChange', () => {
  it('Textarea：readOnly 为真但不 disabled，可聚焦，输入不会进入 onInput 之外的状态', () => {
    const handle = mount(Textarea, { defaultValue: 'x', readonly: true, ariaLabel: '备注' }, document.body)
    try {
      expect(handle.el.readOnly).toBe(true)
      expect(handle.el.disabled).toBe(false)
      handle.setProps({ defaultValue: 'x', readonly: false, ariaLabel: '备注' })
      expect(handle.el.readOnly).toBe(false)
    } finally {
      handle.dispose()
    }
  })

  it('Segmented：点击与方向键都不改值、不回调；按钮不 disabled，仍可聚焦；aria-readonly 为 true', () => {
    const onChange = vi.fn()
    const handle = mount(Segmented, { items: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], defaultValue: 'a', readonly: true, onChange }, document.body)
    try {
      const buttons = [...handle.el.querySelectorAll<HTMLButtonElement>('button')]
      buttons[1].click()
      buttons[0].focus()
      press('ArrowRight', {}, buttons[0])
      press('End', {}, buttons[0])
      expect(onChange).not.toHaveBeenCalled()
      expect(buttons.map((button) => button.getAttribute('aria-checked'))).toEqual(['true', 'false'])
      expect(buttons.every((button) => !button.disabled)).toBe(true)
      expect(handle.el.getAttribute('aria-readonly')).toBe('true')
      expect(handle.el.classList.contains('is-readonly')).toBe(true)
    } finally {
      handle.dispose()
    }
  })

  it('Segmented：disabled 时按钮全部 disabled、tabIndex 为 -1，且不带 is-readonly', () => {
    const onChange = vi.fn()
    const handle = mount(Segmented, { items: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], defaultValue: 'a', disabled: true, readonly: true, onChange }, document.body)
    try {
      const buttons = [...handle.el.querySelectorAll<HTMLButtonElement>('button')]
      expect(buttons.every((button) => button.disabled && button.tabIndex === -1)).toBe(true)
      expect(handle.el.classList.contains('is-readonly')).toBe(false)
      buttons[1].click()
      expect(onChange).not.toHaveBeenCalled()
    } finally {
      handle.dispose()
    }
  })

  it('Checkbox：只读点击后勾选状态回写，不回调；disabled 同样不回调', () => {
    const onChange = vi.fn()
    const handle = mount(Checkbox, { label: 'A', checked: true, readonly: true, onChange }, document.body)
    try {
      const input = handle.el.querySelector('input')!
      input.click()
      expect(input.checked).toBe(true)
      expect(onChange).not.toHaveBeenCalled()
      expect(input.getAttribute('aria-readonly')).toBe('true')
      handle.setProps({ label: 'A', defaultChecked: false, checked: false, readonly: true, onChange })
      input.click()
      expect(input.checked).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
      handle.setProps({ label: 'A', checked: false, readonly: false, disabled: true, onChange })
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('aria-readonly')).toBe(false)
    } finally {
      handle.dispose()
    }
  })

  it('CheckboxGroup：只读点任一项都不改值、不回调；disabled 选项在非只读下也不回调', () => {
    const onChange = vi.fn()
    const readonly = mount(CheckboxGroup, { label: '复选', options, defaultValue: ['a'], readonly: true, onChange }, document.body)
    try {
      const inputs = [...readonly.el.querySelectorAll<HTMLInputElement>('input')]
      inputs[1].click()
      inputs[0].click()
      expect(checks(readonly.el)).toEqual([true, false, false])
      expect(onChange).not.toHaveBeenCalled()
      expect(readonly.el.getAttribute('aria-readonly')).toBe('true')
    } finally {
      readonly.dispose()
    }
    const live = mount(CheckboxGroup, { label: '复选', options, defaultValue: ['a'], onChange }, document.body)
    try {
      const inputs = [...live.el.querySelectorAll<HTMLInputElement>('input')]
      expect(inputs[2].disabled).toBe(true)
      inputs[1].click()
      expect(onChange).toHaveBeenLastCalledWith(['a', 'b'])
    } finally {
      live.dispose()
    }
  })

  it('RadioGroup：非只读下点选会切换并回调（对照）；整组 disabled 时 fieldset 与各项都 disabled', () => {
    const onChange = vi.fn()
    const live = mount(RadioGroup, { label: '单选', options, defaultValue: 'a', onChange }, document.body)
    try {
      const inputs = [...live.el.querySelectorAll<HTMLInputElement>('input')]
      inputs[1].click()
      expect(checks(live.el)).toEqual([false, true, false])
      expect(onChange).toHaveBeenLastCalledWith('b')
    } finally {
      live.dispose()
    }
    const off = mount(RadioGroup, { label: '单选', options, defaultValue: 'a', disabled: true, onChange }, document.body)
    try {
      expect(off.el.disabled).toBe(true)
      expect([...off.el.querySelectorAll<HTMLInputElement>('input')].every((input) => input.disabled)).toBe(true)
    } finally {
      off.dispose()
    }
  })

  // 已知缺陷 FT-M2-B2-D2：只读 RadioGroup / Radio 点击未选中项后，原本选中的那一项被浏览器取消勾选，且没有被回写，
  // 结果整组一个都没选中。期望：保持 [true, false, false]。修复后本用例会「意外通过」，届时把 it.fails 改回 it。
  it.fails('只读 RadioGroup 点击其他项后，原选中项应保持选中（已知缺陷 FT-M2-B2-D2）', () => {
    const onChange = vi.fn()
    const handle = mount(RadioGroup, { label: '单选', options, defaultValue: 'a', readonly: true, onChange }, document.body)
    try {
      const inputs = [...handle.el.querySelectorAll<HTMLInputElement>('input')]
      inputs[1].click()
      expect(onChange).not.toHaveBeenCalled()
      expect(checks(handle.el)).toEqual([true, false, false])
    } finally {
      handle.dispose()
    }
  })

  it.fails('只读独立 Radio 同名成对时，点击另一枚后原选中项应保持选中（已知缺陷 FT-M2-B2-D2）', () => {
    const a = mount(Radio, { label: 'A', name: 'ro-pair', value: 'a', checked: true, readonly: true }, document.body)
    const b = mount(Radio, { label: 'B', name: 'ro-pair', value: 'b', checked: false, readonly: true }, document.body)
    try {
      b.el.querySelector('input')!.click()
      expect(a.el.querySelector('input')!.checked).toBe(true)
      expect(b.el.querySelector('input')!.checked).toBe(false)
    } finally {
      a.dispose()
      b.dispose()
    }
  })

  it('MultiSelect：只读能打开列表但点选项不改值、不回调，键盘 Enter / Delete 无效，清除按钮隐藏', () => {
    mountDevtools().open()
    const onChange = vi.fn()
    const handle = mount(MultiSelect, { ariaLabel: '多选', options, defaultValue: ['a'], readonly: true, clearable: true, onChange }, q<HTMLElement>('.rdt-root'))
    visibleIn(handle.el)
    try {
      handle.el.click()
      expect(handle.el.getAttribute('aria-expanded')).toBe('true')
      popupOption('B').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      press('Enter', {}, handle.el)
      press('Delete', {}, handle.el)
      expect(onChange).not.toHaveBeenCalled()
      expect(popupOption('A').getAttribute('aria-selected')).toBe('true')
      expect(popupOption('B').getAttribute('aria-selected')).toBe('false')
      expect(handle.el.getAttribute('aria-readonly')).toBe('true')
      expect(shadow().querySelector<HTMLElement>('.rdt-select-clear')!.hidden).toBe(true)
    } finally {
      handle.dispose()
    }
  })

  it('readonly 随 setProps 切换：改回可写后立即可改值（Input / Switch / Select）', () => {
    const inputChange = vi.fn()
    const switchChange = vi.fn()
    const selectChange = vi.fn()
    mountDevtools().open()
    const root = q<HTMLElement>('.rdt-root')
    const input = mount(Input, { defaultValue: 'a', readonly: true, onInput: inputChange }, root)
    const toggle = mount(Switch, { ariaLabel: '开关', defaultValue: false, readonly: true, onChange: switchChange }, root)
    const select = mount(Select, { ariaLabel: '选择', options, defaultValue: 'a', readonly: true, onChange: selectChange }, root)
    visibleIn(select.el)
    try {
      const field = input.el.querySelector('input')!
      toggle.el.click()
      expect(switchChange).not.toHaveBeenCalled()
      toggle.setProps({ ariaLabel: '开关', defaultValue: false, readonly: false, onChange: switchChange })
      toggle.el.click()
      expect(switchChange).toHaveBeenCalledWith(true)
      expect(toggle.el.classList.contains('is-readonly')).toBe(false)
      input.setProps({ defaultValue: 'a', readonly: false, onInput: inputChange })
      expect(field.readOnly).toBe(false)
      type(field, 'b')
      expect(inputChange).toHaveBeenCalledWith('b')
      select.el.click()
      popupOption('B').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(selectChange).not.toHaveBeenCalled()
      select.el.click()
      select.setProps({ ariaLabel: '选择', options, defaultValue: 'a', readonly: false, onChange: selectChange })
      select.el.click()
      popupOption('B').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(selectChange).toHaveBeenCalledWith('b')
    } finally {
      input.dispose()
      toggle.dispose()
      select.dispose()
    }
  })

  it('disabled 与 readonly 同时给出时，disabled 优先：不显示只读样式', () => {
    const toggle = mount(Switch, { ariaLabel: '开关', defaultValue: true, disabled: true, readonly: true })
    const select = mount(Select, { ariaLabel: '选择', options, defaultValue: 'a', disabled: true, readonly: true }, document.body)
    try {
      expect(toggle.el.disabled).toBe(true)
      expect(toggle.el.classList.contains('is-readonly')).toBe(false)
      expect(select.el.classList.contains('is-readonly')).toBe(false)
    } finally {
      toggle.dispose()
      select.dispose()
    }
  })
})
