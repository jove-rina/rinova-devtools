import { describe, expect, it } from 'vitest'
import { I18nRegistry, formatMessage } from '../src/i18n'
import { enUS } from '../src/i18n/en-US'
import { zhCN } from '../src/i18n/zh-CN'

describe('I18N 字典与查找链（里程碑 4 需求 4）', () => {
  it('内置 zh-CN 与 en-US 两种语言，显示名固定', () => {
    expect(new I18nRegistry().list()).toEqual([
      { code: 'zh-CN', label: '简体中文' },
      { code: 'en-US', label: 'English' }
    ])
  })

  it('zh-CN 每个键都有非空文案', () => {
    for (const [key, value] of Object.entries(zhCN)) {
      expect(typeof value === 'string' && (value as string).length > 0, key).toBe(true)
    }
  })

  it('查找顺序：覆盖·当前 → 内置·当前 → 覆盖·回退 → 内置·回退 → 键名', () => {
    const reg = new I18nRegistry('en-US')
    expect(reg.translate('common.cancel', 'zh-CN')).toBe('取消')
    reg.registerMessages('zh-CN', { 'common.cancel': '算了' })
    expect(reg.translate('common.cancel', 'zh-CN')).toBe('算了')
    reg.registerLocale({ code: 'fr-FR', label: 'Français' })
    reg.registerMessages('en-US', { 'common.cancel': 'Cancel', 'only.en': 'Only en' })
    expect(reg.translate('common.cancel', 'fr-FR')).toBe('Cancel')
    expect(reg.translate('only.en', 'fr-FR')).toBe('Only en')
    expect(reg.translate('missing.key', 'fr-FR')).toBe('missing.key')
  })

  it('空字符串与非字符串视为未提供，继续回退到 en-US', () => {
    const reg = new I18nRegistry('en-US')
    reg.registerLocale({ code: 'fr-FR', label: 'Français' })
    reg.registerMessages('en-US', { 'common.cancel': 'Cancel' })
    reg.registerMessages('fr-FR', { 'common.cancel': '', 'common.confirm': 1 as unknown as string })
    expect(reg.translate('common.cancel', 'fr-FR')).toBe('Cancel')
    reg.registerMessages('zh-CN', { 'common.cancel': '' })
    expect(reg.translate('common.cancel', 'zh-CN')).toBe('取消')
  })

  it('同一键后注册者生效，空串不清掉已有覆盖', () => {
    const reg = new I18nRegistry()
    reg.registerMessages('zh-CN', { 'common.close': '关掉' })
    reg.registerMessages('zh-CN', { 'common.close': '收起来' })
    reg.registerMessages('zh-CN', { 'common.close': '' })
    expect(reg.translate('common.close', 'zh-CN')).toBe('收起来')
  })

  it('语言代码精确匹配：en 与 en-US 是两种语言', () => {
    const reg = new I18nRegistry('en-US')
    reg.registerMessages('en-US', { 'demo.key': 'US' })
    reg.registerLocale({ code: 'en', label: 'English (generic)' }, { 'demo.key': 'generic' })
    expect(reg.translate('demo.key', 'en')).toBe('generic')
    expect(reg.translate('demo.key', 'en-US')).toBe('US')
    expect(reg.has('en')).toBe(true)
    expect(reg.has('en-GB')).toBe(false)
  })

  it('新增语言必须有显示名，非法声明被忽略', () => {
    const reg = new I18nRegistry()
    expect(reg.registerLocale({ code: 'de-DE', label: '' })).toBe(false)
    expect(reg.registerLocale({ code: ' ', label: 'x' })).toBe(false)
    expect(reg.has('de-DE')).toBe(false)
  })

  it('原型链上的名字不会被当成文案', () => {
    const reg = new I18nRegistry()
    for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      expect(reg.translate(key, 'zh-CN')).toBe(key)
    }
  })

  it('{name} 具名占位符：缺参保留原文，值按纯文本输出', () => {
    expect(formatMessage('打开「{title}」', { title: '<b>网络</b>' })).toBe('打开「<b>网络</b>」')
    expect(formatMessage('{count} 请求 · {missing}', { count: 3 })).toBe('3 请求 · {missing}')
    expect(formatMessage('{a}{a}', { a: 0 })).toBe('00')
    const reg = new I18nRegistry()
    expect(reg.translate('shell.statusRequests', 'zh-CN', { count: 12 })).toBe('12 请求')
  })

  it('内置两种语言键集合一致、每个值非空、占位符同名', () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
    expect(Object.keys(enUS).sort()).toEqual(Object.keys(zhCN).sort())
    for (const key of Object.keys(zhCN) as Array<keyof typeof zhCN>) {
      expect(enUS[key].length > 0, key).toBe(true)
      expect(ph(enUS[key]), key).toBe(ph(zhCN[key]))
    }
  })
})
