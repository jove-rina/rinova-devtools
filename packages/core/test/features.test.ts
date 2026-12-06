import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, q, qa, shadow, tick } from './helpers'

const realFetch = window.fetch

function fakeResponse(body = '{"ok":true}'): Response {
  const headers = new Map<string, string>([
    ['content-type', 'application/json'],
    ['content-length', String(body.length)]
  ])
  const make = (): Response =>
    ({
      status: 200,
      ok: true,
      statusText: 'OK',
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

describe('配置持久化开关 persist:false', () => {
  it('敏感字段只留在内存，不写 localStorage，刷新后回到默认值', () => {
    localStorage.setItem('no-persist:values', JSON.stringify({ token: 'legacy', gateway: 'persisted' }))
    const devtools = mountDevtools({
      storagePrefix: 'no-persist',
      config: [
        { key: 'token', type: 'text', label: 'TOKEN', defaultValue: 'default', persist: false },
        { key: 'gateway', type: 'text', label: '网关', defaultValue: 'local' }
      ]
    })

    // 历史版本写入的 token 不再被恢复，启动时即被清理
    expect(devtools.getValue('token')).toBe('default')
    expect(devtools.getValue('gateway')).toBe('persisted')

    devtools.setValue('token', 'in-memory-secret')
    expect(devtools.getValue('token')).toBe('in-memory-secret')
    expect(JSON.parse(localStorage.getItem('no-persist:values') ?? '{}')).toEqual({ gateway: 'persisted' })

    devtools.destroy()
    const remounted = mountDevtools({
      storagePrefix: 'no-persist',
      config: [
        { key: 'token', type: 'text', label: 'TOKEN', defaultValue: 'default', persist: false },
        { key: 'gateway', type: 'text', label: '网关', defaultValue: 'local' }
      ]
    })
    expect(remounted.getValue('token')).toBe('default')
  })

  it('配置面板给敏感字段标注「仅本页」', () => {
    const devtools = mountDevtools({
      storagePrefix: 'no-persist-badge',
      config: [
        { key: 'token', type: 'text', label: 'TOKEN', persist: false },
        { key: 'gateway', type: 'text', label: '网关' }
      ]
    })
    devtools.open('config')
    const badges = qa('.rdt-field__badge')
    expect(badges).toHaveLength(1)
    expect(badges[0].textContent).toBe('仅本页')
  })
})

describe('严格 CSP / style nonce', () => {
  it('字符串 nonce 写到 shadow 内的 style 标签', () => {
    mountDevtools({ storagePrefix: 'nonce', styleNonce: 'nonce-abc123' })
    expect(shadow().querySelector('style')?.getAttribute('nonce')).toBe('nonce-abc123')
  })

  it('函数 nonce 每次挂载重新求值', () => {
    let counter = 0
    const devtools = mountDevtools({ storagePrefix: 'nonce-fn', styleNonce: () => `nonce-${++counter}` })
    expect(shadow().querySelector('style')?.getAttribute('nonce')).toBe('nonce-1')
    devtools.destroy()
    devtools.mount()
    expect(shadow().querySelector('style')?.getAttribute('nonce')).toBe('nonce-2')
  })

  it('未配置 nonce 时不生成 nonce 属性', () => {
    mountDevtools({ storagePrefix: 'nonce-none' })
    expect(shadow().querySelector('style')?.hasAttribute('nonce')).toBe(false)
  })
})

describe('视图大小三档持久化', () => {
  it('切换为小/大档位后写入本地，重新挂载沿用对应档位尺寸', () => {
    const first = mountDevtools({ storagePrefix: 'size-persist' })
    first.open('settings')
    const lgBtn = qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '大')!
    click(lgBtn)
    expect(shadow().querySelector('.rdt-root')?.getAttribute('style')).toContain('--rdt-w: 640px')
    expect(JSON.parse(localStorage.getItem('size-persist:ui') ?? '{}').size).toBe('lg')

    first.destroy()
    mountDevtools({ storagePrefix: 'size-persist' })
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(shadow().querySelector('.rdt-root')?.getAttribute('style')).toContain('--rdt-w: 640px')
  })

  it('「复位位置」清除自定义拖拽坐标并回到默认右下角', () => {
    const devtools = mountDevtools({ storagePrefix: 'pos-reset' })
    devtools.open('settings')
    const header = q('.rdt-panel__header')
    header.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 800, clientY: 400, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 300, clientY: 200, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 300, clientY: 200, pointerId: 1 }))
    expect(q('.rdt-panel').dataset.positioned).toBe('true')

    const restore = qa<HTMLButtonElement>('.rdt-setting .rdt-btn').find((button) =>
      button.textContent?.includes('复位位置')
    ) as HTMLButtonElement
    click(restore)
    expect(q('.rdt-panel').dataset.positioned).toBeUndefined()
    expect(JSON.parse(localStorage.getItem('pos-reset:ui') ?? '{}').panelPos).toBeNull()
  })
})

describe('网络列表虚拟化', () => {
  it('1000 条记录只渲染可视窗口，滚动时窗口跟随', async () => {
    window.fetch = vi.fn(async () => fakeResponse()) as never
    const devtools = mountDevtools({
      storagePrefix: 'virtual-net',
      size: 'md',
      network: { maxEntries: 1200, responseBody: false }
    })
    for (let index = 0; index < 1000; index++) {
      await window.fetch(`/api/item/${index}`)
    }
    await tick(48)
    expect(devtools.network.entries()).toHaveLength(1000)

    devtools.open('network')
    // 官方 Table 虚拟滚动：只渲染可视行 ± 缓冲行，上下各一条占位行补足总高
    const rows = () => qa('.rdt-net__list tbody tr[data-row-key]')
    const spacers = () => qa('.rdt-net__list .rdt-table__spacer')
    const spacerHeight = (el?: HTMLElement) => Number.parseFloat(el?.style.height || '0')
    expect(rows().length).toBeGreaterThan(0)
    expect(rows().length).toBeLessThanOrEqual(40)
    expect(rows()[0].style.height).toBe('32px')
    const total = spacers().reduce((sum, item) => sum + spacerHeight(item), 0) + rows().length * 32
    expect(total).toBe(32000)
    expect(q('.rdt-filterbar .rdt-chip .rdt-count').textContent).toBe('1000')
    expect(shadow().querySelector('.rdt-net .rdt-layout-bar__group > .rdt-count')).toBeNull()

    const list = q('.rdt-net__list .rdt-table__scroller')
    list.scrollTop = 16000
    const started = performance.now()
    list.dispatchEvent(new Event('scroll'))
    const elapsed = performance.now() - started

    // 窗口起点（上方占位行高 / 行高）跟随滚动位置
    const first = spacerHeight(spacers()[0]) / 32
    expect(first).toBeGreaterThanOrEqual(480)
    expect(first).toBeLessThanOrEqual(505)
    expect(rows().length).toBeLessThanOrEqual(40)
    expect(elapsed).toBeLessThan(100)
  }, 30000)
})
