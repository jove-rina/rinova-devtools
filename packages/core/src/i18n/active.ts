import { I18nRegistry, type MessageParams } from './index'

/**
 * 当前生效的翻译函数（里程碑 4 需求 4）。内置组件（Dialog、Select、DatePicker 等）可在实例外单独使用，
 * 不能依赖 PluginContext，故从这里取文案：createDevtools 创建实例时登记自己的查找链，
 * 未创建实例时按内置 zh-CN → en-US 查找。页面上有多个实例时以最近登记者为准。
 */
type Translate = (key: string, params?: MessageParams) => string

const fallbackRegistry = new I18nRegistry()
let active: { translate: Translate; locale: () => string } | null = null
const listeners = new Set<() => void>()

interface Binding {
  ref: WeakRef<Element>
  attr: string | null
  key: string
  params?: MessageParams | (() => MessageParams)
}
const bindings = new Set<Binding>()

export function tr(key: string, params?: MessageParams): string {
  return active ? active.translate(key, params) : fallbackRegistry.translate(key, 'zh-CN', params)
}

export function activeLocale(): string {
  return active ? active.locale() : 'zh-CN'
}

/** createDevtools 调用；返回注销函数（销毁实例时调用） */
export function setActiveI18n(translate: Translate, locale: () => string): () => void {
  const entry = { translate, locale }
  active = entry
  notifyLocaleChange()
  return () => {
    if (active === entry) {
      active = null
      notifyLocaleChange()
    }
  }
}

/** 订阅语言变化，返回取消函数 */
export function onLocaleChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function paint(binding: Binding, el: Element): void {
  const params = typeof binding.params === 'function' ? binding.params() : binding.params
  const text = tr(binding.key, params)
  if (binding.attr === null) el.textContent = text
  else el.setAttribute(binding.attr, text)
}

/** 原地刷新已登记的文字节点与属性，再通知订阅者（不重建插件、不关面板） */
export function notifyLocaleChange(): void {
  for (const binding of bindings) {
    const el = binding.ref.deref()
    if (!el) bindings.delete(binding)
    else paint(binding, el)
  }
  for (const fn of [...listeners]) fn()
}

function bind(el: Element, attr: string | null, key: string, params?: Binding['params']): void {
  for (const binding of bindings) {
    if (binding.attr === attr && binding.ref.deref() === el) bindings.delete(binding)
  }
  const binding: Binding = { ref: new WeakRef(el), attr, key, params }
  bindings.add(binding)
  paint(binding, el)
}

/** 写入文字并登记：语言切换时按同一键与参数重写。params 传函数时每次刷新重新取值 */
export function bindText<T extends Element>(el: T, key: string, params?: Binding['params']): T {
  bind(el, null, key, params)
  return el
}

/** 写入属性（title、aria-label、placeholder 等）并登记 */
export function bindAttr<T extends Element>(el: T, attr: string, key: string, params?: Binding['params']): T {
  bind(el, attr, key, params)
  return el
}

/** 解除某元素的全部登记（元素改由业务文案接管时调用） */
export function unbind(el: Element, attr?: string | null): void {
  for (const binding of bindings) {
    if (binding.ref.deref() === el && (attr === undefined || binding.attr === attr)) bindings.delete(binding)
  }
}
