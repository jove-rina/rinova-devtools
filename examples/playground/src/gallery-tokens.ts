import { h } from '@rinova/devtools'
import { copyText, flashCopied } from './gallery-kit'

/**
 * Token 取值用探针元素读取「计算后的值」，别名（如 --rdt-status-2xx: var(--rdt-ok)）
 * 与 rgba()/长度都能解析成最终结果，主题 / 尺寸切换后调用 refreshTokenValues 重读。
 */

type ProbeProp =
  | 'color'
  | 'width'
  | 'fontSize'
  | 'fontFamily'
  | 'fontWeight'
  | 'lineHeight'
  | 'letterSpacing'
  | 'borderTopLeftRadius'
  | 'boxShadow'
  | 'transitionDuration'
  | 'transitionTimingFunction'
  | 'zIndex'

interface Watcher {
  name: string
  prop: ProbeProp
  target: HTMLElement
}

const watchers: Watcher[] = []
let probe: HTMLElement | null = null

function readToken(root: HTMLElement, name: string, prop: ProbeProp): string {
  if (!probe) {
    probe = h('div', {
      style: { position: 'absolute', visibility: 'hidden', pointerEvents: 'none', inset: '0 auto auto 0', width: '0', height: '0' },
      'aria-hidden': 'true'
    })
    root.appendChild(probe)
  }
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0'
  probe.style.setProperty(camelToKebab(prop), `var(${name})`)
  const value = getComputedStyle(probe)[prop]
  probe.style.removeProperty(camelToKebab(prop))
  return value || getComputedStyle(root).getPropertyValue(name).trim() || '—'
}

function camelToKebab(prop: string): string {
  return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)
}

/** 主题 / 尺寸变更后重算所有展示的 token 值 */
export function refreshTokenValues(root: HTMLElement): void {
  for (const w of watchers) w.target.textContent = readToken(root, w.name, w.prop)
}

function swatch(root: HTMLElement, name: string): HTMLElement {
  const value = h('span', { class: 'gal-swatch__value' })
  watchers.push({ name, prop: 'color', target: value })
  const el = h('button', {
    class: 'gal-swatch',
    type: 'button',
    title: `点击复制 var(${name})`,
    onClick: () => {
      void copyText(`var(${name})`).then((ok) => ok && flashCopied(el))
    }
  }, [
    h('span', { class: 'gal-swatch__chip', style: { background: `var(${name})` } }),
    h('span', null, [
      h('span', { class: 'gal-swatch__name', text: name }),
      value
    ])
  ])
  value.textContent = readToken(root, name, 'color')
  return el
}

function chip(root: HTMLElement, name: string, prop: ProbeProp): HTMLElement {
  const value = h('span', { class: 'gal-chip__value' })
  watchers.push({ name, prop, target: value })
  value.textContent = readToken(root, name, prop)
  return h('span', { class: 'gal-chip' }, [
    h('span', { class: 'gal-chip__name', text: name }),
    value
  ])
}

function tokenGroup(title: string, nodes: Node[]): HTMLElement {
  return h('div', { class: 'gal-group' }, [
    h('h3', { class: 'gal-group__title', text: title }),
    h('div', { class: 'gal-swatches' }, nodes)
  ])
}

function chipGroup(title: string, nodes: Node[]): HTMLElement {
  return h('div', { class: 'gal-group' }, [
    h('h3', { class: 'gal-group__title', text: title }),
    h('div', { class: 'gal-chips' }, nodes)
  ])
}

const COLOR_GROUPS: Array<{ title: string; tokens: string[] }> = [
  {
    title: '品牌与强调 Accent',
    tokens: ['--rdt-accent', '--rdt-accent-hover', '--rdt-accent-active', '--rdt-accent-soft', '--rdt-accent-soft-hover', '--rdt-accent-border', '--rdt-accent-text', '--rdt-on-accent']
  },
  {
    title: '表面与背景 Surfaces',
    tokens: ['--rdt-inset', '--rdt-inset-hover', '--rdt-bg', '--rdt-bg-translucent', '--rdt-surface', '--rdt-surface-2', '--rdt-surface-3', '--rdt-surface-elevated', '--rdt-overlay', '--rdt-highlight-top']
  },
  {
    title: '边框与分割 Borders',
    tokens: ['--rdt-border-subtle', '--rdt-border', '--rdt-border-strong', '--rdt-border-focus', '--rdt-border-glass', '--rdt-divider']
  },
  {
    title: '文本与图标 Text & Icons',
    tokens: ['--rdt-text', '--rdt-text-secondary', '--rdt-text-tertiary', '--rdt-text-disabled', '--rdt-text-inverse', '--rdt-icon', '--rdt-icon-hover', '--rdt-icon-active', '--rdt-icon-muted', '--rdt-placeholder']
  },
  {
    title: '状态 · 成功 Success',
    tokens: ['--rdt-ok', '--rdt-ok-hover', '--rdt-ok-soft', '--rdt-ok-border', '--rdt-on-ok']
  },
  {
    title: '状态 · 警告 Warning',
    tokens: ['--rdt-warn', '--rdt-warn-hover', '--rdt-warn-soft', '--rdt-warn-border', '--rdt-on-warn']
  },
  {
    title: '状态 · 错误 Error',
    tokens: ['--rdt-error', '--rdt-error-hover', '--rdt-error-soft', '--rdt-error-border', '--rdt-on-error']
  },
  {
    title: '状态 · 信息 Info',
    tokens: ['--rdt-info', '--rdt-info-hover', '--rdt-info-soft', '--rdt-info-border', '--rdt-on-info']
  },
  {
    title: 'HTTP 方法 / 状态',
    tokens: ['--rdt-http-get', '--rdt-http-post', '--rdt-http-put', '--rdt-http-delete', '--rdt-http-other', '--rdt-status-2xx', '--rdt-status-3xx', '--rdt-status-4xx', '--rdt-status-5xx', '--rdt-status-pending']
  },
  {
    title: '日志与环境',
    tokens: ['--rdt-log-debug', '--rdt-log-log', '--rdt-log-info', '--rdt-log-warn', '--rdt-log-error', '--rdt-log-warn-bg', '--rdt-log-error-bg', '--rdt-env-local', '--rdt-env-remote', '--rdt-env-warn']
  },
  {
    title: '语法高亮 Syntax',
    tokens: ['--rdt-syn-key', '--rdt-syn-string', '--rdt-syn-number', '--rdt-syn-boolean', '--rdt-syn-null', '--rdt-syn-punct']
  },
  {
    title: '交互态 Interaction',
    tokens: ['--rdt-hover', '--rdt-active', '--rdt-selected', '--rdt-selection-bg', '--rdt-focus-outline', '--rdt-scrollbar-thumb', '--rdt-scrollbar-thumb-hover']
  }
]

export function buildColorSection(root: HTMLElement): HTMLElement {
  return h('section', { class: 'gal-section', id: 'colors' }, [
    h('h2', { class: 'gal-section__title', text: '颜色 Tokens' }),
    h('p', { class: 'gal-section__desc', text: 'tokens.less §1–§7。点击色板复制 var() 引用；值为当前主题下的计算值，切换主题 / 明暗实时更新。' }),
    ...COLOR_GROUPS.map((group) => tokenGroup(group.title, group.tokens.map((name) => swatch(root, name))))
  ])
}

const TYPE_SIZES = ['--rdt-text-2xs', '--rdt-text-xs', '--rdt-text-sm', '--rdt-text-base', '--rdt-text-md'] as const
const TYPE_WEIGHTS = ['--rdt-weight-regular', '--rdt-weight-medium', '--rdt-weight-semibold'] as const
const TYPE_LEADINGS = ['--rdt-leading-none', '--rdt-leading-tight', '--rdt-leading-normal', '--rdt-leading-relaxed'] as const
const TYPE_TRACKINGS = ['--rdt-tracking-tight', '--rdt-tracking-normal', '--rdt-tracking-wide'] as const

function typeRow(root: HTMLElement, name: string, prop: ProbeProp, sample: string, sampleStyle: Record<string, string>): HTMLElement {
  const value = h('span', { class: 'gal-type-row__value' })
  watchers.push({ name, prop, target: value })
  value.textContent = readToken(root, name, prop)
  return h('div', { class: 'gal-type-row' }, [
    h('span', { class: 'gal-type-row__token', text: name }),
    value,
    h('span', { class: 'gal-type-row__sample', text: sample, style: sampleStyle })
  ])
}

export function buildTypographySection(root: HTMLElement): HTMLElement {
  const sampleText = 'Rinova DevTools 调试面板 AaBbGg 0123456789'
  const sizes = h('div', null, [
    h('h3', { class: 'gal-group__title', text: '字号 Font size' }),
    ...TYPE_SIZES.map((name) =>
      typeRow(root, name, 'fontSize', sampleText, { fontSize: `var(${name})` }))
  ])
  const weights = h('div', null, [
    h('h3', { class: 'gal-group__title', text: '字重 Font weight' }),
    ...TYPE_WEIGHTS.map((name) =>
      typeRow(root, name, 'fontWeight', sampleText, { fontWeight: `var(${name})` }))
  ])
  const families = h('div', { class: 'gal-group' }, [
    h('h3', { class: 'gal-group__title', text: '字族 Font family' }),
    typeRow(root, '--rdt-font-sans', 'fontFamily', sampleText, { fontFamily: 'var(--rdt-font-sans)' }),
    typeRow(root, '--rdt-font-mono', 'fontFamily', 'const answer = prettyJSON({ ok: true }) // 0123456789', { fontFamily: 'var(--rdt-font-mono)' }),
    typeRow(root, '--rdt-font-base', 'fontSize', '基准字号（随视图档位联动）', { fontSize: 'var(--rdt-font-base)' })
  ])
  return h('section', { class: 'gal-section', id: 'typography' }, [
    h('h2', { class: 'gal-section__title', text: '排版 Tokens' }),
    h('p', { class: 'gal-section__desc', text: 'tokens.less §8。字号分三档联动：sm 12px / md 14px / lg 16px，用页头「密度」切换。' }),
    h('div', { class: 'gal-type-grid' }, [sizes, weights]),
    families,
    chipGroup('行高 Line height', TYPE_LEADINGS.map((name) => chip(root, name, 'lineHeight'))),
    chipGroup('字距 Letter spacing', TYPE_TRACKINGS.map((name) => chip(root, name, 'letterSpacing')))
  ])
}

const SPACES = ['--rdt-space-1', '--rdt-space-2', '--rdt-space-3', '--rdt-space-4', '--rdt-space-5', '--rdt-space-6', '--rdt-space-7', '--rdt-space-8'] as const
const RADII = ['--rdt-radius-xs', '--rdt-radius-sm', '--rdt-radius-md', '--rdt-radius-lg', '--rdt-radius-xl', '--rdt-radius-pill'] as const
const SHADOWS = ['--rdt-shadow-xs', '--rdt-shadow-sm', '--rdt-shadow-md', '--rdt-shadow-lg', '--rdt-shadow-panel', '--rdt-shadow-toast'] as const
const DURATIONS = ['--rdt-duration-instant', '--rdt-duration-fast', '--rdt-duration-normal', '--rdt-duration-slow', '--rdt-duration-pulse'] as const
const EASES = ['--rdt-ease-standard', '--rdt-ease-enter', '--rdt-ease-exit', '--rdt-ease-spring', '--rdt-ease-spring-snappy'] as const
const ZINDEX = ['--rdt-z-base', '--rdt-z-panel', '--rdt-z-resizer', '--rdt-z-launcher', '--rdt-z-popover', '--rdt-z-tooltip', '--rdt-z-toast', '--rdt-z-command'] as const

function spaceRow(root: HTMLElement, name: string): HTMLElement {
  const value = h('span', { class: 'gal-type-row__value' })
  watchers.push({ name, prop: 'width', target: value })
  value.textContent = readToken(root, name, 'width')
  return h('div', { class: 'gal-space-row' }, [
    h('span', { class: 'gal-type-row__token', text: name }),
    value,
    h('span', { class: 'gal-space-row__bar', style: { width: `var(${name})` } })
  ])
}

export function buildMetricsSection(root: HTMLElement): HTMLElement {
  return h('section', { class: 'gal-section', id: 'metrics' }, [
    h('h2', { class: 'gal-section__title', text: '间距 · 圆角 · 阴影 · 动效' }),
    h('p', { class: 'gal-section__desc', text: 'tokens.less §9–§13。间距与圆角不随档位变化；阴影 / 描边随明暗主题切换。' }),
    h('div', { class: 'gal-group' }, [
      h('h3', { class: 'gal-group__title', text: '间距 Spacing' }),
      ...SPACES.map((name) => spaceRow(root, name))
    ]),
    h('div', { class: 'gal-group' }, [
      h('h3', { class: 'gal-group__title', text: '圆角 Radius' }),
      h('div', { class: 'gal-tiles' }, RADII.map((name) => {
        const value = h('div', { class: 'gal-chip__value' })
        watchers.push({ name, prop: 'borderTopLeftRadius', target: value })
        value.textContent = readToken(root, name, 'borderTopLeftRadius')
        return h('div', { class: 'gal-tile', style: { borderRadius: 'var(--rdt-radius-md)' } }, [
          h('div', { class: 'gal-tile__demo', style: { borderRadius: `var(${name})` } }),
          h('div', { text: name }),
          value
        ])
      }))
    ]),
    h('div', { class: 'gal-group' }, [
      h('h3', { class: 'gal-group__title', text: '阴影 Shadow' }),
      h('div', { class: 'gal-tiles' }, SHADOWS.map((name) =>
        h('div', { class: 'gal-tile gal-tile--shadow' }, [
          h('div', { class: 'gal-tile__demo', style: { boxShadow: `var(${name})` } }),
          h('div', { text: name })
        ])))
    ]),
    chipGroup('时长 Duration', DURATIONS.map((name) => chip(root, name, 'transitionDuration'))),
    chipGroup('缓动 Easing', EASES.map((name) => chip(root, name, 'transitionTimingFunction'))),
    chipGroup('层级 Z-index', ZINDEX.map((name) => chip(root, name, 'zIndex')))
  ])
}
