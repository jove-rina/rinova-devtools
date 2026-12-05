import { getState, navigate } from '../state'
import { copyToClipboard, el, renderFrameworkCodeCard, triggerCopyFeedback } from '../utils/ui-helpers'

export function renderOverviewPage(_disposers?: Array<() => void>, heroStagger = false): HTMLElement {
  const s = getState()
  const installCmd = 'pnpm add @rinova/devtools'
  const copyBtn = el('button', {
    type: 'button',
    className: 'pg-install-box__copy',
    text: '复制',
    onClick: async () => {
      if (await copyToClipboard(installCmd)) {
        triggerCopyFeedback(copyBtn, '复制')
      }
    }
  })

  const badge = el('span', { className: `pg-pill-badge${heroStagger ? ' pg-stagger-1' : ''}` }, [
    el('span', { className: 'pg-pill-dot' }),
    el('span', { text: '框架无关 · 零 UI 依赖' })
  ])

  const titleGroup = el('div', { className: heroStagger ? 'pg-stagger-2' : '' }, [
    el('h1', { className: 'pg-hero-center__title', text: '面向业务的应用内调试台' }),
    el('p', {
      className: 'pg-hero-center__sub',
      text: '一行代码接入 Native、Vue 3 与 React 18+，内置 6 大面板与 34 个原生组件'
    })
  ])

  const actions = el('div', { className: `pg-hero-center__actions${heroStagger ? ' pg-stagger-3' : ''}` }, [
    el('button', {
      type: 'button',
      className: 'pg-btn-primary',
      text: '快速开始 →',
      onClick: () => navigate({ section: 'guide', slug: 'quickstart' })
    }),
    el('div', { className: 'pg-install-box' }, [
      el('span', {}, [
        el('span', { className: 'pg-install-box__dollar', text: '$' }),
        el('span', { text: installCmd })
      ]),
      copyBtn
    ])
  ])

  const hero = el('section', { className: 'pg-hero-center' }, [badge, titleGroup, actions])

  const codeCard = el('section', { className: `pg-overview-code${heroStagger ? ' pg-stagger-4' : ''}` }, [
    renderFrameworkCodeCard({
      rightMeta: 'Shadow DOM 隔离 · < 35KB gzip',
      showCopy: false,
      code: {
        native: `import { createDevtools } from '@rinova/devtools'
createDevtools({
  appName: 'Order Console', theme: '${s.theme}', themeMode: '${s.mode}'
}).mount()`,
        vue: `import { createRinovaDevtools } from '@rinova/devtools-vue'
app.use(createRinovaDevtools({
  appName: 'Order Console', theme: '${s.theme}', themeMode: '${s.mode}'
}))`,
        react: `import { DevtoolsProvider } from '@rinova/devtools-react'
<DevtoolsProvider appName="Order Console" theme="${s.theme}" themeMode="${s.mode}">
  <App />
</DevtoolsProvider>`
      }
    })
  ])

  const entries: Array<{
    tag: string
    color: string
    title: string
    desc: string
    linkLabel: string
    route: { section: 'guide' | 'recipes' | 'components'; slug: string }
  }> = [
    {
      tag: '01 / 接入指南',
      color: 'var(--rdt-accent-text)',
      title: '三端快速接入',
      desc: '安装、配置持久化、快捷动作与 CSP 隔离',
      linkLabel: '进入指南',
      route: { section: 'guide', slug: 'quickstart' }
    },
    {
      tag: '02 / 实战案例',
      color: 'var(--rdt-ok)',
      title: '4 大业务场景',
      desc: '多环境联调、接口诊断、日志存储与插件',
      linkLabel: '体验案例',
      route: { section: 'recipes', slug: 'env-config' }
    },
    {
      tag: '03 / 内置组件',
      color: 'var(--rdt-syn-boolean)',
      title: '34 个独立文档',
      desc: '表单 15 · 数据 6 · 布局 9 · 浮层 4',
      linkLabel: '浏览组件',
      route: { section: 'components', slug: 'button' }
    }
  ]

  const entryGrid = el(
    'section',
    { className: `pg-entry-grid${heroStagger ? ' pg-stagger-4' : ''}` },
    entries.map((item) =>
      el(
        'button',
        {
          type: 'button',
          className: 'pg-entry-col',
          onClick: () => navigate(item.route)
        },
        [
          el('span', { className: 'pg-entry-col__tag', style: `color:${item.color};`, text: item.tag }),
          el('span', { className: 'pg-entry-col__title', text: item.title }),
          el('span', { className: 'pg-entry-col__desc', text: item.desc }),
          el('span', { className: 'pg-entry-col__link' }, [
            el('span', { text: item.linkLabel }),
            el('span', { className: 'pg-entry-arrow', text: '→' })
          ])
        ]
      )
    )
  )

  return el('main', { className: 'pg-shell-single' }, [
    el('div', { className: 'pg-overview' }, [hero, codeCard, entryGrid])
  ])
}
