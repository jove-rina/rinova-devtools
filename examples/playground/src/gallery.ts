import '../../../packages/core/src/styles/index.less'
import './gallery.css'
import { BUILTIN_THEMES, Segmented, VERSION, h, mount } from '@rinova/devtools'
import { componentSection } from './gallery-kit'
import { buildColorSection, buildMetricsSection, buildTypographySection, refreshTokenValues } from './gallery-tokens'
import { buildDataDisplay, buildFormControls, buildLayout, buildOverlays } from './gallery-components'

interface GalleryState {
  theme: string
  base: 'dark' | 'light'
  size: 'sm' | 'md' | 'lg'
}

const state: GalleryState = { theme: 'default', base: 'dark', size: 'md' }

const root = h('div', { class: 'rdt-root gal' })
document.body.appendChild(root)

function applyState(): void {
  // 与 shell.ts 口径一致：默认主题写 data-theme='dark'|'light'；内置主题写 id + data-theme-base
  if (state.theme === 'default') {
    root.dataset.theme = state.base
    delete root.dataset.themeBase
  } else {
    root.dataset.theme = state.theme
    root.dataset.themeBase = state.base
  }
  root.dataset.size = state.size
  refreshTokenValues(root)
}

const seg = <T extends string>(items: Array<{ value: T; label: string }>, current: T, onPick: (v: T) => void) =>
  mount(Segmented, { items, defaultValue: current, onChange: (v) => onPick(v as T) })

const controls = h('div', { class: 'gal-controls' }, [
  h('div', { class: 'gal-control' }, [
    h('span', { class: 'gal-control__label', text: '主题 THEME' }),
    seg(
      BUILTIN_THEMES.map((t) => ({ value: t.id, label: t.label })),
      'default',
      (v) => { state.theme = v; applyState() }
    ).el
  ]),
  h('div', { class: 'gal-control' }, [
    h('span', { class: 'gal-control__label', text: '明暗 MODE' }),
    seg<'dark' | 'light'>([
      { value: 'dark', label: '深色' },
      { value: 'light', label: '浅色' }
    ], 'dark', (v) => { state.base = v; applyState() }).el
  ]),
  h('div', { class: 'gal-control' }, [
    h('span', { class: 'gal-control__label', text: '密度 SIZE' }),
    seg<'sm' | 'md' | 'lg'>([
      { value: 'sm', label: 'sm · 12px' },
      { value: 'md', label: 'md · 14px' },
      { value: 'lg', label: 'lg · 16px' }
    ], 'md', (v) => { state.size = v; applyState() }).el
  ])
])

const NAV = [
  ['#colors', '颜色'],
  ['#typography', '排版'],
  ['#metrics', '间距 / 圆角 / 阴影'],
  ['#form-controls', '表单控件'],
  ['#data-display', '数据展示'],
  ['#layout', '布局'],
  ['#overlays', '浮层']
] as const

root.appendChild(h('div', { class: 'gal-inner' }, [
  h('header', { class: 'gal-hero' }, [
    h('div', null, [
      h('h1', { class: 'gal-hero__title', text: 'Rinova DevTools 组件画廊' }),
      h('p', { class: 'gal-hero__desc', text: '34 个官方内置组件的真实实例与设计 Tokens。所有示例取自 @rinova/devtools 内核 API，片段可直接复制。' }),
      h('p', { class: 'gal-hero__meta', text: `@rinova/devtools v${VERSION} · tokens.less · docs/components/` })
    ]),
    controls
  ]),
  h('nav', { class: 'gal-nav' }, NAV.map(([href, label]) => h('a', { href, text: label })))
]))

root.querySelector('.gal-inner')!.append(
  buildColorSection(root),
  buildTypographySection(root),
  buildMetricsSection(root),
  buildFormControls(),
  buildDataDisplay(),
  buildLayout(),
  buildOverlays(),
  componentSection('about', '说明', '', [
    h('div', { class: 'gal-card__desc', style: { padding: '0' } }, [
      '组件文档见 ',
      h('code', { text: 'docs/components/<组件名>.md' }),
      '；属性全集见 ',
      h('code', { text: 'docs/API与使用说明.md' }),
      '；色值字号以 ',
      h('code', { text: 'docs/设计规范.md' }),
      ' 为准。Vue / React 适配器组件名为同名 ',
      h('code', { text: 'Rdt*' }),
      '。'
    ])
  ]),
  h('footer', { class: 'gal-footer' }, [
    h('a', { href: '/', text: '← 返回 Playground' }),
    h('span', { text: '点击色板 / 代码块右上角按钮复制' })
  ])
)

applyState()
