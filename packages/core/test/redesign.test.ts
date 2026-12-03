import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { click, mountDevtools, q, qa, shadow, tick } from './helpers'

const stylesDir = path.resolve(process.cwd(), 'src/styles')
const realFetch = window.fetch

afterEach(() => {
  window.fetch = realFetch
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Design Tokens 零遗漏与零硬编码审计', () => {
  it('所有样式文件引用的 var(--rdt-*) 均已在 tokens.less 根作用域定义（允许运行时几何变量）', async () => {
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
      '--rdt-collapsed-x',
      '--rdt-collapsed-y',
      '--rdt-drag-tilt',
      '--rdt-confirm-ms'
    ])

    const files = ['tokens.less', 'base.less', 'launcher.less', 'panel.less', 'widgets.less']
    const missing: string[] = []
    for (const file of files) {
      const content = await fs.readFile(path.join(stylesDir, file), 'utf8')
      for (const match of content.matchAll(/var\(\s*(--rdt-[a-zA-Z0-9_-]+)/g)) {
        const token = match[1]
        if (!defined.has(token) && !runtimeDynamicVars.has(token)) {
          missing.push(`${file}: ${token}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('除 tokens.less 外，其余样式文件零硬编码色值（无 #hex / rgb / rgba / hsl）', async () => {
    const files = ['base.less', 'launcher.less', 'panel.less', 'widgets.less']
    const colorPattern = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g
    const violations: string[] = []
    for (const file of files) {
      const content = await fs.readFile(path.join(stylesDir, file), 'utf8')
      const stripped = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
      const matches = stripped.match(colorPattern)
      if (matches) {
        violations.push(`${file}: ${matches.join(', ')}`)
      }
    }
    expect(violations).toEqual([])
  })

  it('保留全部 v0.2 向后兼容变量别名，且深浅主题与三档视图完整定义', async () => {
    const tokensRaw = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    const legacyAliases = [
      '--rdt-accent-strong',
      '--rdt-accent-line',
      '--rdt-dim',
      '--rdt-faint',
      '--rdt-font',
      '--rdt-mono',
      '--rdt-radius',
      '--rdt-shadow'
    ]
    for (const alias of legacyAliases) {
      expect(tokensRaw).toContain(`${alias}:`)
    }
    expect(tokensRaw).toContain(".rdt-root[data-theme='light']")
    expect(tokensRaw).toContain(".rdt-root[data-size='sm']")
    expect(tokensRaw).toContain(".rdt-root[data-size='lg']")
  })
})

describe('自定义主题扩展 (registerTheme)', () => {
  it('支持注册、切换、持久化自定义主题，注销时自动回退至基准主题', () => {
    const devtools = mountDevtools({
      storagePrefix: 'custom-theme',
      themes: [
        {
          id: 'emerald',
          label: '翠绿深色',
          base: 'dark',
          preview: ['#0f1714', '#10b981'],
          tokens: { '--rdt-accent': '#10b981', 'accent-hover': '#34d399' }
        }
      ]
    })

    const dispose = devtools.registerTheme({
      id: 'amber-light',
      label: '暖阳浅色',
      base: 'light',
      tokens: { '--rdt-accent': '#d97706' }
    })

    expect(devtools.listThemes().map((t) => t.id)).toEqual(['emerald', 'amber-light'])
    expect(shadow().querySelectorAll('style')).toHaveLength(1)
    expect(shadow().querySelector('style')?.textContent).toContain("[data-theme='amber-light']")

    devtools.open('settings')
    const swatch = qa<HTMLButtonElement>('.rdt-theme-swatch').find((el) => el.dataset.themeId === 'amber-light')
    expect(swatch).toBeTruthy()
    click(swatch!)

    const root = q('.rdt-root')
    expect(root.dataset.theme).toBe('amber-light')
    expect(root.dataset.themeBase).toBe('light')
    expect(JSON.parse(localStorage.getItem('custom-theme:ui') ?? '{}').theme).toBe('amber-light')

    dispose()
    expect(root.dataset.theme).toBe('light')
    expect(root.dataset.themeBase).toBeUndefined()
  })
})

describe('三档视图大小重设计（小 sm / 默认 md / 大 lg）+ 任意拖拽防越界', () => {
  it('三档基准字体精确对齐（小=12px / 默认=14px / 大=16px），并等比驱动尺寸与行高', async () => {
    const tokensRaw = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    expect(tokensRaw).toMatch(/\.rdt-root\s*\{[\s\S]*?--rdt-font-base:\s*14px;[\s\S]*?--rdt-text-sm:\s*14px;/)
    expect(tokensRaw).toMatch(/\.rdt-root\[data-size='sm'\]\s*\{[\s\S]*?--rdt-font-base:\s*12px;[\s\S]*?--rdt-text-sm:\s*12px;/)
    expect(tokensRaw).toMatch(/\.rdt-root\[data-size='lg'\]\s*\{[\s\S]*?--rdt-font-base:\s*16px;[\s\S]*?--rdt-text-sm:\s*16px;/)

    window.fetch = vi.fn(async () => ({
      status: 200,
      ok: true,
      statusText: 'OK',
      headers: { get: () => 'application/json', forEach: () => {} },
      clone() {
        return this
      },
      text: async () => '{"v":1}'
    })) as never

    const devtools = mountDevtools({ storagePrefix: 'three-sizes' })
    devtools.open('network')

    expect(shadow().querySelector('.rdt-resizer')).toBeNull()
    expect(shadow().querySelector('.rdt-size-switch')).toBeNull()
    expect(shadow().querySelector('button[aria-label="幽灵透视模式"]')).toBeNull()
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(q('.rdt-root').getAttribute('style')).toContain('--rdt-w: 640px')
    expect(q('.rdt-root').getAttribute('style')).toContain('--rdt-h: 560px')

    for (let i = 0; i < 10; i++) await window.fetch(`/api/s/${i}`)
    await tick(30)
    // 出厂默认大档 (16px) 虚拟表格行高 36px
    const netRows = () => qa('.rdt-net__list tbody tr[data-row-key]')
    expect(netRows()).toHaveLength(10)
    expect(netRows()[0].style.height).toBe('36px')

    // 在设置面板切换为小视图 (12px · 320×360)，联动虚拟列表行高 26px -> 260px
    devtools.open('settings')
    click(qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '小')!)
    devtools.open('network')
    expect(q('.rdt-panel').dataset.size).toBe('sm')
    expect(q('.rdt-root').getAttribute('style')).toContain('--rdt-w: 320px')
    expect(netRows()[0].style.height).toBe('26px')

    // 在设置面板切换为大视图 (16px · 640×560)，联动行高 36px -> 360px，并开启双栏主从视图
    devtools.open('settings')
    click(qa<HTMLButtonElement>('.rdt-segmented__item').find((b) => b.textContent?.trim() === '大')!)
    devtools.open('network')
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(q('.rdt-root').getAttribute('style')).toContain('--rdt-w: 640px')
    expect(netRows()[0].style.height).toBe('36px')

    // jsdom 无布局：给容器 600px 宽，选中后进入 Splitter 两栏（交互设计 6.4，阈值 480px）
    Object.defineProperty(q('.rdt-net .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 600 })
    click(netRows()[0])
    expect(q('.rdt-net .rdt-master-detail').dataset.layout).toBe('split')
    expect(q('.rdt-net [role="separator"]')).toBeTruthy()
    const firstUrl = q('.rdt-detail__url').textContent
    // 分栏时点另一行直接切换详情
    click(netRows()[1])
    expect(q('.rdt-detail__url').textContent).not.toBe(firstUrl)
    expect(q('.rdt-net .rdt-master-detail').dataset.layout).toBe('split')
  }, 30_000)

  it('大视图 (lg) 下存储面板同样支持左键值表 + 右编辑器双栏连续点选', () => {
    localStorage.setItem('k-alpha', '111')
    localStorage.setItem('k-beta', '222')
    const devtools = mountDevtools({ storagePrefix: 'lg-storage', size: 'lg' })
    devtools.open('storage')

    const storeRows = () => qa('.rdt-store__list tbody tr[data-row-key]')
    Object.defineProperty(q('.rdt-store .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 600 })
    const alphaRow = storeRows().find((r) => r.textContent?.includes('k-alpha'))!
    click(alphaRow)
    expect(q('.rdt-store .rdt-master-detail').dataset.layout).toBe('split')
    expect(q<HTMLTextAreaElement>('.rdt-store-edit textarea').value).toBe('111')

    const betaRow = storeRows().find((r) => r.textContent?.includes('k-beta'))!
    click(betaRow)
    expect(q<HTMLTextAreaElement>('.rdt-store-edit textarea').value).toBe('222')
  })

  it('缩小后拖动胶囊不改展开目标，展开后仍回到缩小前的几何并保持在可视区域内', () => {
    const devtools = mountDevtools({ storagePrefix: 'collapsed-drag-clamp', size: 'lg' })
    devtools.open('network')
    const panel = q('.rdt-panel')
    const before = panel.getBoundingClientRect()
    const uiBefore = JSON.parse(localStorage.getItem('collapsed-drag-clamp:ui') ?? '{}')

    click(q<HTMLButtonElement>('button[aria-label="缩小"]'))
    expect(panel.dataset.collapsed).toBe('true')

    const header = q('.rdt-panel__header')
    header.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 80, clientY: 40, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 1500, clientY: 1200, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 1500, clientY: 1200, pointerId: 1 }))

    const collapsedSaved = JSON.parse(localStorage.getItem('collapsed-drag-clamp:ui') ?? '{}')
    expect(collapsedSaved.collapsedPos.x).toBe(window.innerWidth - 304 - 8)
    expect(collapsedSaved.collapsedPos.y).toBe(window.innerHeight - 44 - 8)
    expect(collapsedSaved.panelPos ?? null).toEqual(uiBefore.panelPos ?? null)

    click(q<HTMLButtonElement>('button[aria-label="展开"]'))
    const restored = panel.getBoundingClientRect()
    expect(Math.abs(restored.left - before.left)).toBeLessThan(2)
    expect(Math.abs(restored.top - before.top)).toBeLessThan(2)
    expect(Math.abs(restored.width - before.width)).toBeLessThan(2)
    expect(Math.abs(restored.height - before.height)).toBeLessThan(2)
    expect(restored.x).toBeGreaterThanOrEqual(0)
    expect(restored.y).toBeGreaterThanOrEqual(0)
    expect(Math.round(restored.right)).toBeLessThanOrEqual(window.innerWidth)
    expect(Math.round(restored.bottom)).toBeLessThanOrEqual(window.innerHeight)
  })
})

describe('常驻灵动开发探针悬浮球', () => {
  it('面板打开时悬浮球始终常驻可见且可再次点击关闭面板', async () => {
    const cssRaw = await fs.readFile(path.join(stylesDir, 'launcher.less'), 'utf8')
    const openRule = cssRaw.match(/\.rdt-launcher\[data-open='true'\]\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(openRule).toContain('opacity: 1')
    expect(openRule).toContain('pointer-events: auto')
    expect(openRule).not.toContain('opacity: 0')
    expect(openRule).not.toContain('pointer-events: none')

    const devtools = mountDevtools({ storagePrefix: 'launcher-always-on' })
    const launcher = q('.rdt-launcher')
    click(launcher)
    expect(devtools.isOpen()).toBe(true)
    expect(launcher.style.display).not.toBe('none')
    expect(launcher.dataset.open).toBe('true')

    click(launcher)
    expect(devtools.isOpen()).toBe(false)
    expect(launcher.dataset.open).toBe('false')
  })

  it('空闲 4s 轻度贴边，悬停 220ms 唤醒并展开快捷胶囊直达面板', () => {
    vi.useFakeTimers()
    const devtools = mountDevtools({ storagePrefix: 'launcher-states' })
    const launcher = q('.rdt-launcher')
    const pill = q('.rdt-launcher-pill')

    expect(launcher.dataset.tucked).toBe('false')
    vi.advanceTimersByTime(4100)
    expect(launcher.dataset.tucked).toBe('true')

    launcher.dispatchEvent(new PointerEvent('pointerenter'))
    expect(launcher.dataset.tucked).toBe('false')
    vi.advanceTimersByTime(240)
    expect(pill.classList.contains('is-visible')).toBe(true)

    click(pill.querySelector<HTMLButtonElement>('button[data-quick-plugin="network"]')!)
    expect(devtools.isOpen()).toBe(true)
    expect(q('.rdt-content__title').textContent).toBe('网络')
  })

  it('实时遥测：新请求触发雷达波纹脉冲，新错误唤醒球体并触发微震告警', async () => {
    window.fetch = vi.fn(async () => ({
      status: 200,
      ok: true,
      statusText: 'OK',
      headers: { get: () => 'application/json', forEach: () => {} },
      clone() {
        return this
      },
      text: async () => '{}'
    })) as never

    mountDevtools({ storagePrefix: 'launcher-telemetry' })
    const launcher = q('.rdt-launcher')
    const pulse = q('.rdt-launcher__pulse')

    await window.fetch('/api/ping')
    await tick(30)
    expect(pulse.classList.contains('is-pulsing')).toBe(true)

    launcher.dataset.tucked = 'true'
    console.error('telemetry-error')
    await tick(20)
    expect(launcher.dataset.tucked).toBe('false')
    expect(launcher.classList.contains('is-alerting')).toBe(true)
    expect(q('.rdt-launcher__badge').classList.contains('is-popping')).toBe(true)
    expect(q('.rdt-launcher__status').dataset.state).toBe('error')
  })
})
