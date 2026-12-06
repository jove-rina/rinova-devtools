import type { FrameworkTab } from '../state'

export interface GuideStep {
  title: string
  titleEn: string
  desc: string
  descEn: string
  codeTitle: Record<FrameworkTab, string>
  codeTitleEn?: Record<FrameworkTab, string>
  code: Record<FrameworkTab, string>
  codeEn?: Record<FrameworkTab, string>
  highlightLines?: Record<FrameworkTab, number[]>
}

export interface GuideArticle {
  slug: string
  order: string
  title: string
  titleEn: string
  shortTitle: string
  shortTitleEn: string
  tabLabel: string
  tabLabelEn: string
  summary: string
  summaryEn: string
  verifyNote: string
  verifyNoteEn: string
  verifyAction?: { label: string; labelEn: string; pluginId?: string }
  steps: GuideStep[]
}

export const GUIDES: readonly GuideArticle[] = [
  {
    slug: 'quickstart',
    order: '01',
    title: '快速起步：3 分钟完成页面内调试接入',
    titleEn: 'Quick Start: In-App DevTools in 3 Minutes',
    shortTitle: '快速起步（安装与挂载）',
    shortTitleEn: 'Quick Start (Install & Mount)',
    tabLabel: '01 快速起步',
    tabLabelEn: '01 Start',
    summary: '面向首次接入的消费端开发者：按宿主技术栈安装对应包，3 行代码挂载悬浮球与六大内置面板。',
    summaryEn: 'For first-time integration: install the adapter for your stack and mount the floating launcher plus 6 built-in panels in 3 lines.',
    verifyNote: '当前 Playground 页面即通过相同参数挂载，点击左下角像素角色即可实时体验。',
    verifyNoteEn: 'This Playground mounts with the exact same options—click the bottom-left pixel mascot to try it live.',
    verifyAction: {
      label: '立即打开现场 DevTools 面板',
      labelEn: 'Open Live DevTools Panel',
      pluginId: 'network'
    },
    steps: [
      {
        title: '安装对应包（仅开发依赖或按条件引入）',
        titleEn: 'Install Packages (Dev Dependency or Conditional Import)',
        desc: '核心包内置原生 DOM、Shadow DOM 壳层与 36 个 UI 组件；Vue 与 React 适配器负责生命周期与响应式桥接。',
        descEn: 'The core package ships native DOM, Shadow DOM shell, and 36 UI primitives; Vue and React adapters bridge lifecycle and reactivity.',
        codeTitle: {
          native: 'Terminal · @rinova/devtools',
          vue: 'Terminal · @rinova/devtools-vue',
          react: 'Terminal · @rinova/devtools-react'
        },
        code: {
          native: 'pnpm add -D @rinova/devtools',
          vue: 'pnpm add -D @rinova/devtools @rinova/devtools-vue',
          react: 'pnpm add -D @rinova/devtools @rinova/devtools-react'
        }
      },
      {
        title: '在应用入口创建并挂载实例',
        titleEn: 'Create and Mount Instance at App Entry',
        desc: '推荐仅在非生产环境或白名单条件下开启 `enabled`，未开启时不会修改页面 DOM 也不会补丁全局网络接口。',
        descEn: 'Enable via `enabled` only in non-production or allowlisted sessions; when disabled, zero DOM or global fetch patches occur.',
        codeTitle: {
          native: 'src/main.ts · 原生 DOM',
          vue: 'src/main.ts · Vue 3',
          react: 'src/App.tsx · React 18+'
        },
        codeTitleEn: {
          native: 'src/main.ts · Native DOM',
          vue: 'src/main.ts · Vue 3',
          react: 'src/App.tsx · React 18+'
        },
        highlightLines: {
          native: [4, 7],
          vue: [6, 7],
          react: [5, 7]
        },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

const devtools = createDevtools({
  enabled: import.meta.env.DEV,
  appName: 'Rinova Store',
  theme: 'default',
  themeMode: 'dark'
})

devtools.mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App)
  .use(createVueDevtools({
    enabled: import.meta.env.DEV,
    appName: 'Rinova Store',
    theme: 'default'
  }))
  .mount('#app')`,
          react: `import { RinovaDevtools } from '@rinova/devtools-react'

export function App() {
  return (
    <RinovaDevtools
      enabled={import.meta.env.DEV}
      appName="Rinova Store"
      theme="default"
    >
      <MainView />
    </RinovaDevtools>
  )
}`
        }
      },
      {
        title: '使用实例 API 控制开关或读取配置',
        titleEn: 'Control Panel & Read Values via Instance API',
        desc: '无需悬浮球时也可通过实例 API 编程唤起面板，或在业务代码中读取实时配置项。',
        descEn: 'Programmatically open panels or read live config values anywhere in app code, even without a launcher.',
        codeTitle: {
          native: 'src/devtools.ts · 原生控制',
          vue: 'src/views/Header.vue · useDevtools()',
          react: 'src/components/Header.tsx · useDevtools()'
        },
        codeTitleEn: {
          native: 'src/devtools.ts · Native Control',
          vue: 'src/views/Header.vue · useDevtools()',
          react: 'src/components/Header.tsx · useDevtools()'
        },
        code: {
          native: `devtools.open('network')
const gateway = devtools.getValue('gateway', 'dev')`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { open, getValue } = useDevtools()
const gateway = getValue('gateway', 'dev')
</script>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

function DebugTrigger() {
  const { open, getValue } = useDevtools()
  const gateway = getValue('gateway', 'dev')
  return <button onClick={() => open('network')}>网络 ({gateway})</button>
}`
        },
        codeEn: {
          native: `devtools.open('network')
const gateway = devtools.getValue('gateway', 'dev')`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { open, getValue } = useDevtools()
const gateway = getValue('gateway', 'dev')
</script>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

function DebugTrigger() {
  const { open, getValue } = useDevtools()
  const gateway = getValue('gateway', 'dev')
  return <button onClick={() => open('network')}>Network ({gateway})</button>
}`
        }
      }
    ]
  },
  {
    slug: 'config-persistence',
    order: '02',
    title: '业务配置与持久化：Schema 驱动与记忆优先级',
    titleEn: 'Config & Persistence: Schema-Driven Overrides',
    shortTitle: '业务配置与持久化',
    shortTitleEn: 'Config & Persistence',
    tabLabel: '02 业务配置',
    tabLabelEn: '02 Config',
    summary: '用简洁 Schema 声明环境、开关、超时与敏感字段；用户改动自动持久化，优先于代码默认值。',
    summaryEn: 'Declare environments, switches, timeouts, and ephemeral secrets with a concise schema; user edits persist automatically over code defaults.',
    verifyNote: '打开现场 DevTools「配置」面板修改「联调网关」或「Mock 开关」，刷新页面后仍保持你的改动。',
    verifyNoteEn: 'Open the live DevTools Config panel, toggle Gateway or Mock, and reload—your choices persist across reloads.',
    verifyAction: {
      label: '打开现场「配置」面板',
      labelEn: 'Open Live Config Panel',
      pluginId: 'config'
    },
    steps: [
      {
        title: '使用 defineConfig 声明业务配置字段',
        titleEn: 'Declare Config Fields with defineConfig',
        desc: '支持 `text` / `number` / `select` / `switch` 四类字段；敏感临时字段设置 `persist: false` 后只保留在内存。',
        descEn: 'Supports `text`, `number`, `select`, and `switch` fields; set `persist: false` on sensitive tokens to keep them in memory only.',
        codeTitle: {
          native: 'src/devtools-config.ts',
          vue: 'src/devtools-config.ts',
          react: 'src/devtools-config.ts'
        },
        highlightLines: {
          native: [11],
          vue: [11],
          react: [11]
        },
        code: {
          native: `import { defineConfig } from '@rinova/devtools'

export const config = defineConfig([
  {
    key: 'gateway',
    label: '联调网关',
    type: 'select',
    defaultValue: 'dev',
    options: [
      { label: 'DEV 环境', value: 'dev' },
      { label: 'GRAY 灰度', value: 'gray' }
    ]
  },
  { key: 'mockEnabled', label: '启用 Mock', type: 'switch', defaultValue: false },
  { key: 'debugToken', label: '临时 Token', type: 'text', persist: false }
])`,
          vue: `import { defineConfig } from '@rinova/devtools'

export const config = defineConfig([
  {
    key: 'gateway',
    label: '联调网关',
    type: 'select',
    defaultValue: 'dev',
    options: [
      { label: 'DEV 环境', value: 'dev' },
      { label: 'GRAY 灰度', value: 'gray' }
    ]
  },
  { key: 'mockEnabled', label: '启用 Mock', type: 'switch', defaultValue: false },
  { key: 'debugToken', label: '临时 Token', type: 'text', persist: false }
])`,
          react: `import { defineConfig } from '@rinova/devtools'

export const config = defineConfig([
  {
    key: 'gateway',
    label: '联调网关',
    type: 'select',
    defaultValue: 'dev',
    options: [
      { label: 'DEV 环境', value: 'dev' },
      { label: 'GRAY 灰度', value: 'gray' }
    ]
  },
  { key: 'mockEnabled', label: '启用 Mock', type: 'switch', defaultValue: false },
  { key: 'debugToken', label: '临时 Token', type: 'text', persist: false }
])`
        },
        codeEn: {
          native: `import { defineConfig } from '@rinova/devtools'

export const config = defineConfig([
  {
    key: 'gateway',
    label: 'Debug Gateway',
    type: 'select',
    defaultValue: 'dev',
    options: [
      { label: 'DEV Environment', value: 'dev' },
      { label: 'GRAY Canary', value: 'gray' }
    ]
  },
  { key: 'mockEnabled', label: 'Enable Mock', type: 'switch', defaultValue: false },
  { key: 'debugToken', label: 'Temp Token', type: 'text', persist: false }
])`,
          vue: `import { defineConfig } from '@rinova/devtools'

export const config = defineConfig([
  {
    key: 'gateway',
    label: 'Debug Gateway',
    type: 'select',
    defaultValue: 'dev',
    options: [
      { label: 'DEV Environment', value: 'dev' },
      { label: 'GRAY Canary', value: 'gray' }
    ]
  },
  { key: 'mockEnabled', label: 'Enable Mock', type: 'switch', defaultValue: false },
  { key: 'debugToken', label: 'Temp Token', type: 'text', persist: false }
])`,
          react: `import { defineConfig } from '@rinova/devtools'

export const config = defineConfig([
  {
    key: 'gateway',
    label: 'Debug Gateway',
    type: 'select',
    defaultValue: 'dev',
    options: [
      { label: 'DEV Environment', value: 'dev' },
      { label: 'GRAY Canary', value: 'gray' }
    ]
  },
  { key: 'mockEnabled', label: 'Enable Mock', type: 'switch', defaultValue: false },
  { key: 'debugToken', label: 'Temp Token', type: 'text', persist: false }
])`
        }
      },
      {
        title: '在业务请求层实时读取并响应配置变化',
        titleEn: 'Read & Subscribe to Config Changes in Request Layer',
        desc: '持久化值优先级为：`localStorage 已存值 > options.values > field.defaultValue`。通过 `on("config:change")` 即时同步业务状态。',
        descEn: 'Resolution priority: `persisted localStorage > options.values > field.defaultValue`. Listen to `on("config:change")` to react immediately.',
        codeTitle: {
          native: 'src/api/client.ts',
          vue: 'src/composables/useGateway.ts',
          react: 'src/hooks/useGateway.ts'
        },
        code: {
          native: `export function getApiBaseUrl() {
  const env = devtools.getValue('gateway', 'dev')
  return env === 'gray' ? 'https://gray.api.example.com' : 'https://dev.api.example.com'
}

devtools.on('config:change', ({ changed, values }) => {
  console.log('配置变更', changed, values[changed])
})`,
          vue: `import { computed } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'

// 响应式快照：配置面板修改后自动更新
const { values } = useDevtools()
const gateway = computed(() => values.value.gateway ?? 'dev')
const mockEnabled = computed(() => Boolean(values.value.mockEnabled))`,
          react: `import { useDevtools } from '@rinova/devtools-react'

// React Hook：配置面板修改后自动触发重渲染
export function useGateway() {
  const { values } = useDevtools()
  const gateway = values.gateway ?? 'dev'
  const mockEnabled = Boolean(values.mockEnabled)
  return { gateway, mockEnabled }
}`
        },
        codeEn: {
          native: `export function getApiBaseUrl() {
  const env = devtools.getValue('gateway', 'dev')
  return env === 'gray' ? 'https://gray.api.example.com' : 'https://dev.api.example.com'
}

devtools.on('config:change', ({ changed, values }) => {
  console.log('Config changed', changed, values[changed])
})`,
          vue: `import { computed } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'

// Reactive snapshot: auto-updates whenever Config panel changes
const { values } = useDevtools()
const gateway = computed(() => values.value.gateway ?? 'dev')
const mockEnabled = computed(() => Boolean(values.value.mockEnabled))`,
          react: `import { useDevtools } from '@rinova/devtools-react'

// React Hook: re-renders automatically on Config panel updates
export function useGateway() {
  const { values } = useDevtools()
  const gateway = values.gateway ?? 'dev'
  const mockEnabled = Boolean(values.mockEnabled)
  return { gateway, mockEnabled }
}`
        }
      }
    ]
  },
  {
    slug: 'actions-confirm',
    order: '03',
    title: '快捷操作与二次确认：团队高频动作统一入口',
    titleEn: 'Quick Actions & Two-Step Confirmation',
    shortTitle: '快捷操作与二次确认',
    shortTitleEn: 'Actions & Confirmation',
    tabLabel: '03 快捷操作',
    tabLabelEn: '03 Actions',
    summary: '把切号、清缓存、触发诊断接口等高频操作收敛到「快捷操作」面板与 ⌘K 命令面板，危险动作支持 2.6 秒二次确认。',
    summaryEn: 'Unify account switching, cache clearing, and diagnostic triggers inside the Actions panel and ⌘K palette with 2.6s danger confirmation.',
    verifyNote: '打开现场 DevTools「快捷操作」面板，点击「恢复默认联调配置」可体验不跳变的两段式危险确认交互。',
    verifyNoteEn: 'Open the live Actions panel and click "Reset Default Debug Config" to test the layout-stable two-step danger confirmation.',
    verifyAction: {
      label: '打开现场「快捷操作」面板',
      labelEn: 'Open Live Actions Panel',
      pluginId: 'actions'
    },
    steps: [
      {
        title: '初始化注册或运行时动态注册快捷动作',
        titleEn: 'Register Actions on Init or Dynamically at Runtime',
        desc: '设置 `tone: "danger"` 与 `confirm: true` 后，首次点击进入待确认倒计时，再次点击执行。',
        descEn: 'With `tone: "danger"` and `confirm: true`, the first click arms a countdown and the second click executes.',
        codeTitle: {
          native: 'src/devtools-actions.ts',
          vue: 'src/devtools-actions.ts',
          react: 'src/devtools-actions.tsx'
        },
        highlightLines: {
          native: [5, 6],
          vue: [5, 6],
          react: [8, 9]
        },
        code: {
          native: `devtools.registerAction({
  id: 'clear-cache',
  label: '清理业务缓存',
  description: '清空本地会话草稿并重置配置（不可撤销）',
  tone: 'danger',
  confirm: true,
  run(ctx) {
    sessionStorage.clear()
    ctx.devtools.resetConfig()
    ctx.toast('缓存与配置已清理', 'success')
  }
})`,
          vue: `import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const dispose = devtools.registerAction({
  id: 'clear-cache',
  label: '清理业务缓存',
  tone: 'danger',
  confirm: true,
  run(ctx) {
    sessionStorage.clear()
    ctx.toast('缓存已清理', 'success')
  }
})`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function useClearAction() {
  const { devtools } = useDevtools()
  useEffect(() => devtools.registerAction({
    id: 'clear-cache',
    label: '清理业务缓存',
    tone: 'danger',
    confirm: true,
    run: (ctx) => {
      sessionStorage.clear()
      ctx.toast('缓存已清理', 'success')
    }
  }), [devtools])
}`
        },
        codeEn: {
          native: `devtools.registerAction({
  id: 'clear-cache',
  label: 'Clear Business Cache',
  description: 'Clear session drafts and reset config (irreversible)',
  tone: 'danger',
  confirm: true,
  run(ctx) {
    sessionStorage.clear()
    ctx.devtools.resetConfig()
    ctx.toast('Cache and config cleared', 'success')
  }
})`,
          vue: `import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const dispose = devtools.registerAction({
  id: 'clear-cache',
  label: 'Clear Business Cache',
  tone: 'danger',
  confirm: true,
  run(ctx) {
    sessionStorage.clear()
    ctx.toast('Cache cleared', 'success')
  }
})`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function useClearAction() {
  const { devtools } = useDevtools()
  useEffect(() => devtools.registerAction({
    id: 'clear-cache',
    label: 'Clear Business Cache',
    tone: 'danger',
    confirm: true,
    run: (ctx) => {
      sessionStorage.clear()
      ctx.toast('Cache cleared', 'success')
    }
  }), [devtools])
}`
        }
      }
    ]
  },
  {
    slug: 'custom-plugins',
    order: '04',
    title: '自定义业务插件扩展：与内置面板平级',
    titleEn: 'Custom Business Plugins: First-Class Panels',
    shortTitle: '自定义业务插件扩展',
    shortTitleEn: 'Custom Business Plugins',
    tabLabel: '04 业务插件',
    tabLabelEn: '04 Plugins',
    summary: '通过 `definePlugin({ id, title, render(container, ctx) })` 扩展自有业务调试页，可使用官方组件或挂载 Vue/React 子应用。',
    summaryEn: 'Add domain-specific debug panels via `definePlugin({ id, title, render(container, ctx) })` using built-in primitives or mounted Vue/React sub-apps.',
    verifyNote: '现场 DevTools 侧栏中已注册一个真实自定义插件「订单诊断」，可直接点击查看效果。',
    verifyNoteEn: 'A real custom plugin ("Order Inspector") is already registered in the live DevTools sidebar—click to inspect it.',
    verifyAction: {
      label: '打开自定义插件「订单诊断」',
      labelEn: 'Open Custom "Order Inspector" Plugin',
      pluginId: 'order-inspector'
    },
    steps: [
      {
        title: '编写插件并复用官方内置组件或宿主框架',
        titleEn: 'Author Plugins with Built-in Primitives or Host Framework',
        desc: '原生插件推荐直接使用 `@rinova/devtools` 导出的 `Section` / `Table` / `Button` + `mount()`；Vue/React 项目也可在 `container` 内挂子视图并在 `onDispose` 卸载。',
        descEn: 'Use `Section` / `Table` / `Button` + `mount()` from `@rinova/devtools` directly, or mount a Vue/React sub-tree inside `container` and unmount in `onDispose`.',
        codeTitle: {
          native: 'src/plugins/order-plugin.ts',
          vue: 'src/plugins/order-plugin.ts',
          react: 'src/plugins/order-plugin.tsx'
        },
        code: {
          native: `import { definePlugin, mount, Section, Button } from '@rinova/devtools'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const btn = mount(Button, {
      label: '刷新当前环境订单',
      tone: 'primary',
      onClick: () => ctx.toast('当前网关：' + ctx.getValue('gateway', 'dev'), 'info')
    })
    const sec = mount(Section, { title: '订单速查', content: btn.el }, container)
    ctx.onDispose(() => { btn.dispose(); sec.dispose() })
  }
})`,
          vue: `import { createApp } from 'vue'
import { definePlugin } from '@rinova/devtools'
import OrderInspectorPanel from './OrderInspectorPanel.vue'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const subApp = createApp(OrderInspectorPanel, { ctx })
    subApp.mount(container)
    ctx.onDispose(() => subApp.unmount())
  }
})`,
          react: `import { createRoot } from 'react-dom/client'
import { definePlugin } from '@rinova/devtools'
import { OrderInspectorPanel } from './OrderInspectorPanel'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const root = createRoot(container)
    root.render(<OrderInspectorPanel ctx={ctx} />)
    ctx.onDispose(() => root.unmount())
  }
})`
        },
        codeEn: {
          native: `import { definePlugin, mount, Section, Button } from '@rinova/devtools'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: 'Order Inspector',
  icon: 'layers',
  render(container, ctx) {
    const btn = mount(Button, {
      label: 'Refresh Env Orders',
      tone: 'primary',
      onClick: () => ctx.toast('Gateway: ' + ctx.getValue('gateway', 'dev'), 'info')
    })
    const sec = mount(Section, { title: 'Quick Check', content: btn.el }, container)
    ctx.onDispose(() => { btn.dispose(); sec.dispose() })
  }
})`,
          vue: `import { createApp } from 'vue'
import { definePlugin } from '@rinova/devtools'
import OrderInspectorPanel from './OrderInspectorPanel.vue'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: 'Order Inspector',
  icon: 'layers',
  render(container, ctx) {
    const subApp = createApp(OrderInspectorPanel, { ctx })
    subApp.mount(container)
    ctx.onDispose(() => subApp.unmount())
  }
})`,
          react: `import { createRoot } from 'react-dom/client'
import { definePlugin } from '@rinova/devtools'
import { OrderInspectorPanel } from './OrderInspectorPanel'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: 'Order Inspector',
  icon: 'layers',
  render(container, ctx) {
    const root = createRoot(container)
    root.render(<OrderInspectorPanel ctx={ctx} />)
    ctx.onDispose(() => root.unmount())
  }
})`
        }
      }
    ]
  },
  {
    slug: 'theme-i18n',
    order: '05',
    title: '外观定制与多语言扩展：五主题与单键覆盖',
    titleEn: 'Theming & i18n: 5 Built-in Themes & Per-Key Overrides',
    shortTitle: '主题、深浅与多语言',
    shortTitleEn: 'Themes, Modes & i18n',
    tabLabel: '05 主题语言',
    tabLabelEn: '05 Theme',
    summary: '支持 `default / emerald / violet / amber / slate` 五套主题与 `dark / light / auto` 正交组合，支持单键覆盖内置文案或注册全新语言。',
    summaryEn: 'Combine 5 built-in themes (`default / emerald / violet / amber / slate`) with `dark / light / auto`, override single message keys, or register new locales.',
    verifyNote: '你可以直接用页面右上角全局控制栏切换 5 套主题、深浅模式和语言，观察整站与面板同步变化。',
    verifyNoteEn: 'Use the top-right global controls to switch themes, Dark/Light mode, or language and watch both Playground and DevTools sync live.',
    verifyAction: {
      label: '打开现场「设置」面板',
      labelEn: 'Open Live Settings Panel',
      pluginId: 'settings'
    },
    steps: [
      {
        title: '配置主题、深浅模式与默认语言',
        titleEn: 'Configure Theme, Mode, and Default Locale',
        desc: '默认语言优先级：用户在设置中选择的语言 > `options.locale` > 出厂 `zh-CN`。',
        descEn: 'Locale priority: user preference in Settings > `options.locale` > default `zh-CN`.',
        codeTitle: {
          native: 'src/devtools-theme-i18n.ts',
          vue: 'src/main.ts',
          react: 'src/App.tsx'
        },
        code: {
          native: `createDevtools({
  theme: 'emerald',
  themeMode: 'dark',
  locale: 'zh-CN',
  locales: [
    { code: 'fr-FR', label: 'Français' }
  ],
  messages: {
    'zh-CN': { 'common.save': '保存草稿' },
    'fr-FR': { 'panel.title.network': 'Réseau' }
  }
})`,
          vue: `createVueDevtools({
  theme: 'violet',
  themeMode: 'auto',
  locale: 'en-US',
  messages: {
    'en-US': { 'common.clear': 'Wipe' }
  }
})`,
          react: `<RinovaDevtools
  theme="amber"
  themeMode="dark"
  locale="zh-CN"
  messages={{ 'zh-CN': { 'common.save': '保存草稿' } }}
>
  <App />
</RinovaDevtools>`
        }
      }
    ]
  },
  {
    slug: 'prod-csp',
    order: '06',
    title: '生产环境隔离与严格 CSP 合规接入',
    titleEn: 'Production Isolation & Strict CSP Compliance',
    shortTitle: '生产隔离与严格 CSP',
    shortTitleEn: 'Prod Isolation & Strict CSP',
    tabLabel: '06 生产隔离',
    tabLabelEn: '06 CSP',
    summary: '确保调试面板代码不会进入生产产物，同时满足金融/政务系统对 `style-src` nonce 的安全评审要求。',
    summaryEn: 'Guarantee zero devtools code in production bundles while satisfying strict `style-src` nonce security policies.',
    verifyNote: '配合条件动态导入与 styleNonce 注入，可在构建产物中实现调试代码零残留并满足严格 CSP 安全策略。',
    verifyNoteEn: 'Combine conditional dynamic `import()` with `styleNonce` for zero-residue production builds and strict CSP compliance.',
    steps: [
      {
        title: '生产环境构建零残留（动态导入 / 构建期裁剪）',
        titleEn: 'Zero-Residue Production Builds (Dynamic Import / Tree-Shaking)',
        desc: '避免在生产打包路径中顶层静态 `import` 调试代码；使用条件分支 + 动态 `import()` 让构建器彻底剔除调试包。',
        descEn: 'Avoid top-level static imports in production entry points; gate with a conditional dynamic `import()` so bundlers eliminate the chunk.',
        codeTitle: {
          native: 'src/main.ts · 生产零残留',
          vue: 'src/main.ts · 生产零残留',
          react: 'src/main.tsx · 生产零残留'
        },
        codeTitleEn: {
          native: 'src/main.ts · Zero-Residue Prod',
          vue: 'src/main.ts · Zero-Residue Prod',
          react: 'src/main.tsx · Zero-Residue Prod'
        },
        highlightLines: {
          native: [1, 2],
          vue: [3, 4],
          react: [3, 4]
        },
        code: {
          native: `if (import.meta.env.DEV) {
  const { createDevtools } = await import('@rinova/devtools')
  createDevtools({ appName: 'MyApp' }).mount()
}`,
          vue: `const app = createApp(App)
if (import.meta.env.DEV) {
  const { createVueDevtools } = await import('@rinova/devtools-vue')
  app.use(createVueDevtools({ appName: 'MyApp' }))
}
app.mount('#app')`,
          react: `const root = createRoot(document.getElementById('root')!)
if (import.meta.env.DEV) {
  const { RinovaDevtools } = await import('@rinova/devtools-react')
  root.render(<RinovaDevtools appName="MyApp"><App /></RinovaDevtools>)
} else {
  root.render(<App />)
}`
        }
      },
      {
        title: '启用严格 CSP 时的 styleNonce 注入',
        titleEn: 'styleNonce Injection for Strict CSP',
        desc: '内核样式全部注入 Shadow DOM 唯一 `<style>` 元素且不使用内联 `style="..."` 属性，传入 `styleNonce` 函数即可在 SPA 中动态读取当前页面 nonce。',
        descEn: 'All core styles inject into a single Shadow DOM `<style>` element with no inline `style="..."` attributes; pass a `styleNonce` getter to read dynamic per-page nonces.',
        codeTitle: {
          native: 'CSP styleNonce 配置',
          vue: 'CSP styleNonce 配置',
          react: 'CSP styleNonce 配置'
        },
        codeTitleEn: {
          native: 'CSP styleNonce Config',
          vue: 'CSP styleNonce Config',
          react: 'CSP styleNonce Config'
        },
        code: {
          native: `createDevtools({
  styleNonce: () => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? ''
})`,
          vue: `createVueDevtools({
  styleNonce: () => (window as unknown as { __CSP_NONCE__?: string }).__CSP_NONCE__ ?? ''
})`,
          react: `<RinovaDevtools
  styleNonce={() => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? ''}
>
  <App />
</RinovaDevtools>`
        }
      }
    ]
  }
]
