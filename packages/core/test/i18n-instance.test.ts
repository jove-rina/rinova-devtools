import { afterEach, describe, expect, it } from 'vitest'
import { createDevtools } from '../src'

const PREFIX = 'rdt-i18n-test'
const readUi = () => JSON.parse(localStorage.getItem(`${PREFIX}:ui`) ?? '{}') as { locale?: string }

afterEach(() => localStorage.clear())

describe('实例语言 API（里程碑 4 需求 4）', () => {
  it('出厂 zh-CN，回退 en-US；options 可改默认语言', () => {
    expect(createDevtools({ storagePrefix: PREFIX, builtinPlugins: false }).getLocale()).toBe('zh-CN')
    expect(createDevtools({ storagePrefix: PREFIX, builtinPlugins: false, locale: 'en-US' }).getLocale()).toBe('en-US')
  })

  it('setLocale 写入 ui.locale 并派发 ui:locale；未注册的语言被忽略', () => {
    const dt = createDevtools({ storagePrefix: PREFIX, builtinPlugins: false })
    const seen: string[] = []
    dt.on<{ locale: string }>('ui:locale', ({ locale }) => seen.push(locale))
    dt.setLocale('en-US')
    expect(dt.getLocale()).toBe('en-US')
    expect(readUi().locale).toBe('en-US')
    dt.setLocale('xx-YY')
    expect(dt.getLocale()).toBe('en-US')
    expect(seen).toEqual(['en-US'])
  })

  it('本地记忆优先于 options.locale', () => {
    localStorage.setItem(`${PREFIX}:ui`, JSON.stringify({ locale: 'en-US' }))
    expect(createDevtools({ storagePrefix: PREFIX, builtinPlugins: false, locale: 'zh-CN' }).getLocale()).toBe('en-US')
  })

  it('已保存但未注册的语言先按默认语言显示、不覆盖记忆，注册后生效', () => {
    localStorage.setItem(`${PREFIX}:ui`, JSON.stringify({ locale: 'fr-FR' }))
    const dt = createDevtools({ storagePrefix: PREFIX, builtinPlugins: false })
    expect(dt.getLocale()).toBe('zh-CN')
    expect(readUi().locale).toBe('fr-FR')
    dt.registerLocale({ code: 'fr-FR', label: 'Français' }, { 'common.cancel': 'Annuler' })
    expect(dt.getLocale()).toBe('fr-FR')
    expect(dt.t('common.cancel')).toBe('Annuler')
    expect(dt.listLocales().map((l) => l.code)).toEqual(['zh-CN', 'en-US', 'fr-FR'])
  })

  it('options.locales / messages 与运行时 registerMessages：覆盖、新增键、回退', () => {
    const dt = createDevtools({
      storagePrefix: PREFIX,
      builtinPlugins: false,
      locale: 'fr-FR',
      locales: [{ code: 'fr-FR', label: 'Français' }],
      messages: { 'fr-FR': { 'common.cancel': 'Annuler', 'app.hello': 'Bonjour {name}' }, 'en-US': { 'common.close': 'Close' } }
    })
    expect(dt.getLocale()).toBe('fr-FR')
    expect(dt.t('common.cancel')).toBe('Annuler')
    expect(dt.t('app.hello', { name: 'Jove' })).toBe('Bonjour Jove')
    expect(dt.t('common.close')).toBe('Close')
    dt.registerMessages('fr-FR', { 'common.cancel': 'Fermer', 'common.close': '' })
    expect(dt.t('common.cancel')).toBe('Fermer')
    expect(dt.t('common.close')).toBe('Close')
  })
})
