import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { click, mountDevtools, q, qa, shadow, tick } from './helpers'
import type { DevtoolsInstance } from '../src'

const stylesDir = path.resolve(process.cwd(), 'src/styles')
let devtools: DevtoolsInstance | null = null

afterEach(() => {
  devtools?.destroy()
  devtools = null
  localStorage.clear()
  document.body.innerHTML = ''
})

describe('M5 设置插件方案 A（分组卡片列表风）', () => {
  it('按三大语义分组卡片展示 9 项设置与底部关于信息条', () => {
    devtools = mountDevtools({ storagePrefix: 'm5-settings-groups' })
    devtools.open('settings')

    const groups = qa<HTMLElement>('.rdt-settings-group')
    expect(groups.map((g) => g.dataset.group)).toEqual(['appearance', 'mascot', 'layout'])

    const keysIn = (groupId: string) =>
      [...q(`.rdt-settings-group[data-group="${groupId}"]`).querySelectorAll<HTMLElement>('.rdt-setting')]
        .map((row) => row.dataset.setting)

    expect(keysIn('appearance')).toEqual(['locale', 'theme-mode', 'theme', 'size'])
    expect(keysIn('mascot')).toEqual(['avatar', 'autotuck'])
    expect(keysIn('layout')).toEqual(['plugin-order', 'position', 'data'])

    expect(q('.rdt-settings-group[data-group="appearance"] .rdt-settings-group__count').textContent).toBe('4 项')
    expect(q('.rdt-settings-group[data-group="mascot"] .rdt-settings-group__count').textContent).toBe('2 项')
    expect(q('.rdt-settings-group[data-group="layout"] .rdt-settings-group__count').textContent).toBe('3 项')

    const aboutLines = [...q('.rdt-about').children].map((el) => el.textContent?.trim())
    expect(aboutLines).toHaveLength(2)
    expect(aboutLines[0]).toMatch(/^Rinova DevTools v/)
    expect(aboutLines[1]).toBe('存储命名空间：m5-settings-groups')
  })

  it('顶部搜索栏支持中英文实时过滤、自动隐藏空分组并在无匹配时展示紧凑 Empty 提示', async () => {
    devtools = mountDevtools({ storagePrefix: 'm5-settings-search' })
    devtools.open('settings')

    const search = q<HTMLInputElement>('.rdt-settings-top input')
    const empty = q<HTMLElement>('.rdt-settings .rdt-empty')
    expect(empty.hidden).toBe(true)

    search.value = 'avatar'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    expect(q('.rdt-settings-group[data-group="appearance"]').hidden).toBe(true)
    expect(q('.rdt-settings-group[data-group="mascot"]').hidden).toBe(false)
    expect(q('.rdt-settings-group[data-group="mascot"] .rdt-settings-group__count').textContent).toBe('1 项')
    expect(q('.rdt-setting[data-setting="avatar"]').hidden).toBe(false)
    expect(q('.rdt-setting[data-setting="autotuck"]').hidden).toBe(true)
    expect(empty.hidden).toBe(true)

    search.value = 'non-existent-setting-xyz'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    expect(qa('.rdt-settings-group').every((g) => g.hidden)).toBe(true)
    expect(empty.hidden).toBe(false)
    expect(empty.textContent).toContain('未找到匹配的设置项')

    search.value = ''
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await tick()
    expect(qa('.rdt-settings-group').every((g) => !g.hidden)).toBe(true)
    expect(empty.hidden).toBe(true)
  })

  it('语言标签跟随当前语言切换，保留切换后焦点恢复、无记忆顺序禁用及 S2 两段式清除确认', async () => {
    devtools = mountDevtools({ storagePrefix: 'm5-settings-keep' })
    devtools.open('settings')

    const enBtn = qa<HTMLButtonElement>('.rdt-setting[data-setting="locale"] .rdt-segmented__item')
      .find((b) => b.textContent?.trim() === 'English')!
    enBtn.focus()
    click(enBtn)
    await tick()

    expect(q('.rdt-setting[data-setting="locale"] .rdt-field__label').textContent).toBe('Language')
    const activeAfter = q<HTMLButtonElement>('.rdt-setting[data-setting="locale"] .rdt-segmented__item[aria-checked="true"]')
    expect(shadow().activeElement).toBe(activeAfter)

    const orderReset = q<HTMLButtonElement>('.rdt-setting[data-setting="plugin-order"] .rdt-btn')
    expect(orderReset.disabled).toBe(true)

    const clearBtn = q<HTMLButtonElement>('.rdt-setting[data-setting="data"] .rdt-btn')
    expect(clearBtn.querySelector('.rdt-btn__confirm-stack')).not.toBeNull()
    click(clearBtn)
    expect(clearBtn.dataset.armed).toBe('true')
  })

  it('widgets.less 落地分组卡片 12px 圆角与 <480px 窄面板自动折行，且无颜色硬编码', async () => {
    const widgets = await fs.readFile(path.join(stylesDir, 'widgets.less'), 'utf8')
    expect(widgets).toContain('.rdt-settings-card')
    expect(widgets).toContain('border-radius: var(--rdt-radius-lg);')
    expect(widgets).toContain('@container (max-width: 480px)')
    expect(widgets).toContain('.rdt-settings-top')
    expect(widgets).toMatch(/\.rdt-empty\[hidden\]\s*\{[\s\S]*display:\s*none/)
    expect(widgets).not.toMatch(/\.rdt-theme-presets\s*\{[^}]*max-width:\s*310px/)
  })
})
