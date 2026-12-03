import type {
  ConfigField,
  ConfigValue,
  DevtoolsAction,
  DevtoolsInstance,
  DevtoolsOptions,
  DevtoolsPlugin,
  DevtoolsTheme,
  DevtoolsThemeDefinition,
  PanelPosition,
  PanelSize,
  ToastTone,
  ValueMap
} from './types'
import { ConsoleCapture } from './core/console-capture'
import { ConfigStore } from './core/config-store'
import { Emitter } from './core/emitter'
import { NetworkCapture } from './core/network-capture'
import type { ResolvedOptions, Runtime } from './core/runtime'
import { SafeStorage, copyText } from './core/storage'
import { createBuiltinPlugins } from './plugins'
import { Shell, type ShellUiState } from './ui/shell'
import { VERSION } from './version'

const DEFAULT_PREFIX = 'rinova-devtools'

interface PersistedUi {
  theme?: DevtoolsTheme
  size?: PanelSize
  panelDimensions?: ShellUiState['panelDimensions']
  collapsed?: boolean
  maximized?: boolean
  railExpanded?: boolean
  collapsedPos?: PanelPosition | null
  panelPos?: PanelPosition | null
  autoTuck?: boolean
  activePlugin?: string
  launcher?: PanelPosition | null
  splitNetwork?: number | null
  splitStorage?: number | null
}

function isSplit(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 100
}

function isBuiltinTheme(value: unknown): value is 'dark' | 'light' | 'auto' {
  return value === 'dark' || value === 'light' || value === 'auto'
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
  const isValidTheme = (value: unknown): value is DevtoolsTheme =>
    isBuiltinTheme(value) || (typeof value === 'string' && themes.has(value))

  const defaultAutoTuck =
    typeof options.launcher === 'object' ? options.launcher.autoTuck !== false : true

  const appName =
    options.appName ??
    (typeof document !== 'undefined' && document.title ? document.title.trim() : 'Application')
  const resolved: ResolvedOptions = {
    ...options,
    appName,
    version: options.version ?? VERSION,
    theme: isValidTheme(options.theme) ? options.theme : 'dark',
    size: isPanelSize(options.size) ? options.size : 'lg',
    storagePrefix: options.storagePrefix ?? DEFAULT_PREFIX
  }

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

  const persistedUi = storage.getJSON<PersistedUi>('ui', {})
  let pendingPersistedTheme =
    typeof persistedUi.theme === 'string' && !isValidTheme(persistedUi.theme)
      ? persistedUi.theme
      : null
  const ui: ShellUiState = {
    theme: isValidTheme(persistedUi.theme) ? persistedUi.theme : resolved.theme,
    size: isPanelSize(persistedUi.size) ? persistedUi.size : resolved.size,
    panelDimensions: isPanelDimensions(persistedUi.panelDimensions) ? persistedUi.panelDimensions : null,
    collapsed: typeof persistedUi.collapsed === 'boolean' ? persistedUi.collapsed : false,
    maximized: typeof persistedUi.maximized === 'boolean' ? persistedUi.maximized : false,
    railExpanded: typeof persistedUi.railExpanded === 'boolean' ? persistedUi.railExpanded : false,
    collapsedPos: isPosition(persistedUi.collapsedPos) ? persistedUi.collapsedPos : null,
    panelPos: isPosition(persistedUi.panelPos) ? persistedUi.panelPos : null,
    autoTuck: typeof persistedUi.autoTuck === 'boolean' ? persistedUi.autoTuck : defaultAutoTuck,
    activePlugin: typeof persistedUi.activePlugin === 'string' ? persistedUi.activePlugin : '',
    launcher: isPosition(persistedUi.launcher) ? persistedUi.launcher : null,
    splitNetwork: isSplit(persistedUi.splitNetwork) ? persistedUi.splitNetwork : null,
    splitStorage: isSplit(persistedUi.splitStorage) ? persistedUi.splitStorage : null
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
      getSize: () => ui.size,
      getCollapsed: () => ui.collapsed,
      getMaximized: () => ui.maximized,
      getRailExpanded: () => ui.railExpanded,
      getAutoTuck: () => ui.autoTuck,
      getPanelPos: () => ui.panelPos,
      setTheme: (theme) => {
        if (!isValidTheme(theme)) return
        pendingPersistedTheme = null
        if (ui.theme === theme) return
        ui.theme = theme
        saveUi({ theme })
        bus.emit('ui:theme', { theme })
      },
      setSize: (size) => {
        if (!isPanelSize(size) || ui.size === size) return
        const prev = ui.size
        ui.size = size
        saveUi({ size })
        bus.emit('ui:size', { size, prev })
      },
      setCollapsed: (collapsed) => {
        if (ui.collapsed === collapsed) return
        ui.collapsed = collapsed
        saveUi({ collapsed })
        bus.emit('ui:collapsed', { collapsed })
      },
      setMaximized: (maximized) => {
        if (ui.maximized === maximized) return
        ui.maximized = maximized
        saveUi({ maximized })
        bus.emit('ui:maximized', { maximized })
      },
      setRailExpanded: (expanded) => {
        if (ui.railExpanded === expanded) return
        ui.railExpanded = expanded
        saveUi({ railExpanded: expanded })
        bus.emit('ui:rail', { expanded })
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
        ui.size = resolved.size
        ui.panelDimensions = null
        ui.collapsed = false
        ui.maximized = false
        ui.railExpanded = false
        ui.collapsedPos = null
        ui.panelPos = null
        ui.autoTuck = defaultAutoTuck
        ui.activePlugin = ''
        ui.launcher = null
        ui.splitNetwork = null
        ui.splitStorage = null
        saveUi({})
        bus.emit('ui:theme', { theme: ui.theme })
        bus.emit('ui:size', { size: ui.size, prev: ui.size })
        bus.emit('ui:collapsed', { collapsed: false })
        bus.emit('ui:maximized', { maximized: false })
        bus.emit('ui:rail', { expanded: false })
        bus.emit('ui:autotuck', { autoTuck: defaultAutoTuck })
        bus.emit('ui:pos', { pos: null })
        bus.emit('ui:reset', undefined)
      },
      activePlugin: () => ui.activePlugin,
      activate: (pluginId) => shell?.open(pluginId)
    },
    getInstance: () => instance,
    toast: (text, tone) => {
      if (shell) shell.addToast(text, tone)
      else console.info(`[rinova-devtools] ${text}`)
    },
    copy: async (text) => {
      const ok = await copyText(text)
      if (shell) shell.addToast(ok ? '已复制到剪贴板' : '复制失败，请手动选择', ok ? 'success' : 'error')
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
      if (!theme.id || isBuiltinTheme(theme.id)) return () => {}
      themes.set(theme.id, theme)
      if (pendingPersistedTheme === theme.id) {
        pendingPersistedTheme = null
        ui.theme = theme.id
      }
      bus.emit('ui:themes', [...themes.values()])
      if (ui.theme === theme.id) bus.emit('ui:theme', { theme: ui.theme })
      return () => {
        themes.delete(theme.id)
        if (ui.theme === theme.id) {
          ui.theme = theme.base
          saveUi({ theme: ui.theme })
          bus.emit('ui:theme', { theme: ui.theme })
        }
        bus.emit('ui:themes', [...themes.values()])
      }
    },
    listThemes() {
      return [...themes.values()]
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
      replay: (id: string) => network.replay(id),
      capturing: () => network.capturing(),
      setCapturing: (value: boolean) => network.setCapturing(value)
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide)
  }

  return instance
}
