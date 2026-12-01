import { expect, it, vi } from 'vitest'
import { CheckboxGroup, Input, RadioGroup, button, checkbox, mount, radio, radioGroup, switchControl } from '../src/index'
import { click, type } from './helpers'

it('updates an input in place and stops dispatching after disposal', () => {
  const parent = document.createElement('div')
  const handle = mount(Input, { defaultValue: 'a', placeholder: 'Filter' }, parent)
  const input = handle.el
  const first = vi.fn()
  const second = vi.fn()
  const off = handle.on('input', first)
  handle.on('input', second)
  type(input, 'b')
  expect(first).toHaveBeenCalledWith('b')
  off()

  handle.setProps({ value: 'c', readonly: true })
  expect(parent.firstChild).toBe(input)
  expect(input.value).toBe('c')
  expect(input.placeholder).toBe('')
  expect(input.readOnly).toBe(true)
  type(input, 'd')
  expect(first).toHaveBeenCalledTimes(1)
  expect(second).toHaveBeenLastCalledWith('d')

  handle.dispose()
  handle.dispose()
  expect(parent.firstChild).toBeNull()
  type(input, 'e')
  expect(second).toHaveBeenCalledTimes(2)
})

it('exposes native form behavior and an accessible switch from the factories', () => {
  const changes = vi.fn()
  const toggle = switchControl({ ariaLabel: 'Record', value: true, onChange: changes })
  click(toggle)
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  expect(changes).toHaveBeenCalledWith(false)

  const first = radio({ name: 'mode', value: 'a', label: 'A', checked: true }).querySelector('input')!
  const second = radio({ name: 'mode', value: 'b', label: 'B' }).querySelector('input')!
  const mixed = checkbox({ label: 'All', indeterminate: true }).querySelector('input')!
  const panel = document.createElement('div')
  panel.append(first.closest('label')!, second.closest('label')!, mixed.closest('label')!)
  document.body.append(panel)
  second.click()
  expect(first.checked).toBe(false)
  expect(second.checked).toBe(true)
  expect(mixed.indeterminate).toBe(true)
  expect(button('Run', { loading: true }).disabled).toBe(true)
})

it('isolates native radio groups and preserves option identity on updates', () => {
  const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
  const onChange = vi.fn()
  const props = { label: 'Mode', options, value: 'a', onChange }
  const parent = document.createElement('div')
  document.body.append(parent)
  const first = mount(RadioGroup, props, parent)
  const second = radioGroup({ label: 'Other mode', options, defaultValue: 'b' })
  parent.append(second)
  try {
    const [a, b] = first.el.querySelectorAll('input')
    const otherB = second.querySelectorAll('input')[1]
    b.click()
    expect(onChange).toHaveBeenCalledWith('b')
    expect(a.checked).toBe(true)
    expect(b.checked).toBe(false)
    first.setProps({ ...props, value: 'b', options: [...options].reverse() })
    expect(first.el.querySelector('input')).toBe(b)
    expect(b.checked).toBe(true)
    expect(otherB.checked).toBe(true)
  } finally {
    first.dispose()
    parent.remove()
  }
})

it('emits checkbox selections and ignores disabled options', () => {
  const parent = document.createElement('div')
  document.body.append(parent)
  const group = mount(CheckboxGroup, {
    label: 'Channels', defaultValue: ['a'],
    options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C', disabled: true }]
  }, parent)
  const change = vi.fn()
  group.on('change', change)
  try {
    const [a, b, c] = group.el.querySelectorAll('input')
    b.click()
    c.click()
    a.click()
    expect(change.mock.calls).toEqual([[['a', 'b']], [['b']]])
    expect(c.checked).toBe(false)
  } finally {
    group.dispose()
    parent.remove()
  }
})
