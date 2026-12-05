import type {
  DevtoolsAvatar,
  ConfigField,
  ConfigValue,
  DevtoolsAction,
  DevtoolsInstance,
  DevtoolsOptions,
  DevtoolsPlugin,
  DevtoolsTheme,
  DevtoolsThemeDefinition,
  DevtoolsThemeMode,
  PanelPosition,
  PanelSize,
  ToastTone,
  ValueMap
} from './types'
import { DEFAULT_FALLBACK_LOCALE, DEFAULT_LOCALE, I18nRegistry, isLocaleCode } from './i18n'
import { notifyLocaleChange, setActiveI18n } from './i18n/active'
import { ConsoleCapture } from './core/console-capture'
import { ConfigStore } from './core/config-store'
import { Emitter } from './core/emitter'
import { NetworkCapture } from './core/network-capture'
import type { ResolvedOptions, Runtime } from './core/runtime'
import { SafeStorage, copyText } from './core/storage'
import { createBuiltinPlugins } from './plugins'
import { isBuiltinThemeId, isThemeMode } from './themes'
import { isAvatar } from './ui/mascot'
import { DEFAULT_AVATAR } from './ui/mascot-avatars'
import { Shell, type ShellUiState } from './ui/shell'
import { VERSION } from './version'

const DEFAULT_PREFIX = 'rinova-devtools'

interface PersistedUi {
  theme?: DevtoolsTheme
  themeMode?: DevtoolsThemeMode
  /** 侧栏拖拽 / 键盘排序记忆：可排序项的完整 id 序列（不含 settings） */
  pluginOrder?: string[]
  size?: PanelSize
  panelDimensions?: ShellUiState['panelDimensions']
  maximized?: boolean
  panelPos?: PanelPosition | null
  autoTuck?: boolean
  activePlugin?: string
  launcher?: PanelPosition | null
  avatar?: DevtoolsAvatar
  splitNetwork?: number | null
  splitStorage?: number | null
  /** 用户在设置里选的语言代码 */
  locale?: string
}

function isSplit(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 100
}

function isPanelSize(value: unknown): value is PanelSize {
  return value === 'sm' || value === 'md' || value === 'lg'
}

function isPosition(value: unknown): value is PanelPosition {
  if (!value || typeof value !== 'object') return false
  const pos = value as Record<string, unknown>
  return typeof pos.x === 'number' && Number.isFinite(pos.x) && typeof pos.y === 'number' && Number.isFinite(pos.y)
}

function isPanelDimensions(value: unknown): value is NonNullable<ShellUiState['panelDimensions']> {
  if (!value || typeof value !== 'object') return false
  const { width, height } = value as Record<string, unknown>
  return typeof width === 'number' && Number.isFinite(width) && width > 0 &&
    typeof height === 'number' && Number.isFinite(height) && height > 0
}

function isEnabled(options: DevtoolsOptions): boolean {
  const enabled = options.enabled
  if (typeof enabled === 'function') {
    try {
      return enabled()
    } catch {
      return false
    }
  }
  return enabled !== false
}

/**
 * 创建 devtools 实例。
 *
 * 该函数不依赖任何框架；Vue/React 适配器只是对它的薄封装。
 * 未调用 mount() 前不会修改 DOM，也不会补丁任何全局函数。
 */
export function createDevtools(options: DevtoolsOptions = {}): DevtoolsInstance {
  const themes = new Map<string, DevtoolsThemeDefinition>()
  for (const theme of options.themes ?? []) {
    if (theme && theme.id) themes.set(theme.id, theme)
  }
  /** 合法主题 id：内置 5 种之一或已注册的自定义主题（深浅模式词不算主题 id） */
  const isValidTheme = (value: unknown): value is DevtoolsTheme =>
    isBuiltinThemeId(value) || (typeof value === 'string' && themes.has(value))

  // options.theme 兼容旧值：'dark' | 'light' | 'auto' → 默认主题 + 对应深浅模式；
  // 旧格式自定义主题按其 base 定模式；其余主题 id 出厂跟随系统（交互设计 §3 旧值迁移）
  const optionTheme = ((): { theme: DevtoolsTheme; themeMode: DevtoolsThemeMode } => {
    const raw = options.theme
    if (isThemeMode(raw)) return { theme: 'default', themeMode: raw }
    if (isValidTheme(raw)) return { theme: raw, themeMode: themes.get(raw)?.base ?? 'auto' }
    return { theme: 'default', themeMode: 'auto' }
  })()

  const defaultAutoTuck =
    typeof options.launcher === 'object' ? options.launcher.autoTuck !== false : true

  const appName =
    options.appName ??
    (typeof document !== 'undefined' && document.title ? document.title.trim() : 'Application')
  const resolved: ResolvedOptions = {
    ...options,
    appName,
    version: options.version ?? VERSION,
    theme: optionTheme.theme,
    themeMode: isThemeMode(options.themeMode) ? options.themeMode : optionTheme.themeMode,
    size: isPanelSize(options.size) ? options.size : 'lg',
    avatar: isAvatar(options.avatar) ? options.avatar : DEFAULT_AVATAR,
    storagePrefix: options.storagePrefix ?? DEFAULT_PREFIX,
    locale: isLocaleCode(options.locale) ? options.locale : DEFAULT_LOCALE,
    fallbackLocale: isLocaleCode(options.fallbackLocale) ? options.fallbackLocale : DEFAULT_FALLBACK_LOCALE
  }

  // 语言注册表（架构设计 I18N 第 3、4 节）：启动选项先于运行时注册，后注册者生效
  const i18n = new I18nRegistry(resolved.fallbackLocale)
  for (const def of options.locales ?? []) i18n.registerLocale(def)
  for (const code of Object.keys(options.messages ?? {})) i18n.registerMessages(code, options.messages![code])

  const storage = new SafeStorage(resolved.storagePrefix)
  const bus = new Emitter()
  const network = new NetworkCapture({
    maxEntries: options.network?.maxEntries ?? 200,
    responseBody: options.network?.responseBody ?? true,
    ignore: options.network?.ignore ?? []
  })
  const logs = new ConsoleCapture(options.maxLogEntries ?? 300)
  const actions: DevtoolsAction[] = [...(options.actions ?? [])]
  const config = new ConfigStore(
    options.config ?? [],
    storage,
    options.groups ?? [],
    options.values ?? {}
  )

  const onPageHide = () => {
    network.stop()
    logs.stop()
  }

  const sanitizePluginOrder = (value: unknown): string[] | null => {
    if (!Array.isArray(value)) return null
    const seen = new Set<string>()
    const ids: string[] = []
    for (const item of value) {
      // settings 不进排序记忆（始终吸底）；丢弃空值与重复 id
      if (typeof item !== 'string' || !item || item === 'settings' || seen.has(item)) continue
      seen.add(item)
      ids.push(item)
    }
    return ids.length ? ids : null
  }

  const persistedUi = storage.getJSON<PersistedUi>('ui', {})

  // ui.theme 旧值迁移（交互设计 §3）：'dark'|'light'|'auto' → 默认主题 + 对应模式；
  // 旧自定义 id → 该主题 + 按其 base 的模式；暂不识别的 id 留待 registerTheme 回填
  let persistedTheme: DevtoolsTheme | null = null
  let legacyMode: DevtoolsThemeMode | null = null
  let pendingPersistedTheme: string | null = null
  if (typeof persistedUi.theme === 'string' && persistedUi.theme) {
    if (isThemeMode(persistedUi.theme)) {
      persistedTheme = 'default'
      legacyMode = persistedUi.theme
    } else if (isValidTheme(persistedUi.theme)) {
      persistedTheme = persistedUi.theme
      const def = themes.get(persistedUi.theme)
      if (def?.base) legacyMode = def.base
    } else {
      pendingPersistedTheme = persistedUi.theme
    }
  }

  const ui: ShellUiState = {
    theme: persistedTheme ?? resolved.theme,
    themeMode: isThemeMode(persistedUi.themeMode)
      ? persistedUi.themeMode
      : legacyMode ?? resolved.themeMode,
    pluginOrder: sanitizePluginOrder(persistedUi.pluginOrder),
    size: isPanelSize(persistedUi.size) ? persistedUi.size : resolved.size,
    panelDimensions: isPanelDimensions(persistedUi.panelDimensions) ? persistedUi.panelDimensions : null,
    // 旧版本地记忆里的 collapsed / collapsedPos / railExpanded 不再读取（交互设计 6.2、6.3），下次写入时自然丢弃
    maximized: typeof persistedUi.maximized === 'boolean' ? persistedUi.maximized : false,
    panelPos: isPosition(persistedUi.panelPos) ? persistedUi.panelPos : null,
    autoTuck: typeof persistedUi.autoTuck === 'boolean' ? persistedUi.autoTuck : defaultAutoTuck,
    activePlugin: typeof persistedUi.activePlugin === 'string' ? persistedUi.activePlugin : '',
    launcher: isPosition(persistedUi.launcher) ? persistedUi.launcher : null,
    avatar: isAvatar(persistedUi.avatar) ? persistedUi.avatar : resolved.avatar,
    splitNetwork: isSplit(persistedUi.splitNetwork) ? persistedUi.splitNetwork : null,
    splitStorage: isSplit(persistedUi.splitStorage) ? persistedUi.splitStorage : null,
    // 已保存但尚未注册的语言照样保留（同 pendingPersistedTheme）：显示先回落，注册后生效，不覆盖记忆
    locale: isLocaleCode(persistedUi.locale) ? persistedUi.locale : null
  }

  /** 当前显示语言：本地记忆（已注册）> options.locale（已注册）> 回退语言 */
  const currentLocale = (): string => {
    const chosen = ui.locale
    if (chosen && i18n.has(chosen)) return chosen
    return i18n.has(resolved.locale) ? resolved.locale : resolved.fallbackLocale
  }
  const emitLocale = () => {
    notifyLocaleChange()
    bus.emit('ui:locale', { locale: currentLocale() })
  }

  const saveUi = (patch: Partial<ShellUiState>): void => {
    Object.assign(ui, patch)
    storage.setJSON('ui', ui)
  }

  let mounted = false
  let host: HTMLElement | null = null
  let shell: Shell | null = null
  let globalKey: string | null = null

  const registry = new Map<string, DevtoolsPlugin>()
  const allowedBuiltins = options.builtinPlugins

  const notifyActionChange = () => bus.emit('actions:change', actions)

  const runtime: Runtime = {
    options: resolved,
    storage,
    config,
    network,
    logs,
    bus,
    actions,
    themes,
    i18n,
    app: {
      name: appName,
      version: resolved.version,
      mode:
        typeof location !== 'undefined' &&
        ['localhost', '127.0.0.1', '::1'].includes(location.hostname)
          ? 'local'
          : 'remote'
    },
    ui: {
      getTheme: () => ui.theme,
      getThemes: () => [...themes.values()],
      getThemeMode: () => ui.themeMode,
      getLocale: () => currentLocale(),
      getLocales: () => i18n.list(),
      setLocale: (code) => {
        if (!isLocaleCode(code) || !i18n.has(code)) return
        const prev = currentLocale()
        if (ui.locale !== code) saveUi({ locale: code })
        if (prev !== currentLocale()) emitLocale()
      },
      getSize: () => ui.size,
      getMaximized: () => ui.maximized,
      getAutoTuck: () => ui.autoTuck,
      getPanelPos: () => ui.panelPos,
      getAvatar: () => ui.avatar,
      setAvatar: (avatar) => {
        if (!isAvatar(avatar) || ui.avatar === avatar) return
        ui.avatar = avatar
        saveUi({ avatar })
        bus.emit('ui:avatar', { avatar })
      },
      setTheme: (theme) => {
        // 兼容旧调用：'dark' | 'light' | 'auto' 只切深浅模式，不动已选主题（主题与深浅正交）
        if (isThemeMode(theme)) {
          runtime.ui.setThemeMode(theme)
          return
        }
        if (!isValidTheme(theme)) return
        pendingPersistedTheme = null
        if (ui.theme === theme) return
        ui.theme = theme
        saveUi({ theme })
        bus.emit('ui:theme', { theme })
      },
      setThemeMode: (mode) => {
        if (!isThemeMode(mode) || ui.themeMode === mode) return
        ui.themeMode = mode
        saveUi({ themeMode: mode })
        bus.emit('ui:theme-mode', { themeMode: mode })
      },
      setSize: (size) => {
        if (!isPanelSize(size) || ui.size === size) return
        const prev = ui.size
        ui.size = size
        saveUi({ size })
        bus.emit('ui:size', { size, prev })
      },
      setMaximized: (maximized) => {
        if (ui.maximized === maximized) return
        ui.maximized = maximized
        saveUi({ maximized })
        bus.emit('ui:maximized', { maximized })
      },
      setAutoTuck: (autoTuck) => {
        if (ui.autoTuck === autoTuck) return
        ui.autoTuck = autoTuck
        saveUi({ autoTuck })
        bus.emit('ui:autotuck', { autoTuck })
      },
      setPanelPos: (pos) => {
        ui.panelPos = pos
        saveUi({ panelPos: pos })
        bus.emit('ui:pos', { pos })
      },
      getPluginOrder: () => (ui.pluginOrder ? [...ui.pluginOrder] : null),
      setPluginOrder: (order) => {
        ui.pluginOrder = sanitizePluginOrder(order)
        saveUi({ pluginOrder: ui.pluginOrder })
        bus.emit('ui:plugin-order', { order: ui.pluginOrder })
      },
      resetPluginOrder: () => {
        ui.pluginOrder = null
        saveUi({ pluginOrder: null })
        bus.emit('ui:plugin-order', { order: null, reset: true })
      },
      getSplit: (plugin) => (plugin === 'network' ? ui.splitNetwork : ui.splitStorage) ?? null,
      setSplit: (plugin, size) => {
        const value = isSplit(size) ? Math.round(size) : null
        saveUi(plugin === 'network' ? { splitNetwork: value } : { splitStorage: value })
      },
      resetLauncher: () => {
        ui.launcher = null
        saveUi({ launcher: null })
        bus.emit('ui:launcher-reset', undefined)
      },
      resetAll: () => {
        storage.clearNamespace()
        config.reset()
        ui.theme = resolved.theme
        ui.themeMode = resolved.themeMode
        ui.pluginOrder = null
        ui.size = resolved.size
        ui.panelDimensions = null
        ui.maximized = false
        ui.panelPos = null
        ui.autoTuck = defaultAutoTuck
        ui.activePlugin = ''
        ui.launcher = null
        ui.avatar = resolved.avatar
        ui.splitNetwork = null
        ui.splitStorage = null
        ui.locale = null
        saveUi({})
        bus.emit('ui:theme', { theme: ui.theme })
        bus.emit('ui:theme-mode', { themeMode: ui.themeMode })
        bus.emit('ui:plugin-order', { order: null })
        bus.emit('ui:size', { size: ui.size, prev: ui.size })
        bus.emit('ui:maximized', { maximized: false })
        bus.emit('ui:autotuck', { autoTuck: defaultAutoTuck })
        bus.emit('ui:avatar', { avatar: ui.avatar })
        bus.emit('ui:pos', { pos: null })
        emitLocale()
        bus.emit('ui:reset', undefined)
      },
      activePlugin: () => ui.activePlugin,
      activate: (pluginId) => shell?.open(pluginId)
    },
    getInstance: () => instance,
    t: (key, params) => i18n.translate(key, currentLocale(), params),
    toast: (text, tone) => {
      if (shell) shell.addToast(text, tone)
      else console.info(`[rinova-devtools] ${text}`)
    },
    copy: async (text) => {
      const ok = await copyText(text)
      if (shell) shell.addToast(runtime.t(ok ? 'common.copiedToClipboard' : 'common.copyFailedManual'), ok ? 'success' : 'error')
      return ok
    },
    open: (pluginId) => instance.open(pluginId),
    close: () => instance.close()
  }

  const initialPlugins = (() => {
    const map = new Map<string, DevtoolsPlugin>()
    if (allowedBuiltins !== false) {
      const builtins = createBuiltinPlugins(runtime)
      if (allowedBuiltins) {
        const byId = new Map(builtins.map((plugin) => [plugin.id, plugin]))
        allowedBuiltins.forEach((id, index) => {
          const plugin = byId.get(id)
          if (plugin) map.set(plugin.id, id === 'settings' ? plugin : { ...plugin, order: index + 1 })
        })
      } else {
        for (const plugin of builtins) map.set(plugin.id, plugin)
      }
    }
    for (const plugin of options.plugins ?? []) map.set(plugin.id, plugin)
    return [...map.values()].filter((plugin) => {
      if (typeof plugin.enabled === 'function') {
        try {
          return plugin.enabled()
        } catch {
          return false
        }
      }
      return plugin.enabled !== false
    })
  })()
  initialPlugins.forEach((plugin) => registry.set(plugin.id, plugin))

  config.subscribe((payload) => {
    bus.emit('config:change', payload)
    options.onConfigChange?.(payload)
  })

  const mount = (): DevtoolsInstance => {
    if (mounted) return instance
    if (!isEnabled(options) || typeof document === 'undefined') return instance

    host = document.createElement('rinova-devtools')
    host.setAttribute('data-rinova-devtools', '')
    Object.assign(host.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483600',
      display: 'block',
      pointerEvents: 'none'
    })
    document.body.appendChild(host)

    if (options.captureNetwork !== false) network.start()
    if (options.captureConsole !== false) logs.start()

    const shadow = host.attachShadow({ mode: 'open' })
    shell = new Shell(shadow, runtime, ui, saveUi)
    shell.mountPlugins([...registry.values()])
    mounted = true

    if (options.exposeGlobal !== false) {
      globalKey =
        typeof options.exposeGlobal === 'string' ? options.exposeGlobal : '__RINOVA_DEVTOOLS__'
      ;(window as unknown as Record<string, unknown>)[globalKey] = instance
    }

    bus.emit('mount', undefined)
    return instance
  }

  const destroy = (): void => {
    if (!mounted) return
    shell?.dispose()
    shell = null
    network.stop()
    logs.stop()
    host?.remove()
    host = null
    mounted = false
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', onPageHide)
    if (globalKey) {
      const scope = window as unknown as Record<string, unknown>
      if (scope[globalKey] === instance) delete scope[globalKey]
      globalKey = null
    }
    bus.emit('destroy', undefined)
  }

  const instance: DevtoolsInstance = {
    get version() {
      return resolved.version
    },
    get appName() {
      return appName
    },
    get mounted() {
      return mounted
    },
    mount,
    destroy,
    open(pluginId?: string) {
      if (!mounted) mount()
      if (!mounted) return
      shell?.open(pluginId)
    },
    close() {
      shell?.close()
    },
    toggle() {
      if (!mounted) {
        mount()
        shell?.open()
        return
      }
      shell?.toggle()
    },
    isOpen() {
      return shell?.isOpen() ?? false
    },
    registerPlugin(plugin: DevtoolsPlugin) {
      if (plugin.enabled === false) return () => {}
      if (typeof plugin.enabled === 'function') {
        try {
          if (!plugin.enabled()) return () => {}
        } catch {
          return () => {}
        }
      }
      registry.set(plugin.id, plugin)
      if (shell) shell.registerPlugin(plugin)
      bus.emit('plugins:change', [...registry.values()])
      return () => instance.removePlugin(plugin.id)
    },
    removePlugin(id: string) {
      registry.delete(id)
      shell?.unregisterPlugin(id)
      bus.emit('plugins:change', [...registry.values()])
    },
    listPlugins() {
      return [...registry.values()]
    },
    registerAction(action: DevtoolsAction) {
      const index = actions.findIndex((item) => item.id === action.id)
      if (index >= 0) actions[index] = action
      else actions.push(action)
      notifyActionChange()
      return () => {
        const current = actions.findIndex((item) => item.id === action.id)
        if (current >= 0) actions.splice(current, 1)
        notifyActionChange()
      }
    },
    registerConfigField(field: ConfigField) {
      const dispose = config.registerField(field)
      bus.emit('config:fields', config.fields)
      return () => {
        dispose()
        bus.emit('config:fields', config.fields)
      }
    },
    registerTheme(theme: DevtoolsThemeDefinition) {
      // 深浅模式词保留为模式值，不能注册成主题 id；内置主题 id 可被同名自定义定义覆盖
      if (!theme.id || isThemeMode(theme.id)) return () => {}
      themes.set(theme.id, theme)
      if (pendingPersistedTheme === theme.id) {
        pendingPersistedTheme = null
        ui.theme = theme.id
        // 旧自定义 id 无 themeMode 记录时按其 base 定模式（旧值迁移口径）
        if (!isThemeMode(persistedUi.themeMode)) ui.themeMode = theme.base ?? ui.themeMode
      }
      bus.emit('ui:themes', [...themes.values()])
      if (ui.theme === theme.id) bus.emit('ui:theme', { theme: ui.theme })
      return () => {
        themes.delete(theme.id)
        if (ui.theme === theme.id) {
          // 主题被注销：回到默认主题；旧格式按其 base 落到对应深浅侧
          ui.theme = 'default'
          if (theme.base) ui.themeMode = theme.base
          saveUi({ theme: ui.theme, themeMode: ui.themeMode })
          bus.emit('ui:theme', { theme: ui.theme })
          bus.emit('ui:theme-mode', { themeMode: ui.themeMode })
        }
        bus.emit('ui:themes', [...themes.values()])
      }
    },
    listThemes() {
      return [...themes.values()]
    },
    setLocale(code: string) {
      runtime.ui.setLocale(code)
    },
    getLocale() {
      return currentLocale()
    },
    listLocales() {
      return i18n.list()
    },
    registerLocale(locale, messages) {
      const prev = currentLocale()
      if (!i18n.registerLocale(locale, messages)) return
      bus.emit('ui:locales', i18n.list())
      // 挂起的本地记忆在此注册后生效；当前语言的文案或显示名变化同样刷新
      if (prev !== currentLocale() || locale.code === currentLocale()) emitLocale()
    },
    registerMessages(code, messages) {
      i18n.registerMessages(code, messages)
      if (code === currentLocale() || code === resolved.fallbackLocale) emitLocale()
    },
    t(key, params) {
      return runtime.t(key, params)
    },
    getValues() {
      return config.get()
    },
    getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T) {
      return config.getValue(key, fallback as T)
    },
    setValue(key: string, value: ConfigValue) {
      config.set(key, value, 'program')
    },
    setValues(patch: ValueMap) {
      config.setMany(patch, 'program')
    },
    resetConfig() {
      config.reset()
    },
    on<T>(event: string, handler: (payload: T) => void) {
      return bus.on(event, handler)
    },
    off(event: string, handler: (payload: never) => void) {
      bus.off(event, handler)
    },
    toast(text: string, tone?: ToastTone) {
      runtime.toast(text, tone)
    },
    network: {
      entries: () => network.entries(),
      clear: () => network.clear(),
      replay: (id: string, overrides?: import('./types').ReplayOverrides) => network.replay(id, overrides),
      capturing: () => network.capturing(),
      setCapturing: (value: boolean) => network.setCapturing(value)
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide)
  }

  // 内置组件在实例外也可使用，从这里取当前语言的文案
  setActiveI18n((key, params) => runtime.t(key, params), currentLocale)

  return instance
}
