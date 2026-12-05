/**
 * @rinova/devtools 公共类型定义。
 *
 * 这一层不依赖任何框架：所有类型都是可 JSON 序列化的描述，
 * 适配器（Vue / React / 原生）只负责把宿主状态翻译成这些描述。
 */

/** 深浅模式：深色 / 浅色 / 跟随系统（与主题正交，里程碑 3 交互设计 §3） */
export type DevtoolsThemeMode = 'dark' | 'light' | 'auto'

/** @deprecated 请使用 DevtoolsThemeMode；旧语义「主题 = 深/浅/跟随系统」已拆成主题 id + 深浅模式 */
export type DevtoolsBuiltinTheme = DevtoolsThemeMode

/** 内置主题 id：5 种，每种含深浅两套色板（里程碑 3 设计规范 §2.2） */
export type DevtoolsBuiltinThemeId = 'default' | 'emerald' | 'violet' | 'amber' | 'slate'

/**
 * 主题 id：内置主题 id 或自定义主题 id。
 * 兼容旧值 'dark' | 'light' | 'auto'——传入选项或 setTheme 时按深浅模式解释。
 */
export type DevtoolsTheme = DevtoolsBuiltinThemeId | DevtoolsThemeMode | (string & {})

/** 面板视图大小档位：小 (300×320) · 默认 (380×420) · 大 (580×520 双栏) */
export type PanelSize = 'sm' | 'md' | 'lg'

/** 悬浮球与面板品牌标的像素形象 */
export type DevtoolsAvatar = 'bot' | 'faye' | 'prince' | 'princess' | 'cat'

/** 面板与悬浮球的出厂默认角，同时约束首次展开、缩小落点、悬浮球初始位置和复位位置 */
export type DefaultCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export interface PanelPosition {
  x: number
  y: number
}

/** @deprecated 停靠切换已移除，面板支持任意位置拖拽并按 PanelSize 三档自适应 */
export type DockSide = 'right' | 'left' | 'bottom' | 'float'

/** @deprecated 已由 PanelSize ('sm' | 'md' | 'lg') 统一驱动视图密度与尺寸 */
export type DevtoolsDensity = 'compact' | 'comfortable'

export interface DevtoolsThemeDefinition {
  /** 唯一主题标识，写入 data-theme 属性 */
  id: string
  /** 设置面板展示名称 */
  label: string
  /** 预览双色圆点 [背景色, 强调色]，建议取深色侧取值 */
  preview?: [string, string]
  /** 深色套增量 token（键名可带或不带 --rdt- 前缀）；未声明 token 回落到 default 深色 */
  dark?: Record<string, string>
  /** 浅色套增量 token；未声明 token 回落到 default 浅色。dark / light 至少声明其一 */
  light?: Record<string, string>
  /**
   * @deprecated 旧格式：单基准 + 单套 tokens。兼容口径：视为只提供 base 一侧的一套，
   * 深浅切到另一侧时按 default 该侧渲染（主题保持选中）。
   */
  base?: 'dark' | 'light'
  /** @deprecated 旧格式，见 base */
  tokens?: Record<string, string>
}

export interface LauncherOptions {
  draggable?: boolean
  /** 空闲 4s 自动向吸附边缘半隐藏，默认 true */
  autoTuck?: boolean
}

export interface FloatRect {
  x: number
  y: number
  width: number
  height: number
}

export type ConfigValue = string | number | boolean | null

export type ValueMap = Record<string, ConfigValue>

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

export interface ToastMessage {
  id: number
  text: string
  tone: ToastTone
}

export interface ConfigOption {
  label: string
  value: string
  description?: string
  /** 用户运行时新增的选项，可删除 */
  custom?: boolean
}

interface ConfigFieldBase {
  /** 唯一键，同时作为持久化与业务读取的键 */
  key: string
  label: string
  /** 分组 id，对应 {@link ConfigGroup.id}；缺省归入“常规” */
  group?: string
  description?: string
  disabled?: boolean
  /**
   * 是否写入 localStorage，默认 true。
   * token / 密钥等敏感值设为 false：只在当前页面内存中保留，刷新后回到默认值。
   */
  persist?: boolean
}

export interface SelectField extends ConfigFieldBase {
  type: 'select'
  options: ConfigOption[]
  /** 允许输入预设之外的值（写入并保留为自定义项） */
  allowCustom?: boolean
  placeholder?: string
  defaultValue?: string
}

export interface TextField extends ConfigFieldBase {
  type: 'text'
  placeholder?: string
  /** 只读且带复制按钮（token / 灰度号等） */
  copyable?: boolean
  mono?: boolean
  defaultValue?: string
}

export interface TextareaField extends ConfigFieldBase {
  type: 'textarea'
  placeholder?: string
  rows?: number
  mono?: boolean
  defaultValue?: string
}

export interface NumberField extends ConfigFieldBase {
  type: 'number'
  min?: number
  max?: number
  step?: number
  defaultValue?: number
}

export interface SwitchField extends ConfigFieldBase {
  type: 'switch'
  defaultValue?: boolean
}

export type ConfigField = SelectField | TextField | TextareaField | NumberField | SwitchField

export interface ConfigGroup {
  id: string
  label: string
  description?: string
}

export type IconName =
  | 'activity'
  | 'alert-circle'
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-up'
  | 'arrow-up-down'
  | 'arrow-up-right'
  | 'box'
  | 'bug'
  | 'calendar'
  | 'check'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-up'
  | 'circle'
  | 'clipboard'
  | 'copy'
  | 'database'
  | 'eraser'
  | 'external-link'
  | 'eye'
  | 'eye-off'
  | 'filter'
  | 'ghost'
  | 'globe'
  | 'key'
  | 'layers'
  | 'list-filter'
  | 'maximize-2'
  | 'minimize-2'
  | 'minus'
  | 'moon'
  | 'palette'
  | 'panel-bottom'
  | 'panel-left'
  | 'panel-right'
  | 'pip'
  | 'play'
  | 'plus'
  | 'radar'
  | 'refresh-cw'
  | 'rotate-ccw'
  | 'search'
  | 'send'
  | 'settings'
  | 'sliders-horizontal'
  | 'sparkles'
  | 'square-terminal'
  | 'sun'
  | 'terminal'
  | 'trash'
  | 'users'
  | 'x'
  | 'zap'

export interface NetworkEntry {
  id: string
  kind: 'fetch' | 'xhr' | 'img' | 'socket'
  method: string
  url: string
  status: number
  statusText: string
  /** 状态码为 2xx / 3xx 时为 true（Fetch、XHR 与 IMG 同口径；Socket 握手成功为 true）；网络错误或其它状态为 false */
  ok: boolean
  pending: boolean
  startAt: number
  duration: number
  requestHeaders: Record<string, string>
  requestBody?: string
  responseHeaders: Record<string, string>
  responseBody?: string
  responseSize: number
  error?: string
}

export type LogLevel = 'log' | 'info' | 'warn' | 'error' | 'debug'

export interface LogEntry {
  id: number
  level: LogLevel
  at: number
  args: string
  count: number
  /** 可选：从首参数 `[Source]` 提取的模块来源名 */
  source?: string
  /** 可选：去掉来源前缀与结构化载荷后的文本摘要 */
  message?: string
  /** 可选：附带的结构化对象 / 数组快照 */
  payload?: unknown
}

export interface DevtoolsActionContext {
  devtools: DevtoolsInstance
  values: ValueMap
  getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T): T
  setValue(key: string, value: ConfigValue): void
  open(pluginId?: string): void
  close(): void
  toast(text: string, tone?: ToastTone): void
  copy(text: string): Promise<boolean>
}

export type ActionTone = 'default' | 'danger'

export interface DevtoolsAction {
  id: string
  label: string
  description?: string
  icon?: IconName
  tone?: ActionTone
  /** 执行前确认文案；true 使用默认文案 */
  confirm?: boolean | string
  run(ctx: DevtoolsActionContext): void | Promise<void>
}

/** 重放覆盖：未提供的字段沿用原请求（交互设计「编辑并重放」） */
export interface ReplayOverrides {
  method?: string
  url?: string
  headers?: Record<string, string>
  body?: string
}

export interface NetworkApi {
  entries(): NetworkEntry[]
  clear(): void
  replay(id: string, overrides?: ReplayOverrides): Promise<NetworkEntry | undefined>
  capturing(): boolean
  setCapturing(value: boolean): void
}

export interface PluginContext {
  id: string
  /** shadow root，可用于挂弹层；普通渲染请用 container */
  root: ShadowRoot
  /** 插件独占的内容容器（面板切换时保留现场） */
  container: HTMLElement
  /** 当前插件内容是否正在显示（已选中、面板已打开且未折叠） */
  isActive(): boolean
  /** 在插件内容从隐藏变为显示时调用，返回取消监听函数 */
  onActivate(fn: () => void): () => void
  /** 向共享 ShadowRoot 注入样式，返回移除函数；插件卸载时自动清理 */
  addStyle(cssText: string): () => void
  app: { name: string; version: string }
  get values(): ValueMap
  getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T): T
  setValue(key: string, value: ConfigValue): void
  /** 监听配置变更，返回取消函数 */
  onChange(handler: (payload: ConfigChangePayload) => void): () => void
  /** 监听任意 devtools 事件，返回取消函数 */
  on<T = unknown>(event: string, handler: (payload: T) => void): () => void
  emit(event: string, payload?: unknown): void
  /** 命名空间为本插件 id 的持久化存储 */
  storage: {
    get<T>(key: string, fallback: T): T
    set(key: string, value: unknown): void
    remove(key: string): void
  }
  network: NetworkApi
  toast(text: string, tone?: ToastTone): void
  copy(text: string): Promise<boolean>
  /** 按当前语言取文案（查找链同实例 t）；语言切换时派发 `ui:locale`，可用 on 订阅后刷新自身文字 */
  t(key: string, params?: MessageParams): string
  /** 当前显示语言 */
  getLocale(): string
  /** 在插件被移除 / devtools 销毁时执行 */
  onDispose(fn: () => void): void
  devtools: DevtoolsInstance
}

export interface DevtoolsPlugin {
  id: string
  title: string
  icon?: IconName
  /** 侧栏排序，数字小的在前 */
  order?: number
  /** 面板标题下方的说明文案 */
  subtitle?: string | (() => string)
  enabled?: boolean | (() => boolean)
  /** 侧栏角标，返回 null 表示不显示 */
  badge?: () => number | string | null
  /**
   * 渲染入口。注册时创建容器并渲染，之后切换标签不复建。
   * 需要清理的资源请用 ctx.onDispose 注册。
   */
  render(container: HTMLElement, ctx: PluginContext): void
  /** 插件自身的内部状态变更时调用，驱动角标刷新 */
  refresh?(): void
}

export interface ConfigChangePayload {
  values: ValueMap
  changed: string
  source: 'user' | 'program' | 'reset'
}

export interface NetworkCaptureOptions {
  maxEntries?: number
  /** 是否捕获响应体，默认 true，单条上限 200KB */
  responseBody?: boolean
  /** 额外跳过的 URL 片段 */
  ignore?: string[]
}

import type { DevtoolsLocaleDefinition, DevtoolsMessages, MessageParams } from './i18n'

export type { DevtoolsLocaleDefinition, DevtoolsMessages, MessageParams }

export interface DevtoolsOptions {
  /** 面板标题与应用名，默认取 document.title */
  appName?: string
  version?: string
  /** false 时完全不挂载（生产环境常用） */
  enabled?: boolean | (() => boolean)
  /**
   * 主题 id：内置 'default' | 'emerald' | 'violet' | 'amber' | 'slate' 或自定义主题 id，出厂 'default'。
   * 兼容旧值 'dark' | 'light' | 'auto'：映射为 default 主题 + 对应深浅模式。
   */
  theme?: DevtoolsTheme
  /** 深浅模式：深 / 浅 / 跟随系统，出厂 'auto'；与 theme 正交 */
  themeMode?: DevtoolsThemeMode
  /** 自定义主题列表，也可在运行时通过 registerTheme 动态添加 */
  themes?: DevtoolsThemeDefinition[]
  /** 默认语言，出厂 'zh-CN'；用户在设置里选过语言后以本地记忆为准。按完整标签精确匹配 */
  locale?: string
  /** 回退语言，当前语言缺键时使用，出厂 'en-US' */
  fallbackLocale?: string
  /** 新增语言（code + 显示名），也可在运行时通过 registerLocale 添加 */
  locales?: DevtoolsLocaleDefinition[]
  /** 按语言、按键提供文案：键在内置清单内即覆盖，不在即新增；空字符串视为未提供 */
  messages?: Record<string, DevtoolsMessages>
  /** 面板视图大小档位：'sm'（小）| 'md'（中）| 'lg'（大），出厂默认 'lg' */
  size?: PanelSize
  /**
   * 面板与悬浮球的出厂默认角，默认 `'bottom-left'`。
   * 同一取值同时约束：无拖拽记忆时的首次展开停靠、悬浮球初始位置、缩小落点和「复位位置」。
   * 用户拖拽后的本地记忆优先，直到复位。
   */
  defaultCorner?: DefaultCorner
  /** @deprecated 已移除视图停靠切换，请使用 size 控制视图档位，面板支持直接拖拽 */
  dock?: DockSide
  /** @deprecated 请使用 size: 'sm' | 'md' | 'lg' */
  density?: DevtoolsDensity
  /** @deprecated 请使用 size: 'sm' | 'md' | 'lg' */
  width?: number
  /** @deprecated 请使用 size: 'sm' | 'md' | 'lg' */
  minWidth?: number
  /** @deprecated 请使用 size: 'sm' | 'md' | 'lg' */
  maxWidth?: number
  /** 悬浮球；false 表示不显示（只保留程序调用） */
  launcher?: boolean | LauncherOptions
  /** 悬浮球与面板品牌标的出厂像素形象，默认 'bot'；用户在设置里改过后以本地记忆为准 */
  avatar?: DevtoolsAvatar
  /**
   * 严格 CSP 环境下的 style nonce：`style-src 'nonce-...'`。
   * 传入函数时每次挂载重新求值（适配服务端注入的随机 nonce）。
   */
  styleNonce?: string | (() => string)
  /** localStorage 前缀，默认 rinova-devtools */
  storagePrefix?: string
  config?: ConfigField[]
  groups?: ConfigGroup[]
  /** 初始值，优先级低于用户本地保存值 */
  values?: ValueMap
  actions?: DevtoolsAction[]
  plugins?: DevtoolsPlugin[]
  /**
   * 全部插件的扁平 id 序列，书写顺序即侧栏顺序（内置与业务插件混排）。
   * 只决定顺序不决定出现与否：builtinPlugins 仍是内置白名单，序列里未注册的 id 不占位不报错。
   * 未列入的已注册插件按 order + title 追加在后；'settings' 写入不生效、始终吸底。
   * 用户在侧栏拖拽 / 键盘排序出的本地记忆优先于此配置。
   */
  pluginOrder?: string[]
  /** 内置面板白名单，false 表示全部不装 */
  builtinPlugins?: BuiltinPluginId[] | false
  captureNetwork?: boolean
  captureConsole?: boolean
  network?: NetworkCaptureOptions
  maxLogEntries?: number
  /** 挂到 window.__RINOVA_DEVTOOLS__，便于控制台调试 */
  exposeGlobal?: boolean | string
  onConfigChange?(payload: ConfigChangePayload): void
  onOpen?(): void
  onClose?(): void
}

export type BuiltinPluginId =
  | 'config'
  | 'network'
  | 'storage'
  | 'console'
  | 'actions'
  | 'settings'

export interface DevtoolsInstance {
  readonly version: string
  readonly appName: string
  readonly mounted: boolean
  mount(): DevtoolsInstance
  destroy(): void
  open(pluginId?: string): void
  close(): void
  toggle(): void
  isOpen(): boolean
  registerPlugin(plugin: DevtoolsPlugin): () => void
  removePlugin(id: string): void
  listPlugins(): DevtoolsPlugin[]
  registerAction(action: DevtoolsAction): () => void
  registerConfigField(field: ConfigField): () => void
  registerTheme(theme: DevtoolsThemeDefinition): () => void
  listThemes(): DevtoolsThemeDefinition[]
  /** 切换语言并写入本地记忆；未注册的语言代码被忽略 */
  setLocale(code: string): void
  /** 当前显示语言 */
  getLocale(): string
  /** 可选语言列表（内置 + 已注册） */
  listLocales(): DevtoolsLocaleDefinition[]
  /** 运行时新增语言或改显示名，可同时提供文案 */
  registerLocale(locale: DevtoolsLocaleDefinition, messages?: DevtoolsMessages): void
  /** 运行时为某语言覆盖或新增键，同一键后注册者生效 */
  registerMessages(code: string, messages: DevtoolsMessages): void
  /** 按查找链取文案，`{name}` 按 params 替换 */
  t(key: string, params?: MessageParams): string
  getValues(): ValueMap
  getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T): T
  setValue(key: string, value: ConfigValue): void
  setValues(patch: ValueMap): void
  resetConfig(): void
  on<T = unknown>(event: string, handler: (payload: T) => void): () => void
  off(event: string, handler: (payload: never) => void): void
  toast(text: string, tone?: ToastTone): void
  network: NetworkApi
}
