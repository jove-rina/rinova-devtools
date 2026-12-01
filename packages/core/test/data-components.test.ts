import { expect, it, vi } from 'vitest'
import { JsonView, KeyValue, Tabs, defineTable, mount } from '../src/index'
import { press } from './helpers'

it('sorts a table without mutating rows and preserves selected row keys', () => {
  const rows = [{ id: 'slow', ms: 80 }, { id: 'fast', ms: 12 }]
  const selection = vi.fn()
  const table = mount(defineTable<(typeof rows)[number]>(), {
    rows, columns: [{ key: 'ms', title: 'Duration', sortable: true }],
    selectable: true, onSelectionChange: selection
  }, document.body)
  const checkbox = () => table.el.querySelector<HTMLInputElement>('tbody input')!
  checkbox().click()
  expect(selection).toHaveBeenLastCalledWith(['slow'])
  table.el.querySelector<HTMLButtonElement>('th button')!.click()
  expect(table.el.querySelector('th[aria-sort]')?.getAttribute('aria-sort')).toBe('ascending')
  expect(checkbox().checked).toBe(false)
  expect(table.el.querySelectorAll('tbody input')[1]).toHaveProperty('checked', true)
  expect(rows[0].id).toBe('slow')
  table.dispose()
})

it('expands JSON lazily, handles cycles, and copies an escaped path', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const getter = vi.fn()
  const nested: Record<string, unknown> = { 'a.b': '<b>text</b>' }
  nested.cycle = nested
  Object.defineProperty(nested, 'lazy', { enumerable: true, get: getter })
  const copied = vi.fn()
  const view = mount(JsonView, { value: { nested }, onCopy: copied })
  try {
    const branch = view.el.querySelectorAll('details')[1]
    expect(branch.textContent).not.toContain('a.b')
    branch.open = true
    branch.dispatchEvent(new Event('toggle'))
    expect(branch.textContent).toContain('[Circular]')
    expect(branch.querySelector('b')).toBeNull()
    expect(getter).not.toHaveBeenCalled()
    const path = '$.nested["a.b"]'
    Array.from(branch.querySelectorAll('button')).find((button) => button.title.endsWith(path))!.click()
    expect(writeText).toHaveBeenCalledWith(path)
    await vi.waitFor(() => expect(copied).toHaveBeenCalledWith({ text: path, ok: true }))
  } finally {
    view.dispose()
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else Reflect.deleteProperty(navigator, 'clipboard')
  }
})

it('switches tabs with arrows while preserving DOM state in inactive panels', () => {
  const input = document.createElement('input')
  const details = mount(KeyValue, { items: [{ key: 'Status', value: 200 }] })
  const tabs = mount(Tabs, {
    items: [
      { key: 'filter', label: 'Filter', content: input },
      { key: 'disabled', label: 'Disabled', disabled: true },
      { key: 'details', label: 'Details', content: details.el }
    ]
  }, document.body)
  try {
    input.value = 'draft'
    const buttons = tabs.el.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    buttons[0].focus()
    press('ArrowRight', {}, buttons[0])
    expect(document.activeElement).toBe(buttons[2])
    expect(buttons[2].getAttribute('aria-selected')).toBe('true')
    expect(input.parentElement?.hidden).toBe(true)
    expect(details.el.querySelector('dd')?.textContent).toBe('200')
    buttons[0].click()
    expect(input.parentElement?.hidden).toBe(false)
    expect(input.value).toBe('draft')
  } finally {
    tabs.dispose()
    details.dispose()
  }
})

it('cycles sort, activates a row, and keeps selection controlled with header select-all', () => {
  const rows = [{ id: 'a', ms: 3 }, { id: 'b', ms: 1 }, { id: 'c', ms: 2 }]
  const sort = vi.fn()
  const selection = vi.fn()
  const click = vi.fn()
  const table = mount(defineTable<(typeof rows)[number]>(), {
    rows,
    columns: [{ key: 'ms', title: 'Duration', sortable: true }],
    selectable: true,
    selectedKeys: ['a'],
    activeRowKey: 'b',
    onSortChange: sort,
    onSelectionChange: selection,
    onRowClick: click
  }, document.body)
  try {
    expect(table.el.querySelector('tr.is-active')?.textContent).toContain('1')
    const header = table.el.querySelector<HTMLInputElement>('thead input')!
    expect(header.indeterminate).toBe(true)
    expect(header.checked).toBe(false)
    header.click()
    expect(selection).toHaveBeenLastCalledWith(['a', 'b', 'c'])
    expect(table.el.querySelectorAll('tbody input:checked')).toHaveLength(1)
    table.el.querySelector<HTMLElement>('tbody tr')!.click()
    expect(click).toHaveBeenCalledWith('a', rows[0])
    const sortButton = table.el.querySelector<HTMLButtonElement>('th button')!
    sortButton.click()
    expect(sort).toHaveBeenLastCalledWith({ key: 'ms', direction: 'asc' })
    table.patchProps({ sort: { key: 'ms', direction: 'asc' } })
    table.el.querySelector<HTMLButtonElement>('th button')!.click()
    expect(sort).toHaveBeenLastCalledWith({ key: 'ms', direction: 'desc' })
    table.patchProps({ sort: { key: 'ms', direction: 'desc' } })
    table.el.querySelector<HTMLButtonElement>('th button')!.click()
    expect(sort).toHaveBeenLastCalledWith(null)
  } finally {
    table.dispose()
  }
})
