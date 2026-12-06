import {
  Button,
  createDevtools,
  defineConfig,
  definePlugin,
  Field,
  h,
  KeyValue,
  mount,
  Section,
  Select,
  Tag,
  type DevtoolsInstance
} from '@rinova/devtools'
import { getState, subscribeState, updatePreferences, applyRootAttributes, type LocaleCode, type ThemeId, type ThemeMode } from './state'

export interface DevtoolsStats {
  open: boolean
  gateway: string
  mockEnabled: boolean
  timeoutMs: number
  requests: number
  errors: number
  logs: number
}

type StatsListener = (stats: DevtoolsStats) => void

let instance: DevtoolsInstance | null = null
let syncingFromHost = false
let requestCount = 0
let errorCount = 0
let logCount = 0
const statsListeners = new Set<StatsListener>()
let customPluginAdded = false
let demoPluginDisposer: (() => void) | null = null
let demoProbePings = 0
let demoActionDisposer: (() => void) | null = null

export const DEMO_PLUGIN_ID = 'playground-probe'

function emitStats(): void {
  const s = getDevtoolsStats()
  for (const fn of [...statsListeners]) fn(s)
}

export function getDevtoolsStats(): DevtoolsStats {
  return {
    open: instance?.isOpen() ?? false,
    gateway: instance?.getValue<string>('gateway', 'dev') ?? 'dev',
    mockEnabled: instance?.getValue<boolean>('mockEnabled', false) ?? false,
    timeoutMs: instance?.getValue<number>('timeoutMs', 3000) ?? 3000,
    requests: requestCount,
    errors: errorCount,
    logs: logCount
  }
}

export function subscribeDevtoolsStats(fn: StatsListener): () => void {
  statsListeners.add(fn)
  return () => statsListeners.delete(fn)
}

function isHostEn(locale?: string): boolean {
  return (locale ?? instance?.getLocale() ?? getState().locale) === 'en-US'
}

export function createOrderInspectorPlugin() {
  return definePlugin({
    id: 'order-inspector',
    get title() {
      return isHostEn() ? 'Order Inspector' : '订单诊断'
    },
    icon: 'layers',
    render(container, ctx) {
      let currentEnv = ctx.getValue<string>('gateway', 'dev')
      let mockOn = ctx.getValue<boolean>('mockEnabled', false)
      const root = h('div', { style: 'display:flex;flex-direction:column;gap:12px;' })
      container.appendChild(root)

      const kvHost = h('div')
      const actionHost = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' })
      const envSelectHost = h('div')

      const isEn = () => isHostEn(ctx.getLocale())

      const getSelectOptions = () =>
        isEn()
          ? [
              { value: 'dev', label: 'DEV Environment' },
              { value: 'gray', label: 'GRAY Canary' },
              { value: 'prod-mirror', label: 'PROD Read-Only Mirror' }
            ]
          : [
              { value: 'dev', label: 'DEV 开发环境' },
              { value: 'gray', label: 'GRAY 灰度环境' },
              { value: 'prod-mirror', label: '镜像只读环境' }
            ]

      const getKvItems = () => [
        { key: isEn() ? 'Current Gateway' : '当前网关', value: currentEnv, copyable: true },
        {
          key: isEn() ? 'Mock Switch' : 'Mock 开关',
          value: mockOn ? (isEn() ? 'Enabled' : '已开启') : isEn() ? 'Disabled' : '已关闭'
        },
        { key: isEn() ? 'Host App' : '宿主应用', value: ctx.app.name },
        {
          key: isEn() ? 'Order Status' : '订单状态',
          value: mockOn
            ? isEn()
              ? 'Mock Intercepting'
              : 'Mock 拦截中'
            : isEn()
              ? 'Direct Gateway'
              : '直连网关'
        }
      ]

      const kvHandle = mount(
        KeyValue,
        {
          columns: 2,
          items: getKvItems()
        },
        kvHost
      )

      const envSelect = mount(Select, {
        ariaLabel: isEn() ? 'Debug Gateway' : '联调网关',
        value: currentEnv,
        options: getSelectOptions(),
        onChange: (val) => {
          if (val) ctx.setValue('gateway', val)
        }
      })

      const envField = mount(
        Field,
        {
          label: isEn() ? 'Quick Switch Debug Gateway' : '快速切换联调网关',
          hint: isEn() ? 'Syncs with global Config panel and persists immediately' : '联动全局配置面板并即时持久化',
          control: envSelect.el
        },
        envSelectHost
      )

      const pingBtn = mount(
        Button,
        {
          label: isEn() ? 'Trigger Order Validation' : '触发订单校验请求',
          tone: 'primary',
          size: 'sm',
          onClick: async () => {
            try {
              await fetch('/api/orders')
              ctx.toast(
                isEn() ? 'Order validation request sent; inspect in Network panel' : '订单校验请求已发出，可在网络面板查看',
                'success'
              )
            } catch {
              ctx.toast(isEn() ? 'Failed to trigger request' : '请求触发失败', 'error')
            }
          }
        },
        actionHost
      )

      const tagEl = mount(
        Tag,
        { text: isEn() ? 'Custom Business Plugin · Live Sync' : '业务自定义插件 · 实时同步', tone: 'info' },
        actionHost
      )

      const sec = mount(
        Section,
        {
          title: isEn() ? 'Business Inspector Example (order-inspector)' : '业务诊断面板示例（order-inspector）',
          content: [kvHost, envSelectHost, actionHost]
        },
        root
      )

      const refresh = () => {
        currentEnv = ctx.getValue<string>('gateway', 'dev')
        mockOn = ctx.getValue<boolean>('mockEnabled', false)
        kvHandle.patchProps({ items: getKvItems() })
        envSelect.patchProps({
          ariaLabel: isEn() ? 'Debug Gateway' : '联调网关',
          value: currentEnv,
          options: getSelectOptions()
        })
        envField.patchProps({
          label: isEn() ? 'Quick Switch Debug Gateway' : '快速切换联调网关',
          hint: isEn() ? 'Syncs with global Config panel and persists immediately' : '联动全局配置面板并即时持久化'
        })
        pingBtn.patchProps({ label: isEn() ? 'Trigger Order Validation' : '触发订单校验请求' })
        tagEl.patchProps({ text: isEn() ? 'Custom Business Plugin · Live Sync' : '业务自定义插件 · 实时同步' })
        sec.patchProps({ title: isEn() ? 'Business Inspector Example (order-inspector)' : '业务诊断面板示例（order-inspector）' })
      }

      const offChange = ctx.onChange(() => refresh())
      const offLocale = ctx.on('ui:locale', () => refresh())
      ctx.onDispose(() => {
        offChange()
        offLocale()
        kvHandle.dispose()
        envField.dispose()
        envSelect.dispose()
        pingBtn.dispose()
        tagEl.dispose()
        sec.dispose()
      })
    }
  })
}

export function initDevtoolsHost(): DevtoolsInstance {
  if (instance) return instance
  const initial = getState()
  const groups = [
    {
      id: 'env-debug',
      get label() {
        return isHostEn() ? 'Environment & Debug' : '环境与联调'
      }
    },
    {
      id: 'security-auth',
      get label() {
        return isHostEn() ? 'Security & Auth' : '安全与鉴权'
      }
    }
  ]

  const config = defineConfig([
    {
      key: 'gateway',
      get label() {
        return isHostEn() ? 'Debug Gateway' : '联调网关'
      },
      type: 'select',
      defaultValue: 'dev',
      get options() {
        return isHostEn()
          ? [
              { label: 'DEV Environment', value: 'dev' },
              { label: 'GRAY Canary', value: 'gray' },
              { label: 'PROD Read-Only Mirror', value: 'prod-mirror' }
            ]
          : [
              { label: 'DEV 开发环境', value: 'dev' },
              { label: 'GRAY 灰度环境', value: 'gray' },
              { label: 'PROD 只读镜像', value: 'prod-mirror' }
            ]
      },
      group: 'env-debug'
    },
    {
      key: 'mockEnabled',
      get label() {
        return isHostEn() ? 'Enable Mock Responses' : '启用 Mock 模拟响应'
      },
      type: 'switch',
      defaultValue: false,
      group: 'env-debug'
    },
    {
      key: 'timeoutMs',
      get label() {
        return isHostEn() ? 'Request Timeout (ms)' : '接口超时阈值 (ms)'
      },
      type: 'number',
      defaultValue: 3000,
      min: 300,
      max: 30000,
      group: 'env-debug'
    },
    {
      key: 'debugToken',
      get label() {
        return isHostEn() ? 'Temporary Debug Token (non-persistent)' : '临时调试 Token（不持久化）'
      },
      type: 'text',
      defaultValue: '',
      get placeholder() {
        return isHostEn() ? 'Kept in current session memory only' : '仅当前会话内存保留'
      },
      persist: false,
      group: 'security-auth'
    }
  ])

  instance = createDevtools({
    appName: 'Rinova Docs',
    theme: initial.theme,
    themeMode: initial.mode,
    size: initial.size,
    locale: initial.locale,
    avatar: initial.avatar,
    defaultCorner: 'bottom-left',
    groups,
    config,
    actions: [
      {
        id: 'fetch-orders',
        get label() {
          return isHostEn() ? 'Fetch Sample Orders API' : '拉取示例订单接口'
        },
        get description() {
          return isHostEn()
            ? 'Sends GET /api/orders; inspect request details or copy cURL in Network panel'
            : '发出 GET /api/orders，可在网络面板查看请求详情与复制 cURL'
        },
        run: async (ctx) => {
          await fetch('/api/orders')
          ctx.toast(isHostEn() ? 'Sent GET /api/orders' : '已发起 GET /api/orders', 'success')
        }
      },
      {
        id: 'trigger-slow',
        get label() {
          return isHostEn() ? 'Simulate Slow Request (1200ms)' : '模拟慢接口（1200ms）'
        },
        get description() {
          return isHostEn()
            ? 'Triggers GET /api/slow to test duration sorting and slow request filters'
            : '触发 GET /api/slow 用于测试耗时排序与慢请求筛选'
        },
        run: async (ctx) => {
          await fetch('/api/slow')
          ctx.toast(isHostEn() ? 'Slow request completed' : '慢接口响应完成', 'warning')
        }
      },
      {
        id: 'reset-demo-config',
        get label() {
          return isHostEn() ? 'Reset Default Debug Config' : '恢复默认联调配置'
        },
        get description() {
          return isHostEn()
            ? 'Restore gateway and toggles to initial defaults (requires second click)'
            : '将联调网关与开关恢复至初始默认值（需二次确认）'
        },
        tone: 'danger',
        confirm: true,
        run: (ctx) => {
          ctx.setValue('gateway', 'dev')
          ctx.setValue('mockEnabled', false)
          ctx.setValue('timeoutMs', 3000)
          ctx.toast(isHostEn() ? 'Default config restored' : '已恢复默认配置', 'info')
        }
      }
    ],
    plugins: [createOrderInspectorPlugin()]
  })
  customPluginAdded = true

  instance.mount()
  applyRootAttributes(getState())

  // Sync DevTools -> Playground state
  const api = instance as unknown as {
    on(event: string, fn: (payload: Record<string, unknown>) => void): () => void
  }

  api.on('ui:theme', (payload) => {
    const theme = payload?.theme
    if (typeof theme === 'string' && !syncingFromHost) {
      syncingFromHost = true
      updatePreferences({ theme: theme as ThemeId })
      syncingFromHost = false
    }
  })

  api.on('ui:theme-mode', (payload) => {
    const mode = payload?.themeMode
    if ((mode === 'dark' || mode === 'light') && !syncingFromHost) {
      syncingFromHost = true
      updatePreferences({ mode: mode as ThemeMode })
      syncingFromHost = false
    }
  })

  api.on('ui:size', (payload) => {
    const size = payload?.size
    if ((size === 'sm' || size === 'md' || size === 'lg') && !syncingFromHost) {
      syncingFromHost = true
      updatePreferences({ size })
      syncingFromHost = false
    }
  })

  api.on('ui:locale', (payload) => {
    const locale = payload?.locale
    if ((locale === 'zh-CN' || locale === 'en-US') && !syncingFromHost) {
      syncingFromHost = true
      updatePreferences({ locale: locale as LocaleCode })
      syncingFromHost = false
    }
  })

  api.on('config:change', () => emitStats())
  api.on('network:change', (payload) => {
    const list = payload?.entries
    if (Array.isArray(list)) {
      requestCount = list.length
      errorCount = list.filter((e) => typeof e?.status === 'number' && e.status >= 400).length
    } else {
      requestCount += 1
    }
    emitStats()
  })
  api.on('console:change', (payload) => {
    const list = payload?.entries
    if (Array.isArray(list)) {
      logCount = list.length
    } else {
      logCount += 1
    }
    emitStats()
  })
  api.on('panel:open', () => emitStats())
  api.on('panel:close', () => emitStats())
  api.on('open', () => emitStats())
  api.on('close', () => emitStats())
  api.on('plugins:change', () => emitStats())
  api.on('actions:change', () => emitStats())

  // Sync Playground state -> DevTools
  subscribeState((next, changed) => {
    if (!instance || syncingFromHost) return
    syncingFromHost = true
    try {
      if (changed.locale) instance.setLocale(next.locale)
      if (changed.theme || changed.mode || changed.size) {
        applyRootAttributes(next)
      }
    } finally {
      syncingFromHost = false
    }
  })

  return instance
}

export function getDevtools(): DevtoolsInstance {
  return initDevtoolsHost()
}

export function openPanel(pluginId?: string): void {
  const dt = initDevtoolsHost()
  dt.open(pluginId)
  emitStats()
}

export function togglePanel(): void {
  const dt = initDevtoolsHost()
  dt.toggle()
  emitStats()
}

export function ensureOrderInspectorPlugin(): void {
  const dt = initDevtoolsHost()
  if (!customPluginAdded) {
    dt.registerPlugin(createOrderInspectorPlugin())
    customPluginAdded = true
  }
}

export function isDemoPluginRegistered(): boolean {
  return initDevtoolsHost()
    .listPlugins()
    .some((p) => p.id === DEMO_PLUGIN_ID)
}

export function toggleDemoPlugin(): boolean {
  const dt = initDevtoolsHost()
  if (isDemoPluginRegistered()) {
    demoPluginDisposer?.()
    demoPluginDisposer = null
    dt.removePlugin(DEMO_PLUGIN_ID)
    demoProbePings = 0
    dt.toast(isHostEn() ? 'Removed dynamic plugin "Probe Lab"' : '已移除动态插件「探针实验」', 'info')
    emitStats()
    return false
  }

  let pingCount = demoProbePings
  const plugin = definePlugin({
    id: DEMO_PLUGIN_ID,
    get title() {
      return isHostEn() ? 'Probe Lab' : '探针实验'
    },
    icon: 'radar',
    order: 55,
    badge: () => (demoProbePings > 0 ? demoProbePings : null),
    render(container, ctx) {
      pingCount = ctx.storage.get<number>('pings', demoProbePings)
      demoProbePings = pingCount

      const root = h('div', { style: 'display:flex;flex-direction:column;gap:12px;' })
      container.appendChild(root)

      const kvHost = h('div')
      const btnHost = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' })
      const isEn = () => isHostEn(ctx.getLocale())

      const getItems = () => [
        { key: isEn() ? 'Plugin ID' : '插件 ID', value: ctx.id, copyable: true },
        { key: isEn() ? 'Gateway' : '当前网关', value: String(ctx.getValue('gateway', 'dev')) },
        { key: isEn() ? 'Probe Pings' : '探针计数', value: String(pingCount) },
        { key: isEn() ? 'Host App' : '宿主应用', value: ctx.app.name }
      ]

      const kv = mount(KeyValue, { columns: 2, items: getItems() }, kvHost)
      const pingBtn = mount(
        Button,
        {
          label: isEn() ? 'Send Probe Ping' : '触发探针计数 +1',
          tone: 'primary',
          size: 'sm',
          onClick: () => {
            pingCount += 1
            demoProbePings = pingCount
            ctx.storage.set('pings', pingCount)
            kv.patchProps({ items: getItems() })
            ctx.toast(isEn() ? `Probe ping #${pingCount}` : `探针已触发第 ${pingCount} 次`, 'success')
          }
        },
        btnHost
      )
      const resetBtn = mount(
        Button,
        {
          label: isEn() ? 'Clear Storage' : '清空插件计数',
          size: 'sm',
          onClick: () => {
            pingCount = 0
            demoProbePings = 0
            ctx.storage.remove('pings')
            kv.patchProps({ items: getItems() })
          }
        },
        btnHost
      )
      const sec = mount(
        Section,
        {
          title: isEn() ? 'Dynamic Custom Plugin (playground-probe)' : '动态自定义插件示例（playground-probe）',
          content: [kvHost, btnHost]
        },
        root
      )

      const refresh = () => {
        kv.patchProps({ items: getItems() })
        pingBtn.patchProps({ label: isEn() ? 'Send Probe Ping' : '触发探针计数 +1' })
        resetBtn.patchProps({ label: isEn() ? 'Clear Storage' : '清空插件计数' })
        sec.patchProps({
          title: isEn() ? 'Dynamic Custom Plugin (playground-probe)' : '动态自定义插件示例（playground-probe）'
        })
      }

      const offCfg = ctx.onChange(() => refresh())
      const offLoc = ctx.on('ui:locale', () => refresh())
      ctx.onDispose(() => {
        offCfg()
        offLoc()
        kv.dispose()
        pingBtn.dispose()
        resetBtn.dispose()
        sec.dispose()
      })
    }
  })

  demoPluginDisposer = dt.registerPlugin(plugin)
  dt.toast(isHostEn() ? 'Registered dynamic plugin "Probe Lab"' : '已动态注册插件「探针实验」', 'success')
  emitStats()
  return true
}

export function isDemoActionRegistered(): boolean {
  return demoActionDisposer !== null
}

export function toggleDemoAction(): boolean {
  const dt = initDevtoolsHost()
  if (demoActionDisposer) {
    demoActionDisposer()
    demoActionDisposer = null
    dt.toast(isHostEn() ? 'Unregistered dynamic action' : '已注销动态快捷操作', 'info')
    emitStats()
    return false
  }

  demoActionDisposer = dt.registerAction({
    id: 'playground-ping',
    get label() {
      return isHostEn() ? 'Dynamic Probe Ping' : '动态注册的探针动作'
    },
    get description() {
      return isHostEn()
        ? 'Registered at runtime via devtools.registerAction()'
        : '通过 devtools.registerAction() 在运行时动态注入'
    },
    icon: 'zap',
    run(ctx) {
      ctx.toast(
        isHostEn() ? `Dynamic action executed (gateway=${ctx.getValue('gateway', 'dev')})` : `动态动作执行成功（网关=${ctx.getValue('gateway', 'dev')}）`,
        'success'
      )
    }
  })
  dt.toast(isHostEn() ? 'Registered dynamic action in Actions panel' : '已注册动态快捷操作，可在「快捷操作」面板查看', 'success')
  emitStats()
  return true
}

export function isFocusInsideDevtools(): boolean {
  const active = document.activeElement
  if (!active) return false
  return active.hasAttribute('data-rdt-host') || Boolean(active.closest?.('[data-rdt-host]'))
}
