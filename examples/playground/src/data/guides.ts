import type { FrameworkTab } from '../state'

export interface GuideStep {
  title: string
  desc: string
  codeTitle: Record<FrameworkTab, string>
  code: Record<FrameworkTab, string>
  highlightLines?: Record<FrameworkTab, number[]>
}

export interface GuideArticle {
  slug: string
  order: string
  title: string
  shortTitle: string
  tabLabel: string
  tabLabelEn: string
  summary: string
  verifyNote: string
  verifyAction?: { label: string; pluginId?: string }
  steps: GuideStep[]
}

export const GUIDES: readonly GuideArticle[] = [
  {
    slug: 'quickstart',
    order: '01',
    title: '快速起步：3 分钟完成页面内调试接入',
    shortTitle: '快速起步（安装与挂载）',
    tabLabel: '01 快速起步',
    tabLabelEn: '01 Start',
    summary: '面向首次接入的消费端开发者：按宿主技术栈安装对应包，3 行代码挂载悬浮球与六大内置面板。',
    verifyNote: '当前 Playground 页面即通过相同参数挂载，点击右上角「体验面板」或左下角像素角色即可实时体验。',
    verifyAction: { label: '立即打开现场 DevTools 面板', pluginId: 'network' },
    steps: [
      {
        title: '安装对应包（仅开发依赖或按条件引入）',
        desc: '核心包内置原生 DOM、Shadow DOM 壳层与 34 个 UI 组件；Vue 与 React 适配器负责生命周期与响应式桥接。',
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
        desc: '推荐仅在非生产环境或白名单条件下开启 `enabled`，未开启时不会修改页面 DOM 也不会补丁全局网络接口。',
        codeTitle: {
          native: 'src/main.ts · 原生 DOM',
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
import { createRinovaDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App)
  .use(createRinovaDevtools({
    enabled: import.meta.env.DEV,
    appName: 'Rinova Store',
    theme: 'default'
  }))
  .mount('#app')`,
          react: `import { DevtoolsProvider } from '@rinova/devtools-react'

export function App() {
  return (
    <DevtoolsProvider
      enabled={import.meta.env.DEV}
      appName="Rinova Store"
      theme="default"
    >
      <MainView />
    </DevtoolsProvider>
  )
}`
        }
      },
      {
        title: '使用实例 API 控制开关或读取配置',
        desc: '无需悬浮球时也可通过实例 API 编程唤起面板，或在业务代码中读取实时配置项。',
        codeTitle: {
          native: 'src/devtools.ts · 原生控制',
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
        }
      }
    ]
  },
  {
    slug: 'config-persistence',
    order: '02',
    title: '业务配置与持久化：Schema 驱动与记忆优先级',
    shortTitle: '业务配置与持久化',
    tabLabel: '02 业务配置',
    tabLabelEn: '02 Config',
    summary: '用简洁 Schema 声明环境、开关、超时与敏感字段；用户改动自动持久化，优先于代码默认值。',
    verifyNote: '打开现场 DevTools「配置」面板修改「联调网关」或「Mock 开关」，刷新页面后仍保持你的改动。',
    verifyAction: { label: '打开现场「配置」面板', pluginId: 'config' },
    steps: [
      {
        title: '使用 defineConfig 声明业务配置字段',
        desc: '支持 `text` / `number` / `select` / `switch` 四类字段；敏感临时字段设置 `persist: false` 后只保留在内存。',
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
        }
      },
      {
        title: '在业务请求层实时读取并响应配置变化',
        desc: '持久化值优先级为：`localStorage 已存值 > options.values > field.defaultValue`。通过 `on("config:change")` 即时同步业务状态。',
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

devtools.on('config:change', ({ key, value }) => {
  console.log('配置变更', key, value)
})`,
          vue: `import { useDevtoolsValue } from '@rinova/devtools-vue'

// 响应式 Ref：配置面板修改后组件自动更新
const gateway = useDevtoolsValue('gateway', 'dev')
const mockEnabled = useDevtoolsValue('mockEnabled', false)`,
          react: `import { useDevtoolsValue } from '@rinova/devtools-react'

// React Hook：配置面板修改后自动触发重渲染
export function useGateway() {
  const gateway = useDevtoolsValue('gateway', 'dev')
  const mockEnabled = useDevtoolsValue('mockEnabled', false)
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
    shortTitle: '快捷操作与二次确认',
    tabLabel: '03 快捷操作',
    tabLabelEn: '03 Actions',
    summary: '把切号、清缓存、触发诊断接口等高频操作收敛到「快捷操作」面板与 ⌘K 命令面板，危险动作支持 2.6 秒二次确认。',
    verifyNote: '打开现场 DevTools「快捷操作」面板，点击「恢复默认联调配置」可体验不跳变的两段式危险确认交互。',
    verifyAction: { label: '打开现场「快捷操作」面板', pluginId: 'actions' },
    steps: [
      {
        title: '初始化注册或运行时动态注册快捷动作',
        desc: '设置 `tone: "danger"` 与 `confirm: true` 后，首次点击进入待确认倒计时，再次点击执行。',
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

const { registerAction } = useDevtools()
const dispose = registerAction({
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
  const { registerAction } = useDevtools()
  useEffect(() => registerAction({
    id: 'clear-cache',
    label: '清理业务缓存',
    tone: 'danger',
    confirm: true,
    run: (ctx) => {
      sessionStorage.clear()
      ctx.toast('缓存已清理', 'success')
    }
  }), [registerAction])
}`
        }
      }
    ]
  },
  {
    slug: 'custom-plugins',
    order: '04',
    title: '自定义业务插件扩展：与内置面板平级',
    shortTitle: '自定义业务插件扩展',
    tabLabel: '04 业务插件',
    tabLabelEn: '04 Plugins',
    summary: '通过 `definePlugin({ id, title, render(container, ctx) })` 扩展自有业务调试页，可使用官方组件或挂载 Vue/React 子应用。',
    verifyNote: '现场 DevTools 侧栏中已注册一个真实自定义插件「订单诊断」，可直接点击查看效果。',
    verifyAction: { label: '打开自定义插件「订单诊断」', pluginId: 'order-inspector' },
    steps: [
      {
        title: '编写插件并复用官方内置组件或宿主框架',
        desc: '原生插件推荐直接使用 `@rinova/devtools` 导出的 `Section` / `Table` / `Button` + `mount()`；Vue/React 项目也可在 `container` 内挂子视图并在 `onDispose` 卸载。',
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
        }
      }
    ]
  },
  {
    slug: 'theme-i18n',
    order: '05',
    title: '外观定制与多语言扩展：五主题与单键覆盖',
    shortTitle: '主题、深浅与多语言',
    tabLabel: '05 主题语言',
    tabLabelEn: '05 Theme',
    summary: '支持 `default / emerald / violet / amber / slate` 五套主题与 `dark / light / auto` 正交组合，支持单键覆盖内置文案或注册全新语言。',
    verifyNote: '你可以直接用页面右上角全局控制栏切换 5 套主题、深浅模式和语言，观察整站与面板同步变化。',
    verifyAction: { label: '打开现场「设置」面板', pluginId: 'settings' },
    steps: [
      {
        title: '配置主题、深浅模式与默认语言',
        desc: '默认语言优先级：用户在设置中选择的语言 > `options.locale` > 出厂 `zh-CN`。',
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
  messages: {
    'zh-CN': { 'common.save': '保存草稿' }
  },
  locales: [
    { code: 'fr-FR', label: 'Français', messages: { 'panel.title.network': 'Réseau' } }
  ]
})`,
          vue: `createRinovaDevtools({
  theme: 'violet',
  themeMode: 'auto',
  locale: 'en-US',
  messages: {
    'en-US': { 'common.clear': 'Wipe' }
  }
})`,
          react: `<DevtoolsProvider
  theme="amber"
  themeMode="dark"
  locale="zh-CN"
  messages={{ 'zh-CN': { 'common.save': '保存草稿' } }}
>
  <App />
</DevtoolsProvider>`
        }
      }
    ]
  },
  {
    slug: 'prod-csp',
    order: '06',
    title: '生产环境隔离与严格 CSP 合规接入',
    shortTitle: '生产隔离与严格 CSP',
    tabLabel: '06 生产隔离',
    tabLabelEn: '06 CSP',
    summary: '确保调试面板代码不会进入生产产物，同时满足金融/政务系统对 `style-src` nonce 的安全评审要求。',
    verifyNote: '配合条件动态导入与 styleNonce 注入，可在构建产物中实现调试代码零残留并满足严格 CSP 安全策略。',
    steps: [
      {
        title: '生产环境构建零残留（动态导入 / 构建期裁剪）',
        desc: '避免在生产打包路径中顶层静态 `import` 调试代码；使用条件分支 + 动态 `import()` 让构建器彻底剔除调试包。',
        codeTitle: {
          native: 'src/main.ts · 生产零残留',
          vue: 'src/main.ts · 生产零残留',
          react: 'src/main.tsx · 生产零残留'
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
  const { createRinovaDevtools } = await import('@rinova/devtools-vue')
  app.use(createRinovaDevtools({ appName: 'MyApp' }))
}
app.mount('#app')`,
          react: `const root = createRoot(document.getElementById('root')!)
if (import.meta.env.DEV) {
  const { DevtoolsProvider } = await import('@rinova/devtools-react')
  root.render(<DevtoolsProvider appName="MyApp"><App /></DevtoolsProvider>)
} else {
  root.render(<App />)
}`
        }
      },
      {
        title: '启用严格 CSP 时的 styleNonce 注入',
        desc: '内核样式全部注入 Shadow DOM 唯一 `<style>` 元素且不使用内联 `style="..."` 属性，传入 `styleNonce` 函数即可在 SPA 中动态读取当前页面 nonce。',
        codeTitle: {
          native: 'CSP styleNonce 配置',
          vue: 'CSP styleNonce 配置',
          react: 'CSP styleNonce 配置'
        },
        code: {
          native: `createDevtools({
  styleNonce: () => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? undefined
})`,
          vue: `createRinovaDevtools({
  styleNonce: () => (window as unknown as { __CSP_NONCE__?: string }).__CSP_NONCE__
})`,
          react: `<DevtoolsProvider
  styleNonce={() => document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content') ?? undefined}
>
  <App />
</DevtoolsProvider>`
        }
      }
    ]
  }
]
