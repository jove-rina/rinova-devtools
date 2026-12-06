import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button, Table, Toggle, mount } from '../src/index'
import { I18nRegistry } from '../src/i18n'
import { setActiveI18n } from '../src/i18n/active'
import { press } from './helpers'

const stylesDir = path.resolve(process.cwd(), 'src/styles')
const overlays = () => document.getElementById('rdt-page-overlays')?.shadowRoot ?? document
const menu = () => overlays().querySelector<HTMLElement>('.rdt-table__column-menu')
let disposeLocale: (() => void) | null = null

const shown = <T extends { el: HTMLElement }>(table: T): T => {
  vi.spyOn(table.el, 'getClientRects').mockReturnValue([{ x: 0, y: 0, width: 400, height: 200 }] as unknown as DOMRectList)
  return table
}

afterEach(() => {
  disposeLocale?.()
  disposeLocale = null
  document.body.innerHTML = ''
})

describe('M5 Design Tokens v2 与全样式零硬编码审计', () => {
  it('tokens.less 落地 v2 表面海拔、双环焦点、14px 毛玻璃与 Light 对称基线', async () => {
    const tokens = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    expect(tokens).toContain('--rdt-inset: #090b0f;')
    expect(tokens).toContain('--rdt-bg: #0e1117;')
    expect(tokens).toContain('--rdt-surface: #141820;')
    expect(tokens).toContain('--rdt-surface-2: #1b212c;')
    expect(tokens).toContain('--rdt-surface-elevated: #181d26;')
    expect(tokens).toContain('--rdt-focus-ring: 0 0 0 1px var(--rdt-bg), 0 0 0 3px var(--rdt-accent-border);')
    expect(tokens).toContain('--rdt-blur-panel: 14px;')
    expect(tokens).toContain('--rdt-bg: #f7f8fa;')
    expect(tokens).toContain('--rdt-text: #111827;')
  })

  it('全部样式文件引用的 var(--rdt-*) 均有定义，且除 tokens.less 外零颜色硬编码', async () => {
    const tokensRaw = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    const defined = new Set<string>()
    for (const match of tokensRaw.matchAll(/(--rdt-[a-zA-Z0-9_-]+)\s*:/g)) {
      defined.add(match[1])
    }
    const runtimeDynamicVars = new Set([
      '--rdt-w',
      '--rdt-h',
      '--rdt-x',
      '--rdt-y',
      '--rdt-drag-tilt',
      '--rdt-confirm-ms',
      '--rdt-resize-origin-x',
      '--rdt-resize-origin-y',
      '--rdt-table-head-h',
      '--rdt-mascot-amp',
      '--rdt-mascot-size',
      '--rdt-kv-cols',
      '--rdt-split-first',
      '--rdt-split-second'
    ])

    const allFiles = (await fs.readdir(stylesDir)).filter((f) => f.endsWith('.less'))
    const missing: string[] = []
    const hardcoded: string[] = []
    const colorPattern = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g

    for (const file of allFiles) {
      const raw = await fs.readFile(path.join(stylesDir, file), 'utf8')
      for (const match of raw.matchAll(/var\(\s*(--rdt-[a-zA-Z0-9_-]+)/g)) {
        const token = match[1]
        if (!defined.has(token) && !runtimeDynamicVars.has(token)) {
          missing.push(`${file}: ${token}`)
        }
      }
      if (file !== 'tokens.less') {
        const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
        const matches = stripped.match(colorPattern)
        if (matches) hardcoded.push(`${file}: ${matches.join(', ')}`)
      }
    }
    expect(missing).toEqual([])
    expect(hardcoded).toEqual([])
  })

  it('N1 滚动条规范：base.less 使用 6px 细滑块且命令面板与布局滚动区已接入 .rdt-scrollbars()', async () => {
    const base = await fs.readFile(path.join(stylesDir, 'base.less'), 'utf8')
    const command = await fs.readFile(path.join(stylesDir, 'command.less'), 'utf8')
    const layout = await fs.readFile(path.join(stylesDir, 'layout.less'), 'utf8')
    expect(base).toContain('width: 6px;')
    expect(base).toContain('height: 6px;')
    expect(command).toMatch(/\.rdt-command__results[\s\S]*\.rdt-scrollbars\(\)/)
    expect(layout).toMatch(/\.rdt-layout-scroll[\s\S]*\.rdt-scrollbars\(\)/)
  })
})

describe('M5 Toggle 开关感样式与状态行为', () => {
  it('form-controls.less 实现带文案内嵌微开关轨、仅图标底部 LED 灯槽与浅强调锁存开态', async () => {
    const css = await fs.readFile(path.join(stylesDir, 'form-controls.less'), 'utf8')
    expect(css).toContain('width: 24px;')
    expect(css).toContain('height: 13px;')
    expect(css).toContain('translateX(11px)')
    expect(css).toContain('translateY(-2.5px)')
    expect(css).toContain('bottom: 3.5px;')
    expect(css).toMatch(/\.rdt-toggle\[aria-pressed='true'\][\s\S]*background:\s*var\(--rdt-accent-soft\)/)
  })

  it('Toggle 保持 aria-pressed、只读虚线锁位与 loading 占位行为一致', () => {
    const h = mount(Toggle, { label: '录制', defaultValue: false }, document.body)
    try {
      expect(h.el.querySelector('.rdt-toggle__indicator')).not.toBeNull()
      h.el.click()
      expect(h.el.getAttribute('aria-pressed')).toBe('true')
      h.setProps({ label: '录制', value: true, readonly: true })
      expect(h.el.classList.contains('is-readonly')).toBe(true)
      h.el.click()
      expect(h.el.getAttribute('aria-pressed')).toBe('true')
      h.setProps({ label: '录制', value: true, loading: true })
      expect(h.el.disabled).toBe(true)
      expect(h.el.getAttribute('aria-busy')).toBe('true')
      expect(h.el.querySelector('.rdt-toggle__indicator')).not.toBeNull()
    } finally {
      h.dispose()
    }
  })
})

describe('M5 S1/S7 全表单只读态统一样式', () => {
  it('Select / DatePicker / Segmented / Toggle / Input 只读态均使用 dashed + --rdt-border-strong', async () => {
    const popup = await fs.readFile(path.join(stylesDir, 'popup.less'), 'utf8')
    const adv = await fs.readFile(path.join(stylesDir, 'advanced-controls.less'), 'utf8')
    const fc = await fs.readFile(path.join(stylesDir, 'form-controls.less'), 'utf8')
    const widgets = await fs.readFile(path.join(stylesDir, 'widgets.less'), 'utf8')
    expect(popup).toMatch(/\.rdt-select-trigger\.is-readonly[\s\S]*border-style:\s*dashed/)
    expect(adv).toMatch(/\.rdt-date-trigger\.is-readonly[\s\S]*border-style:\s*dashed/)
    expect(fc).toMatch(/\.rdt-segmented\.is-readonly[\s\S]*border-style:\s*dashed/)
    expect(fc).toMatch(/\.rdt-toggle\.is-readonly[\s\S]*border-style:\s*dashed/)
    expect(widgets).toMatch(/\.rdt-input\[readonly\]:not\(:disabled\)[\s\S]*border-color:\s*var\(--rdt-border-strong\)/)
  })
})

describe('M5 S3 Table 可见列设置按钮闭环', () => {
  it('点击可见按钮打开/关闭列设置，aria-expanded 同步，Escape 归还焦点给按钮，不打扰 thead 单一 Tab 停靠', () => {
    const root = document.createElement('div')
    root.className = 'rdt-root'
    document.body.append(root)
    const table = shown(mount(Table, {
      rows: [{ id: 1, a: 1, b: 2 }],
      columns: [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }]
    }, root))
    try {
      const btn = table.el.querySelector<HTMLButtonElement>('.rdt-table__settings-btn')!
      expect(btn).not.toBeNull()
      expect(btn.closest('thead')).toBeNull()
      expect(btn.getAttribute('aria-expanded')).toBe('false')
      expect(table.el.querySelectorAll('thead [tabindex="0"]')).toHaveLength(1)

      btn.click()
      expect(menu()).not.toBeNull()
      expect(btn.getAttribute('aria-expanded')).toBe('true')

      const first = menu()!.querySelector<HTMLInputElement>('input')!
      press('Escape', {}, first)
      expect(menu()).toBeNull()
      expect(btn.getAttribute('aria-expanded')).toBe('false')
      expect(document.activeElement).toBe(btn)

      btn.click()
      expect(menu()).not.toBeNull()
      btn.click()
      expect(menu()).toBeNull()
      expect(btn.getAttribute('aria-expanded')).toBe('false')
    } finally {
      table.dispose()
    }
  })

  it('语言切换至 en-US 时原地更新列设置按钮的 aria-label 与 title', () => {
    const registry = new I18nRegistry()
    let locale = 'zh-CN'
    disposeLocale = setActiveI18n((key, params) => registry.translate(key, locale, params), () => locale)
    const table = shown(mount(Table, {
      rows: [{ id: 1, a: 1 }],
      columns: [{ key: 'a', title: 'A' }]
    }, document.body))
    try {
      const btn = table.el.querySelector<HTMLButtonElement>('.rdt-table__settings-btn')!
      expect(btn.getAttribute('aria-label')).toBe('列设置')
      locale = 'en-US'
      disposeLocale()
      disposeLocale = setActiveI18n((key, params) => registry.translate(key, locale, params), () => locale)
      expect(btn.getAttribute('aria-label')).toBe('Column settings')
      expect(btn.title).toBe('Column settings')
    } finally {
      table.dispose()
    }
  })
})

describe('M5 S2 Button 两段式确认 CSS Grid 防跳变与全组件样式收口', () => {
  it('带文案确认按钮通过 CSS Grid 双槽位预留宽度，仅图标确认按钮保持 icon-only', () => {
    const labelBtn = mount(Button, { label: '危险操作', confirm: '确认永久清空当前全部记录？' }, document.body)
    const iconBtn = mount(Button, { label: '', icon: 'trash', ariaLabel: '清空', confirm: '确认？' }, document.body)
    try {
      expect(labelBtn.el.classList.contains('rdt-btn--icon-only')).toBe(false)
      const stack = labelBtn.el.querySelector('.rdt-btn__confirm-stack')
      expect(stack).not.toBeNull()
      const idleSlot = stack!.querySelector<HTMLElement>('[data-confirm-slot="idle"]')!
      const confirmSlot = stack!.querySelector<HTMLElement>('[data-confirm-slot="confirm"]')!
      expect(idleSlot.hasAttribute('aria-hidden')).toBe(false)
      expect(confirmSlot.getAttribute('aria-hidden')).toBe('true')

      labelBtn.el.click()
      expect(labelBtn.el.dataset.armed).toBe('true')
      expect(labelBtn.el.classList.contains('rdt-btn--icon-only')).toBe(false)
      const activeAfter = labelBtn.el.querySelector<HTMLElement>('.rdt-btn__confirm-stack [data-confirm-slot="confirm"]')!
      const hiddenAfter = labelBtn.el.querySelector<HTMLElement>('.rdt-btn__confirm-stack [data-confirm-slot="idle"]')!
      expect(activeAfter.hasAttribute('aria-hidden')).toBe(false)
      expect(hiddenAfter.getAttribute('aria-hidden')).toBe('true')
      expect(labelBtn.el.querySelector('.rdt-btn__label')?.textContent).toBe('确认永久清空当前全部记录？')

      iconBtn.el.click()
      expect(iconBtn.el.dataset.armed).toBe('true')
      expect(iconBtn.el.classList.contains('rdt-btn--icon-only')).toBe(true)
      expect(iconBtn.el.querySelector('.rdt-btn__confirm-stack')).toBeNull()
    } finally {
      labelBtn.dispose()
      iconBtn.dispose()
    }
  })

  it('Dialog / Tag / Segmented / Switch / Select / Tabs / Toast / DatePicker / Toggle reduced-motion 样式规范到位', async () => {
    const widgets = await fs.readFile(path.join(stylesDir, 'widgets.less'), 'utf8')
    const adv = await fs.readFile(path.join(stylesDir, 'advanced-controls.less'), 'utf8')
    const fc = await fs.readFile(path.join(stylesDir, 'form-controls.less'), 'utf8')
    const popup = await fs.readFile(path.join(stylesDir, 'popup.less'), 'utf8')
    const data = await fs.readFile(path.join(stylesDir, 'data-components.less'), 'utf8')

    expect(adv).toMatch(/\.rdt-dialog\s*\{[\s\S]*background:\s*var\(--rdt-surface-elevated\)[\s\S]*--rdt-highlight-top/)
    expect(adv).toMatch(/\.rdt-date-trigger:focus-visible[\s\S]*box-shadow:\s*var\(--rdt-focus-ring\)/)
    expect(adv).toMatch(/\.rdt-calendar__grid button\.is-pending[\s\S]*color:\s*var\(--rdt-on-accent\)/)
    expect(widgets).toMatch(/\.rdt-tag\s*\{[\s\S]*border:\s*1px solid var\(--rdt-border\)/)
    expect(widgets).toMatch(/\.rdt-tag--ok[\s\S]*border-color:\s*var\(--rdt-ok-border\)/)
    expect(widgets).toMatch(/\.rdt-segmented__item\.is-active[\s\S]*background:\s*var\(--rdt-surface-2\)[\s\S]*--rdt-highlight-top/)
    expect(widgets).toMatch(/\.rdt-switch\s*\{[\s\S]*inset 0 1px 2px var\(--rdt-overlay\)/)
    expect(widgets).toMatch(/\.rdt-switch:focus-visible[\s\S]*box-shadow:\s*var\(--rdt-focus-ring\)/)
    expect(widgets).toMatch(/\.rdt-toast\s*\{[\s\S]*--rdt-highlight-top/)
    expect(popup).toMatch(/\.rdt-select-trigger:focus-visible[\s\S]*box-shadow:\s*var\(--rdt-focus-ring\)/)
    expect(data).toMatch(/\.rdt-tabs__list button:focus-visible[\s\S]*box-shadow:\s*var\(--rdt-focus-ring\)/)
    expect(fc).toMatch(/\.rdt-toggle\.is-readonly:not\(:disabled\)/)
    expect(fc).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.rdt-toggle__indicator[\s\S]*transition:\s*none/)
  })
})
