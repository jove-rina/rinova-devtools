import { act, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RdtToggle } from '../src/index'

/** 里程碑 3 需求 7：React 适配器 RdtToggle，口径与 RdtSwitch 一致（value + onChange 受控）。 */

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(node: ReactNode): HTMLDivElement {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => { root!.render(node) })
  return container
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
  document.body.innerHTML = ''
})

describe('M3 RdtToggle（React）', () => {
  it('渲染 button.rdt-toggle，点击切换 aria-pressed 并回调 onChange', () => {
    const onChange = vi.fn()
    const node = render(<RdtToggle label="保持日志" icon="terminal" onChange={onChange} />)
    const el = node.querySelector<HTMLButtonElement>('.rdt-toggle')!
    expect(el).not.toBeNull()
    expect(el.getAttribute('aria-pressed')).toBe('false')
    expect(el.querySelector('svg.rdt-icon')).not.toBeNull()
    act(() => el.click())
    expect(onChange).toHaveBeenCalledWith(true)
    expect(el.getAttribute('aria-pressed')).toBe('true')
  })

  it('受控：value + onChange 由父组件回写 aria-pressed', () => {
    function Demo() {
      const [on, setOn] = useState(false)
      return <RdtToggle label="受控" value={on} onChange={setOn} />
    }
    const node = render(<Demo />)
    const el = node.querySelector<HTMLButtonElement>('.rdt-toggle')!
    expect(el.getAttribute('aria-pressed')).toBe('false')
    act(() => el.click())
    expect(el.getAttribute('aria-pressed')).toBe('true')
    act(() => el.click())
    expect(el.getAttribute('aria-pressed')).toBe('false')
  })

  it('defaultValue 初值与 disabled / readonly 透传', () => {
    const onChange = vi.fn()
    const node = render(
      <div>
        <RdtToggle label="初始开" defaultValue />
        <RdtToggle label="禁用" disabled onChange={onChange} />
        <RdtToggle label="只读" readonly onChange={onChange} />
      </div>
    )
    const [initial, disabled, readonly] = [...node.querySelectorAll<HTMLButtonElement>('.rdt-toggle')]
    expect(initial.getAttribute('aria-pressed')).toBe('true')
    act(() => disabled.click())
    act(() => readonly.click())
    expect(onChange).not.toHaveBeenCalled()
    expect(disabled.disabled).toBe(true)
    expect(readonly.disabled).toBe(false)
    expect(readonly.classList.contains('is-readonly')).toBe(true)
    expect(readonly.getAttribute('aria-pressed')).toBe('false')
  })
})
