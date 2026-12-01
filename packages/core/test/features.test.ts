import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, press, q, qa, shadow, tick } from './helpers'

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

describe('可配置快捷键', () => {
  it('录制新组合后旧快捷键失效、新快捷键生效并持久化', () => {
    const devtools = mountDevtools({ storagePrefix: 'hotkey' })
    devtools.open('settings')
    const input = q<HTMLInputElement>('.rdt-shortcut')
    input.focus()
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', altKey: true, shiftKey: true, bubbles: true, cancelable: true })
    )

    expect(JSON.parse(localStorage.getItem('hotkey:ui') ?? '{}').shortcut).toBe('alt+shift+k')
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('⌥⇧K')

    devtools.close()
    press('D', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(false)
    press('K', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(true)
  })

  it('Backspace 关闭快捷键，「默认」恢复 options.shortcut', () => {
    const devtools = mountDevtools({ storagePrefix: 'hotkey-off' })
    devtools.open('settings')
    const input = q<HTMLInputElement>('.rdt-shortcut')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }))

    expect(JSON.parse(localStorage.getItem('hotkey-off:ui') ?? '{}').shortcut).toBe(false)
    devtools.close()
    press('D', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(false)

    devtools.open('settings')
    const restore = qa<HTMLButtonElement>('.rdt-setting .rdt-btn').find((button) =>
      button.textContent?.includes('默认')
    ) as HTMLButtonElement
    click(restore)
    expect(JSON.parse(localStorage.getItem('hotkey-off:ui') ?? '{}')).not.toHaveProperty('shortcut')
    devtools.close()
    press('D', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(true)
  })

  it('没有修饰键的按键不会被录成快捷键', () => {
    const devtools = mountDevtools({ storagePrefix: 'hotkey-plain' })
    devtools.open('settings')
    const input = q<HTMLInputElement>('.rdt-shortcut')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true }))
    expect(JSON.parse(localStorage.getItem('hotkey-plain:ui') ?? '{}').shortcut).toBeUndefined()
  })
})

describe('网络列表虚拟化', () => {
  it('1000 条记录只渲染可视窗口，滚动时窗口跟随', async () => {
    window.fetch = vi.fn(async () => fakeResponse()) as never
    const devtools = mountDevtools({
      storagePrefix: 'virtual-net',
      network: { maxEntries: 1200, responseBody: false }
    })
    for (let index = 0; index < 1000; index++) {
      await window.fetch(`/api/item/${index}`)
    }
    await tick(48)
    expect(devtools.network.entries()).toHaveLength(1000)

    devtools.open('network')
    const rows = qa('.rdt-netrow')
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(40)
    expect(q('.rdt-netlist__spacer').style.height).toBe('32000px')
    expect(q('.rdt-count').textContent).toContain('1000')

    const list = q('.rdt-netlist')
    list.scrollTop = 16000
    const started = performance.now()
    list.dispatchEvent(new Event('scroll'))
    const elapsed = performance.now() - started

    const indexes = qa('.rdt-netrow').map((row) => Number(row.dataset.index))
    expect(Math.min(...indexes)).toBeGreaterThanOrEqual(490)
    expect(Math.max(...indexes)).toBeLessThanOrEqual(525)
    expect(indexes.length).toBeLessThanOrEqual(40)
    expect(elapsed).toBeLessThan(100)
  })
})
