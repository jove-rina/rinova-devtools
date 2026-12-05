import { enUS } from './en-US'
import { zhCN, type BuiltinMessageKey } from './zh-CN'

export type { BuiltinMessageKey }

/** 一种语言的声明：`code` 按完整标签精确匹配（`en` 与 `en-US` 是两种语言），`label` 为语言列表里的显示名 */
export interface DevtoolsLocaleDefinition {
  code: string
  label: string
}

/** 某种语言的文案表：扁平点分键 → 纯文本；空字符串与非字符串视为未提供 */
export type DevtoolsMessages = Record<string, string>

export type MessageParams = Record<string, string | number | boolean | null | undefined>

export const DEFAULT_LOCALE = 'zh-CN'
export const DEFAULT_FALLBACK_LOCALE = 'en-US'

export const BUILTIN_LOCALES: readonly DevtoolsLocaleDefinition[] = Object.freeze([
  Object.freeze({ code: 'zh-CN', label: '简体中文' }),
  Object.freeze({ code: 'en-US', label: 'English' })
])

const BUILTIN_MESSAGES: ReadonlyMap<string, Readonly<Partial<Record<string, string>>>> = new Map([
  ['zh-CN', zhCN as Partial<Record<string, string>>],
  ['en-US', enUS as Partial<Record<string, string>>]
])

const hasOwn = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key)

function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

export function isLocaleCode(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && value === value.trim()
}

/** `{name}` 具名替换；缺参或参数为 null / undefined 时保留占位符原文 */
export function formatMessage(text: string, params?: MessageParams): string {
  if (!params) return text
  return text.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    if (!hasOwn(params, name)) return match
    const value = params[name]
    return value === null || value === undefined ? match : String(value)
  })
}

/**
 * 字典与查找链（架构设计「国际化（I18N）架构方案」第 3 节）：
 * 消费端覆盖 · 当前语言 → 内置 · 当前语言 → 消费端覆盖 · 回退语言 → 内置 · 回退语言 → 键名本身。
 * 覆盖表用 Map 存，键名为 `constructor`、`__proto__` 等也不会命中原型链。
 */
export class I18nRegistry {
  private readonly locales = new Map<string, DevtoolsLocaleDefinition>()
  private readonly overrides = new Map<string, Map<string, string>>()

  constructor(readonly fallbackLocale: string = DEFAULT_FALLBACK_LOCALE) {
    for (const def of BUILTIN_LOCALES) this.locales.set(def.code, { ...def })
  }

  has(code: string): boolean {
    return this.locales.has(code)
  }

  list(): DevtoolsLocaleDefinition[] {
    return [...this.locales.values()].map((def) => ({ ...def }))
  }

  /** 新增语言或改显示名；`messages` 同 registerMessages。返回 false 表示声明不合法被忽略 */
  registerLocale(def: DevtoolsLocaleDefinition, messages?: DevtoolsMessages): boolean {
    if (!def || !isLocaleCode(def.code) || !isText(def.label)) return false
    this.locales.set(def.code, { code: def.code, label: def.label })
    if (messages) this.registerMessages(def.code, messages)
    return true
  }

  /** 为某种语言覆盖或新增键，后注册者生效；空字符串与非字符串视为未提供，不改动已有值 */
  registerMessages(code: string, messages: DevtoolsMessages): void {
    if (!isLocaleCode(code) || !messages || typeof messages !== 'object') return
    let table = this.overrides.get(code)
    if (!table) {
      table = new Map()
      this.overrides.set(code, table)
    }
    for (const key of Object.keys(messages)) {
      const value = (messages as Record<string, unknown>)[key]
      if (isText(value)) table.set(key, value)
    }
  }

  /** 按查找链取 `locale` 下的原文；全部未命中返回 undefined */
  lookup(key: string, locale: string): string | undefined {
    const chain = locale === this.fallbackLocale ? [locale] : [locale, this.fallbackLocale]
    for (const code of chain) {
      const own = this.overrides.get(code)?.get(key)
      if (isText(own)) return own
      const builtin = BUILTIN_MESSAGES.get(code)
      if (builtin && hasOwn(builtin, key) && isText(builtin[key])) return builtin[key]
    }
    return undefined
  }

  translate(key: string, locale: string, params?: MessageParams): string {
    return formatMessage(this.lookup(key, locale) ?? key, params)
  }
}
