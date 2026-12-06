import type { BuiltinPluginId } from '@rinova/devtools'
import type { FrameworkTab } from '../state'

export type PluginGroupId = 'builtin' | 'custom'

export interface PluginGuideStep {
  title: string
  titleEn: string
  desc: string
  descEn: string
  presetIndex?: number
}

export interface PluginSpecRow {
  name: string
  type: string
  desc: string
  descEn: string
}

export interface PluginCodePreset {
  id: string
  label: string
  labelEn: string
  code: Record<FrameworkTab, string>
  filenames?: Partial<Record<FrameworkTab, string>>
  highlightLines?: Partial<Record<FrameworkTab, number[]>>
}

export interface PluginDocMeta {
  id: string
  group: PluginGroupId
  name: string
  zhName: string
  tag: string
  builtinId?: BuiltinPluginId
  summary: string
  summaryEn: string
  steps: PluginGuideStep[]
  specs: PluginSpecRow[]
  boundary: string
  boundaryEn: string
  chips: string[]
  chipsEn: string[]
  presets: PluginCodePreset[]
}

export const PLUGIN_GROUPS: ReadonlyArray<{
  id: PluginGroupId
  labelZh: string
  labelEn: string
  count: number
}> = [
  { id: 'builtin', labelZh: '内置插件', labelEn: 'Built-in', count: 6 },
  { id: 'custom', labelZh: '自定义插件', labelEn: 'Custom', count: 4 }
]

export const PLUGINS_CATALOG: readonly PluginDocMeta[] = [
  {
    id: 'config',
    group: 'builtin',
    name: 'Config',
    zhName: '配置面板',
    tag: "builtin: 'config'",
    builtinId: 'config',
    summary:
      '基于 Schema 声明的运行时调试配置面板，用于在本地 / 测试 / 灰度 / Mock 间热切换常量而无需重启构建。支持按 groups 分组、即时持久化与敏感字段内存隔离。',
    summaryEn:
      'Schema-driven runtime constants panel for hot-switching gateways, feature flags, and mocks without rebuilding. Supports groups, instant persistence, and memory-only secrets.',
    steps: [
      {
        title: '用 defineConfig 与 groups 声明分组和字段',
        titleEn: 'Declare groups and fields with defineConfig',
        desc: '在初始化传入 groups 与 config；字段中的 group 需与 groups[].id 对应（未匹配分组会自动排在末尾），敏感 Token 记得加上 persist: false。',
        descEn: 'Pass groups and config on init; match field.group to groups[].id (unmatched groups append at the end) and set persist: false on tokens.',
        presetIndex: 0
      },
      {
        title: '在请求拦截器或业务组件中读取与响应变更',
        titleEn: 'Read values & react in interceptors or components',
        desc: '非响应式逻辑用 devtools.getValue(key, fallback)；Vue / React 组件直接解构 useDevtools() 的响应式 values，或监听 config:change 刷新客户端。',
        descEn: 'Use devtools.getValue(key, fallback) in interceptors, reactive values from useDevtools() in Vue/React, or subscribe to config:change.',
        presetIndex: 1
      },
      {
        title: '分模块懒加载时用 registerConfigField 追加字段',
        titleEn: 'Append module fields lazily via registerConfigField',
        desc: '子路由加载后再调用 devtools.registerConfigField(field)，会自动恢复用户此前保存的历史值并返回注销函数。',
        descEn: 'Call devtools.registerConfigField(field) after lazy module load; saved local values are automatically restored and a disposer is returned.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: 'select',
        type: 'options + allowCustom?',
        desc: '预设下拉选择；开启 allowCustom: true 后渲染为可自由输入的组合框，支持运行时新增并删除自定义选项。',
        descEn: 'Preset dropdown; allowCustom: true turns it into a combobox supporting custom runtime values.'
      },
      {
        name: 'text / textarea',
        type: 'copyable? · mono? · rows?',
        desc: '单行/多行文本；text 设置 copyable: true 时渲染只读带复制按钮，适合 Token、灰度号与 JSON 文本。',
        descEn: 'Single/multi-line text; copyable: true on text renders read-only with a copy button for tokens or IDs.'
      },
      {
        name: 'number / switch',
        type: 'min / max / step · boolean',
        desc: '数值微调与布尔开关（行式布局，描述在左、开关在右）；未传 defaultValue 时回落类型零值（"" / 0 / false）。',
        descEn: 'Numeric input with min/max/step and horizontal boolean switch; falls back to type zero values.'
      },
      {
        name: 'persist',
        type: 'boolean (default true)',
        desc: '设为 false 时值仅存当前会话内存、旁显「仅本页」徽标，刷新恢复默认值，避免敏感凭证写入 localStorage。',
        descEn: 'When false, keeps values in memory only with a "Session only" badge and clears any previously stored entry.'
      },
      {
        name: '取值优先级',
        type: 'localStorage > values > defaultValue > 零值',
        desc: '用户改过的值优先级最高；点击底部「恢复默认」或调用 devtools.resetConfig() 可清空本地记忆回到默认。',
        descEn: 'Saved user edits win over code defaults; footer "Reset" or devtools.resetConfig() restores defaults.'
      }
    ],
    boundary:
      '配置面板不是业务表单：不支持异步校验或字段联动禁用；没有 type: "toggle"（布尔配置请使用 switch）；所有改动先写 localStorage 再同步派发 config:change（即使 enabled: false，getValue() 仍可安全读取）。',
    boundaryEn:
      'Not a general form engine: no async validators; no "toggle" field type (use "switch"); writes persist before synchronously emitting config:change (getValue() stays safe even when enabled: false).',
    chips: ['groups 分组排序', 'persist: false 内存隔离', 'registerConfigField 动态注册', '先落盘再派发 config:change'],
    chipsEn: ['Ordered groups', 'persist: false memory-only', 'registerConfigField()', 'Persist-before-emit'],
    presets: [
      {
        id: 'schema',
        label: '完整 Schema 与分组接入',
        labelEn: 'Full Schema & Groups Setup',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 22], vue: [5, 22], react: [5, 22] },
        code: {
          native: `import { createDevtools, defineConfig } from '@rinova/devtools'

export const devtools = createDevtools({
  appName: 'Order Console',
  groups: [
    { id: 'env', label: '环境与网关', description: '接口联调开关' },
    { id: 'auth', label: '临时凭证' }
  ],
  config: defineConfig([
    {
      key: 'gateway',
      label: '联调网关',
      type: 'select',
      allowCustom: true,
      group: 'env',
      defaultValue: 'dev',
      options: [
        { label: 'DEV 环境', value: 'dev' },
        { label: 'GRAY 灰度', value: 'gray' }
      ]
    },
    { key: 'timeoutMs', label: '超时阈值 (ms)', type: 'number', min: 300, max: 30000, step: 100, group: 'env', defaultValue: 3000 },
    { key: 'mockEnabled', label: '启用 Mock', type: 'switch', group: 'env', defaultValue: false },
    { key: 'headersJson', label: '附加请求头', type: 'textarea', mono: true, rows: 3, group: 'env' },
    { key: 'debugToken', label: '临时 Token', type: 'text', copyable: true, persist: false, group: 'auth' }
  ])
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import { defineConfig } from '@rinova/devtools'
import App from './App.vue'

const app = createApp(App)
app.use(createVueDevtools({
  appName: 'Order Console',
  groups: [{ id: 'env', label: '环境与网关' }],
  config: defineConfig([
    {
      key: 'gateway',
      label: '联调网关',
      type: 'select',
      allowCustom: true,
      group: 'env',
      defaultValue: 'dev',
      options: [{ label: 'DEV', value: 'dev' }, { label: 'GRAY', value: 'gray' }]
    },
    { key: 'mockEnabled', label: '启用 Mock', type: 'switch', group: 'env', defaultValue: false },
    { key: 'debugToken', label: '临时 Token', type: 'text', persist: false }
  ])
}))
app.mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'
import { defineConfig } from '@rinova/devtools'

const { Provider } = createReactDevtools({
  appName: 'Order Console',
  groups: [{ id: 'env', label: '环境与网关' }],
  config: defineConfig([
    {
      key: 'gateway',
      label: '联调网关',
      type: 'select',
      allowCustom: true,
      group: 'env',
      defaultValue: 'dev',
      options: [{ label: 'DEV', value: 'dev' }, { label: 'GRAY', value: 'gray' }]
    },
    { key: 'mockEnabled', label: '启用 Mock', type: 'switch', group: 'env', defaultValue: false },
    { key: 'debugToken', label: '临时 Token', type: 'text', persist: false }
  ])
})

export function App() {
  return <Provider><MainWorkspace /></Provider>
}`
        }
      },
      {
        id: 'read-write',
        label: '业务读写、监听与动态字段',
        labelEn: 'Read, Listen & Dynamic Field',
        filenames: { native: 'src/http-client.ts', vue: 'src/Toolbar.vue', react: 'src/Toolbar.tsx' },
        highlightLines: { native: [3, 12], vue: [3, 8], react: [3, 9] },
        code: {
          native: `import { devtools } from './devtools'

// 1. 在请求拦截器中读取（非响应式）
const gateway = devtools.getValue<string>('gateway', 'dev')
const mockOn = devtools.getValue<boolean>('mockEnabled', false)

// 2. 监听用户或代码修改（先落盘再触发）
const off = devtools.on('config:change', ({ values, changed, source }) => {
  if (changed === 'gateway') console.log('切换网关:', values.gateway, source)
})

// 3. 模块懒加载后动态追加字段
const removeField = devtools.registerConfigField({
  key: 'traceSql',
  label: '打印 SQL 耗时',
  type: 'switch',
  defaultValue: false
})`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { values, setValue, devtools } = useDevtools()
const stopField = devtools.registerConfigField({
  key: 'traceSql',
  label: '打印 SQL 耗时',
  type: 'switch',
  defaultValue: false
})
</script>

<template>
  <button @click="setValue('mockEnabled', !values.mockEnabled)">
    网关: {{ values.gateway }} · Mock: {{ values.mockEnabled }}
  </button>
</template>`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function Toolbar() {
  const { values, setValue, devtools } = useDevtools()
  useEffect(() => devtools.registerConfigField({
    key: 'traceSql',
    label: '打印 SQL 耗时',
    type: 'switch',
    defaultValue: false
  }), [devtools])

  return (
    <button onClick={() => setValue('mockEnabled', !values.mockEnabled)}>
      网关: {String(values.gateway)} · Mock: {String(values.mockEnabled)}
    </button>
  )
}`
        }
      }
    ]
  },
  {
    id: 'actions',
    group: 'builtin',
    name: 'Actions',
    zhName: '快捷操作',
    tag: "builtin: 'actions'",
    builtinId: 'actions',
    summary:
      '将高频调试指令（触发测试请求、清缓存、切账号、重置调试状态）收敛为单卡一体的快捷动作列表，支持危险态提示、2.6 秒两段式防误触确认与异常自动 Toast。',
    summaryEn:
      'Collects frequent debug commands into single-card executable actions with danger styling, 2600ms two-step confirm countdown, and automatic error toast capture.',
    steps: [
      {
        title: '在初始化配置 static actions 列表',
        titleEn: 'Declare static actions in createDevtools options',
        desc: '每项只需 id、label 与 run(ctx)；不可逆动作建议设 tone: "danger" 与 confirm: true（或自定义确认文案）。',
        descEn: 'Provide id, label, and run(ctx); add tone: "danger" and confirm: true (or custom text) for destructive actions.',
        presetIndex: 0
      },
      {
        title: '在 run(ctx) 中联动配置、面板与剪贴板',
        titleEn: 'Use DevtoolsActionContext inside run(ctx)',
        desc: 'ctx 内置 getValue / setValue / open / close / toast / copy / devtools，且异步抛错会被自动捕获并 Toast。',
        descEn: 'ctx provides getValue/setValue/open/close/toast/copy/devtools, and thrown errors are automatically caught and toasted.',
        presetIndex: 0
      },
      {
        title: '页面或模块挂载后用 registerAction() 动态注入',
        titleEn: 'Inject page-scoped actions via registerAction()',
        desc: '调用 devtools.registerAction(action) 会在面板和 ⌘K 命令面板同步生效，组件卸载时调用返回的 disposer 即可移除。',
        descEn: 'devtools.registerAction(action) updates both Actions and Command Palette live, returning a disposer for unmount cleanup.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: 'id / label / description / icon',
        type: 'string · IconName?',
        desc: '动作唯一标识、标题、辅助说明与左侧图标（如 "zap" / "trash" / "refresh-cw"）。',
        descEn: 'Action ID, title, helper text, and optional IconName (e.g. "zap", "trash", "refresh-cw").'
      },
      {
        name: 'tone / confirm',
        type: "'default'|'danger' · boolean|string",
        desc: 'confirm 开启两段式确认：首次激活进入待确认态并播 2600ms 收缩倒计时条，再次点击或 Enter 才执行。',
        descEn: 'confirm arms a 2600ms countdown bar on first click/Enter and executes only on the second activation.'
      },
      {
        name: 'run(ctx)',
        type: '(ctx: DevtoolsActionContext) => void | Promise<void>',
        desc: 'ctx 包含 devtools、values、getValue、setValue、open(pluginId?)、close()、toast(text, tone?)、copy(text)。',
        descEn: 'ctx exposes devtools, values, getValue, setValue, open, close, toast, and async copy().'
      }
    ],
    boundary:
      '整张卡片在 Tab 序列中仅占一个 roving tabindex 停靠点，方向键线性上下移动（大档双列时同样线性）；⌘K 命令面板会同步索引所有动作并在结果行内支持两段式确认。',
    boundaryEn:
      'Each card is a single roving-tabindex stop (arrow keys move linearly even in 2-column lg view); Command Palette also indexes actions with inline two-step confirm.',
    chips: ['整卡聚焦触发', '2600ms 两段式确认', '异步错误安全 Toast', 'registerAction() 动态注撤'],
    chipsEn: ['Full-card roving focus', '2600ms 2-step confirm', 'Safe async error toast', 'registerAction()'],
    presets: [
      {
        id: 'register',
        label: '静态动作与 ctx 全能力',
        labelEn: 'Static Actions & Context API',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [4, 24], vue: [4, 22], react: [4, 22] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

export const devtools = createDevtools({
  actions: [
    {
      id: 'sync-orders',
      label: '拉取示例订单并打开网络面板',
      description: '发出 GET /api/orders，便于现场排查响应体',
      icon: 'play',
      async run(ctx) {
        await fetch('/api/orders')
        ctx.open('network')
        ctx.toast('已发起订单请求', 'success')
      }
    },
    {
      id: 'reset-debug',
      label: '重置调试开关',
      icon: 'trash',
      tone: 'danger',
      confirm: '再次点击确认重置',
      run(ctx) {
        ctx.setValue('gateway', 'dev')
        ctx.setValue('mockEnabled', false)
        ctx.toast('已恢复默认联调配置', 'info')
      }
    }
  ]
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App).use(createVueDevtools({
  actions: [
    {
      id: 'copy-gateway',
      label: '复制当前联调网关',
      icon: 'copy',
      async run(ctx) {
        const gw = ctx.getValue('gateway', 'dev')
        await ctx.copy(String(gw))
        ctx.toast(\`已复制网关: \${gw}\`, 'success')
      }
    },
    {
      id: 'reset-debug',
      label: '重置调试开关',
      tone: 'danger',
      confirm: true,
      run: (ctx) => ctx.devtools.resetConfig()
    }
  ]
})).mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  actions: [
    {
      id: 'copy-gateway',
      label: '复制当前联调网关',
      icon: 'copy',
      async run(ctx) {
        const gw = ctx.getValue('gateway', 'dev')
        await ctx.copy(String(gw))
        ctx.toast(\`已复制网关: \${gw}\`, 'success')
      }
    },
    {
      id: 'reset-debug',
      label: '重置调试开关',
      tone: 'danger',
      confirm: true,
      run: (ctx) => ctx.devtools.resetConfig()
    }
  ]
})

export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'dynamic-action',
        label: '页面级动态注册与卸载',
        labelEn: 'Dynamic registerAction() & Cleanup',
        filenames: { native: 'src/orders-page.ts', vue: 'src/OrdersView.vue', react: 'src/OrdersView.tsx' },
        highlightLines: { native: [3, 13], vue: [4, 13], react: [4, 14] },
        code: {
          native: `import { devtools } from './devtools'

// 进入订单页时注册，离开时调用 dispose() 移除
const disposeAction = devtools.registerAction({
  id: 'order-ping',
  label: '探测订单网关延迟',
  icon: 'zap',
  async run(ctx) {
    await fetch('/api/orders')
    ctx.toast('探测完成', 'success')
  }
})

// 页面销毁时：disposeAction()`,
          vue: `<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
const stopAction = devtools.registerAction({
  id: 'order-ping',
  label: '探测订单网关延迟',
  icon: 'zap',
  async run(ctx) {
    await fetch('/api/orders')
    ctx.toast('探测完成', 'success')
  }
})

onBeforeUnmount(() => stopAction())
</script>`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'

export function OrdersView() {
  const { devtools } = useDevtools()

  useEffect(() => {
    return devtools.registerAction({
      id: 'order-ping',
      label: '探测订单网关延迟',
      icon: 'zap',
      async run(ctx) {
        await fetch('/api/orders')
        ctx.toast('探测完成', 'success')
      }
    })
  }, [devtools])

  return null
}`
        }
      }
    ]
  },
  {
    id: 'network',
    group: 'builtin',
    name: 'Network',
    zhName: '网络面板',
    tag: "builtin: 'network'",
    builtinId: 'network',
    summary:
      '零侵入采集 fetch、XHR、IMG 资源与 WebSocket 握手，提供虚拟滚动高密表格（带毫秒耗时条与列宽标尺）、5 页签详情工作台与编辑重放。',
    summaryEn:
      'Captures fetch, XHR, IMG loads, and WebSocket handshakes into a virtualized high-density table with normalized duration bars, 5-tab detail card, and edit & replay.',
    steps: [
      {
        title: '配置采集上限与忽略心跳路径',
        titleEn: 'Configure buffer limits and ignore noisy URLs',
        desc: '通过 network.maxEntries（默认 200）和 network.ignore 过滤健康检查/埋点请求；大二进制接口可按需关闭 responseBody。',
        descEn: 'Tune network.maxEntries (default 200) and network.ignore to skip heartbeats/analytics; toggle responseBody if needed.',
        presetIndex: 0
      },
      {
        title: '在面板 5 页签中查看详情或编辑重放',
        titleEn: 'Inspect 5 detail tabs or edit & replay',
        desc: '点击任意请求打开「概览 / 头信息 / 载荷 / 响应 / 重放」，可一键复制 cURL 或改写方法、URL、Header 和 Body 重新发送。',
        descEn: 'Click any row for Overview / Headers / Payload / Response / Replay, copy cURL, or modify and resend requests.',
        presetIndex: 0
      },
      {
        title: '通过 devtools.network API 编程读取与导出',
        titleEn: 'Query, export cURL, or replay programmatically',
        desc: '上报异常单或自定义诊断插件时，可直接调用 devtools.network.entries() 与 toCurl(entry) 提取最近失败请求。',
        descEn: 'Use devtools.network.entries() and toCurl(entry) in error reporters or custom diagnostic plugins.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: '采集范围',
        type: 'fetch · xhr · img · socket',
        desc: 'mount() 后自动补丁 fetch/XHR/WS 并通过 PerformanceObserver 记录 img；面板关闭期间同样持续记录。',
        descEn: 'Patches fetch/XHR/WS and observes img via PerformanceObserver after mount(), even while panel is closed.'
      },
      {
        name: '环形缓冲与体量限制',
        type: 'maxEntries: 200 · 200KB',
        desc: '默认内存保留 200 条不落盘（network.maxEntries 可调）；响应体仅采集文本类型且单条上限 200KB（SSE 最多等 4s）。',
        descEn: 'In-memory 200-entry ring buffer; text bodies capped at 200KB (SSE clone timeout 4s).'
      },
      {
        name: '5 页签详情卡片',
        type: '概览 · 头信息 · 载荷 · 响应 · 重放',
        desc: '支持分栏/替换自适应；头部/响应体使用 CodeEditor 展示；重放页签支持修改方法、URL、请求头与 Body 后重发。',
        descEn: '5-tab detail card with CodeEditor and editable replay overrides.'
      },
      {
        name: '关闭采集 vs 隐藏面板',
        type: 'captureNetwork · builtinPlugins',
        desc: 'captureNetwork: false 可保留网络面板或彻底禁用采集（不补丁 fetch/XHR）；要隐藏入口请从 builtinPlugins 移除 "network"。',
        descEn: 'captureNetwork: false disables global patching; omit "network" from builtinPlugins to remove the sidebar tab.'
      }
    ],
    boundary:
      '只记录 mount() 之后的请求；不记录 sendBeacon 与 EventSource；受浏览器限制，Set-Cookie 与未通过 CORS 公开的跨域响应头不可见；编辑重放统一通过 fetch 发出。',
    boundaryEn:
      'Only captures requests after mount(); ignores sendBeacon/EventSource; Set-Cookie and non-CORS headers are hidden by browsers; replay executes via fetch.',
    chips: ['200 条内存环形缓冲', 'SSE 最多等待 4s', 'network.ignore 过滤', '可编辑并重放'],
    chipsEn: ['200-entry ring buffer', 'SSE 4s clone timeout', 'network.ignore filter', 'Edit & Replay'],
    presets: [
      {
        id: 'capture-opts',
        label: '采集配置与忽略规则',
        labelEn: 'Capture & Ignore Options',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 10], vue: [4, 11], react: [3, 10] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

export const devtools = createDevtools({
  captureNetwork: true,
  network: {
    maxEntries: 300,
    responseBody: true,
    ignore: ['/healthz', 'analytics.example.com']
  }
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App).use(createVueDevtools({
  captureNetwork: true,
  network: {
    maxEntries: 300,
    responseBody: true,
    ignore: ['/healthz', 'analytics.example.com']
  }
})).mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  captureNetwork: true,
  network: {
    maxEntries: 300,
    responseBody: true,
    ignore: ['/healthz', 'analytics.example.com']
  }
})

export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'programmatic',
        label: '编程读取、导出 cURL 与重放',
        labelEn: 'Programmatic Read, cURL & Replay',
        filenames: { native: 'src/diagnostics.ts', vue: 'src/NetHelper.vue', react: 'src/NetHelper.tsx' },
        highlightLines: { native: [3, 10], vue: [4, 10], react: [4, 11] },
        code: {
          native: `import { toCurl } from '@rinova/devtools'
import { devtools } from './devtools'

const list = devtools.network.entries()
const failed = list.find((entry) => !entry.ok)
if (failed) {
  console.log('失败请求 cURL:', toCurl(failed))
  await devtools.network.replay(failed.id, { headers: { 'x-retry': '1' } })
}
// 临时暂停采集（不影响业务请求发出）：devtools.network.setCapturing(false)`,
          vue: `<script setup lang="ts">
import { toCurl } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-vue'

const { devtools } = useDevtools()
function exportLastError() {
  const err = devtools.network.entries().find((e) => !e.ok)
  if (err) console.log(toCurl(err))
}
</script>`,
          react: `import { toCurl } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-react'

export function NetworkToolbar() {
  const { devtools } = useDevtools()
  const replayLatest = async () => {
    const entries = devtools.network.entries()
    const last = entries[entries.length - 1]
    if (last) await devtools.network.replay(last.id)
  }
  return <button onClick={replayLatest}>重放最近请求</button>
}`
        }
      }
    ]
  },
  {
    id: 'console',
    group: 'builtin',
    name: 'Console',
    zhName: '日志面板',
    tag: "builtin: 'console'",
    builtinId: 'console',
    summary:
      '补丁 console.log / info / warn / error / debug 并捕获全局未处理异常，支持 1.2 秒内重复日志自动折叠计数、[Source] 模块提取与安全对象序列化。',
    summaryEn:
      'Patches console methods plus window.onerror & unhandledrejection with 1.2s duplicate collapsing, [Source] badge extraction, and crash-safe object previewing.',
    steps: [
      {
        title: '配置保留条数并保持原始控制台输出',
        titleEn: 'Configure buffer limit without muting DevTools',
        desc: '默认 captureConsole: true 且保留 300 条内存缓冲；调用 console 方法时浏览器原生控制台照常输出且堆栈清晰。',
        descEn: 'captureConsole defaults to true (300 entries in memory) and forwards every call to native console cleanly.',
        presetIndex: 0
      },
      {
        title: '按 [Source] 前缀与结构化载荷打印日志',
        titleEn: 'Log with [Source] prefixes and structured payloads',
        desc: '首参形如 "[OrderApi]" 时日志面板会自动提取来源标签；附带的对象/数组可用内置 JsonView 展开检视。',
        descEn: 'Leading "[Module]" prefixes become source badges, and trailing object/array payloads render in expandable JsonView.',
        presetIndex: 0
      },
      {
        title: '利用 error 角标与 1.2s 合并快速定位异常',
        titleEn: 'Spot errors via sidebar badge & 1.2s dedup',
        desc: 'error 级别日志与 window 未捕获异常会实时点亮侧栏红色角标；若只需屏蔽采集可设 captureConsole: false。',
        descEn: 'Errors and uncaught exceptions light up the sidebar badge; set captureConsole: false if another logger wraps console.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: 'captureConsole',
        type: 'boolean (default true)',
        desc: '镜像采集 console.log/info/warn/error/debug，同时监听 window error 与 unhandledrejection 记为 error。',
        descEn: 'Mirrors console methods and records window error / unhandledrejection as error entries.'
      },
      {
        name: 'maxLogEntries',
        type: 'number (default 300)',
        desc: '内存环形缓冲上限；不写入 localStorage，刷新即清空。',
        descEn: 'In-memory ring buffer cap (default 300); never persisted to localStorage.'
      },
      {
        name: '1.2s 重复合并与 [Source]',
        type: '1200ms dedup · prefix tag',
        desc: '1.2 秒内同级别同内容自动累加 count 徽标；首参形如 "[OrderApi]" 时提取模块来源徽标。',
        descEn: 'Collapses identical level+message within 1200ms and extracts "[Module]" prefixes.'
      },
      {
        name: '安全序列化兜底',
        type: 'Error · Map · Set · Proxy',
        desc: '处理循环引用、BigInt 与抛错 getter/toJSON（单条最长 600 字符）；双击单行或点右上角可复制当前筛选结果。',
        descEn: 'Safely formats circular refs, BigInt, Proxy, Error/Map/Set (max 600 chars); double-click row to copy.'
      }
    ],
    boundary:
      'window error / unhandledrejection 延后一个任务合并派发，面板自身更新不会制造 ResizeObserver loop；日志内容不进入 ⌘K 命令面板索引。',
    boundaryEn:
      'Deferred error dispatch prevents self-induced ResizeObserver loops; log entries are excluded from Command Palette search.',
    chips: ['300 条环形缓冲', '1.2s 重复计数合并', '双击单行复制', 'Proxy/循环引用兜底'],
    chipsEn: ['300-entry buffer', '1.2s dedup counter', 'Double-click copy', 'Safe Proxy/circular preview'],
    presets: [
      {
        id: 'console-cfg',
        label: '日志容量与 [Source] 规范写法',
        labelEn: 'Buffer Cap & [Source] Logging',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 9], vue: [4, 10], react: [3, 11] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

createDevtools({
  captureConsole: true,
  maxLogEntries: 500
}).mount()

// 推荐格式：首参带 [模块名]，尾参传结构化对象
console.info('[OrderApi]', '订单校验通过', { orderId: 'ORD-01', total: 38600 })`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App).use(createVueDevtools({
  captureConsole: true,
  maxLogEntries: 500
})).mount('#app')

console.info('[Store]', 'Pinia hydration completed', { elapsedMs: 18 })`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  captureConsole: true,
  maxLogEntries: 500
})

export function App() {
  console.debug('[Router]', 'Mounted root route')
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'console-control',
        label: '关闭日志补丁或精简侧栏',
        labelEn: 'Disable Console Patch or Hide Tab',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 7], vue: [2, 6], react: [2, 6] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

// 若宿主已有独立日志 SDK 且不希望被补丁：
createDevtools({
  captureConsole: false,
  builtinPlugins: ['config', 'network', 'storage', 'settings']
}).mount()`,
          vue: `import { createVueDevtools } from '@rinova/devtools-vue'

app.use(createVueDevtools({
  captureConsole: false,
  builtinPlugins: ['config', 'network', 'storage', 'settings']
}))`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  captureConsole: false,
  builtinPlugins: ['config', 'network', 'storage', 'settings']
})`
        }
      }
    ]
  },
  {
    id: 'storage',
    group: 'builtin',
    name: 'Storage',
    zhName: '存储面板',
    tag: "builtin: 'storage'",
    builtinId: 'storage',
    summary:
      '实时检视与编辑浏览器 LocalStorage、SessionStorage 与 Cookie 三类存储，支持 JSON 格式化查看编辑、行内一键复制与两段式防误删。',
    summaryEn:
      'Inspect and edit LocalStorage, SessionStorage, and Cookies with JSON pretty-print editing, row copy actions, and two-step delete/clear confirmation.',
    steps: [
      {
        title: '同域多项目务必设置独立的 storagePrefix',
        titleEn: 'Set a unique storagePrefix for same-origin apps',
        desc: '默认前缀为 rinova-devtools；若同一域名（或同一 localhost 端口）挂多个前端工程，必须区分 storagePrefix 避免配置串写。',
        descEn: 'Default prefix is rinova-devtools; set a per-app storagePrefix when multiple apps share an origin or localhost port.',
        presetIndex: 0
      },
      {
        title: '打开存储面板检视或格式化编辑 JSON',
        titleEn: 'Inspect & edit formatted JSON values',
        desc: '切换回存储面板会自动刷新读取最新键值；点击任意行可在右侧用文本框格式化编辑并保存，超出配额会安全提示。',
        descEn: 'Activating Storage refreshes latest keys; click any row to pretty-print, edit, and save JSON safely.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: '三页签实时统计',
        type: 'Local · Session · Cookie',
        desc: '切换回存储面板时自动重新读取当前页面存储，可立即看到业务代码刚写入的新键值（不轮询以防重排）。',
        descEn: 'Refreshes on panel activation to reflect latest host writes without background polling.'
      },
      {
        name: '增改删与配额保护',
        type: 'Table + Splitter 详情',
        desc: 'Local / Session 支持新增、修改、JSON 格式化编辑与删除；写入超出配额时捕获异常并 Toast 提示。',
        descEn: 'Create, edit (pretty JSON), and delete keys in Local/Session with QuotaExceeded error toasts.'
      },
      {
        name: '清空当前页签保护',
        type: '保留工具自身命名空间',
        desc: '工具栏「清空」只清理业务数据，刻意保留 <storagePrefix>:* 自身持久化配置与界面记忆。',
        descEn: 'Per-tab Clear leaves <storagePrefix>:* tool preferences and saved config values intact.'
      }
    ],
    boundary:
      'Cookie 页签仅支持只读查看与删除（分别尝试 path=/ 与当前路径）；带有 HttpOnly 标记的 Cookie 受浏览器安全模型限制对客户端脚本不可见。',
    boundaryEn:
      'Cookies support read and delete only (tries path=/ and current path); HttpOnly cookies are invisible to client JavaScript by browser design.',
    chips: ['JSON 格式化编辑', '2600ms 二次确认删除', '保留工具自身命名空间', '同域 storagePrefix 隔离'],
    chipsEn: ['JSON pretty editor', '2600ms confirm delete', 'Preserves tool namespace', 'storagePrefix isolation'],
    presets: [
      {
        id: 'prefix',
        label: '同域多项目命名空间隔离',
        labelEn: 'Multi-App Namespace Isolation',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 6], vue: [4, 7], react: [3, 6] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

createDevtools({
  storagePrefix: 'order-admin-devtools',
  builtinPlugins: ['config', 'network', 'storage', 'settings']
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App).use(createVueDevtools({
  storagePrefix: 'order-admin-devtools',
  builtinPlugins: ['config', 'network', 'storage', 'settings']
})).mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  storagePrefix: 'order-admin-devtools',
  builtinPlugins: ['config', 'network', 'storage', 'settings']
})

export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'inspect-json',
        label: '写入业务状态并唤起存储面板',
        labelEn: 'Write State & Open Storage Tab',
        filenames: { native: 'src/session.ts', vue: 'src/SessionDebug.vue', react: 'src/SessionDebug.tsx' },
        highlightLines: { native: [3, 5], vue: [4, 7], react: [4, 7] },
        code: {
          native: `import { devtools } from './devtools'

localStorage.setItem('order_draft', JSON.stringify({ id: 'ORD-01', items: 3 }))
devtools.open('storage')`,
          vue: `<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { open } = useDevtools()
function inspectDraft() {
  localStorage.setItem('order_draft', JSON.stringify({ id: 'ORD-01', items: 3 }))
  open('storage')
}
</script>`,
          react: `import { useDevtools } from '@rinova/devtools-react'

export function InspectStorageBtn() {
  const { open } = useDevtools()
  return (
    <button onClick={() => {
      localStorage.setItem('order_draft', JSON.stringify({ id: 'ORD-01', items: 3 }))
      open('storage')
    }}>查看订单草稿</button>
  )
}`
        }
      }
    ]
  },
  {
    id: 'settings',
    group: 'builtin',
    name: 'Settings',
    zhName: '设置面板',
    tag: "builtin: 'settings'",
    builtinId: 'settings',
    summary:
      '分组卡片式设置面板：顶部支持实时中英关键词过滤，内置 5 套主题 × 深浅正交模式、5 位像素形象、字号档位、多语言切换与工具数据重置。',
    summaryEn:
      'Grouped-card Settings panel with live bilingual search filter, 5 themes × Dark/Light/Auto, 5 pixel avatars, sm/md/lg scale, locale switcher, and reset actions.',
    steps: [
      {
        title: '配置默认外观、像素形象与出厂停靠角',
        titleEn: 'Configure default theme, mascot & corner',
        desc: '传入 theme、themeMode、size、avatar、locale 与 defaultCorner；出厂默认值仅在用户尚未于设置里改动过时生效。',
        descEn: 'Set theme, themeMode, size, avatar, locale, and defaultCorner; defaults apply until the user picks preferences in Settings.',
        presetIndex: 0
      },
      {
        title: '注入自定义品牌主题与多语言字典',
        titleEn: 'Extend Settings with custom themes & locales',
        desc: '通过 themes / locales / messages 选项或 registerTheme() / registerLocale() 动态扩展，设置面板会自动出现新主题色卡与语言项。',
        descEn: 'Pass themes/locales/messages or call registerTheme()/registerLocale() to add choices straight into Settings.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: '三大分组卡片',
        type: '外观(4) · 角色(2) · 布局(3)',
        desc: '收拢主题、深浅模式、视图大小、语言、像素形象、贴边隐匿、恢复默认顺序、复位位置与清除数据 9 项设置。',
        descEn: 'Groups 9 controls into Appearance & Theme (4), Launcher & Mascot (2), and Layout & Data (3).'
      },
      {
        name: '实时关键词过滤',
        type: '中英文双语匹配',
        desc: '顶部搜索栏支持中英文关键词实时过滤，自动隐藏空分组并在无匹配时展示紧凑 Empty 空态。',
        descEn: 'Live bilingual filter automatically hides empty groups and shows a compact Empty state.'
      },
      {
        name: '侧栏固定吸底',
        type: '永远置底不参与排序',
        desc: 'pluginOrder 中即使写入 "settings" 也会被忽略，且用户拖拽/键盘排序时设置图标不参与移动。',
        descEn: 'Always pinned at the sidebar bottom; ignored in pluginOrder and excluded from drag/keyboard sorting.'
      }
    ],
    boundary:
      '用户本地保存的界面偏好（<prefix>:ui）优先级高于代码传入的 theme / themeMode / locale / avatar / size；点击「清除本工具数据」后才会恢复为初始化时的 options 默认值。',
    boundaryEn:
      'Persisted preferences in <prefix>:ui override code options (theme/themeMode/locale/avatar/size) until "Clear tool data" is confirmed in Settings.',
    chips: ['5 主题 × 深浅正交', '5 位像素角色切换', '关键词实时搜索', '始终固定侧栏底部'],
    chipsEn: ['5 themes × Dark/Light', '5 pixel mascots', 'Live keyword filter', 'Always pinned bottom'],
    presets: [
      {
        id: 'appearance',
        label: '默认外观、形象与悬浮球配置',
        labelEn: 'Default Theme, Avatar & Launcher',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 10], vue: [4, 11], react: [3, 10] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

createDevtools({
  theme: 'emerald',
  themeMode: 'auto',
  size: 'md',
  avatar: 'bot',
  locale: 'zh-CN',
  defaultCorner: 'bottom-left',
  launcher: { draggable: true, autoTuck: true }
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

createApp(App).use(createVueDevtools({
  theme: 'violet',
  themeMode: 'dark',
  avatar: 'faye',
  locale: 'zh-CN',
  defaultCorner: 'bottom-right'
})).mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  theme: 'amber',
  themeMode: 'light',
  avatar: 'cat',
  locale: 'en-US',
  defaultCorner: 'bottom-left'
})

export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'custom-theme-locale',
        label: '扩展自定义主题与单键文案覆盖',
        labelEn: 'Custom Theme & Message Overrides',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 15], vue: [2, 11], react: [2, 11] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'

createDevtools({
  theme: 'brand-indigo',
  themes: [{
    id: 'brand-indigo',
    label: '品牌靛蓝',
    preview: ['#0f172a', '#6366f1'],
    dark: { accent: '#6366f1', 'accent-soft': 'rgba(99, 102, 241, 0.16)' },
    light: { accent: '#4f46e5', 'accent-soft': 'rgba(79, 70, 229, 0.10)' }
  }],
  locales: [{ code: 'ja-JP', label: '日本語' }],
  messages: {
    'zh-CN': { 'network.title': '接口抓包' },
    'ja-JP': { 'network.title': 'ネットワーク' }
  }
}).mount()`,
          vue: `import { createVueDevtools } from '@rinova/devtools-vue'

app.use(createVueDevtools({
  themes: [{
    id: 'brand-indigo',
    label: '品牌靛蓝',
    dark: { accent: '#6366f1' },
    light: { accent: '#4f46e5' }
  }],
  messages: { 'zh-CN': { 'network.title': '接口抓包' } }
}))`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  themes: [{
    id: 'brand-indigo',
    label: '品牌靛蓝',
    dark: { accent: '#6366f1' },
    light: { accent: '#4f46e5' }
  }],
  messages: { 'zh-CN': { 'network.title': '接口抓包' } }
})`
        }
      }
    ]
  },
  {
    id: 'custom-overview',
    group: 'custom',
    name: 'definePlugin',
    zhName: '插件结构与定义',
    tag: 'DevtoolsPlugin',
    summary:
      '自定义业务插件与六大内置面板完全同构，通过 definePlugin({ id, title, render }) 声明。挂载在独立容器内，切换侧栏页签不销毁 DOM 现场。',
    summaryEn:
      'Custom business plugins share the exact same interface as built-in panels via definePlugin({ id, title, render }). Containers stay alive across tab switches.',
    steps: [
      {
        title: '定义唯一的 id、title 与 icon',
        titleEn: 'Define unique id, title, and icon',
        desc: '避免与内置 6 项（config/actions/network/console/storage/settings）重名；title 可写成 getter 以响应语言切换，icon 可选 "layers" / "bug" / "radar" / "database" 等 IconName。',
        descEn: 'Avoid built-in IDs; use a getter on title for i18n reactivity and pick an IconName like "layers", "bug", "radar", or "database".',
        presetIndex: 0
      },
      {
        title: '在 render(container, ctx) 挂载界面并注册清理',
        titleEn: 'Mount UI inside render(container, ctx) & register cleanup',
        desc: 'render 只在首次注册挂载时执行一次，切页不会销毁重建；所有事件订阅、定时器与组件句柄都放进 ctx.onDispose()。',
        descEn: 'render() runs once at mount and preserves state across tab switches; clean up subscriptions, timers, and handles in ctx.onDispose().',
        presetIndex: 0
      },
      {
        title: '按权限控制 enabled 与动态角标',
        titleEn: 'Gate visibility via enabled and expose badges',
        desc: 'enabled 在注册时求值（如异步鉴权后请改为登录后调用 registerPlugin()）；badge() 返回 0 / "" / null 时自动隐藏角标。',
        descEn: 'enabled is checked at registration time (for async auth, call registerPlugin() after login); returning 0, "", or null hides the badge.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: 'id / title',
        type: 'string (必填)',
        desc: '插件唯一标识与侧栏/标题栏显示名称；使用 get title() 可在切换语言时同步更新显示名。',
        descEn: 'Unique plugin ID and display title; use a title getter so it updates on locale switches.'
      },
      {
        name: 'icon / order / subtitle',
        type: 'IconName · number · string | () => string',
        desc: '侧栏图标、默认排序权重（缺省 100，未传 pluginOrder 时数字小靠前）以及标题栏副标题。',
        descEn: 'Sidebar IconName, sort weight (default 100 when pluginOrder is omitted), and optional subtitle.'
      },
      {
        name: 'enabled / padding / badge',
        type: 'boolean | () => boolean · boolean · () => number | string | null',
        desc: 'enabled 在注册时判定是否挂载；padding 默认为 true（为容器提供四周统一留白），全宽工具栏/表格插件可设为 false；badge() 在面板挂载、注册及网络/日志变更时自动重算（0 / "" / null 隐藏）。',
        descEn: 'enabled filters registration; padding defaults to true (uniform 4-side container inset—set false for full-bleed toolbars/tables); badge() re-evaluates on mount, register, and network/log updates.'
      },
      {
        name: 'render(container, ctx)',
        type: '(HTMLElement, PluginContext) => void',
        desc: '内容区已由面板壳托管滚动；若 render() 内部抛错会被安全兜底展示错误空态，不会崩溃宿主页面。',
        descEn: 'Shell handles scrolling; errors thrown in render() are caught safely with a fallback error view.'
      }
    ],
    boundary:
      '注意两点：1) enabled 只在注册阶段执行一次，若权限依赖异步接口返回，请在拿到权限后调用 devtools.registerPlugin()；2) 插件默认提供四周统一内边距，若自研插件以全宽 Toolbar/Table/Splitter 贴边布局为主，可设置 padding: false 自行控制内边距，同时不要在 render() 外部缓存临时 DOM 引用，务必通过 ctx.onDispose() 释放资源。',
    boundaryEn:
      'Key rules: (1) enabled runs once at registration—for async permissions, call registerPlugin() after auth resolves; (2) plugins receive uniform 4-side padding by default—set padding: false for full-bleed Toolbar/Table/Splitter layouts and always clean up via ctx.onDispose().',
    chips: ['与内置面板同构', '切页保留现场不重渲染', 'render() 异常安全兜底', '动态 getter 标题'],
    chipsEn: ['Same contract as built-ins', 'Preserves state on switch', 'Safe render() error boundary', 'Reactive getter title'],
    presets: [
      {
        id: 'define-plugin',
        label: '完整可运行自定义插件（三端一致）',
        labelEn: 'Complete Runnable Custom Plugin',
        filenames: { native: 'src/order-plugin.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [3, 21], vue: [5, 22], react: [5, 22] },
        code: {
          native: `import { createDevtools, definePlugin, mount, Section, Button } from '@rinova/devtools'

export const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  order: 50,
  subtitle: '实时查看订单网关与一键探测',
  render(container, ctx) {
    const btn = mount(Button, {
      label: '探测订单接口',
      tone: 'primary',
      size: 'sm',
      onClick: async () => {
        await fetch('/api/orders')
        ctx.toast('当前网关: ' + ctx.getValue('gateway', 'dev'), 'success')
      }
    })
    const sec = mount(Section, { title: '订单速查', content: btn.el }, container)
    ctx.onDispose(() => { btn.dispose(); sec.dispose() })
  }
})

createDevtools({ plugins: [orderPlugin] }).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import { definePlugin, mount, Section, Button } from '@rinova/devtools'
import App from './App.vue'

const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const btn = mount(Button, {
      label: '探测订单接口',
      tone: 'primary',
      size: 'sm',
      onClick: () => ctx.toast('当前网关: ' + ctx.getValue('gateway', 'dev'), 'info')
    })
    const sec = mount(Section, { title: '订单速查', content: btn.el }, container)
    ctx.onDispose(() => { btn.dispose(); sec.dispose() })
  }
})

createApp(App).use(createVueDevtools({ plugins: [orderPlugin] })).mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'
import { definePlugin, mount, Section, Button } from '@rinova/devtools'

const orderPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const btn = mount(Button, {
      label: '探测订单接口',
      tone: 'primary',
      size: 'sm',
      onClick: () => ctx.toast('当前网关: ' + ctx.getValue('gateway', 'dev'), 'info')
    })
    const sec = mount(Section, { title: '订单速查', content: btn.el }, container)
    ctx.onDispose(() => { btn.dispose(); sec.dispose() })
  }
})

const { Provider } = createReactDevtools({ plugins: [orderPlugin] })
export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'enabled-badge',
        label: '权限控制、双语标题与动态角标',
        labelEn: 'Permissions, i18n Title & Badge',
        filenames: { native: 'src/auth-plugin.ts', vue: 'src/auth-plugin.ts', react: 'src/auth-plugin.tsx' },
        highlightLines: { native: [3, 17], vue: [3, 14], react: [3, 14] },
        code: {
          native: `import { definePlugin } from '@rinova/devtools'

// 若权限同步可知，直接用 enabled；异步鉴权请登录后调用 devtools.registerPlugin()
export function createAuthPlugin(devtoolsGetter: () => boolean) {
  return definePlugin({
    id: 'failed-orders',
    get title() {
      return '异常订单'
    },
    icon: 'bug',
    enabled: devtoolsGetter,
    badge: () => {
      // 网络或日志变更时自动重算；返回 0 / null 自动隐藏角标
      return 0
    },
    render(container, ctx) {
      container.textContent = \`App: \${ctx.app.name} (\${ctx.getLocale()})\`
    }
  })
}`,
          vue: `import { definePlugin } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-vue'

// 异步登录拿到管理员权限后注册：
const { devtools } = useDevtools()
const stopPlugin = devtools.registerPlugin(definePlugin({
  id: 'admin-audit',
  icon: 'radar',
  get title() {
    return devtools.getLocale() === 'en-US' ? 'Admin Audit' : '审计日志'
  },
  render(container, ctx) {
    container.textContent = '仅管理员可见的诊断页：' + ctx.app.name
  }
}))`,
          react: `import { useEffect } from 'react'
import { definePlugin } from '@rinova/devtools'
import { useDevtools } from '@rinova/devtools-react'

export function AdminPluginLoader({ isAdmin }: { isAdmin: boolean }) {
  const { devtools } = useDevtools()
  useEffect(() => {
    if (!isAdmin) return
    return devtools.registerPlugin(definePlugin({
      id: 'admin-audit',
      title: '审计日志',
      icon: 'radar',
      render(container, ctx) {
        container.textContent = '仅管理员可见的诊断页：' + ctx.app.name
      }
    }))
  }, [devtools, isAdmin])
  return null
}`
        }
      }
    ]
  },
  {
    id: 'custom-context',
    group: 'custom',
    name: 'PluginContext',
    zhName: '上下文与隔离能力',
    tag: 'ctx: PluginContext',
    summary:
      'render(container, ctx) 注入完整上下文：包含 ShadowRoot 样式注入、独占本地存储、配置读写、事件订阅、网络接口、国际化翻译与自动生命周期清理。',
    summaryEn:
      'render(container, ctx) injects full capabilities: ShadowRoot style injection, namespaced storage, config read/write, event bus, network API, i18n, and auto cleanup.',
    steps: [
      {
        title: '用 ctx.addStyle() 写作用域样式（自动继承 CSP nonce）',
        titleEn: 'Inject scoped styles via ctx.addStyle() (CSP-safe)',
        desc: '样式会插入共享 ShadowRoot 并自动携带配置的 styleNonce，插件注销时自动移除，尽量使用 --rdt-* Token 保持深浅主题一致。',
        descEn: 'Appends a <style> inside ShadowRoot with configured styleNonce and auto-removes on dispose; use --rdt-* tokens for theme support.',
        presetIndex: 0
      },
      {
        title: '用 ctx.storage 持久化私有状态，用 onActivate() 懒刷新',
        titleEn: 'Persist private state in ctx.storage & lazy-refresh onActivate()',
        desc: 'ctx.storage 自动隔离在 <prefix>:plugin:<id>:<key>，绝不会与宿主页面或其它插件冲突；仅在面板切到可见时用 onActivate() 拉数。',
        descEn: 'ctx.storage scopes keys to <prefix>:plugin:<id>:<key>; use isActive()/onActivate() to refresh only when visible.',
        presetIndex: 0
      },
      {
        title: '通过 onChange() 与 on("ui:locale") 实现全链路联动',
        titleEn: 'Sync with config & locale via onChange() and on("ui:locale")',
        desc: 'ctx.on() 与 ctx.onChange() 返回的监听均会在插件销毁时自动回收，也支持手动提前退订。',
        descEn: 'Both ctx.on() and ctx.onChange() auto-dispose on plugin removal and also return manual unsubscribe functions.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: 'root / container / addStyle',
        type: 'ShadowRoot · HTMLElement · (css) => () => void',
        desc: 'ShadowRoot 用于挂载浮层；addStyle(css) 自动带 styleNonce 注入样式并在卸载时清理。',
        descEn: 'ShadowRoot host, plugin container, and addStyle(css) with automatic styleNonce & cleanup.'
      },
      {
        name: 'isActive / onActivate',
        type: '() => boolean · (fn) => () => void',
        desc: '判断当前面板是否展开且正在显示本插件；切回本插件时触发 onActivate 回调（适合做懒加载刷新）。',
        descEn: 'Check active visibility or run callbacks whenever the user opens/switches to this plugin.'
      },
      {
        name: 'getValue / setValue / onChange',
        type: 'ConfigValue & ConfigChangePayload',
        desc: '读写全局配置并订阅 config:change，实现自定义面板与内置「配置」面板双向同步。',
        descEn: 'Two-way sync with the built-in Config panel via getValue/setValue/onChange.'
      },
      {
        name: 'storage / network / toast / copy',
        type: 'Scoped persistence & utilities',
        desc: 'ctx.storage 私有读写；ctx.network 访问已捕获请求；ctx.copy(text) 写入剪贴板并自动弹出成功/失败 Toast。',
        descEn: 'Namespaced storage, network buffer access, toast(), and copy() with built-in feedback toast.'
      },
      {
        name: 't / getLocale / on / emit / onDispose',
        type: 'i18n & Event Bus & Cleanup',
        desc: '调用 ctx.t() 读取词条、订阅 ui:locale 刷新文字；所有手动清理逻辑统一放进 ctx.onDispose()。',
        descEn: 'Translate via ctx.t(), react to ui:locale, and register cleanups in ctx.onDispose().'
      }
    ],
    boundary:
      '在插件内弹浮层/对话框请直接使用官方 Tooltip / Popover / Dialog / Select（它们会自动挂到 ShadowRoot 或带官方样式的页面浮层宿主），不要把未套样式的原生节点直接 append 到 document.body。',
    boundaryEn:
      'Always use built-in Tooltip/Popover/Dialog/Select for overlays inside Shadow DOM instead of appending unstyled elements directly to document.body.',
    chips: ['addStyle() 自动带 CSP nonce', 'plugin:<id> 私有存储', 'onActivate() 懒刷新', 'copy() 自带反馈 Toast'],
    chipsEn: ['addStyle() with CSP nonce', 'Scoped plugin storage', 'onActivate() lazy refresh', 'copy() auto-toasts'],
    presets: [
      {
        id: 'ctx-style-storage',
        label: '样式隔离、私有存储与激活刷新',
        labelEn: 'Scoped Style, Storage & onActivate',
        filenames: { native: 'src/probe-plugin.ts', vue: 'src/probe-plugin.ts', react: 'src/probe-plugin.ts' },
        highlightLines: { native: [4, 24], vue: [4, 24], react: [4, 24] },
        code: {
          native: `import { definePlugin } from '@rinova/devtools'

export const probePlugin = definePlugin({
  id: 'probe-lab',
  title: '探针实验',
  icon: 'radar',
  render(container, ctx) {
    const removeCss = ctx.addStyle(\`
      .probe-card { padding: 12px; border: 1px solid var(--rdt-border); border-radius: 6px; }
    \`)
    const box = document.createElement('div')
    box.className = 'probe-card'
    container.appendChild(box)

    const paint = () => {
      const visits = ctx.storage.get<number>('visits', 0)
      box.textContent = \`[\${ctx.app.name}] 激活次数: \${visits} · 网关: \${ctx.getValue('gateway', 'dev')}\`
    }

    const offActive = ctx.onActivate(() => {
      ctx.storage.set('visits', ctx.storage.get<number>('visits', 0) + 1)
      paint()
    })
    paint()
    ctx.onDispose(() => { removeCss(); offActive() })
  }
})`,
          vue: `// definePlugin 与宿主框架无关，Vue / React / Native 写法完全一致
import { definePlugin } from '@rinova/devtools'

export const probePlugin = definePlugin({
  id: 'probe-lab',
  title: '探针实验',
  icon: 'radar',
  render(container, ctx) {
    const removeCss = ctx.addStyle('.probe-card { padding: 12px; border: 1px solid var(--rdt-border); }')
    const box = document.createElement('div')
    box.className = 'probe-card'
    container.appendChild(box)
    const offActive = ctx.onActivate(() => {
      const n = ctx.storage.get<number>('visits', 0) + 1
      ctx.storage.set('visits', n)
      box.textContent = \`激活次数: \${n}\`
    })
    ctx.onDispose(() => { removeCss(); offActive() })
  }
})`,
          react: `// definePlugin 与宿主框架无关，Vue / React / Native 写法完全一致
import { definePlugin } from '@rinova/devtools'

export const probePlugin = definePlugin({
  id: 'probe-lab',
  title: '探针实验',
  icon: 'radar',
  render(container, ctx) {
    const removeCss = ctx.addStyle('.probe-card { padding: 12px; border: 1px solid var(--rdt-border); }')
    const box = document.createElement('div')
    box.className = 'probe-card'
    container.appendChild(box)
    const offActive = ctx.onActivate(() => {
      const n = ctx.storage.get<number>('visits', 0) + 1
      ctx.storage.set('visits', n)
      box.textContent = \`激活次数: \${n}\`
    })
    ctx.onDispose(() => { removeCss(); offActive() })
  }
})`
        }
      },
      {
        id: 'ctx-sync',
        label: '联动配置、网络、剪贴板与语言',
        labelEn: 'Config, Network, Copy & Locale Sync',
        filenames: { native: 'src/sync-plugin.ts', vue: 'src/sync-plugin.ts', react: 'src/sync-plugin.ts' },
        highlightLines: { native: [7, 25], vue: [7, 25], react: [7, 25] },
        code: {
          native: `import { definePlugin, mount, Button, toCurl } from '@rinova/devtools'

export const syncPlugin = definePlugin({
  id: 'sync-diag',
  title: '联动诊断',
  icon: 'activity',
  render(container, ctx) {
    const getLabel = () =>
      ctx.getLocale() === 'en-US'
        ? \`Copy Latest Error (\${ctx.getValue('gateway', 'dev')})\`
        : \`复制最近失败请求 (\${ctx.getValue('gateway', 'dev')})\`

    const btn = mount(Button, {
      label: getLabel(),
      size: 'sm',
      onClick: async () => {
        const failed = ctx.network.entries().find((e) => !e.ok)
        if (!failed) return ctx.toast('暂无异常请求', 'info')
        await ctx.copy(toCurl(failed)) // 自带已复制 Toast
      }
    }, container)

    const offCfg = ctx.onChange(() => btn.patchProps({ label: getLabel() }))
    const offLoc = ctx.on('ui:locale', () => btn.patchProps({ label: getLabel() }))
    ctx.onDispose(() => { offCfg(); offLoc(); btn.dispose() })
  }
})`,
          vue: `import { definePlugin, mount, Button, toCurl } from '@rinova/devtools'

export const syncPlugin = definePlugin({
  id: 'sync-diag',
  title: '联动诊断',
  icon: 'activity',
  render(container, ctx) {
    const getLabel = () => \`复制失败请求 (\${ctx.getValue('gateway', 'dev')})\`
    const btn = mount(Button, {
      label: getLabel(),
      size: 'sm',
      onClick: async () => {
        const failed = ctx.network.entries().find((e) => !e.ok)
        if (failed) await ctx.copy(toCurl(failed))
        else ctx.toast('暂无异常请求', 'info')
      }
    }, container)
    const off = ctx.onChange(() => btn.patchProps({ label: getLabel() }))
    ctx.onDispose(() => { off(); btn.dispose() })
  }
})`,
          react: `import { definePlugin, mount, Button, toCurl } from '@rinova/devtools'

export const syncPlugin = definePlugin({
  id: 'sync-diag',
  title: '联动诊断',
  icon: 'activity',
  render(container, ctx) {
    const getLabel = () => \`复制失败请求 (\${ctx.getValue('gateway', 'dev')})\`
    const btn = mount(Button, {
      label: getLabel(),
      size: 'sm',
      onClick: async () => {
        const failed = ctx.network.entries().find((e) => !e.ok)
        if (failed) await ctx.copy(toCurl(failed))
        else ctx.toast('暂无异常请求', 'info')
      }
    }, container)
    const off = ctx.onChange(() => btn.patchProps({ label: getLabel() }))
    ctx.onDispose(() => { off(); btn.dispose() })
  }
})`
        }
      }
    ]
  },
  {
    id: 'custom-runtime',
    group: 'custom',
    name: 'Order & Registry',
    zhName: '动态注册与排序',
    tag: 'registerPlugin · pluginOrder',
    summary:
      '支持业务模块懒加载后通过 registerPlugin() 动态注入面板，并通过 builtinPlugins 白名单与 pluginOrder 实现内置与自定义面板的统一混排。',
    summaryEn:
      'Register plugins lazily after mount via registerPlugin(), filter built-ins with builtinPlugins, and interleave sidebar ordering with pluginOrder.',
    steps: [
      {
        title: '用 builtinPlugins 裁剪所需内置面板',
        titleEn: 'Filter built-in panels with builtinPlugins',
        desc: '传入数组即白名单与内置顺序；传入 false 则完全不装任何内置面板，仅展示你自己的业务插件。',
        descEn: 'Pass an array as a whitelist/order, or pass false to disable all built-in panels and show only custom plugins.',
        presetIndex: 0
      },
      {
        title: '用 pluginOrder 将内置与自定义插件混排',
        titleEn: 'Interleave built-ins and custom plugins via pluginOrder',
        desc: '填写扁平 id 序列，未注册 id 不占位不报错；"settings" 始终吸底不参与排序，用户拖拽排序结果优先生效。',
        descEn: 'Provide a flat ID list; missing IDs are safely ignored, "settings" stays pinned bottom, and user drag order wins.',
        presetIndex: 0
      },
      {
        title: '按路由或权限动态注撤插件',
        titleEn: 'Register and dispose plugins dynamically by route or role',
        desc: '调用 devtools.registerPlugin(plugin) 返回注销函数；若传入同 id 插件会先触发旧插件 onDispose() 再热替换。',
        descEn: 'devtools.registerPlugin(plugin) returns a disposer; re-registering an existing ID disposes the old instance first.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: 'registerPlugin / removePlugin',
        type: '(plugin) => () => void · (id) => void',
        desc: 'registerPlugin 返回注销函数；重复传入同 id 会先清理旧实例再替换；removePlugin(id) 也可移除内置面板。',
        descEn: 'Returns a disposer; same-ID re-registration cleanly replaces old instances; removePlugin works on built-ins too.'
      },
      {
        name: 'listPlugins()',
        type: '() => DevtoolsPlugin[]',
        desc: '返回当前已注册的全部插件（含内置与自定义），配合 plugins:change 事件可同步更新宿主状态。',
        descEn: 'Lists all registered plugins (built-in + custom); emits plugins:change on changes.'
      },
      {
        name: 'builtinPlugins',
        type: 'BuiltinPluginId[] | false',
        desc: '控制保留哪些内置面板及初始顺序；传 false 时关闭全部内置面板，仅展示自定义插件。',
        descEn: 'Whitelist of built-in panels and their initial order; false disables all built-ins.'
      },
      {
        name: '排序 5 级优先级',
        type: 'ui.pluginOrder > options.pluginOrder > builtinPlugins > order+title > settings',
        desc: '用户在侧栏拖拽或 Ctrl/⌘+↑↓ 排出的本地记忆优先级最高，直到在设置面板点击「恢复默认顺序」。',
        descEn: 'Persisted user drag/keyboard order beats code config until "Reset order" is clicked; "settings" always stays last.'
      }
    ],
    boundary:
      '如果配置了 pluginOrder 却发现侧栏顺序没按预期变化，请先检查本地 localStorage（<prefix>:ui）是否存有上次手动拖拽的 pluginOrder，可在设置面板点击「恢复默认顺序」验证代码排序。',
    boundaryEn:
      'If pluginOrder edits appear ignored locally, check whether <prefix>:ui holds a previously dragged order and click "Reset order" in Settings.',
    chips: ['5 级排序优先级', 'builtinPlugins: false 纯自定义', '同 ID 安全热替换', 'Ctrl/⌘+↑↓ 键盘排序'],
    chipsEn: ['5-level precedence', 'builtinPlugins: false', 'Safe same-ID replace', 'Ctrl/⌘+↑↓ keyboard sort'],
    presets: [
      {
        id: 'order-config',
        label: '白名单裁剪与混排配置',
        labelEn: 'Whitelist & Mixed pluginOrder',
        filenames: { native: 'src/devtools.ts', vue: 'src/main.ts', react: 'src/App.tsx' },
        highlightLines: { native: [4, 7], vue: [5, 8], react: [4, 7] },
        code: {
          native: `import { createDevtools } from '@rinova/devtools'
import { orderPlugin } from './order-plugin'

export const devtools = createDevtools({
  builtinPlugins: ['config', 'network', 'console', 'settings'],
  pluginOrder: ['order-inspector', 'network', 'config', 'console'],
  plugins: [orderPlugin]
}).mount()`,
          vue: `import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import { orderPlugin } from './order-plugin'
import App from './App.vue'

createApp(App).use(createVueDevtools({
  builtinPlugins: ['config', 'network', 'console', 'settings'],
  pluginOrder: ['order-inspector', 'network', 'config', 'console'],
  plugins: [orderPlugin]
})).mount('#app')`,
          react: `import { createReactDevtools } from '@rinova/devtools-react'
import { orderPlugin } from './order-plugin'

const { Provider } = createReactDevtools({
  builtinPlugins: ['config', 'network', 'console', 'settings'],
  pluginOrder: ['order-inspector', 'network', 'config', 'console'],
  plugins: [orderPlugin]
})

export function App() {
  return <Provider><MainView /></Provider>
}`
        }
      },
      {
        id: 'dynamic-order',
        label: '懒加载动态注撤',
        labelEn: 'Lazy Register & Unmount Dispose',
        filenames: { native: 'src/orders-entry.ts', vue: 'src/OrdersModule.vue', react: 'src/OrdersModule.tsx' },
        highlightLines: { native: [4, 9], vue: [5, 11], react: [5, 11] },
        code: {
          native: `import { devtools } from './devtools'
import { orderPlugin } from './order-plugin'

// 路由进入时动态注入（也可传入当前已存在 id 做热替换）
const disposePlugin = devtools.registerPlugin(orderPlugin)
console.log('当前插件列表:', devtools.listPlugins().map((p) => p.id))

// 模块卸载时清理：
// disposePlugin()  或  devtools.removePlugin('order-inspector')`,
          vue: `<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useDevtools } from '@rinova/devtools-vue'
import { orderPlugin } from './order-plugin'

const { devtools } = useDevtools()
const stop = devtools.registerPlugin(orderPlugin)

onBeforeUnmount(() => stop())
</script>`,
          react: `import { useEffect } from 'react'
import { useDevtools } from '@rinova/devtools-react'
import { orderPlugin } from './order-plugin'

export function OrdersModule() {
  const { devtools } = useDevtools()
  useEffect(() => {
    return devtools.registerPlugin(orderPlugin)
  }, [devtools])
  return null
}`
        }
      }
    ]
  },
  {
    id: 'custom-frameworks',
    group: 'custom',
    name: 'UI & Sub-Apps',
    zhName: '组件复用与子应用挂载',
    tag: 'Native · Vue 3 · React 18+',
    summary:
      '在自定义插件 render(container, ctx) 内，既可以直接挂载 @rinova/devtools 导出的 36 个零依赖原生组件保持风格统一，也可以挂载完整的 Vue 3 / React 18+ 组件树。',
    summaryEn:
      'Inside render(container, ctx), either mount any of the 36 built-in zero-dependency UI primitives or mount a full Vue 3 / React 18+ sub-application.',
    steps: [
      {
        title: '方式一：直接组合官方原生组件（零体积、主题自动一致）',
        titleEn: 'Option A: Compose native primitives (zero bundle cost)',
        desc: '用 mount(Section / Table / KeyValue / Button, props, container) 搭建，天然继承 Shadow DOM 的 5 主题与 Dark/Light 样式，在 ctx.onDispose() 中逐一 dispose()。',
        descEn: 'Use mount(Section/Table/KeyValue/Button, props, container) to inherit Shadow DOM themes automatically, and dispose() in ctx.onDispose().',
        presetIndex: 0
      },
      {
        title: '方式二：挂入 Vue 3 / React 18+ 子应用（适合复杂状态）',
        titleEn: 'Option B: Mount a Vue 3 or React 18+ sub-tree',
        desc: '在 render(container, ctx) 内调用 createApp(Panel, { ctx }).mount(container) 或 createRoot(container).render(<Panel ctx={ctx} />)，并在 ctx.onDispose() 卸载实例。',
        descEn: 'Mount via createApp(Panel, { ctx }).mount(container) or createRoot(container).render(<Panel ctx={ctx} />) and unmount in ctx.onDispose().',
        presetIndex: 0
      },
      {
        title: '在子应用内部使用 Rdt* 封装与 ctx.onChange() 双向响应',
        titleEn: 'Use Rdt* wrappers and ctx.onChange() inside the panel component',
        desc: '子应用挂载在 ShadowRoot 内，外部 <head> 样式不会穿透；推荐直接复用 @rinova/devtools-vue 或 @rinova/devtools-react 导出的 Rdt* 组件。',
        descEn: 'Global <head> stylesheets do not pierce ShadowRoot; use Rdt* components from the Vue/React adapter inside your sub-app.',
        presetIndex: 1
      }
    ],
    specs: [
      {
        name: '原生 mount() + patchProps()',
        type: 'Section · Table · KeyValue · JsonView · Button',
        desc: '天然继承 Shadow DOM 主题 Token、Dark/Light 模式、1px 高光与双环焦点，无需引入框架运行时。',
        descEn: 'Inherits Shadow DOM theme tokens, Dark/Light mode, and focus rings with zero framework runtime.'
      },
      {
        name: '挂载 Vue 3 子应用',
        type: 'createApp(Panel, { ctx }).mount(container)',
        desc: '将 ctx 作为 prop 传入根组件，并在 ctx.onDispose(() => subApp.unmount()) 中销毁；支持 <RdtSection>、<RdtButton> 等。',
        descEn: 'Pass ctx as prop, use Rdt* components, and call subApp.unmount() inside ctx.onDispose().'
      },
      {
        name: '挂载 React 18+ 子应用',
        type: 'createRoot(container).render(<Panel ctx={ctx} />)',
        desc: '使用 react-dom/client 创建独立 Root，在 ctx.onDispose(() => root.unmount()) 卸载；支持 <RdtSection>、<RdtButton> 等。',
        descEn: 'Create an isolated React root, use Rdt* JSX components, and unmount via root.unmount() in ctx.onDispose().'
      }
    ],
    boundary:
      'Shadow DOM 样式隔离提示：若你在子应用里写了自定义类名，必须通过 ctx.addStyle(css) 注入到当前 ShadowRoot；写在宿主页面全局 CSS / Tailwind 里的类名默认不会穿透进入面板。',
    boundaryEn:
      'Shadow DOM style isolation: custom CSS classes inside sub-apps must be injected via ctx.addStyle(css); host document stylesheets do not pierce ShadowRoot.',
    chips: ['36 个内置原生组件', 'Vue createApp 子挂载', 'React createRoot 子挂载', 'ctx.addStyle() 样式穿透方案'],
    chipsEn: ['36 native primitives', 'Vue createApp mount', 'React createRoot mount', 'ctx.addStyle() for custom CSS'],
    presets: [
      {
        id: 'mount-subapp',
        label: '插件入口（挂载与销毁生命周期）',
        labelEn: 'Plugin Entry (Mount & Dispose)',
        filenames: { native: 'src/order-plugin.ts', vue: 'src/order-plugin.ts', react: 'src/order-plugin.tsx' },
        highlightLines: { native: [3, 19], vue: [4, 15], react: [4, 15] },
        code: {
          native: `import { definePlugin, mount, Section, KeyValue, Button } from '@rinova/devtools'

export const inspectorPlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const kv = mount(KeyValue, {
      columns: 2,
      items: [{ key: '当前网关', value: String(ctx.getValue('gateway', 'dev')), copyable: true }]
    })
    const btn = mount(Button, {
      label: '校验订单接口',
      size: 'sm',
      tone: 'primary',
      onClick: async () => { await fetch('/api/orders'); ctx.toast('请求已发出', 'success') }
    })
    const sec = mount(Section, { title: '订单诊断', content: [kv.el, btn.el] }, container)
    ctx.onDispose(() => { kv.dispose(); btn.dispose(); sec.dispose() })
  }
})`,
          vue: `import { createApp } from 'vue'
import { definePlugin } from '@rinova/devtools'
import OrderInspectorPanel from './OrderInspectorPanel.vue'

export const inspectorPlugin = definePlugin({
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

export const inspectorPlugin = definePlugin({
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
      },
      {
        id: 'panel-impl',
        label: '子应用面板组件完整实现',
        labelEn: 'Complete Panel Component Code',
        filenames: {
          native: 'src/order-reactive.ts',
          vue: 'src/OrderInspectorPanel.vue',
          react: 'src/OrderInspectorPanel.tsx'
        },
        highlightLines: { native: [5, 17], vue: [4, 21], react: [5, 22] },
        code: {
          native: `import { definePlugin, mount, Section, KeyValue, Button } from '@rinova/devtools'

export const reactivePlugin = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  render(container, ctx) {
    const buildItems = () => [
      { key: '当前网关', value: String(ctx.getValue('gateway', 'dev')), copyable: true },
      { key: '已捕获请求', value: String(ctx.network.entries().length) }
    ]
    const kv = mount(KeyValue, { columns: 2, items: buildItems() })
    const btn = mount(Button, { label: '切换 GRAY 网关', size: 'sm', onClick: () => ctx.setValue('gateway', 'gray') })
    const sec = mount(Section, { title: '响应式状态', content: [kv.el, btn.el] }, container)
    const off = ctx.onChange(() => kv.patchProps({ items: buildItems() }))
    ctx.onDispose(() => { off(); kv.dispose(); btn.dispose(); sec.dispose() })
  }
})`,
          vue: `<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import type { PluginContext } from '@rinova/devtools'
import { RdtSection, RdtKeyValue, RdtButton } from '@rinova/devtools-vue'

const props = defineProps<{ ctx: PluginContext }>()
const gateway = ref(String(props.ctx.getValue('gateway', 'dev')))

const off = props.ctx.onChange(() => {
  gateway.value = String(props.ctx.getValue('gateway', 'dev'))
})
onBeforeUnmount(() => off())
</script>

<template>
  <RdtSection title="订单诊断 (Vue 子应用)">
    <RdtKeyValue :columns="2" :items="[{ key: '当前网关', value: gateway, copyable: true }]" />
    <RdtButton label="切换为 gray" size="sm" tone="primary" @click="props.ctx.setValue('gateway', 'gray')" />
  </RdtSection>
</template>`,
          react: `import { useEffect, useState } from 'react'
import type { PluginContext } from '@rinova/devtools'
import { RdtSection, RdtKeyValue, RdtButton } from '@rinova/devtools-react'

export function OrderInspectorPanel({ ctx }: { ctx: PluginContext }) {
  const [gateway, setGateway] = useState(() => String(ctx.getValue('gateway', 'dev')))

  useEffect(() => {
    return ctx.onChange(() => {
      setGateway(String(ctx.getValue('gateway', 'dev')))
    })
  }, [ctx])

  return (
    <RdtSection title="订单诊断 (React 子应用)">
      <RdtKeyValue columns={2} items={[{ key: '当前网关', value: gateway, copyable: true }]} />
      <RdtButton label="切换为 gray" size="sm" tone="primary" onClick={() => ctx.setValue('gateway', 'gray')} />
    </RdtSection>
  )
}`
        }
      }
    ]
  }
]

export function findPluginMeta(slug?: string): PluginDocMeta {
  return PLUGINS_CATALOG.find((p) => p.id === slug) ?? PLUGINS_CATALOG[0]
}
