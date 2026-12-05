// 交互设计 6.4：网络、存储 Splitter 两栏 + 官方 Table（第 1 项），以及 6.4「存储清空」与 6.5 存储删除确认
import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, press, q, qa, shadow, tick, type } from './helpers'
import { splitRange } from '../src/plugins/master-detail'

const realFetch = window.fetch
afterEach(() => {
  window.fetch = realFetch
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

/** jsdom 没有布局：给两栏容器指定内容区宽度 */
function setWidth(scope: string, width: number) {
  Object.defineProperty(q(`${scope} .rdt-master-detail`), 'clientWidth', { configurable: true, get: () => width })
}

const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
const layout = (scope = '.rdt-net') => q(`${scope} .rdt-master-detail`).dataset.layout
const separator = (scope = '.rdt-net') => shadow().querySelector<HTMLElement>(`${scope} [role="separator"]`)
const savedUi = (prefix: string) => JSON.parse(localStorage.getItem(`${prefix}:ui`) ?? '{}')

describe('网络：列表与详情两栏（交互设计 6.4）', () => {
  it('未选中时列表占满、没有分割条；内容区 >= 584px 选中后分栏，列表默认 67%', async () => {
    await mountNet('split-net-default', ['/api/a', '/api/b'])
    setWidth('.rdt-net', 760)
    expect(layout()).toBe('list')
    expect(separator()).toBeNull()
    click(netRows()[0])
    expect(layout()).toBe('split')
    const handle = separator()!
    expect(handle.getAttribute('aria-valuenow')).toBe('67')
    expect(handle.getAttribute('aria-valuemin')).toBe('50')
    expect(handle.getAttribute('aria-valuemax')).toBe('75')
  })

  it('内容区 < 584px 选中后详情替换列表，不出现分割条', async () => {
    await mountNet('split-net-narrow', ['/api/a'])
    setWidth('.rdt-net', 583)
    click(netRows()[0])
    expect(layout()).toBe('detail')
    expect(separator()).toBeNull()
    expect(qa('.rdt-net__list')).toHaveLength(0)
  })

  it('760px 下拖动范围夹在 50%–75%，比例按插件分别记住，重新挂载后保留，双击回 67% 并清除记忆', async () => {
    const devtools = await mountNet('split-net-persist', ['/api/a'])
    setWidth('.rdt-net', 760)
    click(netRows()[0])
    const handle = separator()!
    press('End', {}, handle)
    expect(handle.getAttribute('aria-valuenow')).toBe('75')
    expect(savedUi('split-net-persist').splitNetwork).toBe(75)
    press('Home', {}, handle)
    expect(handle.getAttribute('aria-valuenow')).toBe('50')
    expect(savedUi('split-net-persist').splitNetwork).toBe(50)
    expect(savedUi('split-net-persist').splitStorage ?? null).toBeNull()

    devtools.destroy()
    await mountNet('split-net-persist', ['/api/b'])
    setWidth('.rdt-net', 760)
    click(netRows()[0])
    expect(separator()!.getAttribute('aria-valuenow')).toBe('50')

    separator()!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    expect(separator()!.getAttribute('aria-valuenow')).toBe('67')
    expect(savedUi('split-net-persist').splitNetwork ?? null).toBeNull()
  })

  it('「清除本工具数据」后分栏比例回到 67%', async () => {
    const devtools = await mountNet('split-net-reset', ['/api/a'])
    setWidth('.rdt-net', 760)
    click(netRows()[0])
    press('End', {}, separator()!)
    expect(savedUi('split-net-reset').splitNetwork).toBe(75)

    devtools.open('settings')
    const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) => button.textContent?.includes('清除本工具数据'))!
    click(reset)
    click(reset)
    expect(savedUi('split-net-reset').splitNetwork ?? null).toBeNull()
    devtools.open('network')
    expect(separator()?.getAttribute('aria-valuenow') ?? '67').toBe('67')
  })

  it('「返回」与 Escape 关闭详情：回到列表占满，当前行底色清除且焦点回到原行', async () => {
    await mountNet('split-net-back', ['/api/a', '/api/b', '/api/c'])
    setWidth('.rdt-net', 760)
    const target = netRows()[1]
    const key = target.dataset.rowKey
    click(target)
    click(q('.rdt-detail-bar__back'))
    expect(layout()).toBe('list')
    const row = netRows().find((item) => item.dataset.rowKey === key)!
    expect(row.classList.contains('is-active')).toBe(false)
    expect(shadow().activeElement).toBe(row)

    click(netRows()[2])
    expect(layout()).toBe('split')
    q('.rdt-detail').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(layout()).toBe('list')
    expect(shadow().activeElement).toBe(netRows()[2])
  })

  it('当前请求被过滤隐藏时详情保持打开，列表没有高亮行', async () => {
    await mountNet('split-net-filter', ['/api/alpha', '/api/beta'])
    setWidth('.rdt-net', 760)
    click(netRows().find((row) => row.textContent?.includes('alpha'))!)
    type(q<HTMLInputElement>('.rdt-net .rdt-input'), 'beta')
    expect(layout()).toBe('split')
    expect(q('.rdt-detail__url').textContent).toContain('alpha')
    expect(netRows()).toHaveLength(1)
    expect(netRows().some((row) => row.classList.contains('is-active'))).toBe(false)
  })

  it('重放后选中新产生的请求', async () => {
    const devtools = await mountNet('split-net-replay', ['/api/a', '/api/b'])
    setWidth('.rdt-net', 760)
    click(netRows()[0])
    const replay = [...q('.rdt-detail-pane').querySelectorAll('button')].find((button) => button.textContent?.includes('调试'))!
    click(replay)
    // 「重放」先进按当前请求预填的编辑页，发送后才产生新条目
    click([...q('.rdt-detail-pane').querySelectorAll('button')].find((button) => button.textContent === '发送请求')!)
    await tick(40)
    const newest = devtools.network.entries()[0]
    expect(devtools.network.entries()).toHaveLength(3)
    const active = netRows().find((row) => row.classList.contains('is-active'))
    expect(active?.dataset.rowKey).toBe(newest.id)
  })

  it('默认列为路径 / 方法 / 状态 / 耗时 / 开始时间，详情顶栏第一个元素是「返回」', async () => {
    await mountNet('split-net-cols', ['/api/a'])
    expect(qa('.rdt-net__list thead th[data-key]').map((th) => th.dataset.key)).toEqual(['url', 'method', 'status', 'duration', 'startAt'])
    click(netRows()[0])
    const back = q('.rdt-detail-bar').firstElementChild as HTMLElement
    expect(back.classList.contains('rdt-detail-bar__back')).toBe(true)
    expect(back.textContent).toContain('返回')
  })
})

describe('存储：Table 列表、删除确认与清空（交互设计 6.4、6.5）', () => {
  const storeRows = () => qa('.rdt-store__list tbody tr[data-row-key]')
  const clearButton = () => q<HTMLButtonElement>('button[data-store-action="clear"]')
  const tab = (label: string) => qa<HTMLButtonElement>('.rdt-store-tab').find((item) => item.textContent?.includes(label))!

  it('列为 Key / Value / 大小 / 操作，操作列不可拖宽', () => {
    localStorage.setItem('biz', '1')
    const devtools = mountDevtools({ storagePrefix: 'split-store-cols' })
    devtools.open('storage')
    expect(qa('.rdt-store__list thead th[data-key]').map((th) => th.dataset.key)).toEqual(['key', 'value', 'size', 'actions'])
    expect(shadow().querySelector('.rdt-store__list .rdt-table__resizer[data-key="actions"]')).toBeNull()
    expect(shadow().querySelector('.rdt-store__list .rdt-table__resizer[data-key="key"]')).not.toBeNull()
  })

  it('行内删除需二次确认，删除后焦点落在原位置的下一行', () => {
    localStorage.setItem('k1', '1')
    localStorage.setItem('k2', '2')
    localStorage.setItem('k3', '3')
    const devtools = mountDevtools({ storagePrefix: 'split-store-del' })
    devtools.open('storage')
    const row = storeRows().find((item) => item.dataset.rowKey === 'k2')!
    const remove = row.querySelector<HTMLButtonElement>('button[aria-label="删除 k2"]')!
    click(remove)
    expect(localStorage.getItem('k2')).toBe('2')
    expect(remove.dataset.armed).toBe('true')
    click(remove)
    expect(localStorage.getItem('k2')).toBeNull()
    expect((shadow().activeElement as HTMLElement | null)?.dataset.rowKey).toBe('k3')
  })

  it('清空只清当前页签，二次确认，完成后显示空状态、按钮禁用、焦点到「新增」', () => {
    sessionStorage.setItem('s1', 'x')
    localStorage.setItem('l1', 'y')
    const devtools = mountDevtools({ storagePrefix: 'split-store-clear' })
    devtools.open('storage')
    click(tab('Session'))
    expect(clearButton().getAttribute('aria-label')).toBe('清空 sessionStorage')
    expect(clearButton().disabled).toBe(false)

    click(clearButton())
    expect(sessionStorage.getItem('s1')).toBe('x')
    click(clearButton())
    expect(sessionStorage.getItem('s1')).toBeNull()
    expect(localStorage.getItem('l1')).toBe('y')
    expect(qa('.rdt-toast').some((toast) => toast.textContent?.includes('已清空 sessionStorage（1 项）'))).toBe(true)
    expect(q('.rdt-store__list .rdt-empty').textContent).toContain('这个存储空间是空的。')
    expect(clearButton().disabled).toBe(true)
    expect(shadow().activeElement?.textContent).toContain('新增')
  })

  it('空页签清空按钮禁用；Local 清空不动本工具命名空间数据', () => {
    localStorage.setItem('l1', 'y')
    const devtools = mountDevtools({ storagePrefix: 'split-store-ns' })
    localStorage.setItem('split-store-ns:keep', '1')
    devtools.open('storage')
    click(tab('Cookie'))
    expect(clearButton().getAttribute('aria-label')).toBe('清空可读 Cookie')
    expect(clearButton().disabled).toBe(true)

    click(tab('Local'))
    click(clearButton())
    click(clearButton())
    expect(localStorage.getItem('l1')).toBeNull()
    expect(localStorage.getItem('split-store-ns:keep')).toBe('1')
  })
})

describe('网络：关闭详情后回焦到未渲染的虚拟行', () => {
  it('原行已滚出虚拟窗口时，先滚回可见再聚焦', async () => {
    await mountNet('net-focus-virtual', Array.from({ length: 100 }, (_, index) => `/api/item-${index}`))
    setWidth('.rdt-net', 760)
    const first = netRows()[0]
    const key = first.dataset.rowKey!
    click(first)
    const scroller = q('.rdt-net .rdt-table__scroller')
    scroller.scrollTop = 3000
    scroller.dispatchEvent(new Event('scroll'))
    expect(netRows().some((row) => row.dataset.rowKey === key)).toBe(false)
    click(q('.rdt-net .rdt-detail-bar__back'))
    expect((shadow().activeElement as HTMLElement | null)?.dataset.rowKey).toBe(key)
  })
})

describe('存储：用户键过滤、Cookie 删除反馈与高亮（交互设计 6.4、6.5）', () => {
  const storeRows = () => qa('.rdt-store__list tbody tr[data-row-key]')
  const clearButton = () => q<HTMLButtonElement>('button[data-store-action="clear"]')
  const tab = (label: string) => qa<HTMLButtonElement>('.rdt-store-tab').find((item) => item.textContent?.includes(label))!

  it('只剩本工具自有键时计数为 0、清空禁用、显示空状态', () => {
    localStorage.setItem('u1', '1')
    const devtools = mountDevtools({ storagePrefix: 'store-own' })
    localStorage.setItem('store-own:keep', '1')
    devtools.open('storage')
    click(clearButton())
    click(clearButton())
    expect(localStorage.getItem('store-own:keep')).toBe('1')
    expect(tab('Local').querySelector('.rdt-store-tab__count')?.textContent).toBe('0')
    expect(clearButton().disabled).toBe(true)
    expect(q('.rdt-store__list .rdt-empty').textContent).toContain('这个存储空间是空的。')
    expect(storeRows().some((row) => row.dataset.rowKey?.startsWith('store-own:'))).toBe(false)
  })

  it('Cookie 无法删除时提示失败，不报成功', () => {
    document.cookie = 'stuck=1; path=/'
    try {
      const devtools = mountDevtools({ storagePrefix: 'store-cookie' })
      devtools.open('storage')
      click(tab('Cookie'))
      const setter = vi.spyOn(document, 'cookie', 'set').mockImplementation(() => undefined)
      const remove = q<HTMLButtonElement>('button[aria-label="删除 stuck"]')
      click(remove)
      click(remove)
      setter.mockRestore()
      const toasts = qa('.rdt-toast').map((toast) => toast.textContent ?? '')
      expect(toasts.some((text) => text.includes('删除失败'))).toBe(true)
      expect(toasts.some((text) => text.includes('已删除 Cookie stuck'))).toBe(false)
    } finally {
      document.cookie = 'stuck=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
    }
  })

  it('「新增」打开空白详情时列表没有高亮行', () => {
    localStorage.setItem('k1', '1')
    const devtools = mountDevtools({ storagePrefix: 'store-create' })
    devtools.open('storage')
    setWidth('.rdt-store', 700)
    click(storeRows().find((row) => row.dataset.rowKey === 'k1')!)
    click(q('.rdt-store .rdt-detail-bar__back'))
    expect(storeRows().find((row) => row.dataset.rowKey === 'k1')?.classList.contains('is-active')).toBe(false)
    click(qa<HTMLButtonElement>('.rdt-store button').find((button) => button.textContent?.includes('新增'))!)
    expect(storeRows().some((row) => row.classList.contains('is-active'))).toBe(false)
  })
})

describe('Escape 在插件内生效（交互设计 6.2、6.4）', () => {
  const escape = (target: Element) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

  it('焦点在网络工具栏时 Escape 关闭详情并把焦点还给原行', async () => {
    await mountNet('esc-net-toolbar', ['/api/a', '/api/b'])
    setWidth('.rdt-net', 760)
    click(netRows()[1])
    const key = netRows()[1].dataset.rowKey
    const clearBtn = q<HTMLButtonElement>('.rdt-net button[aria-label="清空记录"]')
    clearBtn.focus()
    escape(clearBtn)
    expect(layout()).toBe('list')
    expect((shadow().activeElement as HTMLElement | null)?.dataset.rowKey).toBe(key)
  })

  it('焦点在存储页签时 Escape 关闭详情；新增详情关闭后焦点落在列表区域', () => {
    localStorage.setItem('k1', '1')
    const devtools = mountDevtools({ storagePrefix: 'esc-store-tab' })
    devtools.open('storage')
    click(qa('.rdt-store__list tbody tr[data-row-key]')[0])
    const tabEl = qa<HTMLButtonElement>('.rdt-store-tab')[0]
    escape(tabEl)
    expect(layout('.rdt-store')).toBe('list')

    click(qa<HTMLButtonElement>('.rdt-store button').find((button) => button.textContent?.includes('新增'))!)
    expect(layout('.rdt-store')).not.toBe('list')
    escape(q('.rdt-store .rdt-detail-pane'))
    expect(layout('.rdt-store')).toBe('list')
    expect(shadow().activeElement).toBe(q('.rdt-store__list'))
  })

  it('详情未打开时 Escape 不关闭面板；关闭按钮提示与名称都是「关闭」', async () => {
    const devtools = await mountNet('esc-net-closed', ['/api/a'])
    escape(q('.rdt-net button[aria-label="清空记录"]'))
    expect(devtools.isOpen()).toBe(true)
    const close = q<HTMLButtonElement>('.rdt-window-controls__close')
    expect(close.title).toBe('关闭')
    expect(close.getAttribute('aria-label')).toBe('关闭')
  })
})

describe('分栏范围纯函数 splitRange（交互设计 6.4）', () => {
  it('W=584 时网络 55%–69%、存储 66%–69%', () => {
    expect(splitRange(584, 'network')).toEqual({ min: 55, max: 69 })
    expect(splitRange(584, 'storage')).toEqual({ min: 66, max: 69 })
  })
})
