import { expect, it, vi } from 'vitest'
import { CheckboxGroup, Input, RadioGroup, button, checkbox, mount, radio, radioGroup, segmented, switchControl } from '../src/index'
import { click, press, type } from './helpers'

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
  const loading = button('Run', { loading: true })
  expect(loading.disabled).toBe(true)
  expect(loading.getAttribute('aria-busy')).toBe('true')
  expect(loading.querySelector('.rdt-spinner')).toBeTruthy()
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

it('renders a spinner while loading and sizes component icons with tokens', () => {
  const idle = button('Save', { icon: 'plus' })
  const icon = idle.querySelector('svg')!
  expect(idle.querySelector('.rdt-spinner')).toBeNull()
  expect(icon.getAttribute('width')).toBeNull()
  expect(icon.style.width).toBe('var(--rdt-icon-sm)')
  expect(icon.style.height).toBe('var(--rdt-icon-sm)')

  const loading = button('', { icon: 'plus', loading: true, ariaLabel: '保存' })
  expect(loading.disabled).toBe(true)
  expect(loading.classList.contains('rdt-btn--icon-only')).toBe(true)
  expect(loading.querySelector('.rdt-spinner')).toBeTruthy()
  expect(loading.querySelector('svg')).toBeNull()
})

it('exposes radiogroup semantics and arrow-key navigation on segmented controls', () => {
  const pick = vi.fn()
  const el = segmented(
    [{ value: 'sm', label: '小' }, { value: 'md', label: '中' }, { value: 'lg', label: '大' }],
    'md',
    pick,
    { ariaLabel: '尺寸' }
  )
  document.body.append(el)
  try {
    const items = [...el.querySelectorAll<HTMLButtonElement>('.rdt-segmented__item')]
    expect(el.getAttribute('role')).toBe('radiogroup')
    expect(el.getAttribute('aria-label')).toBe('尺寸')
    expect(items.map((item) => item.getAttribute('role'))).toEqual(['radio', 'radio', 'radio'])
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(items.map((item) => item.tabIndex)).toEqual([-1, 0, -1])

    items[1].focus()
    press('ArrowRight', {}, items[1])
    expect(pick).toHaveBeenLastCalledWith('lg')
    expect(document.activeElement).toBe(items[2])
    expect(items[2].getAttribute('aria-checked')).toBe('true')
    expect(items[2].tabIndex).toBe(0)
    expect(items[1].tabIndex).toBe(-1)

    press('ArrowRight', {}, items[2])
    expect(pick).toHaveBeenLastCalledWith('sm')
    expect(document.activeElement).toBe(items[0])

    press('ArrowLeft', {}, items[0])
    expect(pick).toHaveBeenLastCalledWith('lg')
    expect(document.activeElement).toBe(items[2])

    press('ArrowUp', {}, items[2])
    expect(pick).toHaveBeenLastCalledWith('md')
    expect(document.activeElement).toBe(items[1])

    press('ArrowDown', {}, items[1])
    expect(pick).toHaveBeenLastCalledWith('lg')
    expect(document.activeElement).toBe(items[2])
  } finally {
    el.remove()
  }
})

