/**
 * 第二批功能验收补测（React 适配器）：
 * - 需求 9：builtinPlugins 书写顺序经 createReactDevtools / <RinovaDevtools> 传入后的侧栏表现。
 * - 需求 11：disabled / readonly 经 React 包装的行为（受控 / 非受控、动态切换、事件、DatePicker 范围模式）。
 */
import { act, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createReactDevtools, RdtCheckbox, RdtCheckboxGroup, RdtDatePicker, RdtInput, RdtMultiSelect, RdtRadioGroup,
  RdtSegmented, RdtSelect, RdtSwitch, RdtTextarea, RinovaDevtools
} from '../src/index'

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(node: ReactNode): void {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => { root!.render(node) })
}

beforeEach(() => { localStorage.clear() })
afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
})

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
const rail = () => {
  const shadow = document.querySelector('rinova-devtools')!.shadowRoot!
  return [...shadow.querySelectorAll('.rdt-rail__item')].map((button) => button.getAttribute('aria-label'))
}

describe('React：builtinPlugins 顺序', () => {
  it('createReactDevtools 的书写顺序决定侧栏顺序', () => {
    const { Provider } = createReactDevtools({ appName: 'Order', storagePrefix: 'react-order', enabled: true, builtinPlugins: ['network', 'config', 'console'] })
    render(<Provider>{null}</Provider>)
    expect(rail()).toEqual(['网络', '配置', '日志'])
  })

  it('<RinovaDevtools builtinPlugins> 同样按书写顺序，含 settings 固定在内置之后', () => {
    render(<RinovaDevtools appName="Order" storagePrefix="react-order-component" enabled builtinPlugins={['settings', 'console', 'config']}>{null}</RinovaDevtools>)
    expect(rail()).toEqual(['日志', '配置', '设置'])
  })
})

describe('React：readonly / disabled', () => {
  it('Input / Textarea / Switch：readonly 与 disabled 落到真实元素', () => {
    render(<>
      <RdtInput ariaLabel="i" readonly defaultValue="x" />
      <RdtInput ariaLabel="off" disabled defaultValue="x" />
      <RdtTextarea ariaLabel="t" readonly defaultValue="y" />
      <RdtSwitch ariaLabel="s" readonly defaultValue />
    </>)
    const [ro, off] = [...container!.querySelectorAll('input')]
    expect(ro.readOnly).toBe(true)
    expect(ro.disabled).toBe(false)
    expect(off.disabled).toBe(true)
    expect(container!.querySelector('textarea')!.readOnly).toBe(true)
    const toggle = container!.querySelector<HTMLButtonElement>('button[role="switch"]')!
    act(() => toggle.click())
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(toggle.getAttribute('aria-readonly')).toBe('true')
  })

  it('受控 Switch：readonly 时 onChange 不触发，切回可写后立即生效', () => {
    const changes: boolean[] = []
    function Probe() {
      const [locked, setLocked] = useState(true)
      const [value, setValue] = useState(false)
      return <>
        <RdtSwitch ariaLabel="s" value={value} readonly={locked} onChange={(next) => { changes.push(next); setValue(next) }} />
        <button type="button" id="unlock" onClick={() => setLocked(false)}>unlock</button>
      </>
    }
    render(<Probe />)
    const toggle = container!.querySelector<HTMLButtonElement>('button[role="switch"]')!
    act(() => toggle.click())
    expect(changes).toEqual([])
    act(() => (container!.querySelector('#unlock') as HTMLButtonElement).click())
    expect(toggle.getAttribute('aria-readonly')).toBe('false')
    act(() => toggle.click())
    expect(changes).toEqual([true])
    expect(toggle.getAttribute('aria-checked')).toBe('true')
  })

  it('Segmented / Checkbox / CheckboxGroup / RadioGroup：只读不触发 onChange，选中状态不变', () => {
    const onChange = vi.fn()
    render(<>
      <RdtSegmented ariaLabel="seg" items={options} defaultValue="a" readonly onChange={onChange} />
      <RdtCheckbox label="c" checked readonly onChange={onChange} />
      <RdtCheckboxGroup label="g" options={options} defaultValue={['a']} readonly onChange={onChange} />
      <RdtRadioGroup label="r" options={options} defaultValue="a" readonly onChange={onChange} />
    </>)
    const segs = [...container!.querySelectorAll<HTMLButtonElement>('.rdt-segmented button')]
    act(() => segs[1].click())
    const checks = [...container!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    act(() => { checks.forEach((input) => input.click()) })
    const radios = [...container!.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    act(() => radios[1].click())
    expect(onChange).not.toHaveBeenCalled()
    expect(segs[0].getAttribute('aria-checked')).toBe('true')
    expect(checks.map((input) => input.checked)).toEqual([true, true, false])
  })

  it('Select / MultiSelect：readonly 与 disabled 落到触发按钮', () => {
    render(<>
      <RdtSelect ariaLabel="ro" options={options} defaultValue="a" readonly />
      <RdtSelect ariaLabel="off" options={options} defaultValue="a" disabled />
      <RdtMultiSelect ariaLabel="mro" options={options} defaultValue={['a']} readonly />
    </>)
    const [ro, off, mro] = [...container!.querySelectorAll<HTMLButtonElement>('button[aria-haspopup]')]
    expect(ro.getAttribute('aria-readonly')).toBe('true')
    expect(ro.disabled).toBe(false)
    expect(off.disabled).toBe(true)
    expect(off.classList.contains('is-readonly')).toBe(false)
    expect(mro.getAttribute('aria-readonly')).toBe('true')
  })

  it('DatePicker：范围 + readonly 可打开不可改，disabled 不可打开；非法单日值被忽略', () => {
    const onChange = vi.fn()
    render(<>
      <RdtDatePicker ariaLabel="ro" range readonly defaultValue={['2024-01-01', '2024-01-03']} onChange={onChange} />
      <RdtDatePicker ariaLabel="off" range disabled defaultValue={['2024-01-01', '2024-01-03']} />
      <RdtDatePicker ariaLabel="bad" range value={'2024-01-01' as never} />
    </>)
    const [ro, off, bad] = [...container!.querySelectorAll<HTMLButtonElement>('.rdt-date-trigger')]
    expect(ro.textContent).toContain('2024-01-01 – 2024-01-03')
    expect(ro.getAttribute('aria-readonly')).toBe('true')
    expect(ro.disabled).toBe(false)
    expect(off.disabled).toBe(true)
    act(() => off.click())
    expect(off.getAttribute('aria-expanded')).toBe('false')
    expect(bad.textContent).toContain('开始日期 – 结束日期')
    expect(onChange).not.toHaveBeenCalled()
  })
})
