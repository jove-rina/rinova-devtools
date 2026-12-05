import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineTable, mount } from '../src/index'
import { tableNav, type TableColumn } from '../src/ui/table'
import { click, mountDevtools, press, q, qa, shadow, tick, type } from './helpers'

const realFetch = window.fetch

afterEach(() => {
  window.fetch = realFetch
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function fakeResponse(): Response {
  const make = (): Response =>
    ({
      status: 200,
      ok: true,
      statusText: 'OK',
      headers: { get: () => null, forEach: () => undefined },
      clone: () => make(),
      text: async () => '{}'
    }) as unknown as Response
  return make()
}

async function mountNet(prefix: string, urls: string[]) {
  window.fetch = vi.fn(async () => fakeResponse()) as never
  const devtools = mountDevtools({ storagePrefix: prefix, network: { responseBody: false } })
  for (const url of urls) await window.fetch(url)
  await tick(30)
  devtools.open('network')
  return devtools
}

function setMasterWidth(scope: string, width: number) {
  Object.defineProperty(q(`${scope} .rdt-master-detail`), 'clientWidth', { configurable: true, get: () => width })
}

const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
const storeRows = () => qa('.rdt-store__list tbody tr[data-row-key]')
const activeRowKey = () => (shadow().activeElement as HTMLElement | null)?.dataset?.rowKey

describe('M4 D3：Table 行键盘导航', () => {
  type Row = { id: string; v: string }
  const columns: TableColumn<Row>[] = [{ key: 'v', title: 'V', sortable: true }]
  const makeProps = (rows: Row[], extra: Record<string, unknown> = {}) => ({
    rows,
    columns,
    rowKey: 'id' as const,
    onRowClick: vi.fn(),
    ...extra
  })

  it('roving tabindex 只占一站，↑↓/jk/Home/End 全键位移动且首尾不循环', () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, v: id }))
    const table = mount(defineTable<Row>(), makeProps(rows), document.body)
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    expect(rowEls().map((row) => row.tabIndex)).toEqual([0, -1, -1, -1, -1])

    rowEls()[0].focus()
    press('ArrowDown', {}, rowEls()[0])
    expect(document.activeElement).toBe(rowEls()[1])
    expect(rowEls().map((row) => row.tabIndex)).toEqual([-1, 0, -1, -1, -1])
    press('j', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[2])
    press('k', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[1])
    press('ArrowUp', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[0])
    press('ArrowUp', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[0])

    press('End', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[4])
    press('ArrowDown', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[4])
    press('Home', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[0])
    table.dispose()
  })

  it('PageUp/PageDown 按可视高度估算移动', () => {
    const rows = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, v: id }))
    const table = mount(defineTable<Row>(), makeProps(rows), document.body)
    const scroller = table.el.querySelector<HTMLElement>('.rdt-table__scroller')!
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 100 })
    for (const row of table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')) {
      Object.defineProperty(row, 'offsetHeight', { configurable: true, value: 20 })
    }
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    rowEls()[0].focus()
    press('PageDown', {}, rowEls()[0])
    expect(document.activeElement).toBe(rowEls()[5])
    press('PageUp', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[0])
    table.dispose()
  })

  it('排序后方向键按视觉顺序移动，而不是原始数据顺序', () => {
    const rows = [
      { id: 'first-in-data', v: 'c' },
      { id: 'second-visual', v: 'b' },
      { id: 'first-visual', v: 'a' }
    ]
    const table = mount(defineTable<Row>(), makeProps(rows, { defaultSort: { key: 'v', direction: 'asc' } }), document.body)
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    expect(rowEls().map((row) => row.dataset.rowKey)).toEqual(['first-visual', 'second-visual', 'first-in-data'])
    rowEls()[0].focus()
    press('ArrowDown', {}, rowEls()[0])
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('second-visual')
    table.dispose()
  })

  it('虚拟滚动按 ordered 全量顺序移动并 reveal 到可视窗口；tableNav keys/focusKey 用全量 key', () => {
    const rows = Array.from({ length: 200 }, (_, index) => ({ id: String(index), v: `row-${index}` }))
    const table = mount(defineTable<Row>(), makeProps(rows, { virtual: { rowHeight: 20, overscan: 2 } }), document.body)
    const scroller = table.el.querySelector<HTMLElement>('.rdt-table__scroller')!
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 100 })
    table.patchProps({})
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    rowEls()[0].focus()
    press('End', {}, rowEls()[0])
    expect(scroller.scrollTop).toBeGreaterThan(0)
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('199')
    expect(tableNav.get(table.el)?.keys()).toHaveLength(200)
    expect(tableNav.get(table.el)?.focusKey('20')).toBe(true)
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('20')
    table.dispose()
  })

  it('输入控件、Ctrl/Meta/Alt 与 IME 组字不拦截；行内按钮不触发行行为且保持自然可聚焦', () => {
    const onRowClick = vi.fn()
    const rows = [{ id: 'a', v: 'a' }, { id: 'b', v: 'b' }]
    const table = mount(defineTable<Row>(), {
      rows,
      columns: [
        { key: 'v', title: 'V' },
        { key: 'id', title: '操作', render: () => Object.assign(document.createElement('input'), { value: 'x' }) }
      ],
      rowKey: 'id',
      onRowClick
    }, document.body)
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    const input = rowEls()[0].querySelector('input')!
    input.focus()
    press('ArrowDown', {}, input)
    press('j', {}, input)
    press('Enter', {}, input)
    expect(document.activeElement).toBe(input)
    expect(onRowClick).not.toHaveBeenCalled()
    expect(input.tabIndex).toBe(0)
    expect(rowEls().filter((row) => row.tabIndex === 0)).toHaveLength(1)

    rowEls()[0].focus()
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }]) {
      press('j', init, document.activeElement!)
      expect(document.activeElement).toBe(rowEls()[0])
    }
    press('Enter', { isComposing: true }, document.activeElement!)
    expect(onRowClick).not.toHaveBeenCalled()
    press('j', {}, document.activeElement!)
    expect(document.activeElement).toBe(rowEls()[1])
    table.dispose()
  })

  it('新行插入在焦点行之前时焦点仍按 key 跟原条目', () => {
    const rows = ['a', 'b'].map((id) => ({ id, v: id }))
    const table = mount(defineTable<Row>(), makeProps(rows), document.body)
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    rowEls()[1].focus()
    table.setProps(makeProps(['x', 'a', 'b'].map((id) => ({ id, v: id }))))
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('b')
    expect(rowEls().map((row) => row.tabIndex)).toEqual([-1, -1, 0])
    table.dispose()
  })

  it('焦点行被删除或过滤掉时移到相邻行；焦点不在列表时数据刷新不抢焦点', () => {
    const rows = ['a', 'b', 'c'].map((id) => ({ id, v: id }))
    const props = (next: Row[]) => makeProps(next)
    const table = mount(defineTable<Row>(), props(rows), document.body)
    const rowEls = () => [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
    rowEls()[1].focus()
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('b')

    table.setProps(props(rows.filter((row) => row.id !== 'b')))
    expect(rowEls().map((row) => row.dataset.rowKey)).toEqual(['a', 'c'])
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('c')

    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    table.setProps(props(rows.filter((row) => row.id === 'a')))
    expect(document.activeElement).toBe(outside)
    expect(tableNav.get(table.el)?.focusKey(null)).toBe(true)
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('a')
    table.dispose()
  })
})

describe('M4 D3：网络与存储详情联动', () => {
  it('网络分栏中 Enter 打开详情后焦点保持行上，方向键移动详情跟随，Esc 回原行且清除当前行底色', async () => {
    await mountNet('m4-net-follow', ['/api/alpha', '/api/beta'])
    setMasterWidth('.rdt-net', 760)
    const first = netRows()[0]
    expect(first.getAttribute('aria-label')).toContain('GET')
    expect(first.getAttribute('aria-label')).toContain('200')
    expect(first.getAttribute('aria-label')).toContain('/api/alpha')
    first.focus()
    press('Enter', {}, first)
    expect(q('.rdt-net .rdt-master-detail').dataset.layout).toBe('split')
    expect(shadow().activeElement).toBe(netRows()[0])
    expect(q('.rdt-detail__url').textContent).toContain('alpha')

    press('ArrowDown', {}, shadow().activeElement!)
    expect(activeRowKey()).toBe(netRows()[1].dataset.rowKey)
    expect(q('.rdt-detail__url').textContent).toContain('beta')
    expect(netRows()[1].classList.contains('is-active')).toBe(true)

    press('Escape', {}, shadow().activeElement!)
    expect(q('.rdt-net .rdt-master-detail').dataset.layout).toBe('list')
    expect(activeRowKey()).toBe(netRows()[1].dataset.rowKey)
    expect(netRows().some((row) => row.classList.contains('is-active'))).toBe(false)
  })

  it('网络窄屏 Enter 打开详情后焦点进入返回；搜索框 Esc 在列表不可见时放行关闭详情', async () => {
    await mountNet('m4-net-narrow', ['/api/alpha'])
    setMasterWidth('.rdt-net', 583)
    const row = netRows()[0]
    const key = row.dataset.rowKey
    row.focus()
    press('Enter', {}, row)
    expect(q('.rdt-net .rdt-master-detail').dataset.layout).toBe('detail')
    expect(shadow().activeElement).toBe(q('.rdt-net .rdt-detail-bar__back'))

    press('/', {}, shadow().activeElement!)
    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    expect(shadow().activeElement).toBe(search)
    // PRD #60：列表不可见时搜索框内 ↓ 不进入不可见列表，事件也不被快速搜索消费
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    search.dispatchEvent(down)
    expect(shadow().activeElement).toBe(search)
    expect(down.defaultPrevented).toBe(false)
    press('Escape', {}, search)
    expect(q('.rdt-net .rdt-master-detail').dataset.layout).toBe('list')
    expect(activeRowKey()).toBe(key)
  })

  it('网络 quick-search：/ 聚焦并全选，↓ 进第一条匹配行，Esc 回原行且过滤保留', async () => {
    await mountNet('m4-net-search', ['/api/alpha', '/api/beta'])
    const row = netRows()[0]
    row.focus()
    press('/', {}, row)
    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    expect(shadow().activeElement).toBe(search)
    type(search, 'api')
    press('Escape', {}, search)
    expect((shadow().activeElement as HTMLElement).dataset.rowKey).toBe(row.dataset.rowKey)
    expect(search.value).toBe('api')

    press('/', {}, shadow().activeElement!)
    type(search, 'beta')
    press('ArrowDown', {}, search)
    expect((shadow().activeElement as HTMLElement).dataset.rowKey).toBe(netRows()[0].dataset.rowKey)
    expect(netRows()[0].textContent).toContain('beta')

    press('/', {}, shadow().activeElement!)
    expect(shadow().activeElement).toBe(search)
    expect(search.selectionStart).toBe(0)
    expect(search.selectionEnd).toBe('beta'.length)
    // 可发现性定稿文案（command.slashHint）：完整标签 + 「按 / 聚焦」，占位符不含快捷键提示
    expect(search.title).toBe('过滤请求（按 / 聚焦）')
    expect(search.getAttribute('aria-description')).toBe('过滤请求（按 / 聚焦）')
    expect(search.getAttribute('aria-keyshortcuts')).toBe('/')
    expect(search.placeholder).not.toContain('聚焦')
    press('Escape', {}, search)
    expect((shadow().activeElement as HTMLElement).dataset.rowKey).toBe(netRows()[0].dataset.rowKey)
    expect(search.value).toBe('beta')
    const slash = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    search.dispatchEvent(slash)
    expect(slash.defaultPrevented).toBe(false)
  })

  it('存储分栏中方向键移动时编辑器详情跟随，Esc 回原行且清除当前行底色', () => {
    localStorage.setItem('k1', '1')
    localStorage.setItem('k2', '2')
    const devtools = mountDevtools({ storagePrefix: 'm4-store-follow' })
    devtools.open('storage')
    setMasterWidth('.rdt-store', 760)
    const first = storeRows()[0]
    expect(first.getAttribute('aria-label')).toContain('k1')
    expect(first.getAttribute('aria-label')).toContain('localStorage')
    first.focus()
    press('Enter', {}, first)
    expect(q('.rdt-store .rdt-master-detail').dataset.layout).toBe('split')
    expect(shadow().activeElement).toBe(storeRows()[0])
    expect(q<HTMLInputElement>('.rdt-store-edit input').value).toBe('k1')

    press('ArrowDown', {}, shadow().activeElement!)
    expect(activeRowKey()).toBe('k2')
    expect(q<HTMLInputElement>('.rdt-store-edit input').value).toBe('k2')
    expect(storeRows().find((row) => row.dataset.rowKey === 'k2')?.classList.contains('is-active')).toBe(true)

    press('Escape', {}, shadow().activeElement!)
    expect(q('.rdt-store .rdt-master-detail').dataset.layout).toBe('list')
    expect(activeRowKey()).toBe('k2')
    expect(storeRows().some((row) => row.classList.contains('is-active'))).toBe(false)
  })
  it('存储窄屏 Enter 打开编辑器后焦点进入返回，Esc 回到原行', () => {
    localStorage.setItem('k1', '1')
    const devtools = mountDevtools({ storagePrefix: 'm4-store-narrow' })
    devtools.open('storage')
    setMasterWidth('.rdt-store', 583)
    const row = storeRows()[0]
    row.focus()
    press('Enter', {}, row)
    expect(q('.rdt-store .rdt-master-detail').dataset.layout).toBe('detail')
    expect(shadow().activeElement).toBe(q('.rdt-store .rdt-detail-bar__back'))
    press('Escape', {}, shadow().activeElement!)
    expect(q('.rdt-store .rdt-master-detail').dataset.layout).toBe('list')
    expect(activeRowKey()).toBe('k1')
  })
})

describe('M4 D3：日志与快捷操作列表', () => {
  it('日志列表有稳定 key 与列表语义，新日志进入时焦点按 key 保持，Enter 不新增操作', async () => {
    const devtools = mountDevtools({ storagePrefix: 'm4-console-focus' })
    console.log('one')
    console.log('two')
    devtools.open('console')
    const rows = () => qa('.rdt-logrow')
    expect(q('.rdt-loglist').getAttribute('tabindex')).toBeNull()
    expect(q('.rdt-loglist').getAttribute('role')).toBe('list')
    expect(rows()[0].getAttribute('role')).toBe('listitem')
    expect(rows().map((row) => row.tabIndex)).toEqual([0, -1])
    expect(rows()[0].dataset.listKey).toBeTruthy()
    expect(rows()[0].getAttribute('aria-label')).toContain('log')
    expect(rows()[0].getAttribute('aria-label')).toContain('two')
    rows()[0].focus()
    press('ArrowDown', {}, rows()[0])
    expect(shadow().activeElement).toBe(rows()[1])
    press('Home', {}, shadow().activeElement!)
    expect(shadow().activeElement).toBe(rows()[0])

    const one = rows().find((row) => row.textContent?.includes('one'))!
    const key = one.dataset.listKey
    one.focus()
    console.warn('three')
    await tick()
    expect(rows()).toHaveLength(3)
    expect((shadow().activeElement as HTMLElement).dataset.listKey).toBe(key)
    expect((shadow().activeElement as HTMLElement).textContent).toContain('one')

    press('Enter', {}, shadow().activeElement!)
    expect(shadow().activeElement?.textContent).toContain('one')
    expect(qa('.rdt-detail-pane')).toHaveLength(0)
  })

  it('日志 quick-search：/、↓、Esc 往返；过滤为空时 ↓ 不响应且焦点留搜索框', async () => {
    const devtools = mountDevtools({ storagePrefix: 'm4-console-search' })
    console.log('alpha message')
    console.warn('beta message')
    devtools.open('console')
    const row = q('.rdt-logrow')
    row.focus()
    press('/', {}, row)
    const search = q<HTMLInputElement>('.rdt-logs .rdt-input')
    expect(shadow().activeElement).toBe(search)
    type(search, 'beta')
    press('ArrowDown', {}, search)
    expect((shadow().activeElement as HTMLElement).textContent).toContain('beta message')

    press('/', {}, shadow().activeElement!)
    press('Escape', {}, search)
    expect((shadow().activeElement as HTMLElement).textContent).toContain('beta message')
    expect(search.value).toBe('beta')

    press('/', {}, shadow().activeElement!)
    type(search, 'no-such-log')
    press('ArrowDown', {}, search)
    expect(shadow().activeElement).toBe(search)
  })

  it('快捷操作按注册顺序线性移动，Enter / Space 都执行且两段式确认不被导航绕过', async () => {
    const run = vi.fn()
    const safeRun = vi.fn()
    const devtools = mountDevtools({
      storagePrefix: 'm4-actions-confirm',
      actions: [
        { id: 'safe', label: 'Safe', run: safeRun },
        { id: 'danger', label: 'Danger', confirm: true, run }
      ]
    })
    devtools.open('actions')
    const cards = () => qa('.rdt-action')
    expect(cards().map((card) => card.tabIndex)).toEqual([0, -1])
    expect(cards()[1].getAttribute('aria-label')).toBe('Danger')
    cards()[0].focus()
    press('End', {}, cards()[0])
    expect(shadow().activeElement).toBe(cards()[1])
    press('ArrowDown', {}, shadow().activeElement!)
    expect(shadow().activeElement).toBe(cards()[1])

    press('Enter', {}, shadow().activeElement!)
    await tick()
    expect(run).not.toHaveBeenCalled()
    expect(cards()[1].dataset.armed).toBe('true')
    press('Enter', {}, shadow().activeElement!)
    await tick()
    expect(run).toHaveBeenCalledTimes(1)
    expect(cards()[1].dataset.armed).toBe('false')

    // UT-M4-67：普通动作 Enter 与 Space 各执行一次
    press('Home', {}, shadow().activeElement!)
    expect(shadow().activeElement).toBe(cards()[0])
    press('Enter', {}, shadow().activeElement!)
    await tick()
    press(' ', {}, shadow().activeElement!)
    await tick()
    expect(safeRun).toHaveBeenCalledTimes(2)
  })

  it('快捷操作 locale 重绘后焦点按 action key 保持', async () => {
    const devtools = mountDevtools({
      storagePrefix: 'm4-actions-locale',
      actions: [
        { id: 'one', label: 'One', run: vi.fn() },
        { id: 'two', label: 'Two', run: vi.fn() }
      ]
    })
    devtools.open('actions')
    const secondKey = qa('.rdt-action')[1].dataset.action
    qa('.rdt-action')[1].focus()
    devtools.setLocale('en-US')
    await tick()
    expect((shadow().activeElement as HTMLElement).dataset.action).toBe(secondKey)
  })

  it('PRD #59：卡片是唯一行级可执行控件，行内「执行」仅视觉呈现、不是独立按钮不占 Tab', async () => {
    const run = vi.fn()
    const devtools = mountDevtools({
      storagePrefix: 'm4-actions-single-control',
      actions: [{ id: 'danger', label: 'Danger', confirm: true, run }]
    })
    devtools.open('actions')
    const card = q('.rdt-action')
    // 行内没有真实 button / 链接等任何可交互元素；「执行」视觉对读屏隐藏（卡片 aria-label 已表达语义）
    expect(card.querySelector('button, a, input, [tabindex]')).toBeNull()
    const visual = q<HTMLElement>('.rdt-action__run .rdt-btn')
    expect(visual.tagName).not.toBe('BUTTON')
    expect(visual.getAttribute('aria-hidden')).toBe('true')
    // 点击「执行」视觉区域：与点击卡片任意位置同一条确认链路（第一次只 armed）
    click(visual)
    await tick()
    expect(run).not.toHaveBeenCalled()
    expect(card.dataset.armed).toBe('true')
    // armed 后卡片可读名称带上确认提示，视觉文案切换
    expect(card.getAttribute('aria-label')).toContain('确认执行')
    expect(visual.textContent).toContain('确认执行')
    // 第二次点击视觉区域：同一链路确认执行
    click(visual)
    await tick()
    expect(run).toHaveBeenCalledTimes(1)
    expect(card.dataset.armed).toBe('false')
  })
})
