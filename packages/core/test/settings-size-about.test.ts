import { describe, expect, it } from 'vitest'
import { mountDevtools, q, qa } from './helpers'

describe('设置：视图大小文案与出厂默认（交互设计 6.6）', () => {
  it('出厂默认视图大小为「大」（lg），面板按 lg 尺寸打开', () => {
    mountDevtools({ storagePrefix: 'size-default-lg' })
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(q('.rdt-root').getAttribute('style')).toContain('--rdt-w: 640px')
    expect(q('.rdt-root').getAttribute('style')).toContain('--rdt-h: 560px')
  })

  it('视图大小三项文案为「小 / 中 / 大」，选中出厂默认「大」，设置里不再出现「默认」档名', () => {
    const devtools = mountDevtools({ storagePrefix: 'size-labels' })
    devtools.open('settings')
    const row = q('.rdt-setting[data-setting="size"]')
    const items = [...row.querySelectorAll<HTMLButtonElement>('.rdt-segmented__item')]
    expect(items.map((item) => item.textContent?.trim())).toEqual(['小', '中', '大'])
    expect(items.find((item) => item.getAttribute('aria-checked') === 'true')?.textContent?.trim()).toBe('大')
    expect(row.querySelector('.rdt-segmented')?.getAttribute('aria-label')).toBe('视图大小')
    expect(row.textContent).toContain('小 12px · 中 14px · 大 16px')
    expect(row.textContent).not.toContain('默认')
    expect(qa('.rdt-segmented__item').some((item) => item.textContent?.trim() === '默认')).toBe(false)
  })

  it('已在本地选过档位的用户保持原选择，不因默认值改变而迁移', () => {
    localStorage.setItem('size-keep:ui', JSON.stringify({ theme: 'dark', size: 'md', activePlugin: '' }))
    const devtools = mountDevtools({ storagePrefix: 'size-keep' })
    expect(q('.rdt-panel').dataset.size).toBe('md')
    devtools.open('settings')
    const checked = q('.rdt-setting[data-setting="size"] .rdt-segmented__item[aria-checked="true"]')
    expect(checked.textContent?.trim()).toBe('中')
  })

  it('设置底部「关于」只保留两行：Rinova DevTools 与版本，以及存储命名空间', () => {
    const devtools = mountDevtools({ storagePrefix: 'size-about' })
    devtools.open('settings')
    const lines = [...q('.rdt-about').children].map((line) => line.textContent?.trim())
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/^Rinova DevTools v\S+$/)
    expect(lines[1]).toBe('存储命名空间：size-about')
    expect(q('.rdt-about').textContent).not.toContain('框架无关内核')
  })
})
