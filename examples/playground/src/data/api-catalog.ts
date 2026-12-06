import type { FrameworkTab } from '../state'

export type ApiGroupId = 'core' | 'extend' | 'adapters'

export interface ApiGuideStep {
  title: string
  titleEn: string
  desc: string
  descEn: string
  presetIndex?: number
}

export interface ApiMemberRow {
  name: string
  signature: string
  defaultOrReturn?: string
  desc: string
  descEn: string
}

export interface ApiCodePreset {
  id: string
  label: string
  labelEn: string
  code: Record<FrameworkTab, string>
  filenames?: Partial<Record<FrameworkTab, string>>
  highlightLines?: Partial<Record<FrameworkTab, number[]>>
}

export interface ApiDocMeta {
  id: string
  group: ApiGroupId
  name: string
  zhName: string
  pkg: string
  summary: string
  summaryEn: string
  steps: ApiGuideStep[]
  members: ApiMemberRow[]
  notes: string
  notesEn: string
  chips: string[]
  chipsEn: string[]
  presets: ApiCodePreset[]
}

export const API_GROUPS: ReadonlyArray<{
  id: ApiGroupId
  labelZh: string
  labelEn: string
  count: number
}> = [
  { id: 'core', labelZh: '内核', labelEn: 'Core', count: 4 },
  { id: 'extend', labelZh: '扩展', labelEn: 'Extend', count: 3 },
  { id: 'adapters', labelZh: '适配与底层', labelEn: 'Adapters', count: 3 }
]

export const API_CATALOG: readonly ApiDocMeta[] = [
  {
    id: 'create-devtools',
    group: 'core',
    name: 'createDevtools',
    zhName: '创建实例与配置项',
    pkg: '@rinova/devtools',
    summary:
      '所有接入方式的统一入口函数 createDevtools(options?)。在 Node/SSR 环境调用只构造纯 JS 实例，不触碰 DOM，直到显式调用 mount() 才挂入页面并启用网络/日志采集。',
    summaryEn:
      'Unified entry createDevtools(options?). Safe to call in SSR/Node (touches zero DOM until mount()); configures lifecycle, theme, locale, plugins, and capture rules.',
    steps: [
      {
        title: '创建全局单例并显式挂载',
        titleEn: 'Create a single instance and mount it',
        desc: '原生端调用 createDevtools(options).mount()；Vue / React 分别通过 createVueDevtools(options) 与 createReactDevtools(options) 自动托管挂载。',
        descEn: 'Call createDevtools(options).mount() in native apps, or let createVueDevtools / createReactDevtools handle mounting.',
        presetIndex: 0
      },
      {
        title: '配置同域隔离前缀 storagePrefix 与默认值',
        titleEn: 'Set storagePrefix and initial UI defaults',
        desc: '同一域名部署多个应用时务必更改 storagePrefix（默认 rinova-devtools），防止配置与界面记忆互相覆盖。',
        descEn: 'Always set a project-specific storagePrefix when multiple apps share an origin to prevent config collisions.',
        presetIndex: 0
      },
      {
        title: '生产包零残留与严格 CSP 安全配置',
        titleEn: 'Guarantee zero production bundle & strict CSP compliance',
        desc: '结合条件动态 import() 让构建器彻底剔除 DevTools 代码；若站点开启 style-src nonce，传入 styleNonce 函数即可动态注入。',
        descEn: 'Use conditional dynamic import() for zero production residue and pass styleNonce for strict style-src CSP policies.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'createDevtools(options?)',
        signature: '(options?: DevtoolsOptions) => DevtoolsInstance',
        defaultOrReturn: 'DevtoolsInstance',
        desc: '创建 DevTools 实例。整页仅应创建一个实例共享；多实例会重复补丁全局网络与 console。',
        descEn: 'Creates a DevtoolsInstance. Keep a single instance per page to avoid double-patching fetch/console.'
      },
      {
        name: 'appName / version',
        signature: 'string',
        defaultOrReturn: 'document.title / VERSION',
        desc: '面板标题栏显示的应用名称与版本号。',
        descEn: 'Application name and version displayed in the panel titlebar and Settings about block.'
      },
      {
        name: 'enabled',
        signature: 'boolean | (() => boolean)',
        defaultOrReturn: 'true',
        desc: '设为 false 时 mount() 直接返回，不插入 DOM 也不补丁全局函数；传函数可在每次 mount/open 时动态求值。',
        descEn: 'When false, mount() is a no-op with zero DOM or global patches; supports dynamic predicate functions.'
      },
      {
        name: 'theme / themeMode / themes',
        signature: "DevtoolsTheme · 'dark'|'light'|'auto' · DevtoolsThemeDefinition[]",
        defaultOrReturn: "'default' · 'auto'",
        desc: '内置 5 主题（default/emerald/violet/amber/slate）与深浅模式正交；themes 可注册自定义双色主题。',
        descEn: 'Orthogonal theme ID (5 built-ins + custom themes) and Dark/Light/Auto mode.'
      },
      {
        name: 'locale / fallbackLocale / locales / messages',
        signature: 'string · string · DevtoolsLocaleDefinition[] · Record<string, DevtoolsMessages>',
        defaultOrReturn: "'zh-CN' · 'en-US'",
        desc: '默认语言与回退语言，支持注册新语言包或按单个内置键覆盖文案。',
        descEn: 'Default/fallback locale codes, custom locale definitions, and per-key message overrides.'
      },
      {
        name: 'size / defaultCorner / launcher / avatar',
        signature: "'sm'|'md'|'lg' · DefaultCorner · boolean|LauncherOptions · DevtoolsAvatar",
        defaultOrReturn: "'lg' · 'bottom-left' · true · 'bot'",
        desc: '默认视图档位、停靠角（含悬浮球与复位落点）、悬浮球交互与 5 位像素角色（bot 默认）。',
        descEn: 'Initial panel size, default corner anchor, launcher autoTuck/draggable options, and pixel mascot.'
      },
      {
        name: 'styleNonce / storagePrefix / exposeGlobal',
        signature: 'string | (() => string) · string · boolean | string',
        defaultOrReturn: "'rinova-devtools'",
        desc: '严格 CSP style-src nonce、localStorage 命名空间前缀与挂载到 window.__RINOVA_DEVTOOLS__ 便于控制台调试。',
        descEn: 'Strict CSP styleNonce getter, localStorage namespace prefix, and optional window global exposure.'
      },
      {
        name: 'config / groups / values / actions / plugins',
        signature: 'ConfigField[] · ConfigGroup[] · ValueMap · DevtoolsAction[] · DevtoolsPlugin[]',
        desc: '配置字段与分组、初始值、快捷动作和自定义业务插件列表。',
        descEn: 'Config schema, groups, initial values, quick actions, and custom plugins.'
      },
      {
        name: 'builtinPlugins / pluginOrder',
        signature: 'BuiltinPluginId[] | false · string[]',
        desc: '内置面板白名单（false 全关）以及内置与自定义插件的扁平混排顺序。',
        descEn: 'Whitelist of built-in panels (or false) and flat ordering sequence across built-in and custom plugins.'
      },
      {
        name: 'captureNetwork / captureConsole / network / maxLogEntries',
        signature: 'boolean · boolean · NetworkCaptureOptions · number',
        defaultOrReturn: 'true · true · max 200/300',
        desc: '控制网络/日志采集开关、缓冲上限（默认 200/300）、响应体采集及 ignore 忽略列表。',
        descEn: 'Network & console capture toggles, ring buffer limits (200/300), response body toggle, and URL ignore patterns.'
      },
      {
        name: 'onConfigChange / onOpen / onClose',
        signature: '(payload: ConfigChangePayload) => void · () => void',
        desc: '实例化阶段直接注册的配置变更与面板开合快捷回调。',
        descEn: 'Convenience lifecycle callbacks wired directly in options.'
      }
    ],
    notes:
      '外观与尺寸提示：推荐通过 size ("sm" | "md" | "lg") 控制默认视图档位并支持拖拽调整尺寸；主题请正交传入 theme（内置或自定义主题 id）与 themeMode ("dark" | "light" | "auto")。',
    notesEn:
      'Use size ("sm" | "md" | "lg") with drag-to-resize for panel geometry, and pair theme (theme ID) with themeMode ("dark" | "light" | "auto").',
    chips: ['SSR 安全构建', 'storagePrefix 同域隔离', 'styleNonce 严格 CSP', '单实例共享'],
    chipsEn: ['SSR-safe factory', 'storagePrefix isolation', 'styleNonce strict CSP', 'Single-instance'],
    presets: [
      {
        id: 'full-options',
        label: '完整推荐初始化与挂载',
        labelEn: 'Full Recommended Setup & Mount',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 17], vue: [5, 17], react: [3, 18] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

export const devtools = createDevtools({
  appName: 'Order Console',
  enabled: import.meta.env.DEV,
  storagePrefix: 'order-console-dt',
  theme: 'default',
  themeMode: 'auto',
  avatar: 'bot',
  size: 'md',
  defaultCorner: 'bottom-left',
  captureNetwork: true,
  captureConsole: true,
  network: { maxEntries: 200, ignore: ['/healthz'] },
  exposeGlobal: true
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

const app = createApp(App)
app.use(createVueDevtools({
  appName: 'Order Console',
  enabled: import.meta.env.DEV,
  storagePrefix: 'order-console-dt',
  theme: 'default',
  themeMode: 'auto',
  avatar: 'bot',
  size: 'md',
  defaultCorner: 'bottom-left',
  captureNetwork: true,
  captureConsole: true
}))
app.mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  appName: 'Order Console',
  enabled: import.meta.env.DEV,
  storagePrefix: 'order-console-dt',
  theme: 'default',
  themeMode: 'auto',
  avatar: 'bot',
  size: 'md',
  defaultCorner: 'bottom-left',
  captureNetwork: true,
  captureConsole: true
})

export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'prod-csp',
        label: '生产零残留动态导入与 CSP nonce',
        labelEn: 'Zero-Residue Prod Import & CSP Nonce',
        filenames: { native: 'src/main.ts', vue: 'src/main.ts', react: 'src/main.tsx' },
        highlightLines: { native: [1, 7], vue: [3, 9], react: [4, 12] },
        code: {
          native: `if (import.meta.env.DEV) {
  const { createDevtools } = await import('@rinova/devtools')
  createDevtools({
    appName: 'Order Console',
    styleNonce: () => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? ''
  }).mount()
}`,
          vue: `import { createApp } from 'vue'
import App from './App.vue'

const app = createApp(App)
if (import.meta.env.DEV) {
  const { createVueDevtools } = await import('@rinova/devtools-vue')
  app.use(createVueDevtools({
    appName: 'Order Console',
    styleNonce: () => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? ''
  }))
}
app.mount('#app')`,
          react: `import { createRoot } from 'react-dom/client'
import { MainView } from './MainView'

const root = createRoot(document.getElementById('root')!)
if (import.meta.env.DEV) {
  const { RinovaDevtools } = await import('@rinova/devtools-react')
  root.render(
    <RinovaDevtools
      appName="Order Console"
      styleNonce={() => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? ''}
    >
      <MainView />
    </RinovaDevtools>
  )
} else {
  root.render(<MainView />)
}`
        }
      }
    ]
  },
  {
    id: 'instance-methods',
    group: 'core',
    name: 'DevtoolsInstance',
    zhName: '实例控制与生命周期',
    pkg: '@rinova/devtools',
    summary:
      '控制面板挂载、销毁、编程式开关与全局 Toast 提示。即使将 launcher 设为 false 隐藏悬浮球，仍可通过这些方法在业务按钮或调试入口里精确呼出指定面板。',
    summaryEn:
      'Controls mounting, teardown, programmatic panel open/close/toggle, and toast notifications—useful even when launcher: false hides the floating mascot.',
    steps: [
      {
        title: '无悬浮球时通过 open / close / toggle 控制面板',
        titleEn: 'Control panels programmatically with launcher: false',
        desc: '将 launcher 设为 false 后页面无悬浮球；在任意业务按钮调用 open("network") 或 toggle() 即可弹出调试台（未挂载时会自动先 mount()）。',
        descEn: 'Set launcher: false to hide the floating mascot and call open("network") or toggle() from any button (auto-mounts if needed).',
        presetIndex: 0
      },
      {
        title: '用 toast() 给测试或联调人员实时反馈',
        titleEn: 'Show feedback with toast(text, tone?)',
        desc: '无论面板当前是展开还是收起，devtools.toast() 都会安全展示在页面浮层宿主内，并支持 success / error / info / warning。',
        descEn: 'devtools.toast() works whether the panel is open or closed and supports success, error, info, and warning tones.',
        presetIndex: 0
      },
      {
        title: '按条件延迟挂载并在微前端/测试卸载时 destroy()',
        titleEn: 'Delay mounting or tear down cleanly via destroy()',
        desc: '结合 autoMount: false 或 enabled: () => isAdmin 延迟挂载；宿主卸载时调用 destroy() 还原全局补丁并清理全部插件。',
        descEn: 'Use autoMount: false or enabled: () => isAdmin to defer mounting, and destroy() on teardown to restore global patches.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'version / appName / mounted',
        signature: 'readonly string · readonly string · readonly boolean',
        desc: '只读属性：当前 SDK 版本号、应用名以及是否已调用 mount() 挂载到 DOM。',
        descEn: 'Read-only properties exposing package version, resolved appName, and mount state.'
      },
      {
        name: 'mount()',
        signature: '() => DevtoolsInstance',
        defaultOrReturn: 'this',
        desc: '插入 Shadow DOM 宿主并激活网络/日志采集与键盘导航；在 SSR 或 enabled() 返回 false 时安全跳过。',
        descEn: 'Mounts Shadow DOM host and starts capture patches; safe no-op in SSR or when enabled is false.'
      },
      {
        name: 'destroy()',
        signature: '() => void',
        desc: '卸载宿主 DOM、恢复原始 fetch/XHR/WS/console 补丁并触发全部插件 onDispose()。',
        descEn: 'Tears down DOM host, restores global patches, and invokes all plugin onDispose() hooks.'
      },
      {
        name: 'open(pluginId?)',
        signature: '(pluginId?: string) => void',
        desc: '打开面板（若尚未 mount 会自动先尝试 mount()）；传入插件 id 时同步切换至对应页签。',
        descEn: 'Opens the panel (auto-mounts if not mounted yet and enabled) and switches to pluginId if provided.'
      },
      {
        name: 'close() / toggle() / isOpen()',
        signature: '() => void · () => void · () => boolean',
        desc: '关闭面板、切换开合状态（未挂载时 toggle() 会自动 mount() 并打开）以及同步查询展开态。',
        descEn: 'Closes, toggles (auto-mounts and opens if unmounted), or synchronously checks open state.'
      },
      {
        name: 'toast(text, tone?)',
        signature: "(text: string, tone?: 'success'|'error'|'info'|'warning') => void",
        defaultOrReturn: "tone = 'info'",
        desc: '弹出轻量提示；面板未打开时同样可在页面浮层宿主安全显示。',
        descEn: 'Shows a toast notification inside the DevTools overlay layer.'
      }
    ],
    notes:
      '注意：destroy() 只应在宿主应用卸载时调用；单页应用路由切换不需要反复销毁和重建实例。若 enabled 设为函数，每次 mount() / open() 都会重新求值。',
    notesEn:
      'Only call destroy() when the host app unmounts—not across SPA route transitions. When enabled is a function, it re-evaluates on mount() and open().',
    chips: ['open/toggle 自动 mount', '无悬浮球纯编程控', 'enabled 动态函数判定', 'destroy() 完整还原补丁'],
    chipsEn: ['Auto-mounts on open/toggle', 'Headless launcher: false', 'Dynamic enabled()', 'Clean patch restore'],
    presets: [
      {
        id: 'lifecycle',
        label: '无悬浮球编程控面板',
        labelEn: 'Programmatic Control (No Launcher)',
        filenames: { native: 'src/debug-bar.ts', vue: 'src/DebugBar.vue', react: 'src/DebugBar.tsx' },
        highlightLines: { native: [3, 10], vue: [3, 8], react: [3, 9] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

const devtools = createDevtools({ launcher: false }).mount()

document.getElementById('debug-btn')?.addEventListener('click', () => {
  if (devtools.isOpen()) devtools.close()
  else devtools.open('network')
})

devtools.toast('调试面板已就绪', 'success')`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { isOpen, open, close, toggle, devtools } = useDevtools()
</script>

<template>
  <button @click="toggle()">{{ isOpen ? '关闭' : '打开' }}</button>
  <button @click="open('network')">网络诊断</button>
  <button @click="devtools.toast('测试提示', 'info')">Toast</button>
</template>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

export function DebugBar() {
  const { isOpen, open, close, toggle, devtools } = useDevtools()
  return (
    <>
      <button onClick={toggle}>{isOpen ? '关闭' : '打开'}</button>
      <button onClick={() => open('network')}>网络诊断</button>
      <button onClick={() => devtools.toast('测试提示', 'info')}>Toast</button>
    </>
  )
}`
        }
      },
      {
        id: 'defer-destroy',
        label: '延迟挂载、动态鉴权与销毁',
        labelEn: 'Deferred Mount, Auth Gate & Destroy',
        filenames: { native: 'src/micro-app.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [4, 12], vue: [4, 9], react: [3, 10] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

let isAdmin = false
const devtools = createDevtools({ enabled: () => isAdmin })

// 登录后拿到管理员权限再挂载：
export function onLoginSuccess(role: string) {
  isAdmin = role === 'admin'
  devtools.mount()
}
// 微前端子应用卸载时彻底还原补丁：
export function unmountApp() { devtools.destroy() }`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

const plugin = createVueDevtools({ autoMount: false, appName: 'MicroApp' })
createApp(App).use(plugin).mount('#app')

// 在完成用户鉴权后再挂载：
plugin.devtools.mount()`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { devtools, Provider } = createReactDevtools({ autoMount: false, appName: 'MicroApp' })

export function App({ ready }: { ready: boolean }) {
  // 通过 autoMount prop 或手动 devtools.mount() 控制挂载时机
  return <Provider autoMount={ready}><MainView /></Provider>
}`
        }
      }
    ]
  },
  {
    id: 'config-state',
    group: 'core',
    name: 'Config & State',
    zhName: '配置读取与持久化',
    pkg: '@rinova/devtools',
    summary:
      '在请求拦截器、路由守卫或业务组件中实时读取与写入调试配置，支持动态注册/注销单个字段以及一键重置本地记忆。',
    summaryEn:
      'Read, update, reset, and dynamically register runtime configuration fields across interceptors, stores, and components.',
    steps: [
      {
        title: '在请求拦截器或工具函数中按 key 读取值',
        titleEn: 'Read values in interceptors via getValue<T>(key, fallback)',
        desc: '取值遵循「localStorage 本地记忆 > options.values / defaultValue > 类型零值」；即使 enabled: false 也能安全返回默认值。',
        descEn: 'Follows localStorage > options.values/defaultValue > zero value; stays safe even when enabled is false.',
        presetIndex: 0
      },
      {
        title: '用 setValue / setValues / resetConfig 编程写回配置',
        titleEn: 'Write or batch-update values programmatically',
        desc: 'setValues(patch) 可一次合并写入多键，减少持久化和事件派发次数；resetConfig() 会清除本地覆盖并派发 source="reset"。',
        descEn: 'setValues(patch) batches writes in a single pass; resetConfig() restores code defaults with source="reset".',
        presetIndex: 0
      },
      {
        title: '监听 config:change 并按需追加动态字段',
        titleEn: 'Subscribe to config:change & register dynamic fields',
        desc: '每次写入都会先落盘再同步派发 config:change；动态注册的字段会自动恢复该 key 此前保存的本地历史值。',
        descEn: 'Persists before synchronously emitting config:change; registerConfigField() restores any previously saved value.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'defineConfig(fields)',
        signature: '(fields: ConfigField[]) => ConfigField[]',
        desc: '纯类型推断辅助函数，运行时原样返回，用于获得 select / text / textarea / number / switch 的精确字段补全。',
        descEn: 'Identity helper providing full discriminated-union autocomplete for ConfigField definitions.'
      },
      {
        name: 'getValues()',
        signature: '() => ValueMap',
        desc: '返回当前全部配置键的值快照（合并 localStorage、代码默认值与类型零值）。',
        descEn: 'Returns a snapshot map of all current config values.'
      },
      {
        name: 'getValue<T>(key, fallback?)',
        signature: '<T extends ConfigValue = ConfigValue>(key: string, fallback?: T) => T',
        desc: '按 key 读取单项配置；即使 enabled: false 未挂载时也可安全读取默认值或本地记忆。',
        descEn: 'Reads a single config value by key; remains safe even when enabled is false.'
      },
      {
        name: 'setValue(key, value)',
        signature: '(key: string, value: ConfigValue) => void',
        desc: '写入单个配置，source 记为 "program"；先完成持久化再同步派发 config:change。',
        descEn: 'Updates one field (source="program"), persists before synchronously emitting config:change.'
      },
      {
        name: 'setValues(patch)',
        signature: '(patch: ValueMap) => void',
        desc: '批量合并写入多个配置键，减少多次持久化与渲染开销。',
        descEn: 'Batch-updates multiple keys in one pass.'
      },
      {
        name: 'resetConfig()',
        signature: '() => void',
        desc: '清空持久化配置并恢复为 options.values / defaultValue，派发 source="reset" 的 config:change。',
        descEn: 'Clears persisted overrides back to code defaults and emits config:change with source="reset".'
      },
      {
        name: 'registerConfigField(field)',
        signature: '(field: ConfigField) => () => void',
        desc: '运行时动态追加配置字段，返回注销函数；会优先恢复该 key 曾经保存的本地历史值。',
        descEn: 'Dynamically registers a config field after mount and returns an unregister disposer.'
      }
    ],
    notes:
      '持久化健壮性：persist: false 的字段不会写入 <prefix>:values；即使本地存储中曾有残留键，启动时也会被主动清理，确保敏感字段仅存活于当前页面内存。',
    notesEn:
      'Fields with persist: false never write to <prefix>:values and are actively scrubbed on startup if stale keys exist.',
    chips: ['enabled=false 仍可读值', '先落盘再同步派发事件', 'persist: false 不落盘', '动态字段自动恢复历史'],
    chipsEn: ['Works when enabled=false', 'Persist-before-emit', 'persist: false safe', 'Dynamic field registration'],
    presets: [
      {
        id: 'interceptor',
        label: '拦截器读取与批量写入',
        labelEn: 'Interceptor Read & Batch Update',
        filenames: { native: 'src/http-client.ts', vue: 'src/ConfigBar.vue', react: 'src/ConfigBar.tsx' },
        highlightLines: { native: [3, 10], vue: [4, 9], react: [4, 10] },
        code: {
          native: `import { devtools } from './devtools'

const baseUrl = devtools.getValue<string>('gateway', 'dev')
const timeout = devtools.getValue<number>('timeoutMs', 3000)

// 批量切换预设组合
devtools.setValues({ gateway: 'gray', mockEnabled: true, timeoutMs: 5000 })

// 恢复代码默认值
// devtools.resetConfig()`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { values, setValue, devtools } = useDevtools()
const applyGray = () => devtools.setValues({ gateway: 'gray', mockEnabled: true })
</script>

<template>
  <button @click="applyGray">切灰度 ({{ values.gateway }})</button>
  <button @click="setValue('mockEnabled', !values.mockEnabled)">切换 Mock</button>
</template>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

export function ConfigBar() {
  const { values, setValue, devtools } = useDevtools()
  return (
    <>
      <button onClick={() => devtools.setValues({ gateway: 'gray', mockEnabled: true })}>
        切灰度 ({String(values.gateway)})
      </button>
      <button onClick={() => setValue('mockEnabled', !values.mockEnabled)}>切换 Mock</button>
    </>
  )
}`
        }
      },
      {
        id: 'watch-dynamic',
        label: '变更监听与动态字段注册',
        labelEn: 'Watch Changes & Dynamic Field',
        filenames: { native: 'src/bridge.ts', vue: 'src/OrdersDebug.vue', react: 'src/OrdersDebug.tsx' },
        highlightLines: { native: [3, 12], vue: [4, 12], react: [4, 12] },
        code: {
          native: `import { devtools } from './devtools'

const offChange = devtools.on('config:change', ({ values, changed, source }) => {
  console.log(\`[\${source}] \${changed} =>\`, values[changed])
})

const removeField = devtools.registerConfigField({
  key: 'traceSql',
  label: '打印 SQL 耗时',
  type: 'switch',
  defaultValue: false
})`,
          vue: `<script setup lang="ts">
import { watch, onBeforeUnmount } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'

const { values, devtools } = useDevtools()
watch(() => values.value.gateway, (next) => console.log('切换网关:', next))

const stopField = devtools.registerConfigField({
  key: 'traceSql',
  label: '打印 SQL 耗时',
  type: 'switch'
})
onBeforeUnmount(() => stopField())
</script>`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function OrdersDebug() {
  const { values, devtools } = useDevtools()
  useEffect(() => {
    console.log('当前网关:', values.gateway)
  }, [values.gateway])

  useEffect(() => devtools.registerConfigField({
    key: 'traceSql',
    label: '打印 SQL 耗时',
    type: 'switch'
  }), [devtools])

  return null
}`
        }
      }
    ]
  },
  {
    id: 'network-api',
    group: 'core',
    name: 'Network & Utils',
    zhName: '网络控制与格式化工具',
    pkg: '@rinova/devtools',
    summary:
      '通过 devtools.network 在代码中检视已捕获的请求记录、清空缓冲、暂停/恢复采集或按自定义覆盖参数重放请求，并导出格式化与 cURL 转换纯函数。',
    summaryEn:
      'Programmatic network inspection, capture pause/resume, buffer clearing, and request replay via devtools.network, plus pure formatting & toCurl helpers.',
    steps: [
      {
        title: '读取 entries() 并导出失败请求的 cURL 命令',
        titleEn: 'Inspect entries() and export cURL via toCurl()',
        desc: 'entries() 按时间升序返回内存中的 NetworkEntry 数组；配合 toCurl(entry) 可将失败请求一键转为终端可复现命令。',
        descEn: 'entries() returns chronological NetworkEntry records; convert failures to reproducible shell commands with toCurl(entry).',
        presetIndex: 0
      },
      {
        title: '用 replay(id, overrides?) 带覆盖参数重放请求',
        titleEn: 'Replay requests with optional overrides',
        desc: '可仅覆盖 method、url、headers 或 body 中的某几项，未传入字段自动沿用原请求，返回新生成的 NetworkEntry。',
        descEn: 'Override only method, url, headers, or body (omitted fields stay intact); resolves with the newly recorded entry.',
        presetIndex: 0
      },
      {
        title: '按需暂停采集或复用包内格式化纯函数',
        titleEn: 'Pause capture or reuse built-in formatters',
        desc: '压测/大批量轮询期间可调 setCapturing(false) 暂停记录（不阻塞请求）；formatBytes / formatDuration / prettyJSON 可直接在插件内复用。',
        descEn: 'Call setCapturing(false) during noisy polling; reuse formatBytes, formatDuration, and prettyJSON directly.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'devtools.network.entries()',
        signature: '() => NetworkEntry[]',
        desc: '返回当前内存环形缓冲中的所有网络记录（按时间升序）。',
        descEn: 'Returns all captured NetworkEntry items currently in the ring buffer.'
      },
      {
        name: 'devtools.network.clear()',
        signature: '() => void',
        desc: '清空当前已捕获的网络记录列表。',
        descEn: 'Clears all captured network entries.'
      },
      {
        name: 'devtools.network.replay(id, overrides?)',
        signature: '(id: string, overrides?: ReplayOverrides) => Promise<NetworkEntry | undefined>',
        desc: '按原始请求或覆盖 { method, url, headers, body } 重新发起一次 fetch 请求并返回新条目。',
        descEn: 'Replays an existing entry with optional method/url/headers/body overrides via fetch.'
      },
      {
        name: 'capturing() / setCapturing(val)',
        signature: '() => boolean · (value: boolean) => void',
        desc: '查询或动态暂停/恢复网络记录采集（暂停期间请求正常发出，仅停止记录）。',
        descEn: 'Query or toggle network recording without blocking host requests.'
      },
      {
        name: 'toCurl(entry)',
        signature: '(entry: NetworkEntry) => string',
        desc: '顶层导出工具：将任意网络条目转换为可直接粘贴到终端执行的单行/多行 cURL 命令。',
        descEn: 'Top-level helper converting a NetworkEntry into a shell-safe cURL command.'
      },
      {
        name: 'formatBytes / formatDuration / prettyJSON',
        signature: 'formatClock · formatDateTime · formatTimestamp · previewValue',
        desc: '包内统一使用的高性能格式化与安全值预览纯函数，可在自定义插件中直接复用。',
        descEn: 'Exported pure helpers for bytes, durations, timestamps, JSON formatting, and safe value previews.'
      }
    ],
    notes:
      '注意：DevtoolsInstance 上没有 devtools.copy()（copy() 仅存在于 PluginContext 和 DevtoolsActionContext）；业务侧复制 cURL 请使用 navigator.clipboard.writeText(toCurl(entry))。replay() 产生的新条目会分配全新 id。',
    notesEn:
      'Note: DevtoolsInstance does not expose copy() (copy() exists on PluginContext/DevtoolsActionContext); use navigator.clipboard.writeText(toCurl(entry)) in host code.',
    chips: ['toCurl() 一键导出', 'replay() 支持覆盖参数', 'setCapturing() 运行时启停', '纯函数格式化复用'],
    chipsEn: ['toCurl() export', 'replay() with overrides', 'setCapturing() toggle', 'Pure formatters'],
    presets: [
      {
        id: 'net-tools',
        label: '读取记录、重放与导出 cURL',
        labelEn: 'Inspect, Replay & Export cURL',
        filenames: { native: 'src/net-tools.ts', vue: 'src/NetTools.vue', react: 'src/NetTools.tsx' },
        highlightLines: { native: [4, 10], vue: [4, 11], react: [4, 11] },
        code: {
          native: `import { toCurl, formatDuration } from '@rinova/devtools'
import { devtools } from './devtools'

const items = devtools.network.entries()
const latest = items[items.length - 1]
if (latest) {
  console.log(latest.url, formatDuration(latest.duration))
  console.log(toCurl(latest))
  await devtools.network.replay(latest.id, { headers: { 'x-debug-replay': '1' } })
}`,
          vue: `<script setup lang="ts">
import { toCurl } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
async function copyLastErrorCurl() {
  const err = devtools.network.entries().find((e) => !e.ok)
  if (!err) return devtools.toast('暂无异常请求', 'info')
  await navigator.clipboard.writeText(toCurl(err))
  devtools.toast('已复制 cURL', 'success')
}
</script>`,
          react: `import { toCurl } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-react'

export function ReplayButton() {
  const { devtools } = useDevtools()
  const handleReplay = async () => {
    const list = devtools.network.entries()
    const latest = list[list.length - 1]
    if (latest) await devtools.network.replay(latest.id)
  }
  return <button onClick={handleReplay}>重放最近请求</button>
}`
        }
      },
      {
        id: 'net-format',
        label: '采集启停与格式化纯函数',
        labelEn: 'Capture Toggle & Pure Formatters',
        filenames: { native: 'src/net-stats.ts', vue: 'src/NetStats.vue', react: 'src/NetStats.tsx' },
        highlightLines: { native: [4, 10], vue: [4, 9], react: [4, 10] },
        code: {
          native: `import { formatBytes, formatTimestamp, prettyJSON } from '@rinova/devtools'
import { devtools } from './devtools'

devtools.network.setCapturing(false) // 暂停记录但不阻塞 fetch
const total = devtools.network.entries().reduce((sum, e) => sum + e.responseSize, 0)
console.log('总流量:', formatBytes(total))
console.log('当前时间:', formatTimestamp(Date.now()))
console.log(prettyJSON('{"ok":true,"count":3}'))`,
          vue: `<script setup lang="ts">
import { formatBytes } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const toggleCapture = () => devtools.network.setCapturing(!devtools.network.capturing())
const totalSize = () => formatBytes(devtools.network.entries().reduce((s, e) => s + e.responseSize, 0))
</script>`,
          react: `import { formatBytes } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-react'

export function CaptureToggle() {
  const { devtools } = useDevtools()
  const active = devtools.network.capturing()
  const bytes = devtools.network.entries().reduce((s, e) => s + e.responseSize, 0)
  return (
    <button onClick={() => devtools.network.setCapturing(!active)}>
      {active ? '暂停采集' : '恢复采集'} ({formatBytes(bytes)})
    </button>
  )
}`
        }
      }
    ]
  },
  {
    id: 'plugins-actions',
    group: 'extend',
    name: 'Plugins & Actions',
    zhName: '插件与快捷操作扩展',
    pkg: '@rinova/devtools',
    summary:
      '在实例运行期间动态注册、移除或列举自定义面板插件与快捷动作，支持按业务权限/路由按需注入，并在模块卸载时自动回收。',
    summaryEn:
      'Register, remove, or inspect custom plugins and quick actions at runtime—ideal for lazy routes and permission-gated tools.',
    steps: [
      {
        title: '用 definePlugin / registerPlugin 动态挂入自定义面板',
        titleEn: 'Register custom plugins dynamically with registerPlugin()',
        desc: 'registerPlugin(plugin) 返回注销函数；传入带有 onBeforeUnmount / useEffect 清理的页面时，离开页面会自动卸载面板并触发 onDispose()。',
        descEn: 'registerPlugin(plugin) returns a disposer; pair with onBeforeUnmount or useEffect cleanup for route-scoped panels.',
        presetIndex: 0
      },
      {
        title: '用 registerAction 动态注入页面快捷指令',
        titleEn: 'Inject page-level actions with registerAction()',
        desc: '与快捷操作面板、⌘K 命令面板实时同步；若需防误触确认，可在动作定义中设置 confirm: true。',
        descEn: 'Updates Actions and Command Palette live; add confirm: true for two-step safety confirmation.',
        presetIndex: 0
      },
      {
        title: '查询已注册清单、同 ID 热替换或按 ID 移除',
        titleEn: 'List, hot-replace by ID, or remove plugins',
        desc: 'listPlugins() 返回当前注册的全量插件；重复 registerPlugin 同 ID 会自动先销毁旧实例；removePlugin(id) 也可移除内置面板。',
        descEn: 'listPlugins() lists active plugins; re-registering an ID safely disposes the old instance; removePlugin(id) works on built-ins too.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'definePlugin(plugin)',
        signature: '(plugin: DevtoolsPlugin) => DevtoolsPlugin',
        desc: '用于 TypeScript 类型校验与推断，运行时原样返回插件对象。支持 padding?: boolean（默认 true 提供四周统一留白，全宽贴边布局可设为 false）。',
        descEn: 'Type-inference helper returning the DevtoolsPlugin object as-is. Supports padding?: boolean (default true for 4-side inset; set false for full-bleed).'
      },
      {
        name: 'registerPlugin(plugin)',
        signature: '(plugin: DevtoolsPlugin) => () => void',
        desc: '动态注册自定义插件并返回注销函数；如 id 已存在则先销毁旧插件再替换挂载；若 enabled 为 false 则返回空函数。',
        descEn: 'Registers a plugin at runtime and returns a disposer; replaces existing plugin with the same ID.'
      },
      {
        name: 'removePlugin(id)',
        signature: '(id: string) => void',
        desc: '按 id 移除已注册插件并触发其 onDispose()；同时支持移除内置插件。',
        descEn: 'Removes a plugin by ID and runs its onDispose() cleanup.'
      },
      {
        name: 'listPlugins()',
        signature: '() => DevtoolsPlugin[]',
        desc: '获取当前已注册的全部插件列表（含内置与自定义）。',
        descEn: 'Returns all currently registered plugins.'
      },
      {
        name: 'registerAction(action)',
        signature: '(action: DevtoolsAction) => () => void',
        desc: '向「快捷操作」面板与命令面板动态注册一条动作（同 id 会覆盖），返回注销函数。',
        descEn: 'Registers a runtime action into Actions panel and Command Palette; returns a disposer.'
      }
    ],
    notes:
      '动态注册的插件若存在于用户本地排序记忆 ui.pluginOrder 中，会直接落到记忆位置；否则排在已记忆项之后、「设置」之上。',
    notesEn:
      'Dynamically registered plugins respect any remembered slot in ui.pluginOrder, or append after remembered plugins above Settings.',
    chips: ['返回 disposer 清理函数', '同 ID 安全热替换', '同步刷新命令面板', '权限路由按需注册'],
    chipsEn: ['Returns disposer fn', 'Safe same-ID replace', 'Syncs Command Palette', 'Lazy module injection'],
    presets: [
      {
        id: 'reg-api',
        label: '运行时注撤插件与动作',
        labelEn: 'Runtime Register & Dispose',
        filenames: { native: 'src/lazy-debug.ts', vue: 'src/OrdersPage.vue', react: 'src/OrdersPage.tsx' },
        highlightLines: { native: [4, 17], vue: [4, 15], react: [4, 16] },
        code: {
          native: `import { definePlugin } from '@rinova/devtools'
import { devtools } from './devtools'

const stopPlugin = devtools.registerPlugin(definePlugin({
  id: 'playground-probe',
  title: '探针实验',
  icon: 'radar',
  render(container, ctx) {
    container.textContent = 'Gateway: ' + ctx.getValue('gateway', 'dev')
  }
}))

const stopAction = devtools.registerAction({
  id: 'playground-ping',
  label: '立即探针检测',
  run: (ctx) => ctx.toast('探针正常', 'success')
})`,
          vue: `<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { definePlugin } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const stopPlugin = devtools.registerPlugin(definePlugin({
  id: 'orders-probe',
  title: '订单探针',
  render(container, ctx) { container.textContent = 'Gateway: ' + ctx.getValue('gateway', 'dev') }
}))
const stopAction = devtools.registerAction({
  id: 'clear-view-cache',
  label: '清理当前页缓存',
  run: (ctx) => ctx.toast('已清理', 'info')
})
onBeforeUnmount(() => { stopPlugin(); stopAction() })
</script>`,
          react: `import { useEffect } from 'react'
import { definePlugin } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-react'

export function OrdersPage() {
  const { devtools } = useDevtools()
  useEffect(() => {
    const stopPlugin = devtools.registerPlugin(definePlugin({
      id: 'orders-probe',
      title: '订单探针',
      render(container, ctx) { container.textContent = 'Gateway: ' + ctx.getValue('gateway', 'dev') }
    }))
    const stopAction = devtools.registerAction({
      id: 'clear-view-cache',
      label: '清理当前页缓存',
      run: (ctx) => ctx.toast('已清理', 'info')
    })
    return () => { stopPlugin(); stopAction() }
  }, [devtools])
  return null
}`
        }
      },
      {
        id: 'list-remove',
        label: '列举清单与按 ID 移除',
        labelEn: 'List Plugins & Remove by ID',
        filenames: { native: 'src/plugin-admin.ts', vue: 'src/PluginAdmin.vue', react: 'src/PluginAdmin.tsx' },
        highlightLines: { native: [3, 6], vue: [4, 7], react: [4, 8] },
        code: {
          native: `import { devtools } from './devtools'

const ids = devtools.listPlugins().map((p) => p.id)
console.log('已注册插件:', ids)
devtools.removePlugin('console') // 支持移除自定义或内置插件`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const count = () => devtools.listPlugins().length
const hideConsole = () => devtools.removePlugin('console')
</script>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

export function PluginAdmin() {
  const { devtools } = useDevtools()
  return (
    <button onClick={() => devtools.removePlugin('console')}>
      隐藏日志面板（当前 {devtools.listPlugins().length} 个）
    </button>
  )
}`
        }
      }
    ]
  },
  {
    id: 'themes-i18n',
    group: 'extend',
    name: 'Themes & i18n',
    zhName: '自定义主题与多语言 API',
    pkg: '@rinova/devtools',
    summary:
      '扩展品牌专属的双模主题（增量覆盖 --rdt-* Token），以及动态注册语言包、覆盖内置翻译键或调用 devtools.t() 读取当前语言文案。',
    summaryEn:
      'Register custom Dark+Light themes via incremental --rdt-* token maps, add new locales, override single built-in message keys, or call devtools.t().',
    steps: [
      {
        title: '用 registerTheme() 动态追加品牌主题',
        titleEn: 'Add brand themes via registerTheme()',
        desc: '只需增量提供 dark / light 需要覆盖的 Token（键名可省略 --rdt- 前缀），其余自动回落 default 主题；返回的 disposer 会在注销当前选中主题时自动切回 default。',
        descEn: 'Provide partial dark/light token maps (--rdt- prefix optional); removing the active theme safely reverts to default.',
        presetIndex: 0
      },
      {
        title: '用 registerLocale / registerMessages 扩展或覆盖文案',
        titleEn: 'Register new locales or override built-in keys',
        desc: '内置键如 network.title / settings.title / shell.statusRequests；传入空字符串视为未提供并自动回落上一层。',
        descEn: 'Use real keys like network.title, settings.title, or shell.statusRequests; empty strings are ignored and fall back.',
        presetIndex: 1
      },
      {
        title: '在宿主页或插件内调用 t(key, params) 读取多语言文案',
        titleEn: 'Read localized strings via t(key, params)',
        desc: '支持 {name} 具名插值；Vue useDevtools() 暴露响应式 locale ShallowRef，React useDevtools() 会在切换语言后自动重渲染。',
        descEn: 'Supports {name} interpolation; Vue exposes reactive locale ShallowRef and React re-renders automatically via useSyncExternalStore.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'registerTheme(theme)',
        signature: '(theme: DevtoolsThemeDefinition) => () => void',
        desc: '传入 { id, label, preview?, dark?, light? } 动态注册主题；id 不能为 "dark"/"light"/"auto"；返回注销函数。',
        descEn: 'Registers a custom theme with dark/light maps (rejects mode keywords dark/light/auto) and returns a disposer.'
      },
      {
        name: 'listThemes() / BUILTIN_THEMES',
        signature: '() => DevtoolsThemeDefinition[]',
        desc: '列出所有内置（default/emerald/violet/amber/slate）与自定义主题；另导出 BUILTIN_THEME_IDS。',
        descEn: 'Lists built-in and custom theme definitions; BUILTIN_THEMES / BUILTIN_THEME_IDS are also exported.'
      },
      {
        name: 'setLocale(code) / getLocale()',
        signature: '(code: string) => void · () => string',
        desc: '切换当前语言并持久化到 ui.locale（未注册的代码忽略）；getLocale() 返回当前实际生效语言。',
        descEn: 'Switches and persists active locale (unknown codes are ignored); getLocale() returns active code.'
      },
      {
        name: 'listLocales() / BUILTIN_LOCALES',
        signature: '() => DevtoolsLocaleDefinition[]',
        desc: '获取全部可选语言列表（内置 zh-CN / en-US + 动态注册语言）。',
        descEn: 'Lists all registered locales including built-in zh-CN and en-US.'
      },
      {
        name: 'registerLocale(locale, messages?)',
        signature: '(locale: DevtoolsLocaleDefinition, messages?: DevtoolsMessages) => void',
        desc: '运行时新增语言（或修改已有语言显示名）并同时提供该语言的翻译字典。',
        descEn: 'Registers a new locale option with optional translation dictionary at runtime.'
      },
      {
        name: 'registerMessages(code, messages)',
        signature: '(code: string, messages: DevtoolsMessages) => void',
        desc: '为指定语言覆盖或新增文案键，后注册者生效；空字符串视为未提供（回落上一层）。',
        descEn: 'Merges or overrides message keys for a locale; empty strings are ignored and fall back.'
      },
      {
        name: 't(key, params?) / formatMessage',
        signature: '(key: string, params?: MessageParams) => string',
        desc: '按查找链取当前语言文案并替换 {name} 占位符；formatMessage 为纯字符串插值函数。',
        descEn: 'Resolves a localized string with {param} interpolation across the fallback chain.'
      }
    ],
    notes:
      '主题规范：自定义主题请提供 { dark, light } 增量 Token 表（至少声明其中一侧），未声明的 Token 自动回落到 default 同侧，键名可省略 --rdt- 前缀。',
    notesEn:
      'Custom themes accept incremental { dark, light } token maps (at least one side required; undeclared tokens fall back to default and the --rdt- prefix is optional).',
    chips: ['增量 --rdt-* Token', '单键覆盖不破坏原字典', '支持 {name} 具名插值', 'ui:locale 响应联动'],
    chipsEn: ['Incremental --rdt-* tokens', 'Per-key overrides', '{name} interpolation', 'ui:locale reactivity'],
    presets: [
      {
        id: 'custom-theme',
        label: '注册自定义主题与查看列表',
        labelEn: 'Register Custom Theme & List',
        filenames: { native: 'src/theme.ts', vue: 'src/ThemeSwitch.vue', react: 'src/ThemeSwitch.tsx' },
        highlightLines: { native: [3, 12], vue: [4, 11], react: [4, 12] },
        code: {
          native: `import { BUILTIN_THEME_IDS } from '@rinova/devtools'
import { devtools } from './devtools'

const removeTheme = devtools.registerTheme({
  id: 'brand-indigo',
  label: '品牌靛蓝',
  preview: ['#0f172a', '#6366f1'],
  dark: { accent: '#6366f1', 'accent-soft': 'rgba(99, 102, 241, 0.16)' },
  light: { accent: '#4f46e5', 'accent-soft': 'rgba(79, 70, 229, 0.10)' }
})

console.log('内置主题:', BUILTIN_THEME_IDS, '全部:', devtools.listThemes().length)`,
          vue: `<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const stopTheme = devtools.registerTheme({
  id: 'brand-indigo',
  label: '品牌靛蓝',
  dark: { accent: '#6366f1' },
  light: { accent: '#4f46e5' }
})
onBeforeUnmount(() => stopTheme())
</script>`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function BrandThemeProvider() {
  const { devtools } = useDevtools()
  useEffect(() => devtools.registerTheme({
    id: 'brand-indigo',
    label: '品牌靛蓝',
    dark: { accent: '#6366f1' },
    light: { accent: '#4f46e5' }
  }), [devtools])
  return null
}`
        }
      },
      {
        id: 'custom-locale',
        label: '扩展多语言、单键覆盖与 t() 插值',
        labelEn: 'Register Locale, Overrides & t()',
        filenames: { native: 'src/i18n.ts', vue: 'src/LangBar.vue', react: 'src/LangBar.tsx' },
        highlightLines: { native: [3, 11], vue: [4, 10], react: [4, 11] },
        code: {
          native: `import { formatMessage } from '@rinova/devtools'
import { devtools } from './devtools'

devtools.registerLocale({ code: 'ja-JP', label: '日本語' }, {
  'network.title': 'ネットワーク',
  'settings.title': '設定'
})
devtools.registerMessages('zh-CN', { 'network.title': '接口抓包' })

console.log(devtools.t('network.title'))
console.log(devtools.t('shell.statusRequests', { count: 5 }))
console.log(formatMessage('Hello {name}', { name: 'DevTools' }))`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { locale, setLocale, t } = useDevtools()
</script>

<template>
  <button @click="setLocale(locale === 'zh-CN' ? 'en-US' : 'zh-CN')">
    {{ locale }} · {{ t('network.title') }}
  </button>
</template>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

export function LangBar() {
  const { locale, setLocale, t } = useDevtools()
  return (
    <button onClick={() => setLocale(locale === 'zh-CN' ? 'en-US' : 'zh-CN')}>
      {locale} · {t('network.title')}
    </button>
  )
}`
        }
      }
    ]
  },
  {
    id: 'events',
    group: 'extend',
    name: 'Events Bus',
    zhName: '事件订阅总线',
    pkg: '@rinova/devtools',
    summary:
      '通过 devtools.on(event, handler) 订阅配置、面板开合、插件注册与主题/语言等壳层状态变化，返回一个可直接调用的取消监听函数。',
    summaryEn:
      'Subscribe to config changes, panel open/close, plugin updates, and UI preference events via devtools.on(), returning an instant unsubscribe function.',
    steps: [
      {
        title: '带类型泛型订阅 devtools.on<T>(event, handler)',
        titleEn: 'Subscribe with typed payload via devtools.on<T>()',
        desc: 'TypeScript 严格模式下建议为事件载荷传入明确泛型（如 ConfigChangePayload、{ theme: string }），避免 payload 推断为 unknown。',
        descEn: 'Provide explicit payload generics (e.g. ConfigChangePayload or { theme: string }) under strict TypeScript.',
        presetIndex: 0
      },
      {
        title: '保留返回的取消函数或配合 off() 清理监听',
        titleEn: 'Clean up listeners with returned disposer or off()',
        desc: 'on() 返回的取消函数可直接传给 Vue onScopeDispose() 或 React useEffect() 返回值，无需再保留外部函数引用。',
        descEn: 'Pass the returned disposer straight to Vue onScopeDispose() or return it from React useEffect().',
        presetIndex: 0
      },
      {
        title: '桥接 Svelte / Zustand / Pinia 等外部状态库',
        titleEn: 'Bridge Svelte, Zustand, or custom stores via config:change',
        desc: '订阅 config:change 即可把用户在配置面板里的修改同步写入任意外部状态容器。',
        descEn: 'Subscribe to config:change to mirror live config edits into Svelte writable stores or Zustand.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'on<T>(event, handler)',
        signature: '<T = unknown>(event: string, handler: (payload: T) => void) => () => void',
        desc: '订阅任意事件并返回取消函数，推荐搭配生命周期钩子使用。',
        descEn: 'Subscribes to an event and returns an unsubscribe function.'
      },
      {
        name: 'off(event, handler)',
        signature: '(event: string, handler: (payload: never) => void) => void',
        desc: '按函数引用手动退订事件监听。',
        descEn: 'Manually removes an event listener by function reference.'
      },
      {
        name: 'config:change / config:fields',
        signature: "{ values, changed, source: 'user'|'program'|'reset' } · ConfigField[]",
        desc: '配置值变化（先持久化后同步派发）与动态增减配置字段。',
        descEn: 'Emitted synchronously after config persistence, and when fields are dynamically registered.'
      },
      {
        name: 'mount / destroy / open / close / plugin:activate',
        signature: 'undefined · { plugin: string } · { id: string }',
        desc: '宿主挂载卸载、面板开合与侧栏切换激活插件时派发。',
        descEn: 'Emitted on mount/destroy, panel open/close, and sidebar plugin activation.'
      },
      {
        name: 'plugins:change / actions:change',
        signature: 'DevtoolsPlugin[] · DevtoolsAction[]',
        desc: '运行中动态注册或注销插件、快捷操作时派发最新清单。',
        descEn: 'Emitted when plugins or actions are dynamically added or removed.'
      },
      {
        name: 'ui:theme / ui:theme-mode / ui:themes',
        signature: '{ theme } · { themeMode } · DevtoolsThemeDefinition[]',
        desc: '主题 id、深浅模式切换或注册新主题时派发。',
        descEn: 'Emitted on theme ID change, themeMode change, or registerTheme().'
      },
      {
        name: 'ui:locale / ui:locales / ui:avatar / ui:size',
        signature: '{ locale } · DevtoolsLocaleDefinition[] · { avatar } · { size, prev }',
        desc: '语言、可用语言列表、像素形象与视图档位变化时派发。',
        descEn: 'Emitted when locale, locales list, mascot avatar, or panel size changes.'
      },
      {
        name: 'ui:maximized / ui:autotuck / ui:pos / ui:plugin-order / ui:launcher-reset / ui:reset',
        signature: 'Shell layout & reset events',
        desc: '放大还原、贴边隐匿、位置拖拽、侧栏排序记忆、悬浮球复位以及清除数据（ui:reset）。',
        descEn: 'Emitted on maximize, autoTuck, drag position, sidebar order changes, launcher reset, or full ui:reset.'
      }
    ],
    notes:
      '事件总线同步派发（mount/open/config:change 等）；注意网络和日志采集分别通过 devtools.network 与内置监听处理，并未在外部事件总线公开 network:change / console:change。',
    notesEn:
      'Bus events fire synchronously. Note that network/console feeds are not exposed as public bus events—query devtools.network.entries() directly.',
    chips: ['返回取消函数', '严格 TS 泛型支持', 'Svelte/Zustand 桥接', '覆盖全量 UI 偏好'],
    chipsEn: ['Returns disposer fn', 'Typed generic payload', 'Svelte/Zustand bridge', 'Full UI state events'],
    presets: [
      {
        id: 'bus-sub',
        label: '带类型的事件订阅与自动清理',
        labelEn: 'Typed Event Subscription & Cleanup',
        filenames: { native: 'src/events.ts', vue: 'src/ThemeWatcher.vue', react: 'src/ThemeWatcher.tsx' },
        highlightLines: { native: [3, 12], vue: [4, 9], react: [4, 9] },
        code: {
          native: `import type { ConfigChangePayload } from '@rinova/devtools'
import { devtools } from './devtools'

const offConfig = devtools.on<ConfigChangePayload>('config:change', ({ values, changed, source }) => {
  console.log('[config]', changed, values[changed], source)
})
const offOpen = devtools.on<{ plugin: string }>('open', ({ plugin }) => {
  console.log('[panel open]', plugin)
})
const offLocale = devtools.on<{ locale: string }>('ui:locale', ({ locale }) => {
  console.log('[locale]', locale)
})`,
          vue: `<script setup lang="ts">
import { onScopeDispose } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const off = devtools.on<{ theme: string }>('ui:theme', ({ theme }) => {
  console.log('Theme changed:', theme)
})
onScopeDispose(off)
</script>`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function ThemeWatcher() {
  const { devtools } = useDevtools()
  useEffect(() => {
    return devtools.on<{ theme: string }>('ui:theme', ({ theme }) => {
      console.log('Theme changed:', theme)
    })
  }, [devtools])
  return null
}`
        }
      },
      {
        id: 'external-store',
        label: '桥接外部状态库（Svelte / Vanilla）',
        labelEn: 'Bridge External Stores (Svelte / Vanilla)',
        filenames: { native: 'src/store-bridge.ts', vue: 'src/store-bridge.ts', react: 'src/store-bridge.ts' },
        highlightLines: { native: [3, 11], vue: [3, 11], react: [3, 11] },
        code: {
          native: `import type { ConfigChangePayload, ValueMap } from '@rinova/devtools'
import { devtools } from './devtools'

let snapshot: ValueMap = devtools.getValues()
const onChange = ({ values }: ConfigChangePayload) => {
  snapshot = { ...values }
}
devtools.on<ConfigChangePayload>('config:change', onChange)
// 如需按引用退订：devtools.off('config:change', onChange as (p: never) => void)`,
          vue: `// 跨框架或独立 Pinia store 同步示例
import type { ConfigChangePayload } from '@rinova/devtools'
import { devtools } from './devtools'

export function bindStore(setGateway: (gw: string) => void) {
  setGateway(devtools.getValue<string>('gateway', 'dev'))
  return devtools.on<ConfigChangePayload>('config:change', ({ values, changed }) => {
    if (changed === 'gateway') setGateway(String(values.gateway))
  })
}`,
          react: `// 跨框架或独立 Zustand store 同步示例
import type { ConfigChangePayload } from '@rinova/devtools'
import { devtools } from './devtools'

export function bindStore(setGateway: (gw: string) => void) {
  setGateway(devtools.getValue<string>('gateway', 'dev'))
  return devtools.on<ConfigChangePayload>('config:change', ({ values, changed }) => {
    if (changed === 'gateway') setGateway(String(values.gateway))
  })
}`
        }
      }
    ]
  },
  {
    id: 'vue-adapter',
    group: 'adapters',
    name: '@rinova/devtools-vue',
    zhName: 'Vue 3 适配器',
    pkg: '@rinova/devtools-vue',
    summary:
      '为 Vue 3 提供插件式（createVueDevtools + useDevtools）与组件式（<RinovaDevtools>）接入，并将全部官方内置组件封装为支持 v-model、插槽与属性透传的 Rdt* 组件。',
    summaryEn:
      'Vue 3 adapter providing createVueDevtools() + useDevtools() composables, <RinovaDevtools> component, and Rdt* wrappers with v-model and scoped slots.',
    steps: [
      {
        title: '方式 A（推荐）：在 main.ts 安装 createVueDevtools 插件',
        titleEn: 'Option A (Recommended): Install createVueDevtools in main.ts',
        desc: '会向整棵应用树 provide(DEVTOOLS_KEY) 并注入 $devtools，任意组件内都可直接调用 useDevtools() 获取响应式 values / isOpen / locale。',
        descEn: 'Provides DEVTOOLS_KEY app-wide and registers $devtools so every descendant can call useDevtools().',
        presetIndex: 0
      },
      {
        title: '方式 B：免全局插件直接放 <RinovaDevtools /> 组件',
        titleEn: 'Option B: Drop in <RinovaDevtools /> without app.use()',
        desc: '组件挂载时创建实例、卸载时自动 destroy()，并通过 @ready 回调和 ref 暴露 { devtools, open, close, toggle }。',
        descEn: 'Creates on mount and destroys on unmount, emitting @ready and exposing { devtools, open, close, toggle } via template ref.',
        presetIndex: 1
      },
      {
        title: '在面板或页面内使用 Rdt* 官方组件与插槽',
        titleEn: 'Use Rdt* Vue wrappers with v-model and scoped slots',
        desc: '支持布尔简写（<RdtInput disabled />）、v-model 双向绑定以及 #cell-{key} 等具名作用域插槽，class/style 直接透传到真实根节点。',
        descEn: 'Supports boolean shorthand props, v-model bindings, scoped slots like #cell-{key}, and root class/style forwarding.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'createVueDevtools(options?)',
        signature: '(options?: VueDevtoolsOptions) => VueDevtoolsPlugin',
        defaultOrReturn: 'autoMount = true',
        desc: '返回 { devtools, install(app) }；向子树 provide(DEVTOOLS_KEY) 并注册 app.config.globalProperties.$devtools。',
        descEn: 'Vue plugin returning { devtools, install(app) }; provides DEVTOOLS_KEY and sets $devtools.'
      },
      {
        name: 'useDevtools()',
        signature: '() => UseDevtoolsReturn',
        desc: '返回 { devtools, values, isOpen, locale, open, close, toggle, getValue, setValue, setLocale, t }；values/isOpen/locale 为 ShallowRef，作用域销毁自动退订。',
        descEn: 'Composable returning reactive ShallowRefs (values, isOpen, locale) plus control methods; auto-cleans onScopeDispose.'
      },
      {
        name: '<RinovaDevtools />',
        signature: 'props: { options?: DevtoolsOptions, autoMount?: boolean } · emit: ready',
        desc: '即插即用组件，挂载创建实例、卸载 destroy()；expose { devtools, open, close, toggle }。注意它仅向自身子树 provide。',
        descEn: 'Drop-in component mounting/destroying automatically and exposing { devtools, open, close, toggle }.'
      },
      {
        name: 'DEVTOOLS_KEY',
        signature: 'InjectionKey<DevtoolsInstance>',
        desc: 'Vue inject/provide 键，方便高级封装直接 inject(DEVTOOLS_KEY)。',
        descEn: 'Typed Vue InjectionKey for direct inject(DEVTOOLS_KEY) access.'
      },
      {
        name: 'Rdt* 官方组件导出',
        signature: '36+ Rdt* wrappers (v-model & slots)',
        desc: '如 RdtButton、RdtInput、RdtTable（#cell-{key}）、RdtSegmentedTabs、RdtMascot 等；class/style 直接落真实根节点且支持布尔简写。',
        descEn: 'All Rdt* components with v-model bindings, scoped slots (#cell-{key}), and root class/style forwarding.'
      }
    ],
    notes:
      '注意：若使用组件形态 <RinovaDevtools /> 而不安装 app.use(createVueDevtools())，父组件无法调用 useDevtools()（因为 provide 仅向子组件树向下传递，而 <RinovaDevtools /> 自身不渲染默认插槽子内容）。需要组合式函数时请用插件方式。',
    notesEn:
      'When using <RinovaDevtools /> without app.use(createVueDevtools()), parent components cannot call useDevtools() (and <RinovaDevtools /> renders null). Use createVueDevtools for useDevtools().',
    chips: ['ShallowRef 响应式快照', 'DOMContentLoaded 自动延迟挂载', 'v-model 双向绑定', 'onScopeDispose 自动清理'],
    chipsEn: ['ShallowRef reactivity', 'Auto DOMContentLoaded wait', 'v-model bindings', 'Auto scope cleanup'],
    presets: [
      {
        id: 'vue-full',
        label: '插件接入与 useDevtools() 响应式',
        labelEn: 'Plugin Setup & useDevtools()',
        filenames: { native: 'src/main.ts', vue: 'src/main-and-usage.vue', react: 'src/App.tsx' },
        highlightLines: { vue: [3, 18], native: [1, 3], react: [1, 3] },
        code: {
          native: `// 原生端请使用 @rinova/devtools 核心导出
import { createDevtools } from '@rinova/devtools'
const devtools = createDevtools({ appName: 'App' }).mount()`,
          vue: `// 1. main.ts 安装插件
import { createApp } from 'vue'
import { createVueDevtools, useDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App)
  .use(createVueDevtools({ appName: 'Rinova Store', enabled: import.meta.env.DEV }))
  .mount('#app')

// 2. 任意子组件 <script setup> 中使用：
const { values, isOpen, locale, open, setValue } = useDevtools()
console.log(values.value.gateway, isOpen.value, locale.value)`,
          react: `// React 端请使用 @rinova/devtools-react 的 createReactDevtools
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'
const { Provider } = createReactDevtools({ appName: 'Rinova Store' })`
        }
      },
      {
        id: 'vue-component-rdt',
        label: '<RinovaDevtools /> 与 Rdt* 组件插槽',
        labelEn: '<RinovaDevtools /> & Rdt* Slots',
        filenames: { native: 'src/ui.ts', vue: 'src/DebugPanel.vue', react: 'src/DebugPanel.tsx' },
        highlightLines: { vue: [3, 17], native: [1, 3], react: [1, 3] },
        code: {
          native: `// 原生端使用 mount() 挂载同名组件
import { mount, Input, Table } from '@rinova/devtools'`,
          vue: `<script setup lang="ts">
import { ref } from 'vue'
import { RinovaDevtools, RdtInput, RdtButton, RdtTable } from '@rinova/devtools-vue'
import type { DevtoolsInstance } from '@rinova/devtools'

const dtRef = ref<InstanceType<typeof RinovaDevtools> | null>(null)
const keyword = ref('')
const onReady = (dt: DevtoolsInstance) => console.log('mounted:', dt.appName)
</script>

<template>
  <RinovaDevtools ref="dtRef" :options="{ appName: 'Demo' }" @ready="onReady" />
  <RdtInput v-model="keyword" placeholder="搜索..." clearable />
  <RdtButton label="打开网络面板" size="sm" @click="dtRef?.open('network')" />
  <RdtTable aria-label="订单" :columns="[{ key: 'id', label: 'ID' }]" :rows="[{ id: 'ORD-01' }]">
    <template #cell-id="{ value }"><strong>{{ value }}</strong></template>
  </RdtTable>
</template>`,
          react: `// React 端对应 <RinovaDevtools> 与 <RdtInput> / <RdtButton> / <RdtTable>
import { RinovaDevtools, RdtButton } from '@rinova/devtools-react'`
        }
      }
    ]
  },
  {
    id: 'react-adapter',
    group: 'adapters',
    name: '@rinova/devtools-react',
    zhName: 'React 18+ 适配器',
    pkg: '@rinova/devtools-react',
    summary:
      '基于 React 18+ useSyncExternalStore 构建并发安全订阅，提供 createReactDevtools({ Provider })、useDevtools() Hook、即插即用 <RinovaDevtools> 与全套 Rdt* JSX 组件。',
    summaryEn:
      'Concurrent-safe React 18+ adapter built on useSyncExternalStore, exporting createReactDevtools(), useDevtools(), <RinovaDevtools>, and Rdt* JSX components.',
    steps: [
      {
        title: '方式 A：用 createReactDevtools() 拿到 devtools 与 <Provider>',
        titleEn: 'Option A: Use createReactDevtools() for { devtools, Provider }',
        desc: '在应用外层包裹 <Provider>，可在组件树外直接引用 devtools（如 Axios 拦截器），并在子组件里使用 useDevtools()。',
        descEn: 'Wrap your app in <Provider>, share devtools outside React (e.g. interceptors), and call useDevtools() in components.',
        presetIndex: 0
      },
      {
        title: '方式 B：直接用 <RinovaDevtools> 包裹根组件',
        titleEn: 'Option B: Wrap root with <RinovaDevtools>',
        desc: '首次渲染自动创建实例、挂载后回调 onReady(devtools)、卸载时销毁；包裹在内部的任意子组件同样能调 useDevtools()。',
        descEn: 'Creates an instance on first render, calls onReady(devtools), destroys on unmount, and provides Context to all children.',
        presetIndex: 1
      },
      {
        title: '在 JSX 中使用 Rdt* 封装与 ReactNode 插槽',
        titleEn: 'Render Rdt* components with ReactNode props',
        desc: 'RdtToolbar.actions / RdtStatusBar.detail 等可直接传 JSX；className 和 style 会写到组件真实根节点。',
        descEn: 'Pass JSX directly to RdtToolbar.actions or RdtStatusBar.detail; className/style forward to real root nodes.',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'createReactDevtools(options?)',
        signature: '(options?: ReactDevtoolsOptions) => { devtools, Provider }',
        defaultOrReturn: 'autoMount = true',
        desc: '返回内核实例 devtools 与 <Provider autoMount onReady>；用 ref 稳定 onReady 避免内联回调导致重复销毁挂载。',
        descEn: 'Returns { devtools, Provider }; keeps onReady in a ref so inline callbacks never trigger re-mount loops.'
      },
      {
        name: 'useDevtools()',
        signature: '() => UseDevtoolsReturn',
        desc: '通过 useSyncExternalStore 订阅 values、isOpen、locale 并返回 memoized 控制方法（open/close/toggle/getValue/setValue/setLocale/t）。',
        descEn: 'Concurrent-safe hook subscribing to values, isOpen, and locale via useSyncExternalStore.'
      },
      {
        name: '<RinovaDevtools />',
        signature: 'props: DevtoolsOptions & { autoMount?, onReady?, children? }',
        desc: '即插即用组件：首次渲染创建实例，effect 挂载、卸载 destroy()；options 仅在首次渲染读取。',
        descEn: 'Drop-in wrapper creating an instance on initial render and destroying on unmount.'
      },
      {
        name: 'Rdt* JSX 组件导出',
        signature: '36+ Rdt* React components',
        desc: 'className/style 写到真实根节点；Toolbar.actions / StatusBar.detail 等可直接传入 ReactNode；Table.render 支持泛型 JSX 返回。',
        descEn: 'Rdt* components forwarding className/style to real root nodes and accepting ReactNode slots.'
      }
    ],
    notes:
      '即插即用组件 <RinovaDevtools> 的 options 仅在首次渲染读取，运行中修改配置值请调用 devtools.setValue() 或在面板内操作。',
    notesEn:
      '<RinovaDevtools> reads options only on initial mount; mutate values via devtools.setValue() or the Config panel afterwards.',
    chips: ['useSyncExternalStore 并发安全', 'onReady Ref 稳定防抖', 'ReactNode 插槽支持', 'Table 泛型 render'],
    chipsEn: ['useSyncExternalStore safe', 'Stable onReady ref', 'ReactNode props', 'Generic Table render'],
    presets: [
      {
        id: 'react-full',
        label: 'createReactDevtools 与 useDevtools',
        labelEn: 'createReactDevtools & useDevtools()',
        filenames: { native: 'src/main.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { react: [3, 15], native: [1, 3], vue: [1, 3] },
        code: {
          native: `// 原生端请使用 @rinova/devtools 核心导出
import { createDevtools } from '@rinova/devtools'
createDevtools({ appName: 'App' }).mount()`,
          vue: `// Vue 端请使用 @rinova/devtools-vue
import { createVueDevtools, useDevtools } from '@rinova/devtools-vue'`,
          react: `import { createReactDevtools, useDevtools, RdtButton } from '@rinova/devtools-react'

export const { devtools, Provider } = createReactDevtools({
  appName: 'Rinova Store',
  enabled: import.meta.env.DEV
})

function HeaderDebug() {
  const { values, isOpen, open } = useDevtools()
  return (
    <RdtButton
      label={\`网关: \${values.gateway ?? 'dev'} (\${isOpen ? '开' : '关'})\`}
      size="sm"
      onClick={() => open('config')}
    />
  )
}

export function App() {
  return <Provider><HeaderDebug /></Provider>
}`
        }
      },
      {
        id: 'react-dropin-rdt',
        label: '<RinovaDevtools> 与 Rdt* JSX 组件',
        labelEn: '<RinovaDevtools> & Rdt* JSX',
        filenames: { native: 'src/ui.ts', vue: 'src/DebugPanel.vue', react: 'src/DebugView.tsx' },
        highlightLines: { react: [3, 18], native: [1, 3], vue: [1, 3] },
        code: {
          native: `// 原生端使用 mount(Toolbar, ...) / mount(Dialog, ...)`,
          vue: `// Vue 端使用 <RdtToolbar> / <RdtDialog> 插槽`,
          react: `import { RinovaDevtools, RdtToolbar, RdtButton, RdtDialog } from '@rinova/devtools-react'

export function App() {
  return (
    <RinovaDevtools appName="Rinova Store" enabled={import.meta.env.DEV} onReady={(dt) => console.log(dt.version)}>
      <RdtToolbar
        title="调试台"
        actions={<RdtButton label="刷列表" size="sm" onClick={() => console.log('refresh')} />}
      />
      <RdtDialog
        title="确认删除"
        confirmTone="danger"
        trigger={<button type="button">删除测试数据</button>}
        onConfirm={async () => { await fetch('/api/orders') }}
      >
        确定删除当前示例数据？
      </RdtDialog>
    </RinovaDevtools>
  )
}`
        }
      }
    ]
  },
  {
    id: 'ui-primitives',
    group: 'adapters',
    name: 'UI & Utilities',
    zhName: '组件挂载与底层工具',
    pkg: '@rinova/devtools',
    summary:
      '核心包导出完整的零依赖组件挂载器 mount()、36 个官方 UI 组件、像素角色 Mascot 工厂、浮层定位工具与全局行为常量，可在自定义插件中直接复用。',
    summaryEn:
      'Core exports the zero-dependency mount() runtime, 36 UI primitives, pixel Mascot API, popup/layout observers, and behavior constants for custom plugins.',
    steps: [
      {
        title: '用 mount() 挂载组件，用 patchProps() 做局部更新',
        titleEn: 'Mount primitives with mount() & update via patchProps()',
        desc: 'setProps() 会全量替换 props（供框架适配层使用）；插件里更新个别属性务必用 patchProps() 避免覆盖已有字段。',
        descEn: 'setProps() replaces all props; in imperative plugins use patchProps() for shallow merges and always call dispose() on cleanup.',
        presetIndex: 0
      },
      {
        title: '复用 renderDurationBar 与全局行为常量',
        titleEn: 'Reuse renderDurationBar() and built-in constants',
        desc: '自定义表格耗时列可直接调用 renderDurationBar(ms, maxMs)；按钮确认时长、分页大小与版本也都有常量导出。',
        descEn: 'Use renderDurationBar(ms, maxMs) in custom Table columns and reference exported constants like BUTTON_CONFIRM_MS.',
        presetIndex: 0
      },
      {
        title: '用 defineComponent / createPopup / createMascot 扩展原语',
        titleEn: 'Build custom primitives with defineComponent & createPopup',
        desc: '编写无框架依赖的自定义组件可用 defineComponent() + h() + icon()；自研浮层建议复用 createPopup() 实现越界夹紧与面板移动跟随。',
        descEn: 'Author framework-free components with defineComponent() + h() + icon(), and position overlays safely with createPopup().',
        presetIndex: 1
      }
    ],
    members: [
      {
        name: 'mount(def, props, parent?)',
        signature: '<P, E, El>(def, props, parent?) => ComponentHandle<P, E, El>',
        desc: '挂载官方或自定义组件，返回 { el, setProps, patchProps, on, dispose }；patchProps 支持局部浅合并更新。',
        descEn: 'Mounts any ComponentDef and returns a handle with setProps, patchProps, on, and dispose.'
      },
      {
        name: 'defineComponent / h / icon',
        signature: 'ComponentDef · DOM builder · SVG icon(name)',
        desc: '编写无框架依赖内置风组件与构造 DOM/SVG 图标的底层原语。',
        descEn: 'Primitives for authoring framework-free components, DOM nodes, and built-in SVG icons.'
      },
      {
        name: 'createPopup / watchLayout / PANEL_MOVE_EVENT',
        signature: 'PopupHandle · layout watcher · event constant',
        desc: '官方浮层定位（带自动翻转、越界夹紧与面板移动跟随），用于自研下拉/气泡浮层。',
        descEn: 'Popup positioning with auto-flip, viewport clamping, and layout/panel-move tracking.'
      },
      {
        name: 'renderDurationBar(ms, maxMs, label?)',
        signature: '(ms: number, maxMs: number, label?: string) => HTMLElement',
        desc: 'Table 耗时列归一化渲染辅助函数（>150ms 红、>100ms 琥珀、其余强调色，最小 6% 宽度）。',
        descEn: 'Renders a normalized 48×5px duration bar (>150ms err, >100ms warn, else accent).'
      },
      {
        name: 'Mascot / createMascot / mascotOf',
        signature: 'MASCOT_AVATARS · MASCOT_MOODS · MASCOT_REACTIONS',
        desc: '16×16 像素角色引擎，支持情绪切换与一次性微表情反应（hop/nod/notice/talk/wave/cheer/shock/enter）。',
        descEn: '16×16 pixel mascot engine with mood states and one-shot micro-reactions.'
      },
      {
        name: '行为常量与版本',
        signature: 'BUTTON_CONFIRM_MS · JSON_VIEW_PAGE_SIZE · CODE_EDITOR_* · VERSION',
        desc: '导出确认倒计时 2600ms、JsonView 分页 100 项、CodeEditor 高亮/预览阈值与 VERSION 字符串。',
        descEn: 'Exports 2600ms confirm timeout, 100-item JsonView page size, CodeEditor thresholds, and VERSION.'
      }
    ],
    notes:
      '使用建议：需要就地 patchProps() 局部更新与完整状态支持时，推荐使用组件定义 + mount()；轻量 DOM 工厂函数（h() / icon() / button() / tag() 等）适合简单静态节点构造。',
    notesEn:
      'Prefer component definitions + mount() for reactive patchProps() updates; lightweight DOM helpers (h(), icon(), button(), tag(), etc.) fit simple static nodes.',
    chips: ['patchProps 局部浅合并', 'PANEL_MOVE_EVENT 跟随', 'renderDurationBar() 复用', 'Mascot 像素引擎'],
    chipsEn: ['patchProps() shallow merge', 'PANEL_MOVE_EVENT', 'renderDurationBar()', 'Mascot engine'],
    presets: [
      {
        id: 'mount-handle',
        label: 'mount()、耗时条与常量复用',
        labelEn: 'mount(), Duration Bar & Constants',
        filenames: { native: 'src/plugin-ui.ts', vue: 'src/PluginUi.vue', react: 'src/PluginUi.tsx' },
        highlightLines: { native: [3, 13], vue: [2, 6], react: [2, 6] },
        code: {
          native: `import { mount, Button, renderDurationBar, BUTTON_CONFIRM_MS, VERSION } from '@rinova/devtools'

export function renderAction(hostEl: HTMLElement) {
  const btn = mount(Button, {
    label: \`确认清理 (\${BUTTON_CONFIRM_MS}ms)\`,
    tone: 'danger',
    confirm: true,
    onClick: () => console.log('confirmed on v' + VERSION)
  }, hostEl)

  btn.patchProps({ size: 'sm' })
  hostEl.appendChild(renderDurationBar(128, 200, '128ms'))
  return () => btn.dispose()
}`,
          vue: `<script setup lang="ts">
import { RdtButton } from '@rinova/devtools-vue'
import { BUTTON_CONFIRM_MS, VERSION } from '@rinova/devtools'
</script>
<template>
  <RdtButton :label="\`执行 (\${BUTTON_CONFIRM_MS}ms)\`" size="sm" confirm @click="console.log(VERSION)" />
</template>`,
          react: `import { RdtButton } from '@rinova/devtools-react'
import { BUTTON_CONFIRM_MS, VERSION } from '@rinova/devtools'

export function ActionBtn() {
  return <RdtButton label={\`执行 (\${BUTTON_CONFIRM_MS}ms)\`} size="sm" confirm onClick={() => console.log(VERSION)} />
}`
        }
      },
      {
        id: 'define-popup-mascot',
        label: 'defineComponent、createPopup 与 Mascot',
        labelEn: 'defineComponent, createPopup & Mascot',
        filenames: { native: 'src/custom-widget.ts', vue: 'src/CustomMascot.vue', react: 'src/CustomMascot.tsx' },
        highlightLines: { native: [3, 17], vue: [2, 6], react: [2, 6] },
        code: {
          native: `import { defineComponent, h, icon, mount, Mascot, mascotOf } from '@rinova/devtools'

const StatusChip = defineComponent<{ text: string }, { click: MouseEvent }, HTMLButtonElement>({
  name: 'StatusChip',
  create(props, emit) {
    const el = h('button', { type: 'button', class: 'rdt-btn rdt-btn--sm', onClick: (e: MouseEvent) => emit('click', e) }, [
      icon('radar', 13),
      h('span', { text: props.text })
    ])
    return {
      el,
      update(next) { el.querySelector('span')!.textContent = next.text }
    }
  }
})

// 挂载像素角色并触发一次性反应：
const bot = mount(Mascot, { avatar: 'bot', size: 48, shadow: true })
mascotOf(bot.el)?.react('cheer')`,
          vue: `<script setup lang="ts">
import { RdtMascot } from '@rinova/devtools-vue'
</script>
<template>
  <RdtMascot avatar="bot" mood="happy" :size="48" shadow interactive />
</template>`,
          react: `import { RdtMascot } from '@rinova/devtools-react'

export function BotBadge() {
  return <RdtMascot avatar="bot" mood="happy" size={48} shadow interactive />
}`
        }
      }
    ]
  }
]

export function findApiMeta(slug?: string): ApiDocMeta {
  return API_CATALOG.find((a) => a.id === slug) ?? API_CATALOG[0]
}
