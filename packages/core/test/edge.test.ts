import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, press, q, qa, shadow, tick, type } from './helpers'
import { formatHotkey, hotkeyFromEvent } from '../src/utils/hotkey'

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
  it('损坏 / 越界的持久化坐标自动夹取进可视区域，非法档位回退默认 md', () => {
    localStorage.setItem(
      'edge-pos-bad:ui',
      JSON.stringify({ theme: 'dark', size: 'xl', panelPos: { x: 99999, y: 99999 }, activePlugin: '' })
    )
    const first = mountDevtools({ storagePrefix: 'edge-pos-bad' })
    first.open('settings')
    expect(q('.rdt-panel').dataset.size).toBe('md')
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

describe('快捷键的边界', () => {
  it('formatHotkey 对非法组合给出明确文案', () => {
    expect(formatHotkey('alt+shift')).toBe('未设置快捷键')
    expect(formatHotkey('')).toBe('未设置快捷键')
    expect(formatHotkey('ctrl+meta+alt+shift+k')).toBe('⌃⌘⌥⇧K')
  })

  it('hotkeyFromEvent 拒绝无修饰键、Space 与纯修饰键', () => {
    expect(hotkeyFromEvent({ key: ' ' } as KeyboardEvent)).toBeNull()
    expect(hotkeyFromEvent({ key: 'a' } as KeyboardEvent)).toBeNull()
    expect(hotkeyFromEvent({ key: 'Shift', shiftKey: true } as KeyboardEvent)).toBeNull()
    expect(hotkeyFromEvent({ key: 'Escape' } as KeyboardEvent)).toBeNull()
    expect(hotkeyFromEvent({ key: 'F2' } as KeyboardEvent)).toBe('f2')
    expect(hotkeyFromEvent({ key: 'F2', altKey: true } as KeyboardEvent)).toBe('alt+f2')
    expect(hotkeyFromEvent({ key: 'ArrowUp', altKey: true } as KeyboardEvent)).toBe('alt+arrowup')
  })

  it('仅 Shift 的组合不会被录成快捷键', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-hotkey-shift' })
    devtools.open('settings')
    const input = q<HTMLInputElement>('.rdt-shortcut')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', shiftKey: true, bubbles: true }))
    expect(JSON.parse(localStorage.getItem('edge-hotkey-shift:ui') ?? '{}').shortcut).toBeUndefined()
  })

  it('持久化的非法快捷键被忽略，回退 options 默认值', () => {
    localStorage.setItem(
      'edge-hotkey-bad:ui',
      JSON.stringify({ theme: 'dark', dock: 'right', width: 560, shortcut: 'banana', activePlugin: '' })
    )
    mountDevtools({ storagePrefix: 'edge-hotkey-bad' })
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('⌥⇧D')
  })

  it('持久化的非字符串快捷键被忽略', () => {
    localStorage.setItem(
      'edge-hotkey-type:ui',
      JSON.stringify({ theme: 'dark', dock: 'right', width: 560, shortcut: 42, activePlugin: '' })
    )
    mountDevtools({ storagePrefix: 'edge-hotkey-type' })
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('⌥⇧D')
  })

  it('options.shortcut 非法时不会误触发，也不显示成有效组合', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-hotkey-option', shortcut: 'alt+shift' })
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('未设置快捷键')
    press('D', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(false)
  })

  it('录制时 Esc 只取消录制，不关闭面板', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-hotkey-esc' })
    devtools.open('settings')
    const input = q<HTMLInputElement>('.rdt-shortcut')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(devtools.isOpen()).toBe(true)
    expect(input.value).toBe('⌥⇧D')
    expect(JSON.parse(localStorage.getItem('edge-hotkey-esc:ui') ?? '{}').shortcut).toBeUndefined()
  })

  it('快捷键覆盖会同步 aria-keyshortcuts', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-hotkey-aria' })
    devtools.open('settings')
    const input = q<HTMLInputElement>('.rdt-shortcut')
    input.focus()
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', metaKey: true, shiftKey: true, bubbles: true })
    )
    expect(q('.rdt-launcher').getAttribute('aria-keyshortcuts')).toBe('Meta+Shift+K')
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

  it('清空后滚动位置归零并显示空态', async () => {
    const devtools = await mountWith('edge-net-clear', 60)
    devtools.open('network')
    const list = q('.rdt-netlist')
    list.scrollTop = 900
    click(q('.rdt-toolbar button[title="清空记录"]'))
    expect(devtools.network.entries()).toHaveLength(0)
    expect(list.scrollTop).toBe(0)
    expect(q('.rdt-empty').textContent).toContain('还没有请求记录')
  })

  it('过滤到空结果再切回，列表恢复且从顶部开始', async () => {
    const devtools = await mountWith('edge-net-filter', 40)
    devtools.open('network')
    const list = q('.rdt-netlist')
    list.scrollTop = 600
    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    type(search, 'nothing-matches-this')
    expect(q('.rdt-empty').textContent).toContain('没有匹配')
    type(search, '')
    expect(qa('.rdt-netrow').length).toBeGreaterThan(0)
    expect(list.scrollTop).toBe(0)
  })

  it('选中的请求被环形缓冲淘汰后回到列表并重绘', async () => {
    const devtools = await mountWith('edge-net-evict', 3, 3)
    devtools.open('network')
    const rows = qa('.rdt-netrow')
    click(rows[0])
    const selected = q('.rdt-detail__url').textContent
    expect(selected).toBeTruthy()

    for (let index = 0; index < 3; index++) await window.fetch(`/api/new/${index}`)
    await tick(30)

    expect(q('.rdt-detail').style.display).toBe('none')
    expect(qa('.rdt-netrow').length).toBe(3)
    expect(qa('.rdt-netrow').some((row) => row.textContent?.includes('/api/new/'))).toBe(true)
  })

  it('详情打开时来新请求，详情不跳到新请求', async () => {
    const devtools = await mountWith('edge-net-stay', 3)
    devtools.open('network')
    const rows = qa('.rdt-netrow')
    click(rows[1])
    const before = q('.rdt-detail__url').textContent
    await window.fetch('/api/late')
    await tick(30)
    expect(q('.rdt-detail__url').textContent).toBe(before)
  })

  it('滚动后点击行打开的是对应记录', async () => {
    const devtools = await mountWith('edge-net-row', 80)
    devtools.open('network')
    const list = q('.rdt-netlist')
    list.scrollTop = 900
    list.dispatchEvent(new Event('scroll'))
    const rows = qa('.rdt-netrow')
    const target = rows[3]
    const targetId = target.dataset.id
    click(target)
    expect(devtools.network.entries().find((entry) => entry.id === targetId)).toBeTruthy()
    expect(q('.rdt-detail__url').textContent).toContain('/api/')
  })

  it('键盘 Enter 打开详情', async () => {
    const devtools = await mountWith('edge-net-key', 3)
    devtools.open('network')
    const row = q('.rdt-netrow')
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(q('.rdt-detail').style.display).toBe('')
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
    click(q('.rdt-netrow'))
    expect(q('.rdt-detail').textContent).not.toContain('late-request-body')

    release('late-request-body')
    await tick(20)
    expect(q('.rdt-detail').textContent).toContain('late-request-body')
  })

  it('1000 条记录过滤后仍只渲染窗口，且计数正确', async () => {
    const devtools = await mountWith('edge-net-1000-filter', 1000, 1200)
    devtools.open('network')
    const errorChip = qa<HTMLButtonElement>('.rdt-chip').find((chip) => chip.textContent?.includes('异常'))
    click(errorChip!)
    expect(q('.rdt-count').textContent).toBe('200 / 1000')
    expect(qa('.rdt-netrow').length).toBeLessThanOrEqual(40)
    const search = q<HTMLInputElement>('.rdt-net .rdt-input')
    type(search, 'error/5')
    expect(qa('.rdt-netrow').length).toBeGreaterThan(0)
    expect(qa('.rdt-netrow').length).toBeLessThanOrEqual(40)
  })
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

  it('仅 Shift 的 options 快捷键被拒绝，F2 允许单独使用', () => {
    const shiftOnly = mountDevtools({ storagePrefix: 'edge-option-shift', shortcut: 'shift+k' })
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('未设置快捷键')
    press('K', { shiftKey: true })
    expect(shiftOnly.isOpen()).toBe(false)
    shiftOnly.destroy()

    const f2 = mountDevtools({ storagePrefix: 'edge-option-f2', shortcut: 'f2' })
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('F2')
    press('F2')
    expect(f2.isOpen()).toBe(true)
  })

  it('配置输入框内按 Esc 关闭面板，已输入的值保留', () => {
    const devtools = mountDevtools({
      storagePrefix: 'edge-esc-input',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'a' }]
    })
    devtools.open('config')
    const input = q<HTMLInputElement>('.rdt-field input')
    input.focus()
    type(input, 'typing')
    press('Escape', { composed: true }, input)
    expect(devtools.isOpen()).toBe(false)
    expect(input.value).toBe('typing')
    expect(devtools.getValue('gateway')).toBe('typing')
  })

  it('交互元素都有可访问名称', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-a11y' })
    expect(q('.rdt-launcher').getAttribute('aria-label')).toBe('打开 Rinova 开发者工具')
    expect(q('.rdt-launcher').getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+D')
    for (const button of qa('.rdt-rail__item')) {
      expect(button.getAttribute('aria-label')).toBeTruthy()
      expect(button.getAttribute('title')).toBeTruthy()
    }
    expect(q('.rdt-panel').getAttribute('aria-label')).toBe('Rinova 开发者工具')
    expect(q('.rdt-toasts').getAttribute('aria-live')).toBe('polite')
    devtools.open('settings')
    expect(q('.rdt-shortcut').getAttribute('aria-label')).toBeTruthy()
  })

  it('清除本地数据同时清掉档位与快捷键覆盖', () => {
    const devtools = mountDevtools({ storagePrefix: 'edge-reset-all' })
    devtools.open('settings')
    const smBtn = qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '小')!
    click(smBtn)
    const recorder = q<HTMLInputElement>('.rdt-shortcut')
    recorder.focus()
    recorder.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }))

    const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) =>
      button.textContent?.includes('清除本工具数据')
    ) as HTMLButtonElement
    click(reset)
    click(reset)
    expect(q('.rdt-panel').dataset.size).toBe('md')
    expect(q('.rdt-statusbar__shortcut').textContent).toBe('⌥⇧D')
    const saved = JSON.parse(localStorage.getItem('edge-reset-all:ui') ?? '{}')
    expect(saved.size).toBe('md')
    expect(saved.shortcut).toBeUndefined()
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
