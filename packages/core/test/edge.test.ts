import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, press, q, qa, shadow, tick, type } from './helpers'

const realFetch = window.fetch

function fakeResponse(body = '{"ok":true}', status = 200): Response {
  const headers = new Map<string, string>([
    ['content-type', 'application/json'],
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

afterEach(() => {
  window.fetch = realFetch
  vi.restoreAllMocks()
})

describe('配置 persist:false 的边界', () => {
  it('所有字段类型都不落盘，但内存值正常', () => {
    localStorage.setItem('edge-persist:values', JSON.stringify({ token: 'legacy-token', mode: 'x' }))
    const devtools = mountDevtools({
      storagePrefix: 'edge-persist',
      config: [
        { key: 'token', type: 'text', label: 'TOKEN', defaultValue: 'd', persist: false },
        { key: 'secretNum', type: 'number', label: 'N', defaultValue: 1, persist: false },
        { key: 'secretSwitch', type: 'switch', label: 'S', defaultValue: false, persist: false },
        {
          key: 'secretSelect',
          type: 'select',
          label: 'Sel',
          options: [{ label: 'A', value: 'a' }],
          persist: false
        },
        { key: 'plain', type: 'text', label: 'P', defaultValue: 'p' }
      ]
    })
    devtools.setValues({ token: 't', secretNum: 9, secretSwitch: true, secretSelect: 'a', plain: 'q' })
    expect(devtools.getValue('token')).toBe('t')
    expect(devtools.getValue('secretNum')).toBe(9)
    expect(devtools.getValue('secretSwitch')).toBe(true)
    expect(JSON.parse(localStorage.getItem('edge-persist:values') ?? '{}')).toEqual({ plain: 'q' })
  })

  it('动态注册的敏感字段忽略历史值并清理', () => {
    localStorage.setItem('edge-persist-register:values', JSON.stringify({ token: 'legacy' }))
    const devtools = mountDevtools({ storagePrefix: 'edge-persist-register', builtinPlugins: false })
    devtools.registerConfigField({
      key: 'token',
      type: 'text',
      label: 'TOKEN',
      defaultValue: 'fresh',
      persist: false
    })
    expect(devtools.getValue('token')).toBe('fresh')
    expect(JSON.parse(localStorage.getItem('edge-persist-register:values') ?? '{}')).toEqual({})
  })

  it('全部字段 persist:false 时 values 为空对象，不报错', () => {
    const devtools = mountDevtools({
      storagePrefix: 'edge-persist-all',
      config: [{ key: 'token', type: 'text', label: 'TOKEN', defaultValue: 'x', persist: false }]
    })
    devtools.setValue('token', 'y')
    expect(JSON.parse(localStorage.getItem('edge-persist-all:values') ?? 'null')).toEqual({})
  })

  it('存在敏感字段时，配置面板底部文案不再声称全部自动保存', () => {
    const devtools = mountDevtools({
      storagePrefix: 'edge-persist-footer',
      config: [
        { key: 'token', type: 'text', label: 'TOKEN', persist: false },
        { key: 'plain', type: 'text', label: 'P' }
      ]
    })
    devtools.open('config')
    const footer = q('.rdt-config__footer').textContent ?? ''
    expect(footer).toContain('敏感字段')
    expect(footer).not.toBe('恢复默认已保存自动保存到本地')
  })
})

describe('视图档位与坐标夹取的边界', () => {
  it('损坏 / 越界的持久化坐标自动夹取进可视区域，非法档位回退出厂默认 lg', () => {
    localStorage.setItem(
      'edge-pos-bad:ui',
      JSON.stringify({ theme: 'dark', size: 'xl', panelPos: { x: 99999, y: 99999 }, activePlugin: '' })
    )
    const first = mountDevtools({ storagePrefix: 'edge-pos-bad' })
    first.open('settings')
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    const style = q('.rdt-root').getAttribute('style') ?? ''
    const xMatch = Number(style.match(/--rdt-x:\s*(\d+)px/)?.[1] ?? 0)
    const yMatch = Number(style.match(/--rdt-y:\s*(\d+)px/)?.[1] ?? 0)
    expect(xMatch + 420).toBeLessThanOrEqual(window.innerWidth - 8)
    expect(yMatch + 460).toBeLessThanOrEqual(window.innerHeight - 8)

    localStorage.setItem(
      'edge-pos-str:ui',
      JSON.stringify({ theme: 'dark', size: 'sm', panelPos: { x: 'far', y: 'away' }, activePlugin: '' })
    )
    first.destroy()
    mountDevtools({ storagePrefix: 'edge-pos-str' })
    expect(q('.rdt-panel').dataset.size).toBe('sm')
    expect(q('.rdt-panel').dataset.positioned).toBeUndefined()
  })

  it('在右下角小视图通过设置面板切换为大视图时，坐标自动向左上收敛不超出视口', () => {
    localStorage.setItem(
      'edge-size-grow:ui',
      JSON.stringify({ theme: 'dark', size: 'sm', panelPos: { x: 716, y: 440 }, activePlugin: '' })
    )
    const devtools = mountDevtools({ storagePrefix: 'edge-size-grow' })
    devtools.open('settings')
    const lgBtn = qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '大')!
    click(lgBtn)
    const saved = JSON.parse(localStorage.getItem('edge-size-grow:ui') ?? '{}')
    expect(saved.size).toBe('lg')
    expect(saved.panelPos.x + 640).toBeLessThanOrEqual(window.innerWidth - 8)
    expect(saved.panelPos.y + 560).toBeLessThanOrEqual(window.innerHeight - 8)
  })

  it('清除本地数据恢复默认视图大小并清空自定义坐标', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-size-reset', size: 'md' })
    devtools.open('settings')
    const lgBtn = qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '大')!
    click(lgBtn)
    const header = q('.rdt-panel__header')
    header.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 700, clientY: 300, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 200, clientY: 160, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 200, clientY: 160, pointerId: 1 }))

    const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) =>
      button.textContent?.includes('清除本工具数据')
    ) as HTMLButtonElement
    click(reset)
    click(reset)
    expect(q('.rdt-panel').dataset.size).toBe('md')
    expect(q('.rdt-panel').dataset.positioned).toBeUndefined()
  })
})

describe('CSP nonce 的边界', () => {
  it('nonce 函数抛错时退化为无 nonce，不阻断挂载', () => {
    const devtools = mountDevtools({
      storagePrefix: 'edge-nonce-throw',
      styleNonce: () => {
        throw new Error('no nonce')
      }
    })
    expect(devtools.mounted).toBe(true)
    expect(shadow().querySelector('style')?.hasAttribute('nonce')).toBe(false)
  })

  it('空字符串 nonce 不生成属性，shadow 内只有一个 style', () => {
    mountDevtools({ storagePrefix: 'edge-nonce-empty', styleNonce: '' })
    expect(shadow().querySelectorAll('style')).toHaveLength(1)
    expect(shadow().querySelector('style')?.hasAttribute('nonce')).toBe(false)
  })
})

describe('网络面板的边界', () => {
  async function mountWith(prefix: string, count: number, maxEntries = 200) {
    window.fetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes('error') ? fakeResponse('{"message":"bad"}', 500) : fakeResponse()
    ) as never
    const devtools = mountDevtools({ storagePrefix: prefix, network: { maxEntries, responseBody: false } })
    for (let index = 0; index < count; index++) {
      await window.fetch(index % 5 === 0 ? `/api/error/${index}` : `/api/ok/${index}`)
    }
    await tick(30)
    return devtools
  }
  const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
  const netScroller = () => q('.rdt-net__list .rdt-table__scroller')
  const detailLayout = () => q('.rdt-master-detail').dataset.layout

  it('清空后滚动位置归零并显示空态', async () => {
    const devtools = await mountWith('edge-net-clear', 60)
    devtools.open('network')
    const list = netScroller()
    list.scrollTop = 900
    const clear = q('.rdt-toolbar button[aria-label="清空记录"]')
    click(clear)
    expect(devtools.network.entries()).toHaveLength(60)
    click(clear)
    expect(devtools.network.entries()).toHaveLength(0)
    expect(list.scrollTop).toBe(0)
    expect(q('.rdt-plugin-view[data-plugin="network"] .rdt-empty').textContent).toContain('还没有请求记录')
  })

  it('过滤到空结果再切回，列表恢复且从顶部开始', async () => {
    const devtools = await mountWith('edge-net-filter', 40)
    devtools.open('network')
    const list = netScroller()
    list.scrollTop = 600
    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    type(search, 'nothing-matches-this')
    expect(q('.rdt-plugin-view[data-plugin="network"] .rdt-empty').textContent).toContain('没有匹配')
    type(search, '')
    expect(netRows().length).toBeGreaterThan(0)
    expect(list.scrollTop).toBe(0)
  })

  it('选中的请求被环形缓冲淘汰后回到列表并重绘', async () => {
    const devtools = await mountWith('edge-net-evict', 3, 3)
    devtools.open('network')
    click(netRows()[0])
    const selected = q('.rdt-detail__url').textContent
    expect(selected).toBeTruthy()
    expect(detailLayout()).not.toBe('list')

    for (let index = 0; index < 3; index++) await window.fetch(`/api/new/${index}`)
    await tick(30)

    // 被环形缓冲淘汰：详情关闭，回到列表占满
    expect(detailLayout()).toBe('list')
    expect(qa('.rdt-detail')).toHaveLength(0)
    expect(netRows().length).toBe(3)
    expect(netRows().some((row) => row.textContent?.includes('/api/new/'))).toBe(true)
  })

  it('详情打开时来新请求，详情不跳到新请求', async () => {
    const devtools = await mountWith('edge-net-stay', 3)
    devtools.open('network')
    click(netRows()[1])
    const before = q('.rdt-detail__url').textContent
    await window.fetch('/api/late')
    await tick(30)
    expect(q('.rdt-detail__url').textContent).toBe(before)
  })

  it('滚动后点击行打开的是对应记录', async () => {
    const devtools = await mountWith('edge-net-row', 80)
    devtools.open('network')
    const list = netScroller()
    list.scrollTop = 900
    list.dispatchEvent(new Event('scroll'))
    const rows = netRows()
    const target = rows[3]
    const targetId = target.dataset.rowKey
    click(target)
    expect(devtools.network.entries().find((entry) => entry.id === targetId)).toBeTruthy()
    expect(q('.rdt-detail__url').textContent).toContain('/api/')
  })

  it('键盘 Enter 打开详情', async () => {
    const devtools = await mountWith('edge-net-key', 3)
    devtools.open('network')
    const row = netRows()[0]
    expect(row.tabIndex).toBe(0)
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    expect(detailLayout()).not.toBe('list')
    expect(q('.rdt-detail__url').textContent).toContain('/api/')
  })

  it('详情打开后异步补写的请求体也会出现', async () => {
    window.fetch = vi.fn(async () => fakeResponse()) as never
    const devtools = mountDevtools({
      storagePrefix: 'edge-net-body',
      network: { responseBody: false }
    })
    const request = new Request('http://localhost/api/post', { method: 'POST', body: 'placeholder' })
    let release: (value: string) => void = () => {}
    const gate = new Promise<string>((resolve) => {
      release = resolve
    })
    Object.defineProperty(request, 'clone', {
      value: () => ({ text: () => gate })
    })

    const pending = window.fetch(request)
    await pending
    await tick(10)
    devtools.open('network')
    click(netRows()[0])
    expect(q('.rdt-detail').textContent).not.toContain('late-request-body')

    release('late-request-body')
    await tick(20)
    click(q<HTMLButtonElement>('.rdt-segmented-tabs__tab[data-tab="payload"]'))
    expect(q('.rdt-detail').textContent).toContain('late-request-body')
  })

  it('1000 条记录过滤后仍只渲染窗口，且计数正确', async () => {
    const devtools = await mountWith('edge-net-1000-filter', 1000, 1200)
    devtools.open('network')
    const errorChip = qa<HTMLButtonElement>('.rdt-chip').find((chip) => chip.textContent?.includes('异常'))
    click(errorChip!)
    expect(errorChip!.querySelector('.rdt-count')?.textContent).toBe('200')
    expect(shadow().querySelector('.rdt-net .rdt-layout-bar__group > .rdt-count')).toBeNull()
    expect(netRows().length).toBeGreaterThan(0)
    expect(netRows().length).toBeLessThanOrEqual(40)
    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    type(search, 'error/5')
    expect(netRows().length).toBeGreaterThan(0)
    expect(netRows().length).toBeLessThanOrEqual(40)
  }, 30000)
})

describe('危险动作的键盘确认', () => {
  it('确认态不重建列表，焦点保留且第二次 Enter 才执行', async () => {
    const run = vi.fn()
    const devtools = mountDevtools({
      storagePrefix: 'edge-action-focus',
      actions: [{ id: 'danger', label: '危险操作', tone: 'danger', confirm: '确认？', run }]
    })
    devtools.open('actions')
    const card = q('.rdt-action')
    card.focus()
    expect(shadow().activeElement).toBe(card)

    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    expect(q('.rdt-action__run .rdt-btn').textContent).toContain('确认执行')
    expect(shadow().activeElement).toBe(card)
    expect(run).not.toHaveBeenCalled()

    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await tick()
    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('生命周期与配置边界', () => {
  it('enabled 首次为 false，条件变化后 open() 能挂载', () => {
    let enabled = false
    const devtools = mountDevtools({ storagePrefix: 'edge-enabled-late', enabled: () => enabled })
    expect(devtools.mounted).toBe(false)
    enabled = true
    devtools.open()
    expect(devtools.mounted).toBe(true)
    expect(q('.rdt-panel').classList.contains('is-open')).toBe(true)
  })

  it('destroy 两次不抛错，重新挂载保留配置值', () => {
    const devtools = mountDevtools({
      storagePrefix: 'edge-destroy-twice',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'a' }]
    })
    devtools.setValue('gateway', 'b')
    expect(() => {
      devtools.destroy()
      devtools.destroy()
    }).not.toThrow()
    devtools.mount()
    expect(devtools.getValue('gateway')).toBe('b')
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
  })

  it('配置输入框内按 Esc 不关闭面板，已输入的值保留', () => {
    const devtools = mountDevtools({
      storagePrefix: 'edge-esc-input',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'a' }]
    })
    devtools.open('config')
    const input = q<HTMLInputElement>('.rdt-field input')
    input.focus()
    type(input, 'typing')
    press('Escape', { composed: true }, input)
    expect(devtools.isOpen()).toBe(true)
    expect(input.value).toBe('typing')
    expect(devtools.getValue('gateway')).toBe('typing')
  })

  it('交互元素都有可访问名称', () => {
    mountDevtools({ storagePrefix: 'edge-a11y' })
    expect(q('.rdt-launcher').getAttribute('aria-label')).toBe('打开 Rinova DevTools')
    for (const button of qa('.rdt-rail__item')) {
      expect(button.getAttribute('aria-label')).toBeTruthy()
      expect(button.getAttribute('title')).toBeFalsy()
    }
    expect(q('.rdt-panel').getAttribute('aria-label')).toBe('Rinova DevTools')
    expect(q('.rdt-toasts').getAttribute('aria-live')).toBe('polite')
  })

  it('清除本地数据后恢复默认档位', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-reset-all' })
    devtools.open('settings')
    const smBtn = qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '小')!
    click(smBtn)

    const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) =>
      button.textContent?.includes('清除本工具数据')
    ) as HTMLButtonElement
    click(reset)
    click(reset)
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    const saved = JSON.parse(localStorage.getItem('edge-reset-all:ui') ?? '{}')
    expect(saved.size).toBe('lg')
  })
})

describe('网络采集的边界', () => {
  it('maxEntries=0 时不保留记录且不抛错', async () => {
    window.fetch = vi.fn(async () => fakeResponse()) as never
    const devtools = mountDevtools({
      storagePrefix: 'edge-net-zero',
      network: { maxEntries: 0, responseBody: false }
    })
    await window.fetch('/api/zero')
    await tick(20)
    expect(devtools.network.entries()).toHaveLength(0)
  })

  it('stop 后未完成的采集通知不会抛错', async () => {
    let release: (value: Response) => void = () => {}
    window.fetch = vi.fn(
      () => new Promise<Response>((resolve) => {
        release = resolve
      })
    ) as never
    const devtools = mountDevtools({
      storagePrefix: 'edge-net-stop',
      network: { responseBody: false }
    })
    const pending = window.fetch('/api/pending')
    devtools.destroy()
    release(fakeResponse())
    await pending
    await tick(20)
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(0)
  })
})
