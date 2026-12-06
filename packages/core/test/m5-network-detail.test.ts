import { afterEach, describe, expect, it, vi } from 'vitest'
import { SegmentedTabs, mount } from '../src'
import { click, mountDevtools, press, q, qa, tick } from './helpers'

const realFetch = window.fetch

function mockResponse(opts: { status?: number; statusText?: string; headers?: Record<string, string>; body?: string } = {}) {
  const { status = 200, statusText = 'OK', headers = { 'content-type': 'application/json' }, body = '{"ok":true}' } = opts
  const map = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]))
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    headers: {
      get: (key: string) => map.get(key.toLowerCase()) ?? null,
      forEach: (cb: (val: string, key: string) => void) => map.forEach(cb)
    },
    clone() { return this },
    text: async () => body
  }
}

async function openSampleDetail(prefix: string) {
  const fetchSpy = vi.fn(async () =>
    mockResponse({
      status: 500,
      statusText: 'Internal Server Error',
      headers: {
        'content-type': 'application/json',
        'content-length': '5350212',
        'x-gateway-env': 'staging-us-west',
        'x-request-id': 'req_m5_001'
      },
      body: '{"code":5001,"error":"checkout failed"}'
    })
  )
  window.fetch = fetchSpy as never
  const devtools = mountDevtools({ storagePrefix: prefix })
  await window.fetch('https://gw.test/api/orders/checkout?currency=USD', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer secret-token'
    },
    body: '{"orderId":99,"items":[{"sku":"A1","qty":2}]}'
  })
  await tick(30)
  devtools.open('network')
  click(qa('.rdt-net__list tbody tr[data-row-key]')[0])
  return { devtools, fetchSpy }
}

afterEach(() => {
  window.fetch = realFetch
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('内置组件 SegmentedTabs', () => {
  it('对外导出、单行不可换行、支持角标及键盘方向键切换', () => {
    const changes: string[] = []
    const host = document.createElement('div')
    document.body.append(host)
    const handle = mount(SegmentedTabs, {
      ariaLabel: '示例分段页签',
      defaultActiveKey: 'a',
      items: [
        { key: 'a', label: '概览' },
        { key: 'b', label: '头信息', badge: 5 },
        { key: 'c', label: '禁用', disabled: true },
        { key: 'd', label: '响应' }
      ],
      onChange: (key) => changes.push(key)
    })
    host.append(handle.el)

    const tabs = [...handle.el.querySelectorAll<HTMLButtonElement>('.rdt-segmented-tabs__tab')]
    expect(tabs).toHaveLength(4)
    expect(tabs[0].classList.contains('is-active')).toBe(true)
    expect(tabs[1].querySelector('.rdt-segmented-tabs__badge')?.textContent).toBe('5')

    tabs[0].focus()
    press('ArrowRight', {}, tabs[0])
    expect(changes).toEqual(['b'])
    expect(tabs[1].classList.contains('is-active')).toBe(true)

    // 跳过禁用项 c 直接落到 d
    press('ArrowRight', {}, tabs[1])
    expect(changes).toEqual(['b', 'd'])
    expect(tabs[3].classList.contains('is-active')).toBe(true)

    handle.dispose()
    host.remove()
  })
})

describe('M5 网络详情页（纯中文条目 + 内置分段页签 + CodeEditor）', () => {
  it('顶栏无左上角返回与顶部重放按钮，保留 cURL 与关闭详情按钮', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await openSampleDetail('m5-net-header')

    expect(qa('.rdt-detail-bar__back')).toHaveLength(0)
    expect(q('.rdt-net-detail__method').textContent).toBe('POST')
    expect(q('.rdt-detail__url').textContent).toBe('/api/orders/checkout?currency=USD')

    const actionTexts = qa('.rdt-net-detail__actions button').map((b) => b.textContent)
    expect(actionTexts).toEqual(['cURL', ''])

    click(qa<HTMLButtonElement>('.rdt-net-detail__actions button')[0])
    await tick(10)
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0][0]).toContain('/api/orders/checkout?currency=USD')

    click(q<HTMLButtonElement>('.rdt-net-detail__actions button[aria-label="关闭详情"]'))
    expect(qa('.rdt-net-detail')).toHaveLength(0)
  })

  it('Tab 1 概览：纯中文 5 项字段（无 Gateway、时间格式化，无失真的耗时分解瀑布）', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await openSampleDetail('m5-net-overview')

    const tabLabels = qa('.rdt-segmented-tabs__tab').map((el) => el.textContent)
    expect(tabLabels).toEqual(['概览', '头信息6', '载荷', '响应', '重放'])

    const keys = qa('.rdt-net-kv__key').map((el) => el.textContent)
    expect(keys).toEqual(['请求地址', '状态', '耗时', '传输大小', '请求时间'])
    expect(q('.rdt-net-status-pill.is-error').textContent).toContain('500 Internal Server Error')
    expect(qa('.rdt-net-kv__value')[4].textContent).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    expect(qa('.rdt-net-wf')).toHaveLength(0)

    click(qa<HTMLButtonElement>('.rdt-net-kv__copy')[0])
    await tick(10)
    expect(writeText.mock.calls[0][0]).toBe('https://gw.test/api/orders/checkout?currency=USD')
  })

  it('Tab 2 头信息：无搜索与行复制提示文案，右侧放置说明与复制图标按钮且可独立折叠', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await openSampleDetail('m5-net-headers')

    click(q<HTMLButtonElement>('.rdt-segmented-tabs__tab[data-tab="headers"]'))
    expect(qa('.rdt-net-headers__filter')).toHaveLength(0)
    expect(q('.rdt-net-detail').textContent).not.toContain('点击任意行右侧可复制')

    const bars = qa('.rdt-net-group__bar')
    expect(bars).toHaveLength(2)
    expect(bars[0].textContent).toContain('响应头 (4)')
    expect(bars[0].querySelector('.rdt-net-group__aside')?.textContent).toContain('仅跨域公开')
    expect(bars[1].textContent).toContain('请求头 (2)')
    expect(bars[1].querySelector('.rdt-net-group__aside')?.textContent).toContain('仅页面可见')

    // content-length 展示原文及人类可读大小，复制仍取原文
    const clRow = qa('.rdt-net-kv__row').find((r) => r.querySelector('.rdt-net-kv__key')?.textContent === 'content-length')!
    expect(clRow.querySelector('.rdt-net-kv__value')?.textContent).toBe('5350212 (5.1 MB)')

    const copyResBtn = bars[0].querySelector<HTMLButtonElement>('button[aria-label="复制响应头"]')!
    click(copyResBtn)
    await tick(10)
    expect(writeText.mock.calls[0][0]).toContain('x-request-id: req_m5_001')

    // 复制图标按钮不触发折叠，点击标题折叠分组
    const resToggle = bars[0].querySelector<HTMLButtonElement>('.rdt-net-group__toggle')!
    expect(resToggle.getAttribute('aria-expanded')).toBe('true')
    click(resToggle)
    expect(q('.rdt-net-group__toggle').getAttribute('aria-expanded')).toBe('false')
    expect(qa('.rdt-net-kv__row')).toHaveLength(2)
  })

  it('Tab 3 载荷 与 Tab 4 响应：使用内置 CodeEditor 组件展示并支持参数复制', async () => {
    await openSampleDetail('m5-net-body')

    click(q<HTMLButtonElement>('.rdt-segmented-tabs__tab[data-tab="payload"]'))
    expect(q('.rdt-net-kv__key').textContent).toBe('currency')
    expect(q('.rdt-net-kv__value').textContent).toBe('USD')
    expect(q('.rdt-net-code-editor .rdt-code-editor__toolbar')).not.toBeNull()
    expect(q<HTMLButtonElement>('.rdt-net-code-editor button[aria-label="复制代码"]').classList.contains('rdt-btn--icon-only')).toBe(true)
    const fmtBtn = q<HTMLButtonElement>('.rdt-net-code-editor button[aria-label="格式化 JSON"]')
    expect(fmtBtn.classList.contains('rdt-btn--icon-only')).toBe(true)
    expect(fmtBtn.hidden).toBe(false)
    expect(fmtBtn.getAttribute('aria-pressed')).toBe('true')
    click(fmtBtn)
    expect(fmtBtn.getAttribute('aria-pressed')).toBe('false')
    expect(qa('.rdt-net-code-editor .rdt-code-editor__line').map((l) => l.textContent).join('\n')).toBe(
      '{"orderId":99,"items":[{"sku":"A1","qty":2}]}'
    )
    click(fmtBtn)
    expect(fmtBtn.getAttribute('aria-pressed')).toBe('true')
    const reqLines = qa('.rdt-net-code-editor .rdt-code-editor__line').map((l) => l.textContent).join('\n')
    expect(reqLines).toContain('"orderId": 99')

    click(q<HTMLButtonElement>('.rdt-segmented-tabs__tab[data-tab="response"]'))
    expect(q('.rdt-net-code-editor .rdt-code-editor__toolbar')).not.toBeNull()
    const resLines = qa('.rdt-net-code-editor .rdt-code-editor__line').map((l) => l.textContent).join('\n')
    expect(resLines).toContain('"error": "checkout failed"')
  })
})
