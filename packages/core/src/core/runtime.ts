import type {
  ConfigValue,
  DevtoolsAction,
  DevtoolsInstance,
  DevtoolsOptions,
  DevtoolsTheme,
  DockSide,
  ToastTone,
  ValueMap
} from '../types'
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
  dock: DockSide
  width: number
  minWidth: number
  maxWidth: number
  shortcut: string | false
  storagePrefix: string
}

export interface RuntimeUi {
  getTheme(): DevtoolsTheme
  getDock(): DockSide
  getWidth(): number
  /** 底部停靠时的自定义高度；null 表示按视口自动 */
  getHeight(): number | null
  /** 生效中的快捷键（已合并用户覆盖与 options 默认值） */
  getShortcut(): string | false
  setTheme(theme: DevtoolsTheme): void
  setDock(dock: DockSide): void
  setWidth(width: number): void
  setHeight(height: number | null): void
  /** null 表示恢复 options.shortcut */
  setShortcut(shortcut: string | false | null): void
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
