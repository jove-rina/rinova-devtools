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

export function createOrderInspectorPlugin() {
  return definePlugin({
    id: 'order-inspector',
    title: '订单诊断',
    icon: 'layers',
    render(container, ctx) {
      let currentEnv = ctx.getValue<string>('gateway', 'dev')
      let mockOn = ctx.getValue<boolean>('mockEnabled', false)
      const root = h('div', { style: 'display:flex;flex-direction:column;gap:12px;' })
      container.appendChild(root)

      const kvHost = h('div')
      const actionHost = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' })
      const envSelectHost = h('div')

      const kvHandle = mount(
        KeyValue,
        {
          columns: 2,
          items: [
            { key: '当前网关', value: currentEnv, copyable: true },
            { key: 'Mock 开关', value: mockOn ? '已开启' : '已关闭' },
            { key: '宿主应用', value: ctx.app.name },
            { key: '订单状态', value: '待审核 · ORD-20261205-01' }
          ]
        },
        kvHost
      )

      const envField = mount(
        Field,
        {
          label: '快速切换联调网关',
          hint: '联动全局配置面板并即时持久化',
          control: mount(Select, {
            ariaLabel: '联调网关',
            value: currentEnv,
            options: [
              { value: 'dev', label: 'DEV 开发环境' },
              { value: 'gray', label: 'GRAY 灰度环境' },
              { value: 'prod-mirror', label: '镜像只读环境' }
            ],
            onChange: (val) => {
              if (val) ctx.setValue('gateway', val)
            }
          }).el
        },
        envSelectHost
      )

      const pingBtn = mount(
        Button,
        {
          label: '触发订单校验请求',
          tone: 'primary',
          size: 'sm',
          onClick: async () => {
            try {
              await fetch('/api/orders')
              ctx.toast('订单校验请求已发出，可在网络面板查看', 'success')
            } catch {
              ctx.toast('请求触发失败', 'error')
            }
          }
        },
        actionHost
      )

      const tagEl = mount(Tag, { text: '业务自定义插件 · 实时同步', tone: 'info' }, actionHost)

      const sec = mount(
        Section,
        {
          title: '业务诊断面板示例（order-inspector）',
          content: [kvHost, envSelectHost, actionHost]
        },
        root
      )

      const refresh = () => {
        currentEnv = ctx.getValue<string>('gateway', 'dev')
        mockOn = ctx.getValue<boolean>('mockEnabled', false)
        kvHandle.setProps({
          columns: 2,
          items: [
            { key: '当前网关', value: currentEnv, copyable: true },
            { key: 'Mock 开关', value: mockOn ? '已开启' : '已关闭' },
            { key: '宿主应用', value: ctx.app.name },
            { key: '订单状态', value: mockOn ? 'Mock 拦截中' : '直连网关' }
          ]
        })
      }

      const offChange = ctx.onChange(() => refresh())
      ctx.onDispose(() => {
        offChange()
        kvHandle.dispose()
        envField.dispose()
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
  const config = defineConfig([
    {
      key: 'gateway',
      label: '联调网关',
      type: 'select',
      defaultValue: 'dev',
      options: [
        { label: 'DEV 开发环境', value: 'dev' },
        { label: 'GRAY 灰度环境', value: 'gray' },
        { label: 'PROD 只读镜像', value: 'prod-mirror' }
      ],
      group: '环境与联调'
    },
    {
      key: 'mockEnabled',
      label: '启用 Mock 模拟响应',
      type: 'switch',
      defaultValue: false,
      group: '环境与联调'
    },
    {
      key: 'timeoutMs',
      label: '接口超时阈值 (ms)',
      type: 'number',
      defaultValue: 3000,
      min: 300,
      max: 30000,
      group: '环境与联调'
    },
    {
      key: 'debugToken',
      label: '临时调试 Token（不持久化）',
      type: 'text',
      defaultValue: '',
      placeholder: '仅当前会话内存保留',
      persist: false,
      group: '安全与鉴权'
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
    config,
    actions: [
      {
        id: 'fetch-orders',
        label: '拉取示例订单接口',
        description: '发出 GET /api/orders，可在网络面板查看请求详情与复制 cURL',
        run: async (ctx) => {
          await fetch('/api/orders')
          ctx.toast('已发起 GET /api/orders', 'success')
        }
      },
      {
        id: 'trigger-slow',
        label: '模拟慢接口（1200ms）',
        description: '触发 GET /api/slow 用于测试耗时排序与慢请求筛选',
        run: async (ctx) => {
          await fetch('/api/slow')
          ctx.toast('慢接口响应完成', 'warning')
        }
      },
      {
        id: 'reset-demo-config',
        label: '恢复默认联调配置',
        description: '将联调网关与开关恢复至初始默认值（需二次确认）',
        tone: 'danger',
        confirm: true,
        run: (ctx) => {
          ctx.setValue('gateway', 'dev')
          ctx.setValue('mockEnabled', false)
          ctx.setValue('timeoutMs', 3000)
          ctx.toast('已恢复默认配置', 'info')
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

export function isFocusInsideDevtools(): boolean {
  const active = document.activeElement
  if (!active) return false
  return active.hasAttribute('data-rdt-host') || Boolean(active.closest?.('[data-rdt-host]'))
}
