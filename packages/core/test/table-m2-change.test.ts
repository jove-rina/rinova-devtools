import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { Table, defineTable, mount } from '../src/index'
import { press } from './helpers'

const read = (file: string) => readFileSync(path.join(process.cwd(), 'src/styles', file), 'utf8')
const overlays = () => document.getElementById('rdt-page-overlays')?.shadowRoot ?? document
const menu = () => overlays().querySelector<HTMLElement>('.rdt-table__column-menu')
/** jsdom 没有布局：让表格根节点像已显示一样，列设置弹出层才会打开 */
const shown = <T extends { el: HTMLElement }>(table: T): T => {
  vi.spyOn(table.el, 'getClientRects').mockReturnValue([{ x: 0, y: 0, width: 400, height: 200 }] as unknown as DOMRectList)
  return table
}

afterEach(() => {
  document.body.innerHTML = ''
})

it('Table 渲染 M5 低干扰列设置按钮，同时支持右键任一数据列表头打开列设置且表头带 aria-description', () => {
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2 }],
    columns: [{ key: 'a', title: 'A', sortable: true }, { key: 'b', title: 'B' }]
  }, document.body))
  try {
    expect(table.el.querySelector('.rdt-table__settings, .rdt-table__settings-slot')).toBeNull()
    const btn = table.el.querySelector<HTMLButtonElement>('button.rdt-table__settings-btn[aria-label="列设置"]')
    expect(btn).not.toBeNull()
    expect(btn?.hidden).toBe(false)
    expect(table.el.classList.contains('has-column-settings')).toBe(true)
    const headers = [...table.el.querySelectorAll<HTMLElement>('thead th')]
    for (const th of headers) expect(th.getAttribute('aria-description')).toBe('右键或 Shift+F10 打开列设置')
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 30, clientY: 10 })
    headers[1].dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(menu()).not.toBeNull()
  } finally {
    table.dispose()
  }
})

it('Table 表头整行一个 Tab 停靠点，方向键与 Home/End 移动，Shift+F10 在不可排序列上打开并在 Escape 后回到该单元格', () => {
  // 弹出层挂在 .rdt-root 内（与面板内一致），焦点与 Escape 都在同一文档里
  const root = document.createElement('div')
  root.className = 'rdt-root'
  document.body.append(root)
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2, c: 3 }],
    columns: [{ key: 'a', title: 'A', sortable: true }, { key: 'b', title: 'B' }, { key: 'c', title: 'C' }]
  }, root))
  try {
    const cells = () => [...table.el.querySelectorAll<HTMLElement>('thead th')]
    const stops = () => [...table.el.querySelectorAll<HTMLElement>('thead [tabindex="0"], thead button:not([tabindex="-1"])')]
    expect(stops()).toHaveLength(1)
    expect(stops()[0]).toBe(cells()[0])
    cells()[0].focus()
    press('ArrowRight', {}, cells()[0])
    expect(document.activeElement).toBe(cells()[1])
    expect(stops()).toEqual([cells()[1]])
    press('End', {}, cells()[1])
    expect(document.activeElement).toBe(cells()[2])
    press('Home', {}, cells()[2])
    expect(document.activeElement).toBe(cells()[0])
    press('ArrowLeft', {}, cells()[0])
    expect(document.activeElement).toBe(cells()[0])
    press('ArrowRight', {}, cells()[0])
    const target = cells()[1]
    press('F10', { shiftKey: true }, target)
    expect(menu()).not.toBeNull()
    const first = menu()!.querySelector<HTMLInputElement>('input')!
    expect(document.activeElement).toBe(first)
    press('Escape', {}, first)
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(cells()[1])
  } finally {
    table.dispose()
  }
})

it('Table 可排序表头单元格上 Enter / Space 切换排序，菜单键也能打开列设置', () => {
  const sort = vi.fn()
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1 }],
    columns: [{ key: 'a', title: 'A', sortable: true }],
    onSortChange: sort
  }, document.body))
  try {
    const th = table.el.querySelector<HTMLElement>('thead th')!
    th.focus()
    press('Enter', {}, th)
    expect(sort).toHaveBeenLastCalledWith({ key: 'a', direction: 'asc' })
    const again = table.el.querySelector<HTMLElement>('thead th')!
    expect(document.activeElement).toBe(again)
    press(' ', {}, again)
    expect(sort).toHaveBeenLastCalledWith({ key: 'a', direction: 'desc' })
    press('ContextMenu', {}, table.el.querySelector<HTMLElement>('thead th')!)
    expect(menu()).not.toBeNull()
  } finally {
    table.dispose()
  }
})

it('Table columnSettings=false 时右键不拦截、Shift+F10 不打开，表头仍可键盘导航', () => {
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2 }],
    columns: [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }],
    columnSettings: false
  }, document.body))
  try {
    const th = table.el.querySelector<HTMLElement>('thead th')!
    const settingsBtn = table.el.querySelector<HTMLButtonElement>('.rdt-table__settings-btn')!
    expect(settingsBtn.hidden).toBe(true)
    expect(table.el.classList.contains('has-column-settings')).toBe(false)
    expect(th.hasAttribute('aria-description')).toBe(false)
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    th.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    th.focus()
    press('F10', { shiftKey: true }, th)
    expect(menu()).toBeNull()
    press('ArrowRight', {}, th)
    expect(document.activeElement).toBe(table.el.querySelectorAll('thead th')[1])
  } finally {
    table.dispose()
  }
})

it('Table selectable 时表头仍只有一个 Tab 停靠点：全选列并入 roving，Space 全选；右键选择列不拦截', () => {
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2 }, { id: 2, a: 3, b: 4 }],
    columns: [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }],
    selectable: true
  }, document.body))
  try {
    const stops = () => [...table.el.querySelectorAll<HTMLElement>('thead [tabindex="0"], thead input:not([tabindex="-1"]), thead button:not([tabindex="-1"])')]
    expect(stops()).toHaveLength(1)
    const selectTh = table.el.querySelector<HTMLElement>('thead th.rdt-table__select')!
    const first = table.el.querySelector<HTMLElement>('thead th[data-key="a"]')!
    first.focus()
    press('ArrowLeft', {}, first)
    expect(document.activeElement).toBe(table.el.querySelector('thead th.rdt-table__select'))
    expect(stops()).toHaveLength(1)
    press(' ', {}, document.activeElement!)
    expect(table.el.querySelector<HTMLInputElement>('thead input[type="checkbox"]')!.checked).toBe(true)
    press('ArrowRight', {}, document.activeElement!)
    expect(document.activeElement).toBe(table.el.querySelector('thead th[data-key="a"]'))

    const onSelect = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    table.el.querySelector('thead th.rdt-table__select')!.dispatchEvent(onSelect)
    expect(onSelect.defaultPrevented).toBe(false)
    expect(menu()).toBeNull()
    expect(selectTh).toBeTruthy()
    const onData = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    table.el.querySelector('thead th[data-key="b"]')!.dispatchEvent(onData)
    expect(onData.defaultPrevented).toBe(true)
  } finally {
    table.dispose()
  }
})

it('Table 表头方向键移到不可见的列时横向滚入可见', () => {
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2, c: 3 }],
    columns: [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }, { key: 'c', title: 'C' }]
  }, document.body))
  try {
    const scroller = table.el.querySelector<HTMLElement>('.rdt-table__scroller')!
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, get: () => 200 })
    const geometry = (key: string, left: number) => {
      const th = table.el.querySelector<HTMLElement>(`thead th[data-key="${key}"]`)!
      Object.defineProperty(th, 'offsetLeft', { configurable: true, get: () => left })
      Object.defineProperty(th, 'offsetWidth', { configurable: true, get: () => 150 })
    }
    geometry('a', 0)
    geometry('b', 150)
    geometry('c', 300)
    const first = table.el.querySelector<HTMLElement>('thead th[data-key="a"]')!
    first.focus()
    press('End', {}, first)
    expect(scroller.scrollLeft).toBe(450 - 200)
    press('Home', {}, document.activeElement!)
    expect(scroller.scrollLeft).toBe(0)
  } finally {
    table.dispose()
  }
})

it('Table 把柄不可聚焦；resizable:false 的列不渲染把柄；hideable:false 的列在列设置里禁用且不会被隐藏', () => {
  const hidden = vi.fn()
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2, ops: '' }],
    columns: [
      { key: 'a', title: 'A' },
      { key: 'b', title: 'B' },
      { key: 'ops', title: '操作', width: '64px', resizable: false, hideable: false }
    ],
    onColumnVisibilityChange: hidden
  }, document.body))
  try {
    const resizers = [...table.el.querySelectorAll<HTMLElement>('.rdt-table__resizer')]
    expect(resizers.map((item) => item.dataset.key)).toEqual(['a', 'b'])
    for (const item of resizers) {
      expect(item.hasAttribute('tabindex')).toBe(false)
      expect(item.getAttribute('aria-hidden')).toBe('true')
    }
    table.el.querySelector('thead th')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    const boxes = [...menu()!.querySelectorAll<HTMLInputElement>('input')]
    expect(boxes).toHaveLength(3)
    expect(boxes[2].disabled).toBe(true)
    expect(boxes[2].checked).toBe(true)
    table.patchProps({ hiddenKeys: undefined, defaultHiddenKeys: ['ops'] })
    boxes[0].click()
    expect(hidden).toHaveBeenLastCalledWith(['a'])
    expect(table.el.querySelector('col[data-key="ops"]')).not.toBeNull()
  } finally {
    table.dispose()
  }
})

it('Table 填充列吃掉剩余宽度，拖过之后按拖后宽度不再填充', () => {
  const widths = vi.fn()
  const table = shown(mount(Table, {
    rows: [{ id: 1, m: 'GET', url: '/a', ms: 3 }],
    columns: [
      { key: 'm', title: '方法', width: '56px' },
      { key: 'url', title: '路径', fill: true, minWidth: 120 },
      { key: 'ms', title: '耗时', width: '64px' }
    ],
    onColumnWidthChange: widths
  }, document.body))
  try {
    const scroller = table.el.querySelector<HTMLElement>('.rdt-table__scroller')!
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 500 })
    table.patchProps({})
    const col = () => Number.parseFloat(table.el.querySelector<HTMLElement>('col[data-key="url"]')!.style.width)
    expect(col()).toBe(500 - 56 - 64)
    expect(table.el.querySelector('table')!.style.width).toBe('500px')
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 200 })
    table.patchProps({})
    expect(col()).toBe(120)
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 500 })
    table.patchProps({})
    const resizer = table.el.querySelector<HTMLElement>('.rdt-table__resizer[data-key="url"]')!
    resizer.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 100 }))
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 60 }))
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 60 }))
    expect((widths.mock.calls.at(-1)?.[0] as Record<string, number>).url).toBe(380 - 40)
    table.patchProps({})
    expect(col()).toBe(340)
  } finally {
    table.dispose()
  }
})

it('Table 可点行能键盘聚焦，Enter / Space 触发 onRowClick，单元格内按钮不触发行点击；rowClass 附加类', () => {
  const click = vi.fn()
  const inner = vi.fn()
  const rows = [{ id: 'a', ok: true }, { id: 'b', ok: false }]
  const table = shown(mount(defineTable<(typeof rows)[number]>(), {
    rows,
    columns: [
      { key: 'id', title: 'ID' },
      { key: 'ok', title: '操作', render: () => Object.assign(document.createElement('button'), { textContent: '删', onclick: inner }) }
    ],
    rowClass: (row) => (row.ok ? undefined : 'is-failed'),
    onRowClick: click
  }, document.body))
  try {
    const [first, second] = table.el.querySelectorAll<HTMLElement>('tbody tr')
    expect(first.getAttribute('tabindex')).toBe('0')
    expect(second.classList.contains('is-failed')).toBe(true)
    expect(first.classList.contains('is-failed')).toBe(false)
    first.focus()
    press('Enter', {}, first)
    expect(click).toHaveBeenLastCalledWith('a', rows[0])
    const row = table.el.querySelectorAll<HTMLElement>('tbody tr')[1]
    press(' ', {}, row)
    expect(click).toHaveBeenLastCalledWith('b', rows[1])
    expect(click).toHaveBeenCalledTimes(2)
    const button = table.el.querySelectorAll<HTMLButtonElement>('tbody button')[0]
    button.click()
    press('Enter', {}, button)
    expect(inner).toHaveBeenCalled()
    expect(click).toHaveBeenCalledTimes(2)
    const plain = mount(Table, { rows, columns: [{ key: 'id', title: 'ID' }] }, document.body)
    expect(plain.el.querySelector('tbody tr')!.hasAttribute('tabindex')).toBe(false)
    plain.dispose()
  } finally {
    table.dispose()
  }
})

it('Table 虚拟滚动只渲染可视行 ± 缓冲行，滚动换窗，追加数据不重建已有行', () => {
  const rows = Array.from({ length: 1000 }, (_, id) => ({ id, v: `row-${id}` }))
  const table = shown(mount(Table, {
    rows,
    columns: [{ key: 'v', title: 'V' }],
    virtual: { rowHeight: 30, overscan: 4 }
  }, document.body))
  try {
    const scroller = table.el.querySelector<HTMLElement>('.rdt-table__scroller')!
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 300 })
    table.patchProps({})
    const dataRows = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    expect(table.el.classList.contains('is-virtual')).toBe(true)
    expect(dataRows().length).toBeLessThanOrEqual(10 + 4 * 2)
    expect(dataRows()[0].dataset.rowKey).toBe('0')
    expect(dataRows()[0].style.height).toBe('30px')
    const spacers = table.el.querySelectorAll<HTMLElement>('tbody tr.rdt-table__spacer')
    const total = [...spacers].reduce((sum, item) => sum + Number.parseFloat(item.style.height || '0'), 0) + dataRows().length * 30
    expect(total).toBe(1000 * 30)
    scroller.scrollTop = 30 * 500
    scroller.dispatchEvent(new Event('scroll'))
    expect(dataRows().map((item) => Number(item.dataset.rowKey))).toContain(500)
    expect(dataRows().length).toBeLessThanOrEqual(10 + 4 * 2)
    const kept = dataRows().find((item) => item.dataset.rowKey === '500')!
    table.patchProps({ rows: [...rows, { id: 1000, v: 'row-1000' }] })
    expect(dataRows().find((item) => item.dataset.rowKey === '500')).toBe(kept)
    expect(scroller.scrollTop).toBe(30 * 500)
  } finally {
    table.dispose()
  }
})

it('Table 虚拟滚动在 activeRowKey 切到窗口外的行时滚到可见', () => {
  const rows = Array.from({ length: 200 }, (_, id) => ({ id }))
  const table = shown(mount(Table, { rows, columns: [{ key: 'id', title: 'ID' }], virtual: { rowHeight: 20 }, activeRowKey: null }, document.body))
  try {
    const scroller = table.el.querySelector<HTMLElement>('.rdt-table__scroller')!
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 200 })
    table.patchProps({ activeRowKey: 150 })
    expect(scroller.scrollTop).toBeGreaterThan(0)
    expect(table.el.querySelector('tbody tr.is-active')?.getAttribute('data-row-key')).toBe('150')
  } finally {
    table.dispose()
  }
})

it('Table 把柄与列设置样式：删除旧版粘性占位与 0.55 透明度，保留低干扰列设置按钮与双套 --rdt-table-grip* Token', () => {
  const css = read('data-components.less')
  const tokens = read('tokens.less')
  expect(css).not.toMatch(/rdt-table__settings-slot/)
  expect(css).toMatch(/\.rdt-table__settings-btn/)
  expect(css).toMatch(/\.rdt-table\.has-column-settings/)
  const resizer = css.slice(css.indexOf('.rdt-table__resizer::after'))
  expect(resizer.slice(0, resizer.indexOf('}'))).not.toMatch(/opacity:\s*0\.55/)
  expect(css).toMatch(/var\(--rdt-table-grip\)/)
  expect(css).toMatch(/var\(--rdt-table-grip-hover\)/)
  expect(css).toMatch(/var\(--rdt-table-grip-active\)/)
  for (const token of ['--rdt-table-grip:', '--rdt-table-grip-hover:', '--rdt-table-grip-active:']) {
    expect(tokens.split(token).length - 1).toBeGreaterThanOrEqual(2)
  }
  expect(tokens).toMatch(/--rdt-table-grip:\s*#64748b/)
})

it('Table 把柄放在 thead 之上的叠层里：不在 th 内，按列边界摆放 11px 热区，叠层层叠高于表头', () => {
  const table = shown(mount(Table, {
    rows: [{ id: 1, a: 1, b: 2 }],
    columns: [{ key: 'a', title: 'A', width: '100px' }, { key: 'b', title: 'B', width: '120px' }],
    selectable: true
  }, document.body))
  try {
    const layer = table.el.querySelector<HTMLElement>('.rdt-table__scroller > .rdt-table__grips')!
    expect(layer).not.toBeNull()
    expect(table.el.querySelector('thead .rdt-table__resizer')).toBeNull()
    const left = (key: string) => layer.querySelector<HTMLElement>(`.rdt-table__resizer[data-key="${key}"]`)!.style.left
    // 选择列 40 + A 100：中心压在 140 上（左移 5）；末列收在列内（右缘对齐 260）
    expect(left('a')).toBe('135px')
    expect(left('b')).toBe(`${260 - 11}px`)
    const resizer = layer.querySelector<HTMLElement>('.rdt-table__resizer[data-key="a"]')!
    resizer.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 100 }))
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 130 }))
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 130 }))
    expect(left('a')).toBe('165px')
  } finally {
    table.dispose()
  }
  // jsdom 没有命中测试：断言叠层层叠高于 thead，th 仍不自带 z-index
  const css = read('data-components.less')
  const rule = (selector: string) => {
    const start = css.indexOf(`${selector} {`)
    expect(start).toBeGreaterThanOrEqual(0)
    return css.slice(start, css.indexOf('}', start))
  }
  const zOf = (text: string) => Number(text.match(/z-index:\s*(\d+)/)?.[1])
  expect(rule('.rdt-table th')).not.toMatch(/z-index/)
  expect(rule('.rdt-table__grips')).toMatch(/position:\s*sticky/)
  expect(zOf(rule('.rdt-table__grips'))).toBeGreaterThan(zOf(rule('.rdt-table thead')))
  expect(rule('.rdt-table__resizer')).toMatch(/width:\s*11px/)
})
