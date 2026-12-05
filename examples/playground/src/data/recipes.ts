import { ensureOrderInspectorPlugin, getDevtools, openPanel } from '../devtools-host'
import { el } from '../utils/ui-helpers'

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
  title: string
  desc: string
  panelLabel: string
  targetPlugin: string
  observeNote: string
  codeToggleLabel: string
  code: string
  getTriggers(onAfterTrigger: () => void): RecipeTrigger[]
}

export const RECIPES: readonly RecipeItem[] = [
  {
    slug: 'env-config',
    tabNum: '01',
    tabLabel: '01 多环境配置',
    title: '多环境联调与配置中心',
    desc: '一键切换联调网关、Mock 开关或写入仅内存保留的临时调试 Token，右侧实时同步状态。',
    panelLabel: 'Order Console · 配置',
    targetPlugin: 'config',
    observeNote: '观察要点：配置变更自动写入本地存储（debugToken 除外），刷新页面后依然生效。',
    codeToggleLabel: '查看该场景接入代码（Schema 配置与监听）',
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
    getTriggers(onAfter) {
      const dt = getDevtools()
      return [
        {
          label: '切换到 GRAY 灰度网关',
          badge: 'gateway = gray',
          tone: 'accent',
          run: () => {
            dt.setValue('gateway', 'gray')
            dt.toast('已切换联调网关为 GRAY', 'info')
            onAfter()
          }
        },
        {
          label: '切回 DEV 开发网关',
          badge: 'gateway = dev',
          tone: 'ok',
          run: () => {
            dt.setValue('gateway', 'dev')
            dt.toast('已切换联调网关为 DEV', 'success')
            onAfter()
          }
        },
        {
          label: '切换 Mock 模拟响应开关',
          badge: 'toggle mock',
          tone: 'warn',
          run: () => {
            const next = !dt.getValue<boolean>('mockEnabled', false)
            dt.setValue('mockEnabled', next)
            dt.toast(next ? '已开启 Mock 拦截' : '已关闭 Mock 拦截', next ? 'warning' : 'success')
            onAfter()
          }
        },
        {
          label: '写入临时 Token（不落盘）',
          badge: 'persist: false',
          tone: 'accent',
          run: () => {
            dt.setValue('debugToken', 'tmp_tok_20261205_demo')
            dt.toast('临时 Token 已写入当前会话内存', 'success')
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
    title: '模拟订单结算接口',
    desc: '点击触发不同响应状态，在右侧面板查看请求详情、脱敏头与一键重放。',
    panelLabel: 'Order Console · 网络',
    targetPlugin: 'network',
    observeNote: '观察要点：异常行左侧显示 2px 红色竖条，详情区支持直接点击「重放」或「复制 cURL」。',
    codeToggleLabel: '查看该场景接入代码（网络拦截与脱敏配置）',
    code: `const devtools = createDevtools({
  appName: 'Order Console',
  network: { maxEntries: 500 }
}).mount()

await fetch('/api/orders/checkout', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer demo-token' },
  body: JSON.stringify({ orderId: 'ORD-20261205-01' })
})`,
    getTriggers(onAfter) {
      const dt = getDevtools()
      const fire = async (url: string, init?: RequestInit) => {
        try {
          const res = await fetch(url, init)
          if (!res.ok) dt.toast(`${url} 返回 HTTP ${res.status}`, 'error')
        } catch {
          dt.toast(`${url} 请求失败`, 'error')
        } finally {
          onAfter()
        }
      }
      return [
        {
          label: '发送正常订单请求',
          badge: 'GET · 200 OK',
          tone: 'ok',
          run: () => fire('/api/orders')
        },
        {
          label: '触发结算库存异常',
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
          label: '触发 1.2s 慢请求',
          badge: 'GET · 1200ms',
          tone: 'warn',
          run: () => fire('/api/slow')
        },
        {
          label: '发送带 Token 脱敏请求',
          badge: 'POST · 200',
          tone: 'accent',
          run: () =>
            fire('/api/quotes', {
              method: 'POST',
              headers: { Authorization: 'Bearer secret-demo-jwt', 'Content-Type': 'application/json' },
              body: JSON.stringify({ page: 1 })
            })
        }
      ]
    }
  },
  {
    slug: 'logs-storage',
    tabNum: '03',
    tabLabel: '03 日志与存储',
    title: '日志追踪与存储联动',
    desc: '触发多级别控制台日志与本地存储写入，联动日志与存储面板即时排查与编辑。',
    panelLabel: 'Order Console · 日志与存储',
    targetPlugin: 'console',
    observeNote: '观察要点：错误日志会同步更新左下角悬浮球角标计数；Storage 键值可在面板内直接编辑。',
    codeToggleLabel: '查看该场景接入代码（日志捕获与存储联动）',
    code: `console.warn('[OrderForm] 库存锁定即将超时', { orderId: 'ORD-01', leftSec: 12 })
console.error(new Error('支付回调签名校验失败'))

localStorage.setItem('demo:order-draft', JSON.stringify({ id: 'ORD-01', amount: 386 }))`,
    getTriggers(onAfter) {
      const dt = getDevtools()
      return [
        {
          label: '输出业务 Info 日志',
          badge: 'console.info',
          tone: 'ok',
          run: () => {
            console.info('[Order] 初始化订单草稿', { sku: 'RNV-1001', qty: 2 })
            onAfter()
          }
        },
        {
          label: '触发 Error 告警日志',
          badge: 'console.error',
          tone: 'err',
          run: () => {
            console.warn('[Checkout] 优惠券即将过期', { coupon: 'VIP20' })
            console.error('[Checkout] 支付网关签名验证失败 (E_SIGN_401)')
            dt.toast('已记录错误日志', 'error')
            onAfter()
          }
        },
        {
          label: '写入示例 LocalStorage 草稿',
          badge: 'localStorage',
          tone: 'accent',
          run: () => {
            localStorage.setItem('demo:order-draft', JSON.stringify({ id: 'ORD-01', amount: 386 }))
            sessionStorage.setItem('demo:trace-session', `ses-${Date.now()}`)
            dt.toast('已写入演示 Storage 键值', 'success')
            onAfter()
          }
        },
        {
          label: '打开完整存储面板编辑',
          badge: 'Storage Panel',
          tone: 'warn',
          run: () => {
            openPanel('storage')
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
    title: '自定义业务插件扩展',
    desc: '通过 definePlugin 注册与内置面板平级的「订单诊断」插件，并与配置中心双向通信。',
    panelLabel: 'Order Console · 自定义插件',
    targetPlugin: 'order-inspector',
    observeNote: '观察要点：自定义插件直接复用官方组件体系与当前主题 Token，销毁时自动释放句柄。',
    codeToggleLabel: '查看该场景接入代码（definePlugin 业务插件）',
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
    getTriggers(onAfter) {
      const dt = getDevtools()
      return [
        {
          label: '打开「订单诊断」自定义插件',
          badge: 'order-inspector',
          tone: 'accent',
          run: () => {
            ensureOrderInspectorPlugin()
            openPanel('order-inspector')
            onAfter()
          }
        },
        {
          label: '同步切换环境为 PROD-MIRROR',
          badge: 'sync config',
          tone: 'warn',
          run: () => {
            dt.setValue('gateway', 'prod-mirror')
            openPanel('order-inspector')
            onAfter()
          }
        }
      ]
    }
  }
]
