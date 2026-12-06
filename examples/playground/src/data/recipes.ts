import { getDevtools } from '../devtools-host'

export interface RecipeTrigger {
  label: string
  badge: string
  tone: 'ok' | 'err' | 'warn' | 'accent'
  run: () => void | Promise<void>
}

export interface RecipeItem {
  slug: string
  tabNum: string
  tabLabel: string
  tabLabelEn: string
  title: string
  titleEn: string
  desc: string
  descEn: string
  panelLabel: string
  panelLabelEn: string
  openPanelLabel: string
  openPanelLabelEn: string
  targetPlugin: string
  observeNote: string
  observeNoteEn: string
  codeToggleLabel: string
  codeToggleLabelEn: string
  code: string
  codeEn?: string
  getTriggers(onAfterTrigger: () => void, isEn?: boolean): RecipeTrigger[]
}

export const RECIPES: readonly RecipeItem[] = [
  {
    slug: 'env-config',
    tabNum: '01',
    tabLabel: '01 多环境配置',
    tabLabelEn: '01 Env Config',
    title: '多环境联调与配置中心',
    titleEn: 'Multi-Env Switching & Config Center',
    desc: '一键切换联调网关、Mock 开关或写入仅内存保留的临时调试 Token，右侧实时同步状态。',
    descEn: 'Switch debug gateways, toggle Mock mode, or write an ephemeral debug token in memory while the right pane updates live.',
    panelLabel: 'Order Console · 配置',
    panelLabelEn: 'Order Console · Config',
    openPanelLabel: '打开 DevTools「配置」面板 →',
    openPanelLabelEn: 'Open DevTools Config Panel →',
    targetPlugin: 'config',
    observeNote: '观察要点：配置变更自动写入本地存储（debugToken 除外），刷新页面后依然生效。',
    observeNoteEn: 'Observation: config changes persist to localStorage automatically (except debugToken) and survive page reloads.',
    codeToggleLabel: '查看该场景接入代码（Schema 配置与监听）',
    codeToggleLabelEn: 'View Integration Code (Config Schema & Listener)',
    code: `const dt = createDevtools({
  config: [
    { key: 'gateway', label: '联调网关', type: 'select', defaultValue: 'dev', options: [...] },
    { key: 'mockEnabled', label: '启用 Mock', type: 'switch', defaultValue: false },
    { key: 'debugToken', label: '临时 Token', type: 'text', persist: false }
  ]
})

dt.on('config:change', () => {
  apiClient.updateEnv(dt.getValue('gateway'), dt.getValue('mockEnabled'))
})`,
    codeEn: `const dt = createDevtools({
  config: [
    { key: 'gateway', label: 'Debug Gateway', type: 'select', defaultValue: 'dev', options: [...] },
    { key: 'mockEnabled', label: 'Enable Mock', type: 'switch', defaultValue: false },
    { key: 'debugToken', label: 'Temp Token', type: 'text', persist: false }
  ]
})

dt.on('config:change', () => {
  apiClient.updateEnv(dt.getValue('gateway'), dt.getValue('mockEnabled'))
})`,
    getTriggers(onAfter, isEn = false) {
      const dt = getDevtools()
      return [
        {
          label: isEn ? 'Switch to GRAY Canary Gateway' : '切换到 GRAY 灰度网关',
          badge: 'gateway = gray',
          tone: 'accent',
          run: () => {
            dt.setValue('gateway', 'gray')
            dt.toast(isEn ? 'Switched debug gateway to GRAY' : '已切换联调网关为 GRAY', 'info')
            onAfter()
          }
        },
        {
          label: isEn ? 'Switch Back to DEV Gateway' : '切回 DEV 开发网关',
          badge: 'gateway = dev',
          tone: 'ok',
          run: () => {
            dt.setValue('gateway', 'dev')
            dt.toast(isEn ? 'Switched debug gateway to DEV' : '已切换联调网关为 DEV', 'success')
            onAfter()
          }
        },
        {
          label: isEn ? 'Toggle Mock Response Switch' : '切换 Mock 模拟响应开关',
          badge: 'toggle mock',
          tone: 'warn',
          run: () => {
            const next = !dt.getValue<boolean>('mockEnabled', false)
            dt.setValue('mockEnabled', next)
            dt.toast(
              next
                ? isEn
                  ? 'Mock interception enabled'
                  : '已开启 Mock 拦截'
                : isEn
                  ? 'Mock interception disabled'
                  : '已关闭 Mock 拦截',
              next ? 'warning' : 'success'
            )
            onAfter()
          }
        },
        {
          label: isEn ? 'Write Ephemeral Token (Memory Only)' : '写入临时 Token（不落盘）',
          badge: 'persist: false',
          tone: 'accent',
          run: () => {
            dt.setValue('debugToken', 'tmp_tok_20261205_demo')
            dt.toast(isEn ? 'Temp token saved to session memory' : '临时 Token 已写入当前会话内存', 'success')
            onAfter()
          }
        }
      ]
    }
  },
  {
    slug: 'network-diagnostics',
    tabNum: '02',
    tabLabel: '02 接口诊断',
    tabLabelEn: '02 Network',
    title: '模拟订单结算接口',
    titleEn: 'Order Checkout Network Diagnostics',
    desc: '点击触发不同响应状态，在右侧面板查看请求详情、脱敏头与一键重放。',
    descEn: 'Trigger different response statuses and inspect payload details, masked headers, and one-click replay on the right.',
    panelLabel: 'Order Console · 网络',
    panelLabelEn: 'Order Console · Network',
    openPanelLabel: '打开 DevTools「网络」面板 →',
    openPanelLabelEn: 'Open DevTools Network Panel →',
    targetPlugin: 'network',
    observeNote: '观察要点：异常行左侧显示 3px 红色竖条，详情区支持直接点击「重放」或「复制 cURL」。',
    observeNoteEn: 'Observation: failed rows display a 3px red indicator bar; the detail pane supports one-click Replay and Copy cURL.',
    codeToggleLabel: '查看该场景接入代码（网络拦截与脱敏配置）',
    codeToggleLabelEn: 'View Integration Code (Network Capture & Redaction)',
    code: `const devtools = createDevtools({
  appName: 'Order Console',
  network: { maxEntries: 500 }
}).mount()

await fetch('/api/orders/checkout', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer demo-token' },
  body: JSON.stringify({ orderId: 'ORD-20261205-01' })
})`,
    getTriggers(onAfter, isEn = false) {
      const dt = getDevtools()
      const sendRequest = async (url: string, init?: RequestInit): Promise<boolean> => {
        try {
          const res = await fetch(url, init)
          if (!res.ok) {
            dt.toast(isEn ? `${url} returned HTTP ${res.status}` : `${url} 返回 HTTP ${res.status}`, 'error')
          }
          return res.ok
        } catch {
          dt.toast(isEn ? `${url} request failed` : `${url} 请求失败`, 'error')
          return false
        } finally {
          onAfter()
        }
      }
      const fire = async (url: string, init?: RequestInit): Promise<void> => {
        await sendRequest(url, init)
      }
      return [
        {
          label: isEn ? 'Send Normal Order Request' : '发送正常订单请求',
          badge: 'GET · 200 OK',
          tone: 'ok',
          run: () => fire('/api/orders')
        },
        {
          label: isEn ? 'Send Parameterized GET Query' : '发送带参数 GET 查询请求',
          badge: 'GET · Query',
          tone: 'accent',
          run: () => fire('/api/search?status=quoted&page=2&pageSize=20&keyword=Order')
        },
        {
          label: isEn ? 'Trigger Large Payload Response (5MB)' : '触发超大响应请求 (5MB)',
          badge: 'GET · 5MB',
          tone: 'warn',
          run: () => fire('/api/large?size=5m')
        },
        {
          label: isEn ? 'Trigger Checkout Inventory Error' : '触发结算库存异常',
          badge: 'POST · 500 ERR',
          tone: 'err',
          run: () =>
            fire('/api/orders/checkout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer demo-token' },
              body: JSON.stringify({ orderId: 'ORD-20261205-01', retry: false })
            })
        },
        {
          label: isEn ? 'Trigger 1.2s Slow Request' : '触发 1.2s 慢请求',
          badge: 'GET · 1200ms',
          tone: 'warn',
          run: () => fire('/api/slow')
        },
        {
          label: isEn ? 'Send Request with Masked Auth Header' : '发送带 Token 脱敏请求',
          badge: 'POST · 200',
          tone: 'accent',
          run: () =>
            fire('/api/quotes', {
              method: 'POST',
              headers: { Authorization: 'Bearer secret-demo-jwt', 'Content-Type': 'application/json' },
              body: JSON.stringify({ page: 1 })
            })
        },
        {
          label: isEn ? 'Load Image Resource (SVG)' : '加载图片资源 (SVG)',
          badge: 'IMG · 200',
          tone: 'ok',
          run: () =>
            new Promise<void>((resolve) => {
              const img = new Image()
              const finish = () => {
                setTimeout(() => {
                  onAfter()
                  resolve()
                }, 30)
              }
              img.onload = finish
              img.onerror = finish
              img.src = `/api/image?t=${Date.now()}`
            })
        },
        {
          label: isEn ? 'Form Upload (Pick Local File)' : 'Form 上传（选择本地文件）',
          badge: 'POST · FormData',
          tone: 'accent',
          run: () =>
            new Promise<void>((resolve) => {
              const input = document.createElement('input')
              input.type = 'file'
              input.style.display = 'none'
              let settled = false
              const finish = () => {
                if (settled) return
                settled = true
                input.remove()
                resolve()
              }
              input.addEventListener('change', () => {
                const file = input.files?.[0]
                if (!file) {
                  finish()
                  return
                }
                const form = new FormData()
                form.append('orderId', 'ORD-20261206-09')
                form.append('file', file, file.name)
                void sendRequest('/api/upload', { method: 'POST', body: form }).then((ok) => {
                  if (ok) {
                    dt.toast(
                      isEn ? `Uploaded ${file.name} (${file.size} B)` : `已上传 ${file.name} (${file.size} B)`,
                      'success'
                    )
                  }
                  finish()
                })
              })
              input.addEventListener('cancel', finish)
              document.body.appendChild(input)
              input.click()
            })
        },
        {
          label: isEn ? 'Open WebSocket Connection' : '发起 WebSocket 连接',
          badge: 'WS · 101',
          tone: 'warn',
          run: () =>
            new Promise<void>((resolve) => {
              const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
              const ws = new WebSocket(`${proto}//${location.host}/api/ws?channel=orders`)
              let settled = false
              const done = (ok: boolean) => {
                if (settled) return
                settled = true
                dt.toast(
                  ok
                    ? isEn
                      ? 'WebSocket handshake completed (101)'
                      : 'WebSocket 已握手 (101)'
                    : isEn
                      ? 'WebSocket connection failed'
                      : 'WebSocket 连接失败',
                  ok ? 'success' : 'error'
                )
                onAfter()
                resolve()
              }
              ws.addEventListener('open', () => {
                ws.send('ping')
                done(true)
                setTimeout(() => {
                  if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                    ws.close(1000, 'demo done')
                  }
                }, 300)
              })
              ws.addEventListener('error', () => {
                done(false)
              })
            })
        }
      ]
    }
  },
  {
    slug: 'logs-storage',
    tabNum: '03',
    tabLabel: '03 日志与存储',
    tabLabelEn: '03 Logs & Storage',
    title: '日志追踪与存储联动',
    titleEn: 'Console Tracking & Storage Sync',
    desc: '触发多级别控制台日志与本地存储写入，联动日志与存储面板即时排查与编辑。',
    descEn: 'Emit multi-level console logs and write Web Storage entries to inspect and edit them live in the DevTools panels.',
    panelLabel: 'Order Console · 日志与存储',
    panelLabelEn: 'Order Console · Logs & Storage',
    openPanelLabel: '打开 DevTools「日志 / 存储」面板 →',
    openPanelLabelEn: 'Open DevTools Console / Storage →',
    targetPlugin: 'console',
    observeNote: '观察要点：错误日志会同步更新左下角悬浮球角标计数；Storage 键值可在面板内直接编辑。',
    observeNoteEn: 'Observation: error logs update the bottom-left launcher badge count; Storage entries can be edited inline.',
    codeToggleLabel: '查看该场景接入代码（日志捕获与存储联动）',
    codeToggleLabelEn: 'View Integration Code (Console & Storage)',
    code: `console.warn('[OrderForm] 库存锁定即将超时', { orderId: 'ORD-01', leftSec: 12 })
console.error(new Error('支付回调签名校验失败'))

localStorage.setItem('demo:order-draft', JSON.stringify({ id: 'ORD-01', amount: 386 }))`,
    codeEn: `console.warn('[OrderForm] Inventory lock expiring soon', { orderId: 'ORD-01', leftSec: 12 })
console.error(new Error('Payment callback signature verification failed'))

localStorage.setItem('demo:order-draft', JSON.stringify({ id: 'ORD-01', amount: 386 }))`,
    getTriggers(onAfter, isEn = false) {
      const dt = getDevtools()
      return [
        {
          label: isEn ? 'Emit Business Info Log' : '输出业务 Info 日志',
          badge: 'console.info',
          tone: 'ok',
          run: () => {
            console.info(isEn ? '[Order] Draft initialized' : '[Order] 初始化订单草稿', { sku: 'RNV-1001', qty: 2 })
            onAfter()
          }
        },
        {
          label: isEn ? 'Trigger Error Alert Log' : '触发 Error 告警日志',
          badge: 'console.error',
          tone: 'err',
          run: () => {
            console.warn(isEn ? '[Checkout] Coupon expiring soon' : '[Checkout] 优惠券即将过期', { coupon: 'VIP20' })
            console.error(isEn ? '[Checkout] Payment gateway signature error (E_SIGN_401)' : '[Checkout] 支付网关签名验证失败 (E_SIGN_401)')
            dt.toast(isEn ? 'Error log recorded' : '已记录错误日志', 'error')
            onAfter()
          }
        },
        {
          label: isEn ? 'Write Sample LocalStorage Draft' : '写入示例 LocalStorage 草稿',
          badge: 'localStorage',
          tone: 'accent',
          run: () => {
            localStorage.setItem('demo:order-draft', JSON.stringify({ id: 'ORD-01', amount: 386 }))
            sessionStorage.setItem('demo:trace-session', `ses-${Date.now()}`)
            dt.toast(isEn ? 'Sample Storage keys written' : '已写入演示 Storage 键值', 'success')
            onAfter()
          }
        }
      ]
    }
  },
  {
    slug: 'custom-plugin',
    tabNum: '04',
    tabLabel: '04 自定义插件',
    tabLabelEn: '04 Custom Plugin',
    title: '自定义业务插件扩展',
    titleEn: 'Custom Business Plugin Extension',
    desc: '通过 definePlugin 注册与内置面板平级的「订单诊断」插件，并与配置中心双向通信。',
    descEn: 'Register the "Order Inspector" panel alongside built-in plugins via definePlugin with two-way ConfigStore sync.',
    panelLabel: 'Order Console · 自定义插件',
    panelLabelEn: 'Order Console · Custom Plugin',
    openPanelLabel: '打开 DevTools「订单诊断」面板 →',
    openPanelLabelEn: 'Open DevTools Order Inspector →',
    targetPlugin: 'order-inspector',
    observeNote: '观察要点：自定义插件直接复用官方组件体系与当前主题 Token，销毁时自动释放句柄。',
    observeNoteEn: 'Observation: custom plugins reuse official UI primitives and active theme tokens, auto-disposing handles on teardown.',
    codeToggleLabel: '查看该场景接入代码（definePlugin 业务插件）',
    codeToggleLabelEn: 'View Integration Code (definePlugin)',
    code: `export const orderInspector = definePlugin({
  id: 'order-inspector',
  title: '订单诊断',
  icon: 'layers',
  render(container, ctx) {
    const kv = mount(KeyValue, { columns: 2, items: [{ key: '网关', value: ctx.getValue('gateway', 'dev') }] })
    const btn = mount(Button, { label: '校验订单', tone: 'primary', onClick: () => fetch('/api/orders') })
    const sec = mount(Section, { title: '订单诊断', content: [kv.el, btn.el] }, container)
    ctx.onDispose(() => { kv.dispose(); btn.dispose(); sec.dispose() })
  }
})`,
    codeEn: `export const orderInspector = definePlugin({
  id: 'order-inspector',
  title: 'Order Inspector',
  icon: 'layers',
  render(container, ctx) {
    const kv = mount(KeyValue, { columns: 2, items: [{ key: 'Gateway', value: ctx.getValue('gateway', 'dev') }] })
    const btn = mount(Button, { label: 'Verify Order', tone: 'primary', onClick: () => fetch('/api/orders') })
    const sec = mount(Section, { title: 'Order Inspector', content: [kv.el, btn.el] }, container)
    ctx.onDispose(() => { kv.dispose(); btn.dispose(); sec.dispose() })
  }
})`,
    getTriggers(onAfter, isEn = false) {
      const dt = getDevtools()
      return [
        {
          label: isEn ? 'Switch Gateway to PROD-MIRROR' : '同步切换环境为 PROD-MIRROR',
          badge: 'gateway = prod-mirror',
          tone: 'warn',
          run: () => {
            dt.setValue('gateway', 'prod-mirror')
            dt.toast(isEn ? 'Switched debug gateway to PROD-MIRROR' : '已切换联调网关为 PROD-MIRROR', 'info')
            onAfter()
          }
        },
        {
          label: isEn ? 'Trigger Order Validation (Sync Network & Plugin)' : '触发订单校验请求（同步网络与插件）',
          badge: 'GET /api/orders',
          tone: 'accent',
          run: async () => {
            await fetch('/api/orders')
            dt.toast(isEn ? 'Order validation request sent' : '订单校验请求已发送', 'success')
            onAfter()
          }
        }
      ]
    }
  }
]
