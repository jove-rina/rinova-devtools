import { expect, it, vi } from 'vitest'
import { JSON_VIEW_PAGE_SIZE, JsonView, KeyValue, Table, Tabs, defineTable, mount } from '../src/index'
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

it.each([
  ['复制值', 'test value', '已复制', '已复制值', true],
  ['复制路径', '$', '已复制', '已复制路径', true],
  ['复制值', 'test value', '复制失败', '复制失败', false]
] as const)('JsonView %s：显示 %s 的复制结果并播报（%s / %s）', async (label, text, feedback, announcement, ok) => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
  const writeText = vi.fn(async () => { if (!ok) throw new Error('clipboard denied') })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) })
  vi.useFakeTimers()
  const onCopy = vi.fn()
  const view = mount(JsonView, { value: 'test value', onCopy }, document.body)
  try {
    const btn = view.el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
    const shown = () => btn.querySelector('.rdt-btn__label:not([aria-hidden="true"])')?.textContent
    const statuses = view.el.querySelectorAll('.rdt-sr-only[role="status"][aria-live="polite"]')
    const status = statuses[0]

    btn.click()
    await vi.advanceTimersByTimeAsync(0)
    expect(shown()).toBe(feedback)
    expect(statuses).toHaveLength(1)
    expect(btn.getAttribute('aria-label')).toBe(label)
    expect(btn.classList.contains(ok ? 'is-copied' : 'is-copy-failed')).toBe(true)
    expect(writeText).toHaveBeenCalledWith(text)
    expect(onCopy).toHaveBeenCalledWith({ text, ok })
    await vi.advanceTimersByTimeAsync(100)
    expect(status.textContent).toBe(announcement)
    await vi.advanceTimersByTimeAsync(1099)
    expect(shown()).toBe(feedback)
    await vi.advanceTimersByTimeAsync(101)
    expect(shown()).toBe(label)
    expect(status.textContent).toBe('')
  } finally {
    view.dispose()
    vi.useRealTimers()
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
    if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
    else Reflect.deleteProperty(document, 'execCommand')
  }
})

it('JsonView 重复复制重启各按钮的恢复时间并重新播报同一结果', async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  vi.useFakeTimers()
  const view = mount(JsonView, { value: 'test value' }, document.body)
  try {
    const value = view.el.querySelector<HTMLButtonElement>('button[aria-label="复制值"]')!
    const path = view.el.querySelector<HTMLButtonElement>('button[aria-label="复制路径"]')!
    const status = view.el.querySelector('[role="status"]')!
    path.click()
    await vi.advanceTimersByTimeAsync(500)
    value.click()
    await vi.advanceTimersByTimeAsync(500)
    expect(value.classList.contains('is-copied')).toBe(true)
    expect(status?.textContent).toBe('已复制值')

    value.click()
    await Promise.resolve()
    await Promise.resolve()
    expect(status.textContent).toBe('')
    await vi.advanceTimersByTimeAsync(700)
    expect(writeText.mock.calls).toEqual([['$'], ['test value'], ['test value']])
    expect(path.classList.contains('is-copied')).toBe(false)
    expect(value.classList.contains('is-copied')).toBe(true)
    expect(status.textContent).toBe('已复制值')
    await vi.advanceTimersByTimeAsync(600)
    expect(value.classList.contains('is-copied')).toBe(false)
    expect(status.textContent).toBe('')
  } finally {
    view.dispose()
    vi.useRealTimers()
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else Reflect.deleteProperty(navigator, 'clipboard')
  }
})

it('JsonView 复制反馈期间操作区、按钮名称与标签结构保持，两个按钮各自独立恢复', async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  vi.useFakeTimers()
  const view = mount(JsonView, { value: 'test value' }, document.body)
  try {
    const actions = view.el.querySelector<HTMLElement>('.rdt-json-view__actions')!
    const buttons = () => [...actions.querySelectorAll<HTMLButtonElement>('button')]
    const labels = ['复制值', '复制路径']
    const shown = (button: HTMLButtonElement) => button.querySelector('.rdt-btn__label:not([aria-hidden="true"])')?.textContent
    const visibleLabels = (button: HTMLButtonElement) =>
      [...button.querySelectorAll('.rdt-btn__label')].filter((label) => label.getAttribute('aria-hidden') !== 'true')
    const status = view.el.querySelector('[role="status"]')!
    expect(actions.isConnected).toBe(true)
    expect(actions.getAttribute('aria-hidden')).toBeNull()
    expect(buttons()).toHaveLength(2)
    expect(buttons().map((button) => button.getAttribute('aria-label'))).toEqual(labels)
    expect(buttons().every((button) => button.querySelectorAll('.rdt-btn__label').length === 3)).toBe(true)

    buttons()[0].click()
    await vi.advanceTimersByTimeAsync(0)
    // 反馈期间：操作区仍在原位、两个按钮都在、无障碍名称不变，反馈只作用于被点的按钮
    expect(actions.isConnected).toBe(true)
    expect(actions.children).toHaveLength(2)
    expect(actions.getAttribute('aria-hidden')).toBeNull()
    expect(buttons().map((button) => button.getAttribute('aria-label'))).toEqual(labels)
    expect(buttons().every((button) => !button.hidden && !button.disabled)).toBe(true)
    expect(shown(buttons()[0])).toBe('已复制')
    expect(visibleLabels(buttons()[0])).toHaveLength(1)
    expect(buttons()[0].classList.contains('is-copied')).toBe(true)
    expect(shown(buttons()[1])).toBe('复制路径')
    expect(buttons()[1].classList.contains('is-copied')).toBe(false)

    await vi.advanceTimersByTimeAsync(600)
    buttons()[1].click()
    await vi.advanceTimersByTimeAsync(0)
    expect(shown(buttons()[1])).toBe('已复制')
    // 值按钮到 1200ms 自行恢复，路径按钮的反馈不受影响
    await vi.advanceTimersByTimeAsync(600)
    expect(shown(buttons()[0])).toBe('复制值')
    expect(buttons()[0].classList.contains('is-copied')).toBe(false)
    expect(shown(buttons()[1])).toBe('已复制')
    expect(status.textContent).toBe('已复制路径')
    // 路径按钮随后恢复，三个标签始终留在按钮内，供隐藏占位保持宽度
    await vi.advanceTimersByTimeAsync(600)
    expect(shown(buttons()[1])).toBe('复制路径')
    expect(buttons().every((button) => button.querySelectorAll('.rdt-btn__label').length === 3)).toBe(true)
    expect(buttons().every((button) => visibleLabels(button).length === 1)).toBe(true)
  } finally {
    view.dispose()
    vi.useRealTimers()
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


it('moves left-placed Tabs with vertical keys and Home / End, and drops removed items', () => {
  const onChange = vi.fn()
  const tabs = mount(Tabs, {
    placement: 'left',
    ariaLabel: '侧栏标签',
    items: [
      { key: 'a', label: 'A', icon: 'layers', badge: 2, content: 'one' },
      { key: 'b', label: 'B', content: 'two' },
      { key: 'c', label: 'C', disabled: true, content: 'skip' },
      { key: 'd', label: 'D', content: 'four' }
    ],
    onChange
  }, document.body)
  try {
    expect(tabs.el.classList.contains('is-vertical')).toBe(true)
    const list = tabs.el.querySelector('[role="tablist"]')!
    expect(list.getAttribute('aria-orientation')).toBe('vertical')
    const buttons = [...tabs.el.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    expect(buttons[0].querySelector('svg')).not.toBeNull()
    buttons[0].focus()
    press('ArrowDown', {}, buttons[0])
    expect(onChange).toHaveBeenLastCalledWith('b')
    press('End', {}, document.activeElement as HTMLElement)
    expect(onChange).toHaveBeenLastCalledWith('d')
    press('Home', {}, document.activeElement as HTMLElement)
    expect(onChange).toHaveBeenLastCalledWith('a')
    press('ArrowUp', {}, document.activeElement as HTMLElement)
    expect(onChange).toHaveBeenLastCalledWith('d')
    press('ArrowLeft', {}, document.activeElement as HTMLElement)
    expect(onChange).toHaveBeenLastCalledWith('d')
    tabs.setProps({
      placement: 'top',
      items: [
        { key: 'b', label: 'B', content: 'two-updated' },
        { key: 'd', label: 'D', content: 'four' }
      ],
      onChange
    })
    expect(tabs.el.classList.contains('is-vertical')).toBe(false)
    const remaining = [...tabs.el.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    expect(remaining.map((tab) => tab.textContent)).toEqual(['B', 'D'])
    expect(tabs.el.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe('four')
    remaining[0].click()
    expect(onChange).toHaveBeenLastCalledWith('b')
    expect(tabs.el.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe('two-updated')
    const controlled = mount(Tabs, { items: [{ key: 'x', label: 'X', content: 'x' }, { key: 'y', label: 'Y', content: 'y' }], activeKey: 'y' })
    try {
      const tabsBtns = controlled.el.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      expect(tabsBtns[1].getAttribute('aria-selected')).toBe('true')
      tabsBtns[0].click()
      expect(tabsBtns[1].getAttribute('aria-selected')).toBe('true')
    } finally {
      controlled.dispose()
    }
  } finally {
    tabs.dispose()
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

it('colors JsonView tokens, renders built-in objects, and restores expanded paths', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const first = new Date('2020-01-02T00:00:00.000Z')
  const view = mount(JsonView, {
    value: {
      n: 2,
      ok: true,
      empty: null,
      when: first,
      pattern: /ab/g,
      error: new Error('boom'),
      map: new Map([['k', 1]]),
      set: new Set(['x'])
    },
    depth: 1
  })
  try {
    expect(view.el.querySelector('.rdt-json-view__key')).not.toBeNull()
    expect(view.el.querySelector('.rdt-json-view__number')?.textContent).toBe('2')
    expect(view.el.querySelector('.rdt-json-view__boolean')?.textContent).toBe('true')
    expect(view.el.querySelector('.rdt-json-view__null')?.textContent).toBe('null')
    expect(view.el.textContent).toContain('2020-01-02 00:00:00 UTC')
    expect(view.el.querySelector('.rdt-json-view__tag')?.textContent).toBe('Date')
    expect(view.el.textContent).toContain('/ab/g')
    const error = view.el.querySelector('details[data-path$=".error"]') as HTMLDetailsElement
    error.open = true
    error.dispatchEvent(new Event('toggle'))
    expect(error.textContent).toContain('boom')
    const map = view.el.querySelector('details[data-path$=".map"]') as HTMLDetailsElement
    map.open = true
    map.dispatchEvent(new Event('toggle'))
    expect(map.textContent).toContain('k')
    view.setProps({
      value: {
        n: 3,
        ok: true,
        empty: null,
        when: first,
        pattern: /ab/g,
        error: new Error('boom'),
        map: new Map([['k', 2]]),
        set: new Set(['x'])
      },
      depth: 1
    })
    const restored = view.el.querySelector('details[data-path$=".map"]') as HTMLDetailsElement
    expect(restored?.open).toBe(true)
    const valueBtn = [...view.el.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.title === '复制值')!
    valueBtn.click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled())
  } finally {
    view.dispose()
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else Reflect.deleteProperty(navigator, 'clipboard')
  }
})

it('opens new JsonView paths according to depth and keeps previously toggled paths', () => {
  const view = mount(JsonView, { value: { keep: { a: 1 }, old: { b: 2 } }, depth: 2 })
  try {
    const keep = view.el.querySelector('details[data-path$=".keep"]') as HTMLDetailsElement
    const old = view.el.querySelector('details[data-path$=".old"]') as HTMLDetailsElement
    expect(keep.open).toBe(true)
    expect(old.open).toBe(true)
    old.open = false
    old.dispatchEvent(new Event('toggle'))
    view.setProps({ value: { keep: { a: 1 }, old: { b: 3 }, extra: { c: 4 } }, depth: 2 })
    const kept = view.el.querySelector('details[data-path$=".keep"]') as HTMLDetailsElement
    const closed = view.el.querySelector('details[data-path$=".old"]') as HTMLDetailsElement
    const added = view.el.querySelector('details[data-path$=".extra"]') as HTMLDetailsElement
    expect(kept.open).toBe(true)
    expect(closed.open).toBe(false)
    expect(added).not.toBeNull()
    expect(added.open).toBe(true)
    view.setProps({ value: { keep: { a: 1 }, old: { b: 3 }, extra: { c: 4 }, deep: { nest: { x: 1 } } }, depth: 2 })
    const deep = view.el.querySelector('details[data-path$=".deep"]') as HTMLDetailsElement
    const nest = view.el.querySelector('details[data-path$=".deep.nest"]') as HTMLDetailsElement
    expect(deep.open).toBe(true)
    expect(nest?.open ?? false).toBe(false)
  } finally {
    view.dispose()
  }
})

it('uses compact KeyValue rows, icon copy feedback, and a label-free empty state', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const copied = vi.fn()
  const details = mount(KeyValue, {
    compact: true,
    items: [{ key: 'body', value: 'x'.repeat(500), copyable: true }],
    onCopy: copied
  })
  try {
    expect(details.el.classList.contains('is-compact')).toBe(true)
    const copy = details.el.querySelector<HTMLButtonElement>('button[aria-label="复制 body"]')!
    copy.click()
    await vi.waitFor(() => expect(copied).toHaveBeenCalled())
    expect(copied.mock.calls[0][0].text).toHaveLength(500)
    details.setProps({ compact: true, items: [], empty: '没有字段' })
    expect(details.el.textContent).toBe('没有字段')
    expect(details.el.textContent).not.toContain('状态')
  } finally {
    details.dispose()
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else Reflect.deleteProperty(navigator, 'clipboard')
  }
})

it('reserves table sort indicators without putting arrows in the title', () => {
  const table = mount(Table, {
    rows: [{ id: 1, ms: 20 }],
    columns: [{ key: 'ms', title: 'Duration', sortable: true }],
    rowKey: 'id'
  })
  const button = table.el.querySelector<HTMLButtonElement>('th button')!
  expect(button.textContent).toBe('Duration')
  expect(button.querySelector('.rdt-table__sort')).not.toBeNull()
  button.click()
  expect(table.el.querySelector('.rdt-table__sort')?.getAttribute('data-dir')).toBe('asc')
  table.dispose()
})

it('paginates large arrays at 100 items, resets scroll, and restores the current page', () => {
  const value = Array.from({ length: JSON_VIEW_PAGE_SIZE + 1 }, (_, index) => index)
  const view = mount(JsonView, { value })
  try {
    const root = view.el.querySelector('details') as HTMLDetailsElement
    expect(root.open).toBe(true)
    expect(view.el.querySelector('.rdt-json-view__pager-status')?.textContent).toBe(`1–${JSON_VIEW_PAGE_SIZE} / ${value.length}`)
    const keys = [...view.el.querySelectorAll('.rdt-json-view__leaf .rdt-json-view__key')].map((item) => item.textContent)
    expect(keys).toContain('0')
    expect(keys).toContain(String(JSON_VIEW_PAGE_SIZE - 1))
    expect(keys).not.toContain(String(JSON_VIEW_PAGE_SIZE))
    const prev = [...view.el.querySelectorAll('button')].find((button) => button.textContent === '上一页')!
    const next = [...view.el.querySelectorAll('button')].find((button) => button.textContent === '下一页')!
    expect(prev.disabled).toBe(true)
    expect(next.disabled).toBe(false)
    const tree = view.el.querySelector<HTMLElement>('.rdt-json-view__tree')!
    tree.scrollTop = 50
    next.click()
    expect(tree.scrollTop).toBe(0)
    expect(view.el.querySelector('.rdt-json-view__pager-status')?.textContent).toBe(`${JSON_VIEW_PAGE_SIZE + 1}–${value.length} / ${value.length}`)
    expect([...view.el.querySelectorAll('.rdt-json-view__leaf .rdt-json-view__key')].map((item) => item.textContent)).toContain(String(JSON_VIEW_PAGE_SIZE))
    const prevPage = [...view.el.querySelectorAll('button')].find((button) => button.textContent === '上一页')!
    const nextPage = [...view.el.querySelectorAll('button')].find((button) => button.textContent === '下一页')!
    expect(prevPage.disabled).toBe(false)
    expect(nextPage.disabled).toBe(true)

    view.setProps({ value: [...value, JSON_VIEW_PAGE_SIZE + 1] })
    expect(view.el.querySelector('.rdt-json-view__pager-status')?.textContent).toBe(`${JSON_VIEW_PAGE_SIZE + 1}–${value.length + 1} / ${value.length + 1}`)

    const exact = mount(JsonView, { value: Array.from({ length: JSON_VIEW_PAGE_SIZE }, (_, index) => index) })
    expect(exact.el.querySelector('.rdt-json-view__pager')).toBeNull()
    exact.dispose()

    const object: Record<string, number> = {}
    for (let index = 0; index < JSON_VIEW_PAGE_SIZE + 1; index++) object[`k${index}`] = index
    const objectView = mount(JsonView, { value: object })
    expect(objectView.el.querySelector('.rdt-json-view__pager')).toBeNull()
    objectView.dispose()
  } finally {
    view.dispose()
  }
})

it('hides table columns from settings and reports width changes', () => {
  const hidden = vi.fn()
  const widths = vi.fn()
  const table = mount(Table, {
    ariaLabel: '列表示例',
    rows: [{ id: 1, title: '标题内容', path: '/api/users', ms: 12 }],
    columns: [
      { key: 'title', title: '标题' },
      { key: 'path', title: '路径' },
      { key: 'ms', title: '耗时', sortable: true }
    ],
    onColumnVisibilityChange: hidden,
    onColumnWidthChange: widths
  }, document.body)
  try {
    expect(table.el.querySelector('.rdt-table__title')?.textContent).toBe('标题')
    const titleCol = table.el.querySelector('col[data-key="title"]') as HTMLElement
    expect(Number.parseFloat(titleCol.style.width)).toBeGreaterThanOrEqual(160)
    const head = table.el.querySelector('thead') as HTMLElement
    expect(table.el.querySelector('.rdt-table__settings')).toBeNull()
    vi.spyOn(table.el, 'getClientRects').mockReturnValue([{ x: 0, y: 0, width: 400, height: 32 }] as unknown as DOMRectList)
    const menuEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 20 })
    head.querySelector('th')!.dispatchEvent(menuEvent)
    expect(menuEvent.defaultPrevented).toBe(true)
    const menu = document.getElementById('rdt-page-overlays')?.shadowRoot?.querySelector('.rdt-table__column-menu') as HTMLElement
    expect(menu).not.toBeNull()
    const boxes = [...menu.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    expect(boxes).toHaveLength(3)
    boxes[2].click()
    expect(hidden).toHaveBeenCalled()
    expect(table.el.textContent).not.toContain('耗时')
    const only = [...menu.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].filter((box) => box.checked)
    only[0].click()
    expect(table.el.querySelectorAll('thead th .rdt-table__title, thead th > .rdt-table__title, thead .rdt-table__title').length).toBeGreaterThanOrEqual(1)
    const resizer = table.el.querySelector<HTMLElement>('.rdt-table__resizer')!
    const start = resizer.getBoundingClientRect()
    resizer.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: start.x, clientY: start.y }))
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: start.x + 80, clientY: start.y }))
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: start.x + 80, clientY: start.y }))
    expect(widths).toHaveBeenCalled()
    const next = widths.mock.calls.at(-1)?.[0] as Record<string, number>
    expect(next.path).toBeGreaterThan(160)
  } finally {
    table.dispose()
  }
})

it('closes all table settings entry points when disabled and preserves focus across a visibility change', () => {
  const root = document.createElement('div')
  root.className = 'rdt-root'
  document.body.append(root)
  const table = mount(Table, {
    rows: [{ id: 1, a: 1, b: 2 }],
    columns: [{ key: 'a', title: 'A', sortable: true }, { key: 'b', title: 'B' }]
  }, root)
  try {
    vi.spyOn(table.el, 'getClientRects').mockReturnValue([{ x: 0, y: 0, width: 200, height: 60 }] as unknown as DOMRectList)
    const header = () => table.el.querySelector<HTMLElement>('thead th[data-key="a"]')!
    const menu = () => root.querySelector('.rdt-table__column-menu')
    header().focus()
    press('F10', { shiftKey: true }, header())
    const [first, second] = menu()!.querySelectorAll<HTMLInputElement>('input')
    expect(document.activeElement).toBe(first)
    press('ArrowDown', {}, first)
    expect(document.activeElement).toBe(second)
    second.click()
    expect(document.activeElement).toBe(second)
    press('Escape', {}, second)
    expect(document.activeElement).toBe(header())
    expect(menu()).toBeNull()
    const width = table.el.querySelector('table')!.style.width
    header().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }))
    expect(menu()).not.toBeNull()
    table.patchProps({ columnSettings: false })
    expect(menu()).toBeNull()
    expect(table.el.querySelector('.rdt-table__settings')).toBeNull()
    expect(table.el.querySelector('table')!.style.width).toBe(width)
    press('ContextMenu', {}, header())
    const contextMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    header().dispatchEvent(contextMenu)
    expect(contextMenu.defaultPrevented).toBe(false)
    expect(menu()).toBeNull()
  } finally {
    table.dispose()
    root.remove()
  }
})

it('labels JsonView copy actions, folds long text, and keeps the pager in the footer', () => {
  const view = mount(JsonView, {
    value: {
      items: Array.from({ length: JSON_VIEW_PAGE_SIZE + 1 }, (_, index) => index),
      error: Object.assign(new Error('boom'), { stack: `${'line\n'.repeat(8)}end` })
    },
    depth: 2
  })
  try {
    const valueBtn = view.el.querySelector('button[aria-label="复制值"]')
    const pathBtn = view.el.querySelector('button[aria-label="复制路径"]')
    const shownLabel = '.rdt-btn__label:not([aria-hidden="true"])'
    expect(valueBtn?.querySelector(shownLabel)?.textContent).toBe('复制值')
    expect(pathBtn?.querySelector(shownLabel)?.textContent).toBe('复制路径')
    expect(valueBtn?.querySelector('svg')).toBeNull()
    const error = view.el.querySelector('details[data-path$=".error"]') as HTMLDetailsElement
    error.open = true
    error.dispatchEvent(new Event('toggle'))
    expect(error.querySelector('.rdt-json-view__tag')?.textContent).toBe('Error')
    const stack = [...error.querySelectorAll('.rdt-json-view__leaf')].find((leaf) => leaf.textContent?.includes('stack'))!
    expect(stack.querySelector('.rdt-json-view__text')?.classList.contains('is-folded')).toBe(true)
    const expand = [...stack.querySelectorAll('button')].find((button) => button.textContent === '展开')!
    expand.click()
    expect(stack.querySelector('.rdt-json-view__text')?.classList.contains('is-folded')).toBe(false)
    const items = view.el.querySelector('details[data-path$=".items"]') as HTMLDetailsElement
    items.open = true
    items.dispatchEvent(new Event('toggle'))
    expect(view.el.classList.contains('is-paged')).toBe(true)
    expect(view.el.querySelector('.rdt-json-view__footer .rdt-json-view__pager-status')?.textContent).toBe(`1–${JSON_VIEW_PAGE_SIZE} / ${JSON_VIEW_PAGE_SIZE + 1}`)
    expect(view.el.querySelector('.rdt-json-view__tree .rdt-json-view__pager')).toBeNull()
  } finally {
    view.dispose()
  }
})
