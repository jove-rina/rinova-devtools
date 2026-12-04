/**
 * 里程碑 3 需求 6：5 种内置主题 × 深浅模式正交。
 * 覆盖：内置主题注册与 data-theme / data-theme-base 解析、深浅 Segmented、
 * 侧栏按钮只切深浅、ui.theme + ui.themeMode 持久化与旧值迁移、
 * 新旧两套自定义主题格式注入。
 * 注：测试环境 matchMedia 固定 matches:false，auto 解析为浅色。
 */
import { describe, expect, it } from 'vitest'
import { mountDevtools, q, qa, click, shadow } from './helpers'

const root = () => q('.rdt-root')
const theme = () => root().dataset.theme
const themeBase = () => root().dataset.themeBase
const uiJson = (prefix: string) => JSON.parse(localStorage.getItem(`${prefix}:ui`) ?? '{}')
const swatch = (id: string) =>
  qa<HTMLButtonElement>('.rdt-theme-swatch').find((el) => el.dataset.themeId === id)
const modeItem = (label: string) => {
  const btn = qa<HTMLButtonElement>('.rdt-setting[data-setting="theme-mode"] .rdt-segmented__item')
    .find((el) => el.textContent?.includes(label))
  if (!btn) throw new Error(`深浅模式选项不存在: ${label}`)
  return btn
}
const styleText = () => shadow().querySelector('style')?.textContent ?? ''

describe('内置主题 × 深浅模式', () => {
  it('设置「主题」色板组列出 5 种内置主题，role=radiogroup / radio', () => {
    const devtools = mountDevtools({ storagePrefix: 'm3-theme-list' })
    devtools.open('settings')
    const group = q('.rdt-setting[data-setting="theme"] [role="radiogroup"]')
    const ids = [...group.querySelectorAll<HTMLButtonElement>('.rdt-theme-swatch')].map(
      (el) => el.dataset.themeId
    )
    expect(ids).toEqual(['default', 'emerald', 'violet', 'amber', 'slate'])
    expect(
      group.querySelector<HTMLElement>('.rdt-theme-swatch[role="radio"][aria-checked="true"]')?.dataset
        .themeId
    ).toBe('default')
  })

  it('选择内置主题：data-theme 写主题 id，data-theme-base 写解析后的深浅', () => {
    const devtools = mountDevtools({ storagePrefix: 'm3-theme-pick' })
    devtools.open('settings')
    click(swatch('emerald')!)
    expect(theme()).toBe('emerald')
    expect(themeBase()).toBe('light') // auto → jsdom 浅色
    expect(uiJson('m3-theme-pick').theme).toBe('emerald')
    // 切深浅模式：主题不动，base 变深
    click(modeItem('深色'))
    expect(theme()).toBe('emerald')
    expect(themeBase()).toBe('dark')
    expect(uiJson('m3-theme-pick').themeMode).toBe('dark')
    // default 主题沿用旧属性口径：data-theme='dark'|'light'，不写 themeBase
    click(swatch('default')!)
    expect(theme()).toBe('dark')
    expect(themeBase()).toBeUndefined()
  })

  it('侧栏太阳 / 月亮只切深浅：主题保持选中，跟随系统点击变为显式相反档', () => {
    const devtools = mountDevtools({ storagePrefix: 'm3-theme-btn' })
    devtools.open('settings')
    click(swatch('violet')!)
    expect(theme()).toBe('violet')
    click(q('.rdt-rail__theme')) // auto→light 解析为浅色，点击变深
    expect(theme()).toBe('violet')
    expect(themeBase()).toBe('dark')
    expect(uiJson('m3-theme-btn').theme).toBe('violet')
    expect(uiJson('m3-theme-btn').themeMode).toBe('dark')
    expect(q('.rdt-rail__theme').getAttribute('aria-label')).toBe('主题：紫罗兰 · 深色')
  })

  it('options.theme 旧值 dark → 默认主题 + 深色模式', () => {
    mountDevtools({ storagePrefix: 'm3-theme-legacy', theme: 'dark' })
    expect(theme()).toBe('dark')
    expect(themeBase()).toBeUndefined()
  })

  it('options.theme 旧值 auto → 默认主题 + 跟随系统（jsdom 解析为浅色）', () => {
    mountDevtools({ storagePrefix: 'm3-theme-legacy2', theme: 'auto' })
    expect(theme()).toBe('light')
  })

  it('options.theme 传内置 / 自定义主题 id：主题生效，默认跟随系统；options.themeMode 可覆盖', () => {
    mountDevtools({ storagePrefix: 'm3-theme-opt', theme: 'amber', themeMode: 'dark' })
    expect(theme()).toBe('amber')
    expect(themeBase()).toBe('dark')
  })

  it('持久化旧值迁移：theme=dark → 默认主题 + 深色模式', () => {
    localStorage.setItem('m3-migrate:ui', JSON.stringify({ theme: 'dark' }))
    mountDevtools({ storagePrefix: 'm3-migrate' })
    expect(theme()).toBe('dark')
    expect(themeBase()).toBeUndefined()
    expect(q('.rdt-rail__theme').getAttribute('aria-label')).toBe('主题：默认 · 深色')
  })

  it('持久化新值：theme=slate + themeMode=dark 直接生效', () => {
    localStorage.setItem('m3-saved:ui', JSON.stringify({ theme: 'slate', themeMode: 'dark' }))
    mountDevtools({ storagePrefix: 'm3-saved' })
    expect(theme()).toBe('slate')
    expect(themeBase()).toBe('dark')
  })
})

describe('自定义主题双套声明与旧格式兼容', () => {
  it('新格式 { dark, light } 按侧注入两条 data-theme-base 规则', () => {
    mountDevtools({
      storagePrefix: 'm3-theme-dual',
      themes: [
        {
          id: 'brand',
          label: '品牌',
          dark: { '--rdt-accent': '#111111' },
          light: { '--rdt-accent': '#222222' }
        }
      ]
    })
    expect(styleText()).toContain("[data-theme='brand'][data-theme-base='dark']")
    expect(styleText()).toContain("[data-theme='brand'][data-theme-base='light']")
    expect(styleText()).toContain('--rdt-accent: #111111')
    expect(styleText()).toContain('--rdt-accent: #222222')
  })

  it('旧格式 { base, tokens } 只注入 base 一侧规则；切到另一侧按 default 渲染', () => {
    mountDevtools({
      storagePrefix: 'm3-theme-old',
      theme: 'brand-old',
      themes: [
        {
          id: 'brand-old',
          label: '旧品牌',
          base: 'light',
          tokens: { '--rdt-accent': '#d97706' }
        }
      ]
    })
    // 旧格式按其 base 定模式 → 浅色
    expect(theme()).toBe('brand-old')
    expect(themeBase()).toBe('light')
    expect(styleText()).toContain("[data-theme='brand-old'][data-theme-base='light']")
    expect(styleText()).not.toContain("[data-theme='brand-old'][data-theme-base='dark']")
    // 侧栏按钮切深：主题保持选中，视觉回落 default 深侧（token 规则不生效）
    click(q('.rdt-rail__theme'))
    expect(theme()).toBe('brand-old')
    expect(themeBase()).toBe('dark')
    expect(uiJson('m3-theme-old').theme).toBe('brand-old')
    expect(uiJson('m3-theme-old').themeMode).toBe('dark')
  })

  it('持久化的旧自定义 id：主题注册前等待回填，注册后按其 base 定模式', () => {
    localStorage.setItem('m3-pending:ui', JSON.stringify({ theme: 'brand-late' }))
    const devtools = mountDevtools({ storagePrefix: 'm3-pending' })
    // 未注册时按默认主题渲染
    expect(['dark', 'light']).toContain(theme())
    devtools.registerTheme({ id: 'brand-late', label: '迟来', base: 'dark', tokens: {} })
    expect(theme()).toBe('brand-late')
    expect(themeBase()).toBe('dark')
    expect(q('.rdt-rail__theme').getAttribute('aria-label')).toBe('主题：迟来 · 深色')
  })
})
