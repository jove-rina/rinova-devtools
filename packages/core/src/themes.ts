import type { DevtoolsThemeDefinition, DevtoolsThemeMode } from './types'
import { tr } from './i18n/active'

/**
 * 内置主题清单（里程碑 3 设计规范 §2.2）。
 * 内置主题的 token 由 tokens.less 静态提供，这里只登记 id / 名称 / 预览色。
 */
export const BUILTIN_THEME_IDS = ['default', 'emerald', 'violet', 'amber', 'slate'] as const

export const BUILTIN_THEMES: DevtoolsThemeDefinition[] = [
  { id: 'default', get label() { return tr('theme.default') }, preview: ['#11161c', '#3b82f6'] },
  { id: 'emerald', get label() { return tr('theme.emerald') }, preview: ['#11161c', '#10b981'] },
  { id: 'violet', get label() { return tr('theme.violet') }, preview: ['#11161c', '#8b5cf6'] },
  { id: 'amber', get label() { return tr('theme.amber') }, preview: ['#11161c', '#f59e0b'] },
  { id: 'slate', get label() { return tr('theme.slate') }, preview: ['#11161c', '#94a3b8'] }
]

const BUILTIN_THEME_ID_SET = new Set<string>(BUILTIN_THEME_IDS)

export function isBuiltinThemeId(value: unknown): value is DevtoolsThemeDefinition['id'] {
  return typeof value === 'string' && BUILTIN_THEME_ID_SET.has(value)
}

export function isThemeMode(value: unknown): value is DevtoolsThemeMode {
  return value === 'dark' || value === 'light' || value === 'auto'
}

/**
 * 主题定义在某侧（深 / 浅）提供的增量 token 表。
 * 新格式直接取 dark / light；旧格式 { base, tokens } 视为只提供 base 一侧。
 */
export function themeSideTokens(
  theme: DevtoolsThemeDefinition,
  side: 'dark' | 'light'
): Record<string, string> | undefined {
  if (theme.dark || theme.light) return side === 'dark' ? theme.dark : theme.light
  if (theme.tokens) return (theme.base ?? 'dark') === side ? theme.tokens : undefined
  return undefined
}

/** 主题色板的圆点强调色兜底：preview > 深侧 token > 旧 tokens > 当前强调色 */
export function themeSwatchAccent(theme: DevtoolsThemeDefinition): string {
  return (
    theme.preview?.[1] ??
    theme.dark?.['--rdt-accent'] ??
    theme.dark?.['accent'] ??
    theme.tokens?.['--rdt-accent'] ??
    theme.tokens?.['accent'] ??
    'var(--rdt-accent)'
  )
}

/** 主题展示名：内置主题或已注册自定义主题；未知 id 原样返回 */
export function themeDisplayName(
  id: string,
  customThemes: Map<string, DevtoolsThemeDefinition>
): string {
  const custom = customThemes.get(id)
  if (custom) return custom.label || custom.id
  const builtin = BUILTIN_THEMES.find((theme) => theme.id === id)
  return builtin?.label || id
}
