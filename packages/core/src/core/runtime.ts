import type {
  ConfigValue,
  DevtoolsAvatar,
  DevtoolsAction,
  DevtoolsInstance,
  DevtoolsOptions,
  DevtoolsTheme,
  DevtoolsThemeDefinition,
  DevtoolsThemeMode,
  PanelPosition,
  PanelSize,
  ToastTone,
  ValueMap
} from '../types'
import type { DevtoolsLocaleDefinition, I18nRegistry, MessageParams } from '../i18n'
import type { ConfigStore } from './config-store'
import type { ConsoleCapture } from './console-capture'
import type { Emitter } from './emitter'
import type { NetworkCapture } from './network-capture'
import type { SafeStorage } from './storage'

/** 解析后的配置：默认值已补齐 */
export interface ResolvedOptions extends DevtoolsOptions {
  appName: string
  version: string
  theme: DevtoolsTheme
  themeMode: DevtoolsThemeMode
  size: PanelSize
  avatar: DevtoolsAvatar
  storagePrefix: string
  locale: string
  fallbackLocale: string
}

export type SplitPlugin = 'network' | 'storage'

export interface RuntimeUi {
  getTheme(): DevtoolsTheme
  getThemes(): DevtoolsThemeDefinition[]
  getThemeMode(): DevtoolsThemeMode
  /** 当前显示语言：本地记忆（已注册时）> options.locale > fallbackLocale */
  getLocale(): string
  getLocales(): DevtoolsLocaleDefinition[]
  setLocale(code: string): void
  getSize(): PanelSize
  getMaximized(): boolean
  getAutoTuck(): boolean
  getPanelPos(): PanelPosition | null
  /** 悬浮球与面板品牌标的像素形象 */
  getAvatar(): DevtoolsAvatar
  setAvatar(avatar: DevtoolsAvatar): void
  setTheme(theme: DevtoolsTheme): void
  setThemeMode(mode: DevtoolsThemeMode): void
  setSize(size: PanelSize): void
  setMaximized(maximized: boolean): void
  setAutoTuck(autoTuck: boolean): void
  setPanelPos(pos: PanelPosition | null): void
  /** 侧栏拖拽 / 键盘排序记忆（不含 settings）；null 表示无记忆、按代码配置 */
  getPluginOrder(): string[] | null
  /** 写入排序记忆；传 null 清除记忆回到代码配置顺序 */
  setPluginOrder(order: string[] | null): void
  /** 「恢复默认顺序」：清除排序记忆并广播 reset 标记（供壳层播报） */
  resetPluginOrder(): void
  /** 网络 / 存储列表栏占比（百分比）；未记住时返回 null */
  getSplit(plugin: SplitPlugin): number | null
  setSplit(plugin: SplitPlugin, size: number | null): void
  resetLauncher(): void
  resetAll(): void
  activePlugin(): string
  activate(pluginId: string): void
}

/** 内置与第三方插件共享的运行时，避免插件直接依赖内部实现细节 */
export interface Runtime {
  options: ResolvedOptions
  storage: SafeStorage
  config: ConfigStore
  network: NetworkCapture
  logs: ConsoleCapture
  bus: Emitter
  actions: DevtoolsAction[]
  themes: Map<string, DevtoolsThemeDefinition>
  i18n: I18nRegistry
  /** 按当前语言取文案 */
  t(key: string, params?: MessageParams): string
  ui: RuntimeUi
  app: { name: string; version: string; mode: string }
  getInstance(): DevtoolsInstance
  toast(text: string, tone?: ToastTone): void
  copy(text: string): Promise<boolean>
  open(pluginId?: string): void
  close(): void
}

export function readValue<T extends ConfigValue = ConfigValue>(
  values: ValueMap,
  key: string,
  fallback: T
): T {
  const value = values[key]
  return (value === undefined ? fallback : value) as T
}
