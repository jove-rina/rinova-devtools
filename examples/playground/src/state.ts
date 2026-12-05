import type { DevtoolsBuiltinThemeId, PanelSize } from '@rinova/devtools'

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
  route: PlaygroundRoute
}

export const THEME_OPTIONS: ReadonlyArray<{ id: ThemeId; labelZh: string; labelEn: string; color: string }> = [
  { id: 'default', labelZh: '科技蓝', labelEn: 'Default', color: '#3b82f6' },
  { id: 'emerald', labelZh: '翠绿', labelEn: 'Emerald', color: '#10b981' },
  { id: 'violet', labelZh: '紫罗兰', labelEn: 'Violet', color: '#8b5cf6' },
  { id: 'amber', labelZh: '琥珀', labelEn: 'Amber', color: '#f59e0b' },
  { id: 'slate', labelZh: '岩灰', labelEn: 'Slate', color: '#94a3b8' }
]

const STORAGE_KEY = 'rinova-playground-prefs-v1'

function loadStored(): Partial<Pick<PlaygroundState, 'theme' | 'mode' | 'size' | 'locale' | 'framework'>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const validThemes = new Set(['default', 'emerald', 'violet', 'amber', 'slate'])
    return {
      theme: typeof parsed.theme === 'string' && validThemes.has(parsed.theme) ? (parsed.theme as ThemeId) : undefined,
      mode: parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : undefined,
      size: parsed.size === 'sm' || parsed.size === 'md' || parsed.size === 'lg' ? parsed.size : undefined,
      locale: parsed.locale === 'en-US' || parsed.locale === 'zh-CN' ? parsed.locale : undefined,
      framework: parsed.framework === 'native' || parsed.framework === 'vue' || parsed.framework === 'react' ? parsed.framework : undefined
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
        framework: s.framework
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
  if (head === 'recipes') return { section: 'recipes', slug: slug || 'env-config' }
  if (head === 'components') return { section: 'components', slug: slug || 'button' }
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
  framework: stored.framework ?? 'native',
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
  const targets: Array<HTMLElement | null> = [
    document.documentElement,
    document.getElementById('app')
  ]
  const overlayHost = document.getElementById('rdt-page-overlays')
  const overlayRoot = overlayHost?.shadowRoot?.querySelector('.rdt-root')
  if (overlayRoot instanceof HTMLElement) targets.push(overlayRoot)

  const devtoolsHost = document.querySelector('[data-rdt-host]')
  const devtoolsRoot = devtoolsHost?.shadowRoot?.querySelector('.rdt-root')
  if (devtoolsRoot instanceof HTMLElement) targets.push(devtoolsRoot)

  for (const el of targets) {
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
  document.documentElement.lang = s.locale

  const appEl = document.getElementById('app')
  if (appEl) {
    const cs = getComputedStyle(appEl)
    const bg = cs.getPropertyValue('--rdt-bg').trim()
    const text = cs.getPropertyValue('--rdt-text').trim()
    if (bg) {
      document.documentElement.style.background = bg
      document.body.style.background = bg
    }
    if (text) document.body.style.color = text
  }
}

function notify(changed: Partial<Record<keyof PlaygroundState, boolean>>): void {
  applyRootAttributes(state)
  saveStored(state)
  for (const fn of [...listeners]) fn(state, changed)
}

export function updatePreferences(patch: Partial<Pick<PlaygroundState, 'theme' | 'mode' | 'size' | 'locale' | 'framework'>>): void {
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
    window.scrollTo({ top: 0 })
  }
}

export function initRouter(): () => void {
  const onPopState = () => {
    const next = parsePath(location.pathname)
    if (next.section === state.route.section && next.slug === state.route.slug) return
    state.route = next
    notify({ route: true })
    window.scrollTo({ top: 0 })
  }
  window.addEventListener('popstate', onPopState)
  applyRootAttributes(state)
  return () => window.removeEventListener('popstate', onPopState)
}

const DICT = {
  'zh-CN': {
    navOverview: '总览',
    navGuide: '接入指南',
    navRecipes: '实战案例',
    navComponents: '内置组件',
    searchPlaceholder: '搜索文档/组件',
    openPanel: '体验面板',
    appearance: '外观',
    tocTitle: '本页大纲',
    copy: '复制',
    copied: '已复制',
    expandCode: '展开代码',
    collapseCode: '收起代码',
    prevDoc: '上一篇',
    nextDoc: '下一篇',
    filterComponents: '筛选 34 个组件…',
    noResults: '没有匹配的文档或组件',
    searchTitle: '搜索接入指南、实战案例或 34 个内置组件…',
    searchHint: '↑↓ 选择 · Enter 跳转 · Esc 关闭（与面板内 ⌘K 焦点域隔离）',
    langShort: '中',
    fwNative: '原生 DOM',
    fwVue: 'Vue 3 适配器',
    fwReact: 'React 18+ 适配器'
  },
  'en-US': {
    navOverview: 'Overview',
    navGuide: 'Guide',
    navRecipes: 'Recipes',
    navComponents: 'Components',
    searchPlaceholder: 'Search docs',
    openPanel: 'Open Panel',
    appearance: 'Appearance',
    tocTitle: 'On this page',
    copy: 'Copy',
    copied: 'Copied',
    expandCode: 'Show Code',
    collapseCode: 'Hide Code',
    prevDoc: 'Previous',
    nextDoc: 'Next',
    filterComponents: 'Filter 34 components…',
    noResults: 'No matching docs or components',
    searchTitle: 'Search guides, recipes, or 34 built-in components…',
    searchHint: '↑↓ Select · Enter Open · Esc Close (isolated from DevTools ⌘K)',
    langShort: 'EN',
    fwNative: 'Vanilla DOM',
    fwVue: 'Vue 3',
    fwReact: 'React 18+'
  }
} as const

export type UiCopyKey = keyof (typeof DICT)['zh-CN']

export function uiText(key: UiCopyKey, locale: LocaleCode = state.locale): string {
  return DICT[locale][key]
}
