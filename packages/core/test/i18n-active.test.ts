import { describe, expect, it } from 'vitest'
import { bindAttr, bindText, notifyLocaleChange, onLocaleChange, setActiveI18n, tr, unbind } from '../src/i18n/active'

describe('当前翻译函数与原地刷新', () => {
  it('无实例时按内置 zh-CN', () => {
    expect(tr('common.cancel')).toBe('取消')
  })

  it('登记的文字与属性在语言切换时原地更新，订阅者收到通知', () => {
    let locale = 'zh-CN'
    const dispose = setActiveI18n((key) => `${locale}:${key}`, () => locale)
    const el = document.createElement('button')
    bindText(el, 'common.close')
    bindAttr(el, 'aria-label', 'common.close')
    let count = 0
    const off = onLocaleChange(() => count++)
    locale = 'en-US'
    notifyLocaleChange()
    expect(el.textContent).toBe('en-US:common.close')
    expect(el.getAttribute('aria-label')).toBe('en-US:common.close')
    expect(count).toBe(1)
    unbind(el, 'aria-label')
    locale = 'fr-FR'
    notifyLocaleChange()
    expect(el.textContent).toBe('fr-FR:common.close')
    expect(el.getAttribute('aria-label')).toBe('en-US:common.close')
    off()
    dispose()
    expect(tr('common.close')).toBe('关闭')
  })

  it('params 传函数时每次刷新重新取值', () => {
    const el = document.createElement('span')
    let n = 1
    bindText(el, 'shell.statusLogs', () => ({ count: n }))
    expect(el.textContent).toBe('1 日志')
    n = 5
    notifyLocaleChange()
    expect(el.textContent).toBe('5 日志')
  })
})
