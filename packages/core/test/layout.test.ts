import { expect, it, vi } from 'vitest'
import { empty, field, mount, Section, Splitter, Toolbar } from '../src/index'
import { press } from './helpers'

it('preserves legacy field and empty signatures and accepts new options', () => {
  expect(field('Name', document.createElement('input'), 'Required').textContent).toContain('Required')
  expect(field('Name', document.createElement('input'), { error: 'Invalid' })
    .querySelector('.rdt-field__error')?.textContent).toBe('Invalid')
  expect(empty('No results', 'search').querySelector('svg')).not.toBeNull()
  const retry = document.createElement('button')
  expect(empty('No results', { action: retry }).querySelector('button')).toBe(retry)
})

it('updates a section without resetting its disclosure or replacing its content', () => {
  const input = document.createElement('input')
  const props = { title: 'Filters', content: input, collapsible: true, defaultOpen: false }
  const section = mount(Section, props)
  const details = section.el.querySelector('details')!
  expect(details.open).toBe(false)
  details.open = true
  input.value = 'query'
  section.setProps({ ...props, title: 'Search' })
  expect(details.open).toBe(true)
  expect(details.querySelector('summary')?.textContent).toBe('Search')
  expect(details.querySelector('input')).toBe(input)
  expect(input.value).toBe('query')
  section.dispose()
})

it('clamps keyboard and pointer resizing and stops an active drag on disposal', () => {
  const onResize = vi.fn()
  const split = mount(Splitter, { defaultSize: 40, minSize: 25, maxSize: 75, onResize }, document.body)
  const handle = split.el.querySelector<HTMLElement>('[role="separator"]')!
  Object.defineProperty(split.el, 'clientWidth', { value: 208 })
  Object.defineProperty(handle, 'offsetWidth', { value: 8 })
  press('End', {}, handle)
  expect(handle.getAttribute('aria-valuenow')).toBe('75')
  press('Home', {}, handle)
  const pointer = (type: string, x: number) => new PointerEvent(type, { button: 0, pointerId: 1, clientX: x, bubbles: true })
  handle.dispatchEvent(pointer('pointerdown', 50))
  window.dispatchEvent(pointer('pointermove', 100))
  expect(onResize).toHaveBeenLastCalledWith(50)
  expect(split.el.style.getPropertyValue('--rdt-split-first')).toBe('50fr')
  split.dispose()
  window.dispatchEvent(pointer('pointermove', 150))
  expect(onResize).toHaveBeenCalledTimes(3)
})

it('labels a field without wrapping a <label>, supports horizontal layout and error state', () => {
  const input = document.createElement('input')
  const extra = document.createElement('button')
  extra.textContent = 'More'
  const group = document.createElement('div')
  group.append(input, extra)
  const el = field('Name', group, { error: 'Invalid', layout: 'horizontal' })
  expect(el.tagName).toBe('DIV')
  expect(el.classList.contains('rdt-field--row')).toBe(true)
  expect(el.classList.contains('is-error')).toBe(true)
  expect(el.querySelector('label')?.htmlFor).toBe(input.id)
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')).toBe(el.querySelector('.rdt-field__error')?.id)
})

it('accepts array toolbar content and shallow-merges patchProps', () => {
  const first = document.createElement('button')
  first.textContent = 'One'
  const second = document.createElement('button')
  second.textContent = 'Two'
  const bar = mount(Toolbar, { title: 'Tools', content: [first, second] })
  try {
    expect([...bar.el.querySelectorAll('button')].map((item) => item.textContent)).toEqual(['One', 'Two'])
    bar.patchProps({ title: 'Updated' })
    expect(bar.el.querySelector('strong')?.textContent).toBe('Updated')
    expect(bar.el.querySelectorAll('button')).toHaveLength(2)
  } finally {
    bar.dispose()
  }
})
