// 里程碑 3 需求 3/4/5/8：路径口径、详情首行 URL、体区块格式化文本、IMG 预览、可编辑重放
// 需求 4 变更后：不再有「文本 / JSON 树」切换，JSON 统一 pretty-print 文本展示；
// 需求 8 变更后：「编辑并重放」并入「重放」，顶栏只有 cURL / 重放 两个操作
import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, press, q, qa, shadow, tick, type } from './helpers'
import { displayPath } from '../src/utils/format'
import { NetworkCapture } from '../src/core/network-capture'

const realFetch = window.fetch
const realOpen = window.open
let capture: NetworkCapture | null = null

afterEach(() => {
  window.fetch = realFetch
  window.open = realOpen
  capture?.stop()
  capture = null
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function fakeResponse(init: { body?: string; contentType?: string; status?: number } = {}): Response {
  const headers = new Map<string, string>()
  headers.set('content-type', init.contentType ?? 'application/json')
  const make = (): Response =>
    ({
      status: init.status ?? 200,
      ok: true,
      statusText: 'OK',
      headers: {
        get: (name: string) => headers.get(name.toLowerCase()) ?? null,
        forEach: (cb: (value: string, key: string) => void) => {
          headers.forEach((value, key) => cb(value, key))
        }
      },
      clone: () => make(),
      text: async () => init.body ?? ''
    }) as unknown as Response
  return make()
}

interface Req {
  url: string
  init?: RequestInit
  responseBody?: string
}

async function mountNet(prefix: string, requests: Req[]) {
  const bodies = new Map(requests.map((r) => [r.url, r.responseBody ?? '{"ok":true}']))
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) =>
    fakeResponse({ body: bodies.get(typeof input === 'string' ? input : String(input)) ?? '{}' })
  )
  window.fetch = fetchMock as never
  const devtools = mountDevtools({ storagePrefix: prefix })
  for (const req of requests) await window.fetch(req.url, req.init)
  await tick(30)
  devtools.open('network')
  await tick(10)
  return { devtools, fetchMock }
}

const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
const detailPane = () => shadow().querySelector<HTMLElement>('.rdt-detail-pane')
const codeOf = (section: Element) =>
  Array.from(section.querySelectorAll('.rdt-code-editor__line')).map((line) => line.textContent).join('\n')
const kvPairs = () => {
  const kv = q('.rdt-detail .rdt-net-kv')
  return {
    keys: [...kv.querySelectorAll('.rdt-net-kv__key')].map((el) => el.textContent),
    values: [...kv.querySelectorAll('.rdt-net-kv__value')],
    rows: [...kv.querySelectorAll('.rdt-net-kv__row')]
  }
}
const clickTab = (tab: 'overview' | 'headers' | 'payload' | 'response' | 'replay') => {
  click(q<HTMLButtonElement>(`.rdt-segmented-tabs__tab[data-tab="${tab}"]`))
}

describe('displayPath（交互设计 2.1）', () => {
  it('同源与跨域同口径只显 pathname + query', () => {
    expect(displayPath(`${location.origin}/api/a?x=1`)).toBe('/api/a?x=1')
    expect(displayPath('https://cross.example:8081/auth-center/login?u=1')).toBe('/auth-center/login?u=1')
    expect(displayPath('/rel/path?a=b')).toBe('/rel/path?a=b')
    expect(displayPath('wss://sock.example/ws?token=1')).toBe('/ws?token=1')
  })

  it('根路径与无法解析的回退', () => {
    expect(displayPath('https://host.example')).toBe('/')
    expect(displayPath('http://[broken')).toBe('http://[broken')
  })
})

describe('网络详情：路径与完整 URL（需求 3）', () => {
  it('列表「路径」列与详情顶栏只显路径；详情信息区第一行是完整 URL 且带复制', async () => {
    await mountNet('m3-path', [{ url: 'https://cross.example:8081/auth-center/login?u=1' }])
    const cell = q('.rdt-net__list tbody .rdt-net-url')
    expect(cell.textContent).toBe('/auth-center/login?u=1')
    expect(cell.dataset.tip).toBe('https://cross.example:8081/auth-center/login?u=1')

    click(netRows()[0])
    const titleUrl = q('.rdt-detail-bar__title .rdt-detail__url')
    expect(titleUrl.textContent).toBe('/auth-center/login?u=1')
    expect(titleUrl.dataset.tip).toBe('https://cross.example:8081/auth-center/login?u=1')

    const { keys, values, rows } = kvPairs()
    expect(keys).toEqual(['请求地址', '状态', '耗时', '传输大小', '请求时间'])
    expect(values[0].textContent).toContain('https://cross.example:8081/auth-center/login?u=1')
    expect(rows[0].querySelector('button[aria-label="复制 请求地址"]')).not.toBeNull()
  })

  it('相对 URL 同样只显路径，URL 行给解析后的完整地址', async () => {
    await mountNet('m3-path-rel', [{ url: '/api/order?id=7' }])
    click(netRows()[0])
    const { keys, values } = kvPairs()
    expect(keys[0]).toBe('请求地址')
    expect(values[0].textContent).toContain(`${location.origin}/api/order?id=7`)
    expect(q('.rdt-detail-bar__title .rdt-detail__url').textContent).toBe('/api/order?id=7')
  })
})

describe('详情体区块直接使用 CodeEditor 格式化展示', () => {
  it('JSON 请求体 / 响应体使用 CodeEditor pretty-print 文本展示', async () => {
    await mountNet('m3-json', [
      { url: '/api/json', init: { method: 'POST', body: '{"req":1}' }, responseBody: '{"res":2}' }
    ])
    click(netRows()[0])

    clickTab('response')
    expect(q('.rdt-net-code-editor .rdt-code-editor__toolbar')).not.toBeNull()
    expect(codeOf(q('.rdt-net-code-editor'))).toBe('{\n  "res": 2\n}')

    clickTab('payload')
    expect(q('.rdt-net-code-editor .rdt-code-editor__toolbar')).not.toBeNull()
    expect(codeOf(q('.rdt-net-code-editor'))).toBe('{\n  "req": 1\n}')
    expect(localStorage.getItem('m3-json:plugin:network:bodyView')).toBeNull()
  })

  it('非 JSON 内容按原文展示', async () => {
    await mountNet('m3-plain', [{ url: '/api/plain', responseBody: 'plain text' }])
    click(netRows()[0])
    clickTab('response')
    expect(shadow().querySelector('.rdt-detail .rdt-json-view')).toBeNull()
    expect(codeOf(q('.rdt-net-code-editor'))).toBe('plain text')
  })

  it('存储 Value：JSON 值直接进文本框，无切换无树，保存仍写文本值', async () => {
    localStorage.setItem('cfg', '{"a":1}')
    const devtools = mountDevtools({ storagePrefix: 'm3-store-json' })
    devtools.open('storage')
    click(qa('.rdt-store__list tbody tr[data-row-key]')[0])
    const edit = q('.rdt-store-edit')
    expect(edit.querySelector('.rdt-segmented')).toBeNull()
    expect(edit.querySelector('.rdt-json-view')).toBeNull()
    const area = edit.querySelector<HTMLTextAreaElement>('.rdt-code-editor textarea')!
    expect(area).not.toBeNull()
    expect(area.value).toBe('{"a":1}')

    click([...edit.querySelectorAll('button')].find((b) => b.textContent === '保存')!)
    await tick(10)
    expect(localStorage.getItem('cfg')).toBe('{"a":1}')
    expect(localStorage.getItem('m3-store-json:plugin:storage:bodyView')).toBeNull()
  })

  it('存储 Value 保存时 JSON 压缩后写回，编辑区草稿保持原样', () => {
    localStorage.setItem('cfg-minify', '{\n  "a": [ 1, 2 ],\n  "s": "x  y"\n}')
    const devtools = mountDevtools({ storagePrefix: 'm3-store-minify' })
    devtools.open('storage')
    click(qa('.rdt-store__list tbody tr[data-row-key]').find((row) => row.textContent?.includes('cfg-minify'))!)
    const edit = q('.rdt-store-edit')
    const area = edit.querySelector<HTMLTextAreaElement>('.rdt-code-editor textarea')!
    expect(area.value).toBe('{\n  "a": [ 1, 2 ],\n  "s": "x  y"\n}')
    click([...edit.querySelectorAll('button')].find((b) => b.textContent === '保存')!)
    expect(localStorage.getItem('cfg-minify')).toBe('{"a":[1,2],"s":"x  y"}')
  })
})

class FakePerformanceObserver {
  static instances: FakePerformanceObserver[] = []
  private cb: (list: { getEntries(): unknown[] }) => void
  constructor(cb: (list: { getEntries(): unknown[] }) => void) {
    this.cb = cb
    FakePerformanceObserver.instances.push(this)
  }
  observe(): void {}
  disconnect(): void {}
  emit(entries: unknown[]): void {
    this.cb({ getEntries: () => entries })
  }
}

async function mountImg(prefix: string) {
  FakePerformanceObserver.instances = []
  vi.stubGlobal('PerformanceObserver', FakePerformanceObserver)
  window.fetch = vi.fn(async () => fakeResponse()) as never
  const devtools = mountDevtools({ storagePrefix: prefix })
  await tick(10)
  FakePerformanceObserver.instances[0]?.emit([
    {
      initiatorType: 'img',
      name: 'https://img.test/logo.png',
      startTime: 0,
      duration: 5,
      transferSize: 1200,
      responseStatus: 200
    }
  ])
  await tick(10)
  devtools.open('network')
  await tick(10)
  click(netRows()[0])
  return devtools
}

describe('IMG 详情预览（需求 5）', () => {
  it('加载成功显示图片与「宽 × 高 px」，点击图片在新标签打开原图', async () => {
    const open = vi.fn()
    window.open = open as never
    await mountImg('m3-img-ok')
    const preview = q('.rdt-img-preview')
    const img = preview.querySelector('img')!
    expect(img.src).toBe('https://img.test/logo.png')
    Object.defineProperty(img, 'naturalWidth', { value: 640, configurable: true })
    Object.defineProperty(img, 'naturalHeight', { value: 480, configurable: true })
    img.dispatchEvent(new Event('load'))
    expect(q('.rdt-img-preview__size').textContent).toBe('640 × 480 px')
    click(img)
    expect(open).toHaveBeenCalledWith('https://img.test/logo.png', '_blank', 'noopener')
    // IMG 条目无 cURL / 重放按钮
    expect(detailPane()!.querySelectorAll('button').length).toBeGreaterThan(0)
    expect([...detailPane()!.querySelectorAll('button')].some((b) => b.textContent?.includes('调试'))).toBe(false)
  })

  it('加载失败只有文字说明，不出现破图', async () => {
    await mountImg('m3-img-fail')
    const preview = q('.rdt-img-preview')
    preview.querySelector('img')!.dispatchEvent(new Event('error'))
    expect(preview.querySelector('img')).toBeNull()
    expect(preview.textContent).toContain('图片无法预览（原图已失效或无法访问）')
  })
})

describe('可编辑重放（需求 8：「重放」进编辑页）', () => {
  const openEdit = async (prefix: string) => {
    const mounted = await mountNet(prefix, [
      {
        url: 'https://api.test/v1/order?x=1',
        init: {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-trace': 'abc' },
          body: '{"id":1}'
        },
        responseBody: '{"ok":true}'
      }
    ])
    click(netRows()[0])
    clickTab('replay')
    return mounted
  }

  it('只读详情顶栏包含 cURL 与关闭操作（无左上角返回与顶部重放）', async () => {
    await mountNet('m3-two-btns', [{ url: '/api/two' }])
    click(netRows()[0])
    expect(qa('.rdt-detail-bar__back')).toHaveLength(0)
    const actionLabels = [...detailPane()!.querySelectorAll('.rdt-net-detail__actions button')].map((b) => b.textContent)
    expect(actionLabels).toEqual(['cURL', ''])
    expect(q('.rdt-net-detail__actions button[aria-label="关闭详情"]')).not.toBeNull()
  })

  it('「重放」页签按当前请求预填 Method Select / URL / 请求头行 / 请求体', async () => {
    await openEdit('m3-edit-open')
    expect(q('.rdt-segmented-tabs__tab[data-tab="replay"]').classList.contains('is-active')).toBe(true)
    const form = q('.rdt-replay-edit')
    expect(form.querySelector('.rdt-select-trigger')!.textContent).toContain('POST')
    expect(form.querySelector('.rdt-kv-edit')!.querySelectorAll('.rdt-kv-edit__row')).toHaveLength(2)
    expect(form.querySelectorAll('input[aria-label="参数名"]')).toHaveLength(1)
    expect(form.querySelector('input[aria-label="参数名"]')).toHaveProperty('value', 'x')
    expect(form.querySelector('textarea')!.value).toBe('{"id":1}')
    const urlInput = form.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
    expect(urlInput.value).toBe('https://api.test/v1/order?x=1')
  })

  it('发送按草稿覆盖 method/url/headers/body，新条目入列并切回概览', async () => {
    const mounted = await mountNet('m3-edit-send', [
      {
        url: 'https://api.test/v1/order?x=1',
        init: {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-trace': 'abc' },
          body: '{"id":1}'
        },
        responseBody: '{"ok":true}'
      }
    ])
    const { devtools, fetchMock } = mounted
    Object.defineProperty(q('.rdt-net .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 760 })
    click(netRows()[0])
    clickTab('replay')
    const form = q('.rdt-replay-edit')
    const urlInput = form.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
    type(urlInput, 'https://api.test/v2/order')
    const firstValue = form.querySelector<HTMLInputElement>('.rdt-kv-edit__row input[aria-label="请求头值"]')!
    firstValue.value = 'application/problem+json'
    const area = form.querySelector('textarea')!
    type(area, '{"id":2}')

    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    const [sentUrl, sentInit] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(sentUrl).toBe('https://api.test/v2/order')
    expect(sentInit.method).toBe('POST')
    expect(sentInit.credentials).toBe('same-origin')
    expect((sentInit.headers as Record<string, string>)['content-type']).toBe('application/problem+json')
    expect(sentInit.body).toBe('{"id":2}')

    const newest = devtools.network.entries()[0]
    expect(newest.url).toBe('https://api.test/v2/order')
    expect(newest.requestHeaders['content-type']).toBe('application/problem+json')
    expect(newest.requestBody).toBe('{"id":2}')
    expect(qa('.rdt-replay-edit')).toHaveLength(0)
    expect(q('.rdt-segmented-tabs__tab[data-tab="overview"]').classList.contains('is-active')).toBe(true)
    expect(netRows().find((row) => row.classList.contains('is-active'))?.dataset.rowKey).toBe(newest.id)
  })

  it('发送时 JSON 请求体先压缩再重放（大整数不变），非 JSON 原样发送', async () => {
    const { devtools, fetchMock } = await mountNet('m3-edit-minify', [
      { url: 'https://api.test/v1/order', init: { method: 'POST', body: '{"id":1}' } }
    ])
    Object.defineProperty(q('.rdt-net .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 760 })
    click(netRows()[0])
    clickTab('replay')
    type(q('.rdt-replay-edit').querySelector('textarea')!, '{\n  "id": 12345678901234567890,\n  "tags": [ "a  b" ]\n}')
    click([...q('.rdt-detail-pane').querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    const [, sentInit] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(sentInit.body).toBe('{"id":12345678901234567890,"tags":["a  b"]}')
    expect(devtools.network.entries()[0].requestBody).toBe('{"id":12345678901234567890,"tags":["a  b"]}')

    click(netRows()[0])
    clickTab('replay')
    type(q('.rdt-replay-edit').querySelector('textarea')!, 'a = 1 \n')
    click([...q('.rdt-detail-pane').querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    expect(fetchMock.mock.calls.at(-1)![1]).toMatchObject({ body: 'a = 1 \n' })
  })

  it('key 为空的请求头行发送时忽略；「+ 添加请求头」可增行', async () => {
    const { fetchMock } = await openEdit('m3-edit-headers')
    const form = q('.rdt-replay-edit')
    click([...form.querySelectorAll('button')].find((b) => b.textContent === '+ 添加请求头')!)
    const rows = form.querySelector('.rdt-kv-edit')!.querySelectorAll('.rdt-kv-edit__row')
    expect(rows).toHaveLength(3)
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    const [, sentInit] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(Object.keys(sentInit.headers as Record<string, string>).length).toBe(2)
  })

  it('「cURL」复制原记录；URL 置空时发送请求禁用', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await openEdit('m3-edit-curl')
    const form = q('.rdt-replay-edit')
    click(qa<HTMLButtonElement>('.rdt-net-detail__actions button').find((b) => b.textContent === 'cURL')!)
    await tick(10)
    const curl = writeText.mock.calls[0][0] as string
    expect(curl).toContain('https://api.test/v1/order?x=1')
    expect(curl).toContain('-X POST')
    expect(curl).toContain('--data-raw')

    const urlInput = form.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
    type(urlInput, '   ')
    const sendBtn = [...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '发送请求') as HTMLButtonElement
    expect(sendBtn.disabled).toBe(true)
  })

  it('GET / HEAD 时请求体禁用并附说明', async () => {
    await mountNet('m3-edit-get', [{ url: '/api/get' }])
    click(netRows()[0])
    clickTab('replay')
    const form = q('.rdt-replay-edit')
    const area = form.querySelector('textarea')!
    expect(area.disabled).toBe(true)
    expect(form.textContent).toContain('GET / HEAD 请求不带请求体')
  })

  it('顶栏关闭按钮直接关闭详情回到列表（无返回按钮）', async () => {
    await openEdit('m3-edit-close')
    expect(qa('.rdt-detail-bar__back')).toHaveLength(0)
    click(q<HTMLButtonElement>('.rdt-net-detail__actions button[aria-label="关闭详情"]'))
    expect(detailPane()).toBeNull()
    expect(netRows()).toHaveLength(1)
  })

  it('Escape 先退重放页签再关详情；编辑表单没有「取消」按钮', async () => {
    await openEdit('m3-edit-esc')
    const form = q('.rdt-replay-edit')
    press('Escape', {}, form)
    expect(qa('.rdt-replay-edit')).toHaveLength(0)
    expect(detailPane()).not.toBeNull()
    expect(kvPairs().keys[0]).toBe('请求地址')
    press('Escape', {}, detailPane()!)
    expect(detailPane()).toBeNull()

    click(netRows()[0])
    clickTab('replay')
    expect([...q('.rdt-detail-pane').querySelectorAll('button')].some((b) => b.textContent === '取消')).toBe(false)
  })

  it('重放首行内置对齐的「发送请求」主按钮，无底栏操作区', async () => {
    await openEdit('m3-edit-top')
    const sendBtn = q<HTMLButtonElement>('.rdt-replay-edit__head.is-inline .rdt-replay-edit__send button')
    expect(sendBtn.textContent).toBe('发送请求')
    expect(qa('.rdt-replay-edit__actions')).toHaveLength(0)
  })

  it('「cURL」复制原记录；进入重放不立即发包，点「发送请求」按原记录重发', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { devtools } = await mountNet('m3-plain-replay', [
      { url: 'https://api.test/v1/order', init: { method: 'POST', body: '{"id":1}' } }
    ])
    click(netRows()[0])
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === 'cURL')!)
    await tick(10)
    expect(writeText.mock.calls[0][0]).toContain('https://api.test/v1/order')

    clickTab('replay')
    await tick(20)
    expect(devtools.network.entries()).toHaveLength(1)
    click([...q('.rdt-detail-pane').querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    expect(devtools.network.entries()[0].url).toBe('https://api.test/v1/order')
    expect(devtools.network.entries()).toHaveLength(2)
  })
})

describe('NetworkCapture.replay overrides（需求 8）', () => {
  it('method / url / headers / body 逐项覆盖，缺省沿用原请求', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => fakeResponse({ body: '{}' }))
    window.fetch = fetchMock as never
    capture = new NetworkCapture()
    capture.start()
    await window.fetch('/api/source', {
      method: 'POST',
      headers: { 'x-a': '1' },
      body: 'orig'
    })
    await tick(20)
    const source = capture.entries()[0]

    const replayed = await capture.replay(source.id, {
      method: 'PUT',
      url: '/api/other',
      headers: { 'x-b': '2' },
      body: 'edited'
    })
    await tick(20)
    const [url, init] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(url).toBe('/api/other')
    expect(init.method).toBe('PUT')
    expect((init.headers as Record<string, string>)['x-b']).toBe('2')
    expect(init.body).toBe('edited')
    expect(replayed?.method).toBe('PUT')
    expect(replayed?.requestBody).toBe('edited')

    // 缺省覆盖沿用原请求
    await capture.replay(source.id, {})
    const [, init2] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(init2.method).toBe('POST')
    expect((init2.headers as Record<string, string>)['x-a']).toBe('1')
    expect(init2.body).toBe('orig')
  })

  it('GET 覆盖时忽略请求体', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => fakeResponse({ body: '{}' }))
    window.fetch = fetchMock as never
    capture = new NetworkCapture()
    capture.start()
    await window.fetch('/api/source', { method: 'POST', body: 'orig' })
    await tick(20)
    const source = capture.entries()[0]
    await capture.replay(source.id, { method: 'GET', body: 'should-not-send' })
    const [, init] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })
})
