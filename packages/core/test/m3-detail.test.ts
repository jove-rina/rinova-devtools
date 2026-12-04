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
const titleRow = (title: string) =>
  qa('.rdt-detail .rdt-detail__title').find((row) => row.firstElementChild?.textContent === title)
const sectionOf = (title: string) => titleRow(title)?.parentElement ?? undefined
const codeOf = (section: Element) =>
  Array.from(section.querySelectorAll('.rdt-code-editor__line')).map((line) => line.textContent).join('\n')
const kvPairs = () => {
  const kv = q('.rdt-detail > .rdt-kv')
  return {
    keys: [...kv.querySelectorAll('.rdt-kv__key')].map((el) => el.textContent),
    values: [...kv.querySelectorAll('.rdt-kv__value')]
  }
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

    const { keys, values } = kvPairs()
    expect(keys).toEqual(['URL', '状态', '耗时', '大小', '类型'])
    expect(values[0].textContent).toContain('https://cross.example:8081/auth-center/login?u=1')
    expect(values[0].querySelector('button[aria-label="复制 URL"]')).not.toBeNull()
  })

  it('相对 URL 同样只显路径，URL 行给解析后的完整地址', async () => {
    await mountNet('m3-path-rel', [{ url: '/api/order?id=7' }])
    click(netRows()[0])
    const { keys, values } = kvPairs()
    expect(keys[0]).toBe('URL')
    expect(values[0].textContent).toContain(`${location.origin}/api/order?id=7`)
    expect(q('.rdt-detail-bar__title .rdt-detail__url').textContent).toBe('/api/order?id=7')
  })
})

describe('详情体区块格式化文本（需求 4，切换已撤）', () => {
  it('JSON 请求体 / 响应体：无切换控件无树视图，pretty-print 文本展示，标题行无独立复制按钮', async () => {
    await mountNet('m3-json', [
      { url: '/api/json', init: { method: 'POST', body: '{"req":1}' }, responseBody: '{"res":2}' }
    ])
    click(netRows()[0])
    const res = sectionOf('响应体')!
    // 请求体已收进「请求体 | 参数」Tab，取详情里 aria-label 为请求体的编辑器
    const req = qa('.rdt-detail .rdt-code-editor').find((el) => el.querySelector('.rdt-code-editor__view')?.getAttribute('aria-label') === '请求体')!
    for (const section of [res, req]) {
      expect(section.querySelector('.rdt-segmented')).toBeNull()
      expect(section.querySelector('.rdt-json-view')).toBeNull()
    }
    expect(codeOf(res)).toBe('{\n  "res": 2\n}')
    expect(codeOf(req)).toBe('{\n  "req": 1\n}')
    // 标题行不再有独立复制按钮；复制由文本框工具栏的「复制代码」完成
    expect(res.querySelector('.rdt-detail__title button')).toBeNull()
    expect(req.querySelector('.rdt-detail__title button')).toBeNull()
    expect(res.querySelector('.rdt-code-editor button')).not.toBeNull()
    // 不写 bodyView 记忆键
    expect(localStorage.getItem('m3-json:plugin:network:bodyView')).toBeNull()
  })

  it('非 JSON 内容按原文展示', async () => {
    await mountNet('m3-plain', [{ url: '/api/plain', responseBody: 'plain text' }])
    click(netRows()[0])
    const res = sectionOf('响应体')!
    expect(res.querySelector('.rdt-json-view')).toBeNull()
    expect(codeOf(res)).toBe('plain text')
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
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
    return mounted
  }

  it('只读详情顶栏只有 cURL 与 重放 两个操作', async () => {
    await mountNet('m3-two-btns', [{ url: '/api/two' }])
    click(netRows()[0])
    const titles = [...detailPane()!.querySelectorAll('.rdt-detail-bar__title > button')].map((b) => b.textContent)
    expect(titles).toEqual(['cURL', '调试'])
    expect(detailPane()!.textContent).not.toContain('编辑并重放')
  })

  it('「重放」进入编辑页：顶栏「重放」+ 方法 Select / URL / 请求头行 / 请求体按当前请求预填', async () => {
    await openEdit('m3-edit-open')
    expect(q('.rdt-detail-bar__title .rdt-detail-bar__text').textContent).toBe('调试')
    const form = q('.rdt-replay-edit')
    expect(form.querySelector('.rdt-select-trigger')!.textContent).toContain('POST')
    // 请求头与参数分两个 Tab：请求头面板是第一个键值编辑器，参数从 URL 的 ?x=1 预填
    expect(form.querySelector('.rdt-kv-edit')!.querySelectorAll('.rdt-kv-edit__row')).toHaveLength(2)
    expect(form.querySelectorAll('input[aria-label="参数名"]')).toHaveLength(1)
    expect(form.querySelector('input[aria-label="参数名"]')).toHaveProperty('value', 'x')
    expect(form.querySelector('textarea')!.value).toBe('{"id":1}')
    const urlInput = form.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
    expect(urlInput.value).toBe('https://api.test/v1/order?x=1')
  })

  it('发送按草稿覆盖 method/url/headers/body，新条目入列并选中', async () => {
    // jsdom 无布局：指定分栏宽度，列表行才与详情同时在 DOM 中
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
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
    const form = q('.rdt-replay-edit')
    const urlInput = form.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
    type(urlInput, 'https://api.test/v2/order')
    // 改第一个请求头的值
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
    // 编辑态关闭，详情切到新条目
    expect(qa('.rdt-replay-edit')).toHaveLength(0)
    expect(netRows().find((row) => row.classList.contains('is-active'))?.dataset.rowKey).toBe(newest.id)
  })

  it('发送时 JSON 请求体先压缩再重放（大整数不变），非 JSON 原样发送', async () => {
    const { devtools, fetchMock } = await mountNet('m3-edit-minify', [
      { url: 'https://api.test/v1/order', init: { method: 'POST', body: '{"id":1}' } }
    ])
    Object.defineProperty(q('.rdt-net .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 760 })
    click(netRows()[0])
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
    type(q('.rdt-replay-edit').querySelector('textarea')!, '{\n  "id": 12345678901234567890,\n  "tags": [ "a  b" ]\n}')
    click([...q('.rdt-detail-pane').querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    const [, sentInit] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(sentInit.body).toBe('{"id":12345678901234567890,"tags":["a  b"]}')
    expect(devtools.network.entries()[0].requestBody).toBe('{"id":12345678901234567890,"tags":["a  b"]}')

    click(netRows()[0])
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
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
    // 新行 key 留空，发送时被忽略
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '发送请求')!)
    await tick(40)
    const [, sentInit] = fetchMock.mock.calls.at(-1)! as [string, RequestInit]
    expect(Object.keys(sentInit.headers as Record<string, string>).length).toBe(2)
  })

  it('编辑态「复制 cURL」复制草稿；URL 置空时发送禁用', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await openEdit('m3-edit-curl')
    const form = q('.rdt-replay-edit')
    const urlInput = form.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
    type(urlInput, 'https://api.test/v3/edited')
    click(qa<HTMLButtonElement>('button').find((b) => b.textContent === 'cURL')!)
    await tick(10)
    const curl = writeText.mock.calls[0][0] as string
    expect(curl).toContain('https://api.test/v3/edited')
    expect(curl).toContain('-X POST')
    expect(curl).toContain('--data-raw')

    type(urlInput, '   ')
    const sendBtn = [...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '发送请求') as HTMLButtonElement
    expect(sendBtn.disabled).toBe(true)
  })

  it('GET / HEAD 时请求体禁用并附说明', async () => {
    await mountNet('m3-edit-get', [{ url: '/api/get' }])
    click(netRows()[0])
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
    const form = q('.rdt-replay-edit')
    const area = form.querySelector('textarea')!
    expect(area.disabled).toBe(true)
    expect(form.textContent).toContain('GET / HEAD 请求不带请求体')
  })

  it('编辑页顶栏「返回」回到当前条目的只读详情，不是列表', async () => {
    await openEdit('m3-edit-back')
    expect(qa('.rdt-replay-edit')).toHaveLength(1)
    click(q<HTMLButtonElement>('.rdt-detail-bar__back'))
    // 回到当前详情：表单消失、详情仍开、信息区首行仍是 URL
    expect(qa('.rdt-replay-edit')).toHaveLength(0)
    expect(detailPane()).not.toBeNull()
    expect(kvPairs().keys[0]).toBe('URL')
    // 再点返回才回列表
    click(q<HTMLButtonElement>('.rdt-detail-bar__back'))
    expect(detailPane()).toBeNull()
    expect(netRows()).toHaveLength(1)
  })

  it('Escape 先退编辑态再关详情；编辑页没有「取消」按钮', async () => {
    await openEdit('m3-edit-esc')
    const form = q('.rdt-replay-edit')
    press('Escape', {}, form)
    // 第一层：退出编辑态，详情仍开
    expect(qa('.rdt-replay-edit')).toHaveLength(0)
    expect(detailPane()).not.toBeNull()
    expect(kvPairs().keys[0]).toBe('URL')
    // 第二层：关闭详情
    press('Escape', {}, detailPane()!)
    expect(detailPane()).toBeNull()

    click(netRows()[0])
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
    expect([...q('.rdt-detail-pane').querySelectorAll('button')].some((b) => b.textContent === '取消')).toBe(false)
    expect([...detailPane()!.querySelectorAll('button')].map((b) => b.textContent)).not.toContain('取消')
  })

  it('调试编辑页顶栏右侧依次为「发送」「cURL」，底栏不再有操作区', async () => {
    await openEdit('m3-edit-top')
    const titles = [...q('.rdt-detail-bar__title').querySelectorAll('button')].map((b) => b.textContent)
    expect(titles).toEqual(['发送请求', 'cURL'])
    expect(q('.rdt-detail-bar__title').lastElementChild?.textContent).toBe('cURL')
    expect(qa('.rdt-replay-edit__actions')).toHaveLength(0)
  })

  it('「cURL」按钮复制原记录；「重放」进编辑页后按预填发送即按原记录重发', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { devtools } = await mountNet('m3-plain-replay', [
      { url: 'https://api.test/v1/order', init: { method: 'POST', body: '{"id":1}' } }
    ])
    click(netRows()[0])
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === 'cURL')!)
    await tick(10)
    expect(writeText.mock.calls[0][0]).toContain('https://api.test/v1/order')

    // 进编辑页不立即重发
    click([...detailPane()!.querySelectorAll('button')].find((b) => b.textContent === '调试')!)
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
