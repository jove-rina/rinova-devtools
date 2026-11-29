import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'

interface Summary {
  quotes: number
  amount: number
  pending: number
  margin: number
}

const { devtools, Provider } = createReactDevtools({
  appName: 'React 报价台',
  version: '0.2.0-demo',
  theme: 'auto',
  dock: 'right',
  storagePrefix: 'react-demo',
  groups: [{ id: 'iface', label: '接口' }],
  config: [
    {
      key: 'gateway',
      type: 'select',
      label: '网关',
      group: 'iface',
      allowCustom: true,
      options: [
        { label: '当前域', value: '', description: '同源' },
        { label: 'MockServer', value: 'http://127.0.0.1:8100' }
      ],
      defaultValue: ''
    },
    {
      key: 'token',
      type: 'text',
      label: 'TOKEN',
      group: 'iface',
      copyable: true,
      mono: true,
      persist: false,
      defaultValue: 'eyJhbGciOiJIUzI1NiJ9.react-demo.signature',
      description: 'persist:false —— 只存在当前页面内存'
    },
    { key: 'verbose', type: 'switch', label: '详细日志', defaultValue: true }
  ],
  actions: [
    {
      id: 'reset',
      label: '重置统计',
      icon: 'rotate-ccw',
      run: (ctx) => {
        window.dispatchEvent(new CustomEvent('react-demo:reset'))
        ctx.toast('统计已重置', 'success')
      }
    }
  ]
})

function App() {
  const { values, isOpen, open, toggle } = useDevtools()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/summary')
      const data = (await response.json()) as Summary
      setSummary(data)
      if (values.verbose) console.info('[react-demo] summary', data)
      devtools.toast('已加载汇总', 'success')
    } catch (error) {
      console.error('[react-demo] summary failed', error)
      devtools.toast('加载失败', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main>
      <span className="badge">React 19 · Provider + useDevtools</span>
      <h1>Rinova Devtools React 示例</h1>
      <p>
        这个页面只用 <code>createReactDevtools()</code> 与 <code>useDevtools()</code>，
        面板能力与 Vue / 纯 DOM 示例完全一致。当前网关：
        <code>{String(values.gateway || '同源')}</code>，面板{isOpen ? '已打开' : '已关闭'}。
      </p>

      <div className="stats">
        <div className="stat">
          <span>报价单</span>
          <strong>{summary?.quotes ?? '—'}</strong>
        </div>
        <div className="stat">
          <span>总金额</span>
          <strong>{summary ? `¥${summary.amount.toLocaleString('zh-CN')}` : '—'}</strong>
        </div>
        <div className="stat">
          <span>毛利率</span>
          <strong>{summary ? `${summary.margin}%` : '—'}</strong>
        </div>
      </div>

      <div className="row">
        <button type="button" className="primary" onClick={toggle}>
          {isOpen ? '关闭调试面板' : '打开调试面板'}
        </button>
        <button type="button" onClick={() => open('network')}>
          打开网络面板
        </button>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? '请求中…' : '请求 /api/summary'}
        </button>
        <button type="button" onClick={() => console.warn('[react-demo] warn', { values })}>
          打一条 warn 日志
        </button>
      </div>
      <p className="hint">快捷键 alt + shift + D；悬浮球在右下角。配置改动会即时同步到上面的文案。</p>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <Provider>
    <App />
  </Provider>
)
