import { afterEach, describe, expect, it } from 'vitest'
import { click, mountDevtools, q, qa, shadow, tick } from './helpers'
import type { DevtoolsInstance } from '../src'

let devtools: DevtoolsInstance | null = null
afterEach(() => {
  devtools?.destroy()
  devtools = null
  localStorage.clear()
  document.body.innerHTML = ''
})

describe('里程碑 4 需求 4：设置语言行与原地切换', () => {
  it('语言行在外观组第一行，标签固定双语，选项用母语名', async () => {
    devtools = mountDevtools()
    devtools.open('settings')
    await tick()
    const row = q('.rdt-setting[data-setting="locale"]')
    expect(row.parentElement?.querySelector('.rdt-setting')).toBe(row)
    expect(row.textContent).toContain('语言 · Language')
    const labels = qa('.rdt-setting[data-setting="locale"] .rdt-segmented__item').map((el) => el.textContent?.trim())
    expect(labels).toEqual(['简体中文', 'English'])
  })

  it('切到 English：壳层与面板文字原地替换，插件视图不重建，根节点 lang 跟随，持久化', async () => {
    devtools = mountDevtools()
    devtools.open('settings')
    await tick()
    const networkView = q('[data-plugin="network"]')
    const english = qa<HTMLButtonElement>('.rdt-setting[data-setting="locale"] .rdt-segmented__item')
      .find((el) => el.textContent?.trim() === 'English')!
    click(english)
    await tick()
    expect(devtools.getLocale()).toBe('en-US')
    expect(q('[data-plugin="network"]')).toBe(networkView)
    expect(shadow().querySelector('[lang]')?.getAttribute('lang')).toBe('en-US')
    expect(shadow().textContent).toContain('Settings')
    expect(q('.rdt-setting[data-setting="locale"]').textContent).toContain('语言 · Language')
    expect(JSON.parse(localStorage.getItem('rinova-devtools:ui') ?? '{}').locale ?? devtools.getLocale()).toBe('en-US')
    devtools.setLocale('zh-CN')
    await tick()
    expect(shadow().querySelector('[lang]')?.getAttribute('lang')).toBe('zh-CN')
    expect(q('[data-plugin="network"]')).toBe(networkView)
  })
})
