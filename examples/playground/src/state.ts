import type { DevtoolsAvatar, DevtoolsBuiltinThemeId, PanelSize } from '@rinova/devtools'

export type ThemeId = DevtoolsBuiltinThemeId
export type ThemeMode = 'dark' | 'light'
export type LocaleCode = 'zh-CN' | 'en-US'
export type FrameworkTab = 'native' | 'vue' | 'react'
export type PlaygroundSection = 'overview' | 'guide' | 'recipes' | 'components'

export interface PlaygroundRoute {
  section: PlaygroundSection
  slug: string
}

export interface PlaygroundState {
  theme: ThemeId
  mode: ThemeMode
  size: PanelSize
  locale: LocaleCode
  framework: FrameworkTab
  avatar: DevtoolsAvatar
  route: PlaygroundRoute
}

export const THEME_OPTIONS: ReadonlyArray<{ id: ThemeId; labelZh: string; labelEn: string; color: string }> = [
  { id: 'default', labelZh: '科技蓝', labelEn: 'Default', color: '#3B82F6' },
  { id: 'emerald', labelZh: '翠绿', labelEn: 'Emerald', color: '#10B981' },
  { id: 'violet', labelZh: '紫罗兰', labelEn: 'Violet', color: '#8B5CF6' },
  { id: 'amber', labelZh: '琥珀', labelEn: 'Amber', color: '#F59E0B' },
  { id: 'slate', labelZh: '岩灰', labelEn: 'Slate', color: '#94A3B8' }
]

const STORAGE_KEY = 'rinova-playground-prefs-v1'
const VALID_THEMES = new Set(['default', 'emerald', 'violet', 'amber', 'slate'])
const VALID_AVATARS = new Set(['faye', 'prince', 'princess', 'cat'])

function loadStored(): Partial<Pick<PlaygroundState, 'theme' | 'mode' | 'size' | 'locale' | 'framework' | 'avatar'>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return {
      theme: typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme) ? (parsed.theme as ThemeId) : undefined,
      mode: parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : undefined,
      size: parsed.size === 'sm' || parsed.size === 'md' || parsed.size === 'lg' ? parsed.size : undefined,
      locale: parsed.locale === 'en-US' || parsed.locale === 'zh-CN' ? parsed.locale : undefined,
      framework:
        parsed.framework === 'native' || parsed.framework === 'vue' || parsed.framework === 'react'
          ? parsed.framework
          : undefined,
      avatar:
        typeof parsed.avatar === 'string' && VALID_AVATARS.has(parsed.avatar)
          ? (parsed.avatar as DevtoolsAvatar)
          : undefined
    }
  } catch {
    return {}
  }
}

function saveStored(s: PlaygroundState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        theme: s.theme,
        mode: s.mode,
        size: s.size,
        locale: s.locale,
        framework: s.framework,
        avatar: s.avatar
      })
    )
  } catch {
    // ignore storage errors
  }
}

export function parsePath(pathname: string): PlaygroundRoute {
  const clean = pathname.replace(/\/index\.html$/, '').replace(/^\/+|\/+$/g, '')
  if (!clean) return { section: 'overview', slug: '' }
  const parts = clean.split('/').filter(Boolean)
  const head = parts[0]
  const slug = parts[1] ?? ''
  if (head === 'guide') return { section: 'guide', slug: slug || 'quickstart' }
  if (head === 'recipes' || head === 'showcase') return { section: 'recipes', slug: slug || 'network-diagnostics' }
  if (head === 'components') return { section: 'components', slug: slug || 'toggle' }
  return { section: 'overview', slug: '' }
}

export function toPath(route: PlaygroundRoute): string {
  if (route.section === 'overview') return '/'
  return `/${route.section}/${route.slug}`
}

const stored = loadStored()

const state: PlaygroundState = {
  theme: stored.theme ?? 'default',
  mode: stored.mode ?? 'dark',
  size: stored.size ?? 'md',
  locale: stored.locale ?? 'zh-CN',
  framework: stored.framework ?? 'vue',
  avatar: stored.avatar ?? 'faye',
  route: parsePath(typeof location !== 'undefined' ? location.pathname : '/')
}

export type StateListener = (next: PlaygroundState, changed: Partial<Record<keyof PlaygroundState, boolean>>) => void
const listeners = new Set<StateListener>()

export function getState(): PlaygroundState {
  return state
}

export function subscribeState(fn: StateListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function applyRootAttributes(s: PlaygroundState = state): void {
  // 1. Plan E Swiss Grid tokens on <html>: data-mode & data-theme
  const htmlEl = document.documentElement
  htmlEl.setAttribute('data-mode', s.mode)
  htmlEl.setAttribute('data-theme', s.theme)
  htmlEl.lang = s.locale

  // 2. @rinova/devtools-styles tokens ONLY on .rdt-root hosts (#app, overlays, devtools shadow root)
  const rdtTargets: Array<HTMLElement | null> = [document.getElementById('app')]
  const overlayHost = document.getElementById('rdt-page-overlays')
  const overlayRoot = overlayHost?.shadowRoot?.querySelector('.rdt-root')
  if (overlayRoot instanceof HTMLElement) rdtTargets.push(overlayRoot)

  const devtoolsHost = document.querySelector('[data-rdt-host]')
  const devtoolsRoot = devtoolsHost?.shadowRoot?.querySelector('.rdt-root')
  if (devtoolsRoot instanceof HTMLElement) rdtTargets.push(devtoolsRoot)

  for (const el of rdtTargets) {
    if (!el) continue
    if (s.theme === 'default') {
      el.setAttribute('data-theme', s.mode)
      el.removeAttribute('data-theme-base')
    } else {
      el.setAttribute('data-theme', s.theme)
      el.setAttribute('data-theme-base', s.mode)
    }
    el.setAttribute('data-size', s.size)
  }
}

function notify(changed: Partial<Record<keyof PlaygroundState, boolean>>): void {
  applyRootAttributes(state)
  saveStored(state)
  for (const fn of [...listeners]) fn(state, changed)
}

export function updatePreferences(
  patch: Partial<Pick<PlaygroundState, 'theme' | 'mode' | 'size' | 'locale' | 'framework' | 'avatar'>>
): void {
  const changed: Partial<Record<keyof PlaygroundState, boolean>> = {}
  let dirty = false
  if (patch.theme && patch.theme !== state.theme) {
    state.theme = patch.theme
    changed.theme = true
    dirty = true
  }
  if (patch.mode && patch.mode !== state.mode) {
    state.mode = patch.mode
    changed.mode = true
    dirty = true
  }
  if (patch.size && patch.size !== state.size) {
    state.size = patch.size
    changed.size = true
    dirty = true
  }
  if (patch.locale && patch.locale !== state.locale) {
    state.locale = patch.locale
    changed.locale = true
    dirty = true
  }
  if (patch.framework && patch.framework !== state.framework) {
    state.framework = patch.framework
    changed.framework = true
    dirty = true
  }
  if (patch.avatar && patch.avatar !== state.avatar) {
    state.avatar = patch.avatar
    changed.avatar = true
    dirty = true
  }
  if (dirty) notify(changed)
}

export function navigate(route: PlaygroundRoute): void {
  const nextPath = toPath(route)
  const changed = route.section !== state.route.section || route.slug !== state.route.slug
  state.route = { ...route }
  if (location.pathname !== nextPath) {
    window.history.pushState(null, '', nextPath)
  }
  if (changed) {
    notify({ route: true })
  }
}

export function initRouter(): () => void {
  const onPopState = () => {
    const next = parsePath(location.pathname)
    if (next.section === state.route.section && next.slug === state.route.slug) return
    state.route = next
    notify({ route: true })
  }
  window.addEventListener('popstate', onPopState)
  applyRootAttributes(state)
  return () => window.removeEventListener('popstate', onPopState)
}

const DICT = {
  'zh-CN': {
    navOverview: '总览',
    navGuide: '接入指南',
    navComponents: '内置组件',
    navRecipes: '实战案例',
    openPanel: '体验面板',
    grpForm: '表单',
    grpData: '数据',
    grpLayout: '布局',
    grpOverlay: '浮层',
    all34: 'INDEX',
    matrixPlaceholder: '过滤全部内置组件...',
    escHint: '按 ESC 收起 · 点击任意组件直达',
    heroTitle: '面向业务的精密\n应用内调试控制台',
    heroSub: '零第三方 UI 依赖、Shadow DOM 强隔离、小于 35KB gzip。一行代码接入 Native、Vue 3 与 React 18+，内置 4 位专属像素角色探针与 35 个原生组件。',
    ctaStart: '3 分钟快速接入 →',
    ctaComp: '浏览 35 个组件',
    ctaPulse: '触发遥测脉冲 ✦',
    squadTitle: '选择你的像素角色探针（点击互动并同步右侧代码）',
    coreSpecs: '核心规格',
    specIso: 'Shadow DOM 零样式污染 · 严格 CSP 合规',
    specComp: '35 个内置组件 · 5 套内置主题 × 深浅正交',
    apiTitle: '01 · API 属性定义',
    boundaryTitle: '02 · 选用边界准则',
    statesTitle: '03 · 关键状态示例',
    ctrlLabel: '状态控制',
    ctrlReset: '↺ reset',
    codeWrap: 'WRAP',
    codeExpand: 'EXPAND',
    codeCompact: 'COMPACT',
    codeCopy: 'COPY',
    codeCopied: '✓ COPIED',
    guideEyebrow: '02 / INTEGRATION GUIDE',
    guideTitle: '接入指南与实战集成',
    guideSub: '左侧选择章节或点击任意步骤，右侧统一代码预览同步高亮对应行，支持 Native / Vue 3 / React 18+ 一键切换。',
    verifyTitle: '现场验证',
    scTitle: '实战案例与实时联动',
    scSub: '左侧触发真实业务操作，右侧停靠式 DevTools 面板同步更新捕获行、状态指标与详情。',
    searchPlaceholder: '输入组件名（如 Toggle / Table）、指南或动作...',
    searchEmpty: '没有匹配的组件、指南或动作',
    searchHint: '↑↓ 选择 · Enter 跳转 · Esc 关闭（焦点在 DevTools 面板内时 ⌘K 唤起面板命令板）',
    noResults: '没有匹配的组件'
  },
  'en-US': {
    navOverview: 'Overview',
    navGuide: 'Guide',
    navComponents: 'Components',
    navRecipes: 'Showcase',
    openPanel: 'Live Panel',
    grpForm: 'Form',
    grpData: 'Data',
    grpLayout: 'Layout',
    grpOverlay: 'Overlay',
    all34: 'INDEX',
    matrixPlaceholder: 'Filter all components...',
    escHint: 'Press ESC to close · Click any component',
    heroTitle: 'Precision In-App\nBusiness DevTools',
    heroSub: 'Zero UI dependencies, Shadow DOM isolated, < 35KB gzip. One-line setup for Native, Vue 3 & React 18+ with 4 pixel mascots and 35 primitives.',
    ctaStart: '3-Min Quick Start →',
    ctaComp: 'Browse 35 Components',
    ctaPulse: 'Telemetry Pulse ✦',
    squadTitle: 'Pick Your Pixel Mascot Probe (Click to Sync Code)',
    coreSpecs: 'Core Specs',
    specIso: 'Shadow DOM isolation · Strict CSP compliant',
    specComp: '35 built-in components · 5 themes × Dark/Light',
    apiTitle: '01 · API Props',
    boundaryTitle: '02 · Usage Boundaries',
    statesTitle: '03 · Key State Scenarios',
    ctrlLabel: 'PROPS',
    ctrlReset: '↺ reset',
    codeWrap: 'WRAP',
    codeExpand: 'EXPAND',
    codeCompact: 'COMPACT',
    codeCopy: 'COPY',
    codeCopied: '✓ COPIED',
    guideEyebrow: '02 / INTEGRATION GUIDE',
    guideTitle: 'Integration Guide',
    guideSub: 'Select any chapter or step on the left to sync and highlight lines in the unified preview pane.',
    verifyTitle: 'Live Verification',
    scTitle: 'Live Showcase Recipes',
    scSub: 'Trigger real business actions on the left and inspect live DevTools updates on the right.',
    searchPlaceholder: 'Search components (Toggle / Table), guides, or actions...',
    searchEmpty: 'No matching components, guides, or actions',
    searchHint: '↑↓ Select · Enter Open · Esc Close (isolated from DevTools ⌘K)',
    noResults: 'No matching components'
  }
} as const

export type UiCopyKey = keyof (typeof DICT)['zh-CN']

export function uiText(key: UiCopyKey, locale: LocaleCode = state.locale): string {
  return DICT[locale][key]
}
