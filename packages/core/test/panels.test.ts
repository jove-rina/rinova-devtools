import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { definePlugin } from '../src/index'
import { click, mountDevtools, press, q, qa, shadow, tick, type } from './helpers'

const realFetch = window.fetch
let clipboardText = ''

function stubClipboard() {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text: string) => {
      clipboardText = text
    } }
  })
}

function fakeResponse(status = 200, body = '{"ok":true}', contentType = 'application/json'): Response {
  const headers = new Map<string, string>([
    ['content-type', contentType],
    ['content-length', String(body.length)]
  ])
  const make = (): Response =>
    ({
      status,
      ok: status >= 200 && status < 300,
      statusText: status === 200 ? 'OK' : 'Error',
      headers: {
        get: (name: string) => headers.get(name.toLowerCase()) ?? null,
        forEach: (cb: (value: string, key: string) => void) => headers.forEach((value, key) => cb(value, key))
      },
      clone: () => make(),
      text: async () => body
    }) as unknown as Response
  return make()
}

function fieldByLabel(label: string): HTMLElement {
  const field = qa('.rdt-field').find(
    (item) => item.querySelector('.rdt-field__label')?.textContent === label
  )
  if (!field) throw new Error(`field not found: ${label}`)
  return field
}

beforeEach(() => {
  clipboardText = ''
})

afterEach(() => {
  window.fetch = realFetch
  vi.restoreAllMocks()
  delete (navigator as { clipboard?: unknown }).clipboard
})

describe('配置面板', () => {
  function mountConfig() {
    const devtools = mountDevtools({
      storagePrefix: 'panel-config',
      groups: [
        { id: 'iface', label: '接口', description: '网关配置' },
        { id: 'debug', label: '调试' }
      ],
      config: [
        {
          key: 'gateway',
          type: 'select',
          label: '网关',
          group: 'iface',
          allowCustom: true,
          options: [
            { label: '本地', value: 'http://local', description: 'localhost' },
            { label: 'Mock', value: 'http://mock', description: '8100' }
          ],
          defaultValue: 'http://local'
        },
        { key: 'token', type: 'text', label: 'TOKEN', group: 'iface', copyable: true, defaultValue: 'secret' },
        { key: 'mock', type: 'switch', label: 'Mock', group: 'iface', defaultValue: false },
        { key: 'retry', type: 'number', label: '重试', group: 'debug', defaultValue: 3, min: 1, max: 5 }
      ]
    })
    devtools.open('config')
    return devtools
  }

  it('按分组渲染字段且标题栏不显示副标题', () => {
    mountConfig()
    expect(q('.rdt-content__subtitle').textContent).toBe('')
    expect(q<HTMLElement>('.rdt-content__subtitle').style.display).toBe('none')
    expect(qa('.rdt-group__title').map((el) => el.textContent)).toEqual(['接口', '调试'])
  })

  it('自由输入网关即时写入并持久化', () => {
    const devtools = mountConfig()
    const input = fieldByLabel('网关').querySelector('input') as HTMLInputElement
    type(input, 'https://custom.example.com')
    expect(devtools.getValue('gateway')).toBe('https://custom.example.com')
    expect(JSON.parse(localStorage.getItem('panel-config:values') ?? '{}').gateway).toBe(
      'https://custom.example.com'
    )
  })

  it('预设菜单展开、选择与外部点击关闭', () => {
    const devtools = mountConfig()
    const field = fieldByLabel('网关')
    const addon = field.querySelector('.rdt-input-addon') as HTMLButtonElement
    click(addon)
    expect((field.querySelector('.rdt-menu') as HTMLElement).style.display).toBe('')
    const mockOption = [...field.querySelectorAll('.rdt-menu__item')].find((button) =>
      button.textContent?.includes('Mock')
    ) as HTMLButtonElement
    // 真实点击会先冒出 composed pointerdown。旧逻辑把它当成外部点击，菜单先关闭，选中值写不进去。
    mockOption.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    expect((field.querySelector('.rdt-menu') as HTMLElement).style.display).toBe('')
    click(mockOption)
    expect(devtools.getValue('gateway')).toBe('http://mock')
    expect((field.querySelector('input') as HTMLInputElement).value).toBe('http://mock')
    expect((field.querySelector('.rdt-menu') as HTMLElement).style.display).toBe('none')

    click(addon)
    const menu = field.querySelector('.rdt-menu') as HTMLElement
    const combo = field.querySelector('.rdt-combo') as HTMLElement
    const retargeted = new PointerEvent('pointerdown', { bubbles: true, composed: true })
    Object.defineProperty(retargeted, 'composedPath', {
      configurable: true,
      value: () => [mockOption, menu, combo]
    })
    document.dispatchEvent(retargeted)
    expect(menu.style.display).toBe('')

    document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect((field.querySelector('.rdt-menu') as HTMLElement).style.display).toBe('none')
  })

  it('开关点击切换布尔值', () => {
    const devtools = mountConfig()
    click(fieldByLabel('Mock').querySelector('.rdt-switch') as HTMLElement)
    expect(devtools.getValue('mock')).toBe(true)
    click(fieldByLabel('Mock').querySelector('.rdt-switch') as HTMLElement)
    expect(devtools.getValue('mock')).toBe(false)
  })

  it('数字字段夹取范围', () => {
    const devtools = mountConfig()
    const input = fieldByLabel('重试').querySelector('input') as HTMLInputElement
    input.value = '99'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(devtools.getValue('retry')).toBe(5)
    input.value = '0'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(devtools.getValue('retry')).toBe(1)
  })

  it('只读 token 可复制并提示', async () => {
    stubClipboard()
    mountConfig()
    const copy = [...fieldByLabel('TOKEN').querySelectorAll('button')].find((button) =>
      button.textContent?.includes('复制')
    ) as HTMLButtonElement
    click(copy)
    await tick()
    expect(clipboardText).toBe('secret')
    expect(shadow().querySelector('.rdt-toast')?.textContent).toContain('已复制')
  })

  it('恢复默认清空用户修改', () => {
    const devtools = mountConfig()
    const input = fieldByLabel('网关').querySelector('input') as HTMLInputElement
    type(input, 'http://changed')
    const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) =>
      button.textContent?.includes('恢复默认')
    ) as HTMLButtonElement
    click(reset)
    expect(devtools.getValue('gateway')).toBe('http://local')
  })

  it('动态注册字段后面板自动重建', () => {
    const devtools = mountConfig()
    expect(qa('.rdt-field').some((field) => field.textContent?.includes('新字段'))).toBe(false)
    devtools.registerConfigField({ key: 'extra', type: 'text', label: '新字段', group: 'debug' })
    expect(qa('.rdt-field').some((field) => field.textContent?.includes('新字段'))).toBe(true)
  })
})

describe('网络面板', () => {
  it('记录请求、过滤、查看详情与复制 cURL', async () => {
    stubClipboard()
    window.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      return url.includes('error') ? fakeResponse(500, '{"message":"bad"}') : fakeResponse(200, '{"ok":true}')
    }) as never
    const devtools = mountDevtools({ storagePrefix: 'panel-net' })
    await window.fetch('/api/ok')
    await window.fetch('/api/error')
    await tick(30)
    devtools.open('network')

    const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
    expect(netRows()).toHaveLength(2)
    expect(q('.rdt-content__subtitle').textContent).toBe('')
    expect(q<HTMLElement>('.rdt-content__subtitle').style.display).toBe('none')

    const errorChip = qa<HTMLButtonElement>('.rdt-chip').find((chip) =>
      chip.textContent?.includes('异常')
    ) as HTMLButtonElement
    click(errorChip)
    expect(netRows()).toHaveLength(1)
    expect(netRows()[0].textContent).toContain('/api/error')

    click(netRows()[0])
    expect(q('.rdt-master-detail').dataset.layout).not.toBe('list')
    expect(q('.rdt-detail').textContent).toContain('500')
    click(q<HTMLButtonElement>('.rdt-segmented-tabs__tab[data-tab="response"]'))
    expect(q('.rdt-detail').textContent).toContain('bad')

    const curl = [...q('.rdt-detail-pane').querySelectorAll('button')].find((button) =>
      button.textContent?.includes('cURL')
    ) as HTMLButtonElement
    click(curl)
    await tick()
    expect(clipboardText).toContain('curl')
    expect(clipboardText).toContain('/api/error')
  })

  it('搜索过滤、返回列表与重放', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse())
    window.fetch = fetchSpy as never
    const devtools = mountDevtools({ storagePrefix: 'panel-net-2' })
    await window.fetch('/api/alpha')
    await window.fetch('/api/beta')
    await tick(30)
    devtools.open('network')

    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    type(search, 'beta')
    const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
    expect(netRows()).toHaveLength(1)

    click(netRows()[0])
    click(q<HTMLButtonElement>('.rdt-segmented-tabs__tab[data-tab="replay"]'))
    click([...q('.rdt-detail-pane').querySelectorAll('button')].find((button) => button.textContent === '发送请求')!)
    await tick(40)
    expect(fetchSpy).toHaveBeenCalledTimes(3)
    expect(devtools.network.entries()).toHaveLength(3)

    // 详情顶栏右上角关闭按钮返回列表
    expect(q('.rdt-detail-bar').querySelector('.rdt-detail-bar__back')).toBeNull()
    const closeBtn = q<HTMLButtonElement>('.rdt-net-detail__actions button[aria-label="关闭详情"]')
    click(closeBtn)
    expect(q('.rdt-master-detail').dataset.layout).toBe('list')
    expect(qa('.rdt-detail')).toHaveLength(0)
  })

  it('暂停采集与清空记录', async () => {
    window.fetch = vi.fn(async () => fakeResponse()) as never
    const devtools = mountDevtools({ storagePrefix: 'panel-net-3' })
    await window.fetch('/api/one')
    await tick(30)
    devtools.open('network')

    const captureSwitch = q('.rdt-toolbar .rdt-switch') as HTMLButtonElement
    click(captureSwitch)
    expect(devtools.network.capturing()).toBe(false)
    await window.fetch('/api/two')
    expect(devtools.network.entries()).toHaveLength(1)

    const clear = q('.rdt-toolbar button[aria-label="清空记录"]') as HTMLButtonElement
    click(clear)
    // 二次确认：第一次只进入确认态
    expect(devtools.network.entries()).toHaveLength(1)
    click(clear)
    expect(devtools.network.entries()).toHaveLength(0)
    expect(q('.rdt-plugin-view[data-plugin="network"] .rdt-empty').textContent).toContain('还没有请求记录')
  })
})

describe('存储面板', () => {
  const storeRows = () => qa('.rdt-store__list tbody tr[data-row-key]')

  it('展示、编辑、新增与删除 localStorage', () => {
    localStorage.setItem('biz-key', 'old')
    const devtools = mountDevtools({ storagePrefix: 'panel-store' })
    devtools.open('storage')

    const row = storeRows().find((item) => item.textContent?.includes('biz-key'))
    expect(row).toBeTruthy()
    click(row!)
    expect(qa('.rdt-store .rdt-detail-bar__back')).toHaveLength(0)
    expect(q('.rdt-store .rdt-detail-bar__title').textContent).not.toContain('localStorage')
    expect(q('.rdt-store .rdt-store-edit__title-actions [data-detail-close]').getAttribute('aria-label')).toBe('关闭详情')
    const textarea = q<HTMLTextAreaElement>('.rdt-store-edit textarea')
    textarea.value = 'new-value'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    const save = [...qa<HTMLButtonElement>('.rdt-store-edit .rdt-btn')].find((button) =>
      button.textContent?.includes('保存')
    ) as HTMLButtonElement
    click(save)
    expect(localStorage.getItem('biz-key')).toBe('new-value')

    const add = qa<HTMLButtonElement>('.rdt-toolbar .rdt-btn').find((button) =>
      button.textContent?.includes('新增')
    ) as HTMLButtonElement
    click(add)
    const keyInput = q<HTMLInputElement>('.rdt-store-edit input')
    type(keyInput, 'created-key')
    const area = q<HTMLTextAreaElement>('.rdt-store-edit textarea')
    area.value = 'created-value'
    area.dispatchEvent(new Event('input', { bubbles: true }))
    const saveNew = [...qa<HTMLButtonElement>('.rdt-store-edit .rdt-btn')].find((button) =>
      button.textContent?.includes('保存')
    ) as HTMLButtonElement
    click(saveNew)
    expect(localStorage.getItem('created-key')).toBe('created-value')

    const createdRow = storeRows().find((item) => item.textContent?.includes('created-key'))
    click(createdRow!)
    const remove = [...qa<HTMLButtonElement>('.rdt-store-edit .rdt-btn')].find((button) =>
      button.textContent?.includes('删除')
    ) as HTMLButtonElement
    click(remove)
    // 二次确认：第一次只进入确认态
    expect(localStorage.getItem('created-key')).toBe('created-value')
    click(remove)
    expect(localStorage.getItem('created-key')).toBeNull()
  })

  it('存储 key / value 按文本渲染，不执行 HTML', () => {
    localStorage.setItem('<img src=x onerror="window.__xss=1">', '<b>bold</b>')
    const devtools = mountDevtools({ storagePrefix: 'panel-store-xss' })
    devtools.open('storage')
    const row = storeRows().find((item) => item.textContent?.includes('onerror'))
    expect(row).toBeTruthy()
    expect(shadow().querySelector('img')).toBeNull()
    expect(shadow().querySelector('b')).toBeNull()
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined()
  })

  it('切回面板时读取业务新写入的存储', () => {
    const devtools = mountDevtools({ storagePrefix: 'panel-store-refresh' })
    devtools.open('storage')
    expect(storeRows().some((row) => row.textContent?.includes('late-key'))).toBe(false)
    localStorage.setItem('late-key', '1')
    devtools.open('config')
    devtools.open('storage')
    expect(storeRows().some((row) => row.textContent?.includes('late-key'))).toBe(true)
  })

  it('Cookie 展示与删除', () => {
    document.cookie = 'rdt_cookie=abc; path=/'
    const devtools = mountDevtools({ storagePrefix: 'panel-store-cookie' })
    devtools.open('storage')
    const cookieTab = qa<HTMLButtonElement>('.rdt-store-tab').find((tab) =>
      tab.textContent?.includes('Cookie')
    ) as HTMLButtonElement
    click(cookieTab)
    const row = storeRows().find((item) => item.textContent?.includes('rdt_cookie'))
    expect(row).toBeTruthy()
    click(row!)
    const remove = [...qa<HTMLButtonElement>('.rdt-store-edit .rdt-btn')].find((button) =>
      button.textContent?.includes('删除')
    ) as HTMLButtonElement
    click(remove)
    // 二次确认：第一次只进入确认态
    expect(document.cookie).toContain('rdt_cookie')
    click(remove)
    expect(document.cookie).not.toContain('rdt_cookie')
  })
})

describe('日志面板', () => {
  it('捕获、过滤、搜索与清空', () => {
    const devtools = mountDevtools({ storagePrefix: 'panel-log' })
    console.log('hello world')
    console.warn('careful')
    console.error('boom')
    devtools.open('console')
    const consoleView = shadow().querySelector('.rdt-plugin-view[data-plugin="console"]') as HTMLElement
    expect(consoleView.querySelectorAll('.rdt-logrow')).toHaveLength(3)

    const errorChip = [...consoleView.querySelectorAll<HTMLButtonElement>('.rdt-chip')].find((chip) =>
      chip.textContent?.includes('错误')
    ) as HTMLButtonElement
    click(errorChip)
    expect(consoleView.querySelectorAll('.rdt-logrow')).toHaveLength(1)
    expect(consoleView.querySelector('.rdt-logrow')?.textContent).toContain('boom')

    const allChip = [...consoleView.querySelectorAll<HTMLButtonElement>('.rdt-chip')].find((chip) =>
      chip.textContent?.includes('全部')
    ) as HTMLButtonElement
    click(allChip)
    const search = q<HTMLInputElement>('.rdt-logs .rdt-input')
    type(search, 'hello')
    expect(consoleView.querySelectorAll('.rdt-logrow')).toHaveLength(1)

    const clear = q<HTMLButtonElement>('.rdt-toolbar button[aria-label="清空日志"]')
    click(clear)
    // 二次确认：第一次只进入确认态
    expect(clear.dataset.armed).toBe('true')
    expect(qa('.rdt-logrow').length).toBeGreaterThan(0)
    click(clear)
    expect(qa('.rdt-logrow')).toHaveLength(0)
  })

  it('右侧悬停复制图标复制单条日志，去掉双击复制，支持时间格式化与结构化载荷展示', async () => {
    stubClipboard()
    const devtools = mountDevtools({ storagePrefix: 'panel-log-copy' })
    console.info('[LensKit.Core] mounted host', { gateway: 'staging', account: 'merchant_admin', plugins: 2 })
    devtools.open('console')

    const row = q('.rdt-logrow')
    expect(q('.rdt-logrow__time').textContent).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    expect(row.querySelector('.rdt-logrow__dot')).not.toBeNull()
    expect(row.querySelector('.rdt-logrow__source')?.textContent).toBe('LensKit.Core')
    expect(row.querySelector('.rdt-logrow__msg')?.textContent).toBe('mounted host')
    expect(row.querySelector('.rdt-logrow__payload .rdt-json-view')?.textContent).toContain('merchant_admin')

    // 双击行不再复制
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await tick()
    expect(clipboardText).toBe('')

    // 点击行右侧复制图标复制完整格式化日志
    click(q<HTMLButtonElement>('.rdt-logrow__copy'))
    await tick()
    expect(clipboardText).toMatch(/^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\] INFO/)
    expect(clipboardText).toContain('mounted host')
  })
})

describe('快捷操作面板', () => {
  it('普通动作只执行一次', async () => {
    const run = vi.fn()
    const devtools = mountDevtools({
      storagePrefix: 'panel-action',
      actions: [{ id: 'run', label: '执行一次', icon: 'zap', run }]
    })
    devtools.open('actions')
    click(q('.rdt-action__run .rdt-btn'))
    await tick()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('危险动作需要二次确认，点击卡片不会绕过', async () => {
    const run = vi.fn()
    const devtools = mountDevtools({
      storagePrefix: 'panel-action-confirm',
      actions: [{ id: 'danger', label: '危险', tone: 'danger', confirm: '确定？', run }]
    })
    devtools.open('actions')
    click(q('.rdt-action'))
    await tick()
    expect(run).not.toHaveBeenCalled()
    expect(q('.rdt-action__run .rdt-btn').textContent).toContain('确认执行')
    click(q('.rdt-action__run .rdt-btn'))
    await tick()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('运行时增删动作同步到面板', () => {
    const devtools = mountDevtools({ storagePrefix: 'panel-action-runtime', actions: [] })
    devtools.open('actions')
    expect(q('.rdt-actions').textContent).toContain('还没有注册快捷操作')
    const dispose = devtools.registerAction({ id: 'late', label: '后加动作', run: () => {} })
    expect(q('.rdt-actions').textContent).toContain('后加动作')
    dispose()
    expect(q('.rdt-actions').textContent).toContain('还没有注册快捷操作')
  })
})

describe('设置面板', () => {
  it('展示版本与存储命名空间', () => {
    const devtools = mountDevtools({ storagePrefix: 'panel-settings', version: '1.2.3' })
    devtools.open('settings')
    const about = q('.rdt-about').textContent ?? ''
    expect(about).toContain('v1.2.3')
    expect(about).toContain('panel-settings')
  })

  it('跟随系统主题映射为深/浅色', () => {
    const devtools = mountDevtools({ storagePrefix: 'panel-settings-auto' })
    devtools.open('settings')
    const auto = qa<HTMLButtonElement>('.rdt-segmented__item').find((button) =>
      button.textContent?.includes('跟随系统')
    ) as HTMLButtonElement
    click(auto)
    const theme = shadow().querySelector('.rdt-root')?.getAttribute('data-theme')
    expect(['dark', 'light']).toContain(theme)
  })

  it('方向键切换视图大小后焦点仍留在当前选中项，可连续操作', () => {
    mountDevtools({ storagePrefix: 'panel-settings-keys' }).open('settings')
    const sizeRow = () => q('.rdt-setting[data-setting="size"]')
    const selected = () => sizeRow().querySelector<HTMLButtonElement>('.rdt-segmented__item[aria-checked="true"]')!
    const first = selected()
    expect(first.dataset.value).toBe('lg')
    first.focus()
    press('ArrowRight', {}, first)
    expect(first.isConnected).toBe(false)
    const second = selected()
    expect(second.isConnected).toBe(true)
    expect(second.dataset.value).toBe('sm')
    expect(shadow().activeElement).toBe(second)
    expect(q('.rdt-panel').dataset.size).toBe('sm')

    press('ArrowDown', {}, second)
    const third = selected()
    expect(third.isConnected).toBe(true)
    expect(third.dataset.value).toBe('md')
    expect(shadow().activeElement).toBe(third)
    expect(q('.rdt-panel').dataset.size).toBe('md')
  })
})

describe('插件懒刷新', () => {
  it('plugin:activate 事件在切换面板时触发', () => {
    let count = 0
    const devtools = mountDevtools({
      storagePrefix: 'panel-activate',
      builtinPlugins: false,
      plugins: [
        definePlugin({
          id: 'lazy',
          title: '懒加载',
          render: (_container, ctx) => {
            ctx.on('plugin:activate', () => {
              count += 1
            })
          }
        }),
        definePlugin({ id: 'other', title: '其它', render: () => {} })
      ]
    })
    devtools.open('lazy')
    count = 0
    devtools.open('other')
    devtools.open('lazy')
    expect(count).toBe(2)
  })
})
