import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDevtools, definePlugin, type PluginContext } from '../src/index'
import { click, host, mountDevtools, press, q, qa, shadow, tick } from './helpers'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createDevtools / 生命周期', () => {
  it('mount 生成唯一宿主与面板骨架', () => {
    const devtools = mountDevtools()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
    expect(host()?.getAttribute('data-rinova-devtools')).toBe('')
    expect(shadow().querySelector('.rdt-panel')).toBeTruthy()
    expect(shadow().querySelector('.rdt-launcher')).toBeTruthy()
    expect(q('.rdt-panel').classList.contains('is-open')).toBe(false)
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(q('.rdt-statusbar').textContent).toContain('请求')
    expect(q('.rdt-statusbar').textContent).toContain('日志')
    expect(devtools.mounted).toBe(true)
  })

  it('重复 mount 是幂等的', () => {
    const devtools = mountDevtools()
    devtools.mount()
    devtools.mount()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
  })

  it('destroy 清理宿主和全局监听，可重新 mount', () => {
    const devtools = mountDevtools()
    devtools.destroy()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(0)

    devtools.mount()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
    devtools.destroy()
  })

  it('open() 在未 mount 时自动挂载', () => {
    const devtools = createDevtools({ appName: 'Auto', enabled: true, storagePrefix: 'auto-mount' })
    expect(host()).toBeNull()
    devtools.open()
    expect(document.querySelectorAll('rinova-devtools')).toHaveLength(1)
    expect(q('.rdt-panel').classList.contains('is-open')).toBe(true)
    devtools.destroy()
  })

  it('destroy 未挂载实例不抛错', () => {
    const devtools = createDevtools({ enabled: true })
    expect(() => devtools.destroy()).not.toThrow()
  })

  it('enabled=false 时不挂载、不操作 DOM', () => {
    mountDevtools({ enabled: false })
    expect(host()).toBeNull()
  })

  it('enabled 函数抛错时按关闭处理', () => {
    mountDevtools({
      enabled: () => {
        throw new Error('boom')
      }
    })
    expect(host()).toBeNull()
  })

  it('launcher=false 隐藏悬浮球，但 API 仍可打开面板', () => {
    const devtools = mountDevtools({ launcher: false })
    expect(q('.rdt-launcher').style.display).toBe('none')
    devtools.open()
    expect(q('.rdt-panel').classList.contains('is-open')).toBe(true)
  })

  it('面板宽高按视口自动安全夹取', () => {
    mountDevtools({ size: 'lg' })
    const style = shadow().querySelector('.rdt-root')?.getAttribute('style') ?? ''
    expect(style).toContain('--rdt-w: 640px')
    expect(style).toContain('--rdt-h: 560px')
  })
})

describe('面板开关', () => {
  it('open / close / toggle / isOpen', () => {
    const devtools = mountDevtools()
    expect(devtools.isOpen()).toBe(false)
    devtools.open('network')
    expect(devtools.isOpen()).toBe(true)
    expect(q('.rdt-panel').classList.contains('is-open')).toBe(true)
    expect(q('.rdt-content__title').textContent).toBe('网络')
    devtools.toggle()
    expect(devtools.isOpen()).toBe(false)
    devtools.toggle()
    expect(devtools.isOpen()).toBe(true)
    devtools.close()
    expect(devtools.isOpen()).toBe(false)
  })

  it('默认和旧的已保存快捷键不再切换面板', () => {
    localStorage.setItem('legacy-shortcut:ui', JSON.stringify({ shortcut: 'alt+shift+k', size: 'lg' }))
    const devtools = mountDevtools({ storagePrefix: 'legacy-shortcut' })
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    press('D', { altKey: true, shiftKey: true })
    press('K', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(false)
    devtools.open('settings')
    press('D', { altKey: true, shiftKey: true })
    press('K', { altKey: true, shiftKey: true })
    press('Escape')
    expect(devtools.isOpen()).toBe(true)
    expect(q('.rdt-launcher').hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(shadow().querySelector('.rdt-shortcut, .rdt-statusbar__shortcut, .rdt-launcher-pill__kbd')).toBeNull()
  })

  it('点击悬浮球可开关面板', () => {
    const devtools = mountDevtools()
    press('D', { altKey: true, shiftKey: true })
    expect(devtools.isOpen()).toBe(false)
    click(q('.rdt-launcher'))
    expect(devtools.isOpen()).toBe(true)
    click(q('.rdt-launcher'))
    expect(devtools.isOpen()).toBe(false)
  })
})

describe('插件注册', () => {
  it('只在插件内容从隐藏变为可见时触发 onActivate', () => {
    const contexts = new Map<string, PluginContext>()
    const activations: string[] = []
    const devtools = mountDevtools({
      builtinPlugins: false,
      plugins: ['a', 'b'].map((id) => definePlugin({
        id,
        title: id,
        render(container, ctx) {
          contexts.set(id, ctx)
          ctx.onActivate(() => {
            if (ctx.isActive() && container.classList.contains('is-active')) activations.push(id)
          })
        }
      }))
    })
    const a = contexts.get('a')!
    const b = contexts.get('b')!
    const cancelled = vi.fn()
    a.onActivate(cancelled)()
    expect(a.isActive()).toBe(false)
    expect(activations).toEqual([])

    devtools.open('a')
    devtools.open('a')
    expect(a.isActive()).toBe(true)
    expect(activations).toEqual(['a'])
    // 缩小已移除（交互设计 6.2）：改用关闭面板让插件内容隐藏，再打开另一插件
    devtools.close()
    expect(a.isActive()).toBe(false)
    devtools.open('b')
    expect(b.isActive()).toBe(true)
    expect(activations).toEqual(['a', 'b'])

    devtools.close()
    expect(b.isActive()).toBe(false)
    devtools.open()
    devtools.open('a')
    expect(b.isActive()).toBe(false)
    devtools.removePlugin('a')
    expect(a.isActive()).toBe(false)
    expect(activations).toEqual(['a', 'b', 'b', 'a', 'b'])
    expect(cancelled).not.toHaveBeenCalled()
  })

  it('插件样式只注入 ShadowRoot，复用 nonce，并随插件清理', () => {
    const devtools = mountDevtools({ builtinPlugins: false, styleNonce: 'test-nonce' })
    const root = shadow()
    const css = '[data-plugin="styled"] { color: red; }'
    const findStyles = () => [...root.querySelectorAll('style')].filter((style) => style.textContent === css)
    const plugin = definePlugin({
      id: 'styled',
      title: 'Styled',
      render(_container, ctx) {
        const remove = ctx.addStyle(css)
        ctx.addStyle(css)
        remove()
        remove()
      }
    })

    const unregister = devtools.registerPlugin(plugin)
    expect(findStyles()).toHaveLength(1)
    expect(findStyles()[0].nonce).toBe('test-nonce')
    expect(document.querySelector('style[nonce="test-nonce"]')).toBeNull()
    unregister()
    expect(findStyles()).toHaveLength(0)
    devtools.registerPlugin(plugin)
    devtools.destroy()
    expect(findStyles()).toHaveLength(0)
  })

  it('自定义插件渲染、上下文可读写配置', () => {
    let ctx: PluginContext | null = null
    const plugin = definePlugin({
      id: 'custom',
      title: '自定义',
      icon: 'layers',
      subtitle: '测试插件',
      render(container, context) {
        ctx = context
        container.textContent = `VALUE:${context.getValue('token', '')}`
      }
    })
    const devtools = mountDevtools({
      storagePrefix: 'plugin-ctx',
      values: { token: 'abc' },
      config: [{ key: 'token', type: 'text', label: 'Token' }],
      builtinPlugins: false,
      plugins: [plugin]
    })
    devtools.open('custom')
    expect(q('.rdt-content__title').textContent).toBe('自定义')
    expect(q('.rdt-content__subtitle').textContent).toBe('测试插件')
    expect(q('.rdt-plugin-view.is-active').textContent).toBe('VALUE:abc')
    expect(ctx).not.toBeNull()
  })

  it('enabled=false 的插件不进入侧栏', () => {
    const devtools = mountDevtools({
      storagePrefix: 'plugin-disabled',
      builtinPlugins: false,
      plugins: [
        definePlugin({ id: 'off', title: '关闭', enabled: false, render: (c) => (c.textContent = 'x') }),
        definePlugin({ id: 'on', title: '开启', render: (c) => (c.textContent = 'y') })
      ]
    })
    expect(devtools.listPlugins().map((plugin) => plugin.id)).toEqual(['on'])
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).toEqual(['开启'])
  })

  it('同 id 插件覆盖内置面板', () => {
    const devtools = mountDevtools({
      storagePrefix: 'plugin-override',
      config: [{ key: 'a', type: 'text', label: 'A' }],
      plugins: [
        definePlugin({
          id: 'config',
          title: '配置覆盖',
          render: (container) => (container.textContent = 'OVERRIDE')
        })
      ]
    })
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).toContain('配置覆盖')
    devtools.open('config')
    expect(q('.rdt-plugin-view.is-active').textContent).toBe('OVERRIDE')
  })

  it('builtinPlugins=false 只保留业务插件', () => {
    mountDevtools({
      storagePrefix: 'plugin-only',
      builtinPlugins: false,
      plugins: [definePlugin({ id: 'only', title: '唯一', render: () => {} })]
    })
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).toEqual(['唯一'])
  })

  it('builtinPlugins 数组作为白名单', () => {
    mountDevtools({ storagePrefix: 'plugin-allow', builtinPlugins: ['config', 'network'] })
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).toEqual(['配置', '网络'])
  })

  it('builtinPlugins 书写顺序决定内置插件顺序', () => {
    mountDevtools({ storagePrefix: 'plugin-order', builtinPlugins: ['network', 'config'] })
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).toEqual(['网络', '配置'])
  })

  it('builtinPlugins=false 且无业务插件时显示空态', () => {
    const devtools = mountDevtools({ storagePrefix: 'plugin-empty', builtinPlugins: false })
    devtools.open()
    expect(q('.rdt-content__title').textContent).toBe('开发者工具')
    expect(q('.rdt-empty').textContent).toContain('还没有可用的调试面板')
    expect(qa('.rdt-rail__item')).toHaveLength(0)

    const dispose = devtools.registerPlugin(
      definePlugin({ id: 'first', title: '第一个', render: (c) => (c.textContent = 'FIRST') })
    )
    expect(q('.rdt-content__title').textContent).toBe('第一个')
    expect(q('.rdt-plugin-view.is-active').textContent).toBe('FIRST')
    dispose()
    expect(q('.rdt-empty').textContent).toContain('还没有可用的调试面板')
  })

  it('非法的 activePlugin 回退到第一个面板', () => {
    localStorage.setItem(
      'plugin-invalid-active:ui',
      JSON.stringify({ activePlugin: 'ghost', theme: 'dark', dock: 'right', width: 560 })
    )
    const devtools = mountDevtools({
      storagePrefix: 'plugin-invalid-active',
      builtinPlugins: false,
      plugins: [
        definePlugin({ id: 'first', title: '第一个', render: () => {} }),
        definePlugin({ id: 'second', title: '第二个', render: () => {} })
      ]
    })
    devtools.open()
    expect(q('.rdt-content__title').textContent).toBe('第一个')
    expect(q('.rdt-rail__item.is-active').getAttribute('aria-label')).toBe('第一个')
  })

  it('插件渲染异常被隔离，面板显示错误信息', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const devtools = mountDevtools({
      storagePrefix: 'plugin-error',
      builtinPlugins: false,
      plugins: [
        definePlugin({
          id: 'broken',
          title: '坏插件',
          render() {
            throw new Error('render failed')
          }
        })
      ]
    })
    devtools.open('broken')
    expect(q('.rdt-plugin-view.is-active').textContent).toContain('渲染失败')
    expect(q('.rdt-plugin-view.is-active').textContent).toContain('render failed')
  })

  it('removePlugin 移除当前面板后切到其它插件', () => {
    const devtools = mountDevtools({
      storagePrefix: 'plugin-remove',
      builtinPlugins: false,
      plugins: [
        definePlugin({ id: 'a', title: 'A', render: () => {} }),
        definePlugin({ id: 'b', title: 'B', render: () => {} })
      ]
    })
    devtools.open('a')
    devtools.removePlugin('a')
    expect(devtools.listPlugins().map((plugin) => plugin.id)).toEqual(['b'])
    expect(q('.rdt-content__title').textContent).toBe('B')
  })

  it('registerPlugin 运行时注册并返回注销函数', () => {
    const devtools = mountDevtools({ storagePrefix: 'plugin-runtime', builtinPlugins: false })
    const dispose = devtools.registerPlugin(
      definePlugin({ id: 'late', title: '后注册', render: (c) => (c.textContent = 'late') })
    )
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).toContain('后注册')
    dispose()
    expect(qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))).not.toContain('后注册')
  })

  it('默认启用四周留白并支持插件通过 padding: false 取消内边距', () => {
    mountDevtools({
      storagePrefix: 'plugin-padding',
      builtinPlugins: ['config'],
      plugins: [
        definePlugin({ id: 'padded-default', title: '默认留白', render: () => {} }),
        definePlugin({ id: 'full-bleed', title: '全宽贴边', padding: false, render: () => {} })
      ]
    })
    const defaultView = q('.rdt-plugin-view[data-plugin="padded-default"]')
    const bleedView = q('.rdt-plugin-view[data-plugin="full-bleed"]')
    const configView = q('.rdt-plugin-view[data-plugin="config"]')
    expect(defaultView.getAttribute('data-padding')).toBeNull()
    expect(bleedView.dataset.padding).toBe('false')
    expect(configView.dataset.padding).toBe('false')
  })

  it('插件私有存储按 id 隔离', () => {
    const seen: string[] = []
    const make = (id: string, key: string, value: string) =>
      definePlugin({
        id,
        title: id,
        render: (_container, ctx) => {
          ctx.storage.set(key, value)
          seen.push(ctx.storage.get(key, ''))
        }
      })
    mountDevtools({
      storagePrefix: 'plugin-storage',
      builtinPlugins: false,
      plugins: [make('p1', 'token', 'one'), make('p2', 'token', 'two')]
    })
    expect(seen).toEqual(['one', 'two'])
    const raw = JSON.parse(localStorage.getItem('plugin-storage:plugin:p1:token') ?? 'null')
    expect(raw).toBe('one')
  })
})

describe('配置与设置持久化', () => {
  it('配置变更触发 onConfigChange 与 config:change', () => {
    const onChange = vi.fn()
    const devtools = mountDevtools({
      storagePrefix: 'config-events',
      config: [{ key: 'gateway', type: 'text', label: '网关' }],
      values: { gateway: 'a' },
      onConfigChange: onChange
    })
    const listener = vi.fn()
    devtools.on('config:change', listener)
    devtools.setValue('gateway', 'b')
    expect(devtools.getValue('gateway')).toBe('b')
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ changed: 'gateway', source: 'program' }))
    expect(listener).toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem('config-events:values') ?? '{}').gateway).toBe('b')
  })

  it('设置面板切换主题并持久化', () => {
    const devtools = mountDevtools({ storagePrefix: 'ui-theme' })
    devtools.open('settings')
    const light = qa<HTMLButtonElement>('.rdt-segmented__item').find((button) =>
      button.textContent?.includes('浅色')
    )
    expect(light).toBeTruthy()
    click(light!)
    expect(shadow().querySelector('.rdt-root')?.getAttribute('data-theme')).toBe('light')
    const saved = JSON.parse(localStorage.getItem('ui-theme:ui') ?? '{}')
    // 里程碑 3：theme 存主题 id，深浅存 themeMode
    expect(saved.theme).toBe('default')
    expect(saved.themeMode).toBe('light')
  })

  it('设置面板切换视图大小（小 / 默认 / 大）并持久化', () => {
    const devtools = mountDevtools({ storagePrefix: 'ui-size' })
    devtools.open('settings')
    const large = qa<HTMLButtonElement>('.rdt-segmented__item').find((button) =>
      button.textContent?.trim() === '大'
    )
    expect(large).toBeTruthy()
    click(large!)
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(q('.rdt-root').dataset.size).toBe('lg')
    expect(shadow().querySelector('.rdt-root')?.getAttribute('style')).toContain('--rdt-w: 640px')
    expect(JSON.parse(localStorage.getItem('ui-size:ui') ?? '{}').size).toBe('lg')

    const small = qa<HTMLButtonElement>('.rdt-segmented__item').find((button) =>
      button.textContent?.trim() === '小'
    )
    click(small!)
    expect(q('.rdt-panel').dataset.size).toBe('sm')
    expect(shadow().querySelector('.rdt-root')?.getAttribute('style')).toContain('--rdt-w: 320px')
    expect(JSON.parse(localStorage.getItem('ui-size:ui') ?? '{}').size).toBe('sm')
  })

  it('顶栏精简无视图大小与幽灵按钮，视图大小仅在设置面板切换', () => {
    const devtools = mountDevtools({ storagePrefix: 'ui-header-clean' })
    devtools.open('network')
    expect(shadow().querySelector('.rdt-size-switch')).toBeNull()
    expect(shadow().querySelector('button[aria-label="幽灵透视模式"]')).toBeNull()
  })

  it('按住面板顶栏可自由拖拽并持久化坐标', () => {
    const devtools = mountDevtools({ storagePrefix: 'ui-drag-panel' })
    devtools.open('settings')
    const header = q('.rdt-panel__header')
    const pointer = (type: string, x: number, y: number) =>
      header.dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y, pointerId: 1 })
      )
    pointer('pointerdown', 800, 400)
    pointer('pointermove', 500, 260)
    pointer('pointerup', 500, 260)
    expect(q('.rdt-panel').dataset.positioned).toBe('true')
    const saved = JSON.parse(localStorage.getItem('ui-drag-panel:ui') ?? '{}').panelPos
    expect(saved.x).toBeGreaterThanOrEqual(8)
    expect(saved.y).toBeGreaterThanOrEqual(8)
  })

  it('拖拽悬浮球保存坐标，靠近右边缘吸附', () => {
    mountDevtools({ storagePrefix: 'launcher-drag' })
    const launcher = q('.rdt-launcher')
    const startLeft = Number.parseFloat(launcher.style.left)
    const startTop = Number.parseFloat(launcher.style.top)
    const pointer = (type: string, x: number, y: number) =>
      launcher.dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1 })
      )
    pointer('pointerdown', startLeft, startTop)
    pointer('pointermove', 500, 300)
    pointer('pointermove', 1000, 300)
    pointer('pointerup', 1000, 300)
    const expectedX = window.innerWidth - 36 - 12
    expect(launcher.style.left).toBe(`${expectedX}px`)
    expect(launcher.dataset.edge).toBe('right')
    const saved = JSON.parse(localStorage.getItem('launcher-drag:ui') ?? '{}').launcher
    expect(saved).toEqual({ x: expectedX, y: 300 })
  })

  it('清除本地数据恢复配置默认值与界面默认值', () => {
    const devtools = mountDevtools({
      storagePrefix: 'ui-reset',
      builtinPlugins: ['settings'],
      config: [{ key: 'gateway', type: 'text', label: '网关', defaultValue: 'default' }],
      values: { gateway: 'changed' }
    })
    devtools.setValue('gateway', 'changed')
    devtools.open('settings')
    const resetButton = qa<HTMLButtonElement>('.rdt-btn').find((button) =>
      button.textContent?.includes('清除本工具数据')
    )
    expect(resetButton).toBeTruthy()
    click(resetButton!)
    click(resetButton!)
    expect(devtools.getValue('gateway')).toBe('default')
    // 里程碑 3：清除后回到出厂默认主题 + 跟随系统
    const savedUi = JSON.parse(localStorage.getItem('ui-reset:ui') ?? '{}')
    expect(savedUi.theme).toBe('default')
    expect(savedUi.themeMode).toBe('auto')
  })

  it('损坏的 UI / values JSON 回退默认值，不抛错', () => {
    localStorage.setItem('bad-json:ui', '{not json')
    localStorage.setItem('bad-json:values', '{not json')
    const devtools = mountDevtools({
      storagePrefix: 'bad-json',
      config: [{ key: 'x', type: 'text', label: 'X', defaultValue: 'ok' }]
    })
    expect(devtools.getValue('x')).toBe('ok')
    expect(q('.rdt-panel').dataset.size).toBe('lg')
  })

  it('非法的界面偏好被忽略', () => {
    localStorage.setItem(
      'bad-ui:ui',
      JSON.stringify({ theme: 'neon', size: 'huge', launcher: { x: 'a' }, activePlugin: 1 })
    )
    mountDevtools({ storagePrefix: 'bad-ui' })
    // 未知主题 id 'neon' 等待 registerTheme 回填；出厂默认主题为 default + 跟随系统（jsdom 解析为浅色）
    expect(['dark', 'light']).toContain(shadow().querySelector('.rdt-root')?.getAttribute('data-theme'))
    expect(q('.rdt-panel').dataset.size).toBe('lg')
  })
})

describe('角标与状态栏', () => {
  it('console 错误累计到悬浮球角标与日志计数', async () => {
    mountDevtools({ storagePrefix: 'badge' })
    console.error('badge-test')
    await tick()
    expect(q('.rdt-launcher__badge').style.display).toBe('')
    expect(q('.rdt-launcher__badge').textContent).toBe('1')
    expect(q('.rdt-statusbar').textContent).toContain('1 日志')
  })
})
