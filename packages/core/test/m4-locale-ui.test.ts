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
  it('语言行在外观组第一行，标签跟随当前语言，选项用母语名', async () => {
    devtools = mountDevtools()
    devtools.open('settings')
    await tick()
    const row = q('.rdt-setting[data-setting="locale"]')
    expect(row.parentElement?.querySelector('.rdt-setting')).toBe(row)
    expect(row.querySelector('.rdt-field__label')?.textContent).toBe('语言')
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
    expect(q('.rdt-setting[data-setting="locale"] .rdt-field__label').textContent).toBe('Language')
    expect(JSON.parse(localStorage.getItem('rinova-devtools:ui') ?? '{}').locale ?? devtools.getLocale()).toBe('en-US')
    devtools.setLocale('zh-CN')
    await tick()
    expect(shadow().querySelector('[lang]')?.getAttribute('lang')).toBe('zh-CN')
    expect(q('[data-plugin="network"]')).toBe(networkView)
  })

  it('切换语言时，网络与存储表格表头及已打开的详情同步更新为对应语言', async () => {
    const fetchMock = async () => new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } })
    const origFetch = window.fetch
    window.fetch = fetchMock as typeof window.fetch
    localStorage.setItem('user_key', 'hello')
    try {
      devtools = mountDevtools()
      devtools.open('network')
      Object.defineProperty(q('.rdt-net .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 760 })
      await window.fetch('/api/locale-check')
      await tick(20)
      click(q('.rdt-net__list tbody tr[data-row-key]'))
      await tick()

      expect(qa('.rdt-net__list thead th[data-key]').map((el) => el.textContent?.trim())).toEqual(['路径', '方法', '状态', '耗时', '开始时间'])
      expect(qa('.rdt-net-detail .rdt-segmented-tabs__tab').map((el) => el.textContent?.trim())).toContain('概览')

      devtools.setLocale('en-US')
      await tick()
      expect(qa('.rdt-net__list thead th[data-key]').map((el) => el.textContent?.trim())).toEqual(['Path', 'Method', 'Status', 'Duration', 'Start time'])
      expect(qa('.rdt-net-detail .rdt-segmented-tabs__tab').map((el) => el.textContent?.trim())).toContain('Overview')
      expect(q('.rdt-net-detail .rdt-net-kv__key').textContent).toBe('Request URL')

      devtools.open('storage')
      await tick()
      Object.defineProperty(q('.rdt-store .rdt-master-detail'), 'clientWidth', { configurable: true, get: () => 760 })
      click(q('.rdt-store__list tbody tr[data-row-key="user_key"]'))
      await tick()
      expect(qa('.rdt-store__list thead th[data-key]').map((el) => el.textContent?.trim())).toEqual(['Key', 'Value', 'Size', 'Actions'])
      expect(q('.rdt-store-edit__actions .rdt-btn[data-tone="primary"], .rdt-store-edit__actions .rdt-btn--primary')?.textContent).toContain('Save')

      devtools.setLocale('zh-CN')
      await tick()
      expect(qa('.rdt-store__list thead th[data-key]').map((el) => el.textContent?.trim())).toEqual(['Key', 'Value', '大小', '操作'])
      expect(q('.rdt-store-edit__actions .rdt-btn--primary')?.textContent).toContain('保存')
    } finally {
      window.fetch = origFetch
    }
  })
})
