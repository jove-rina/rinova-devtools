export interface Hotkey {
  key: string
  alt: boolean
  ctrl: boolean
  meta: boolean
  shift: boolean
}

/** 解析 "alt+shift+d" / "ctrl+shift+i" 形式的快捷键 */
export function parseHotkey(input: string): Hotkey | null {
  const parts = input
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) return null
  const hotkey: Hotkey = { key: '', alt: false, ctrl: false, meta: false, shift: false }
  for (const part of parts) {
    if (part === 'alt' || part === 'option') hotkey.alt = true
    else if (part === 'ctrl' || part === 'control') hotkey.ctrl = true
    else if (part === 'meta' || part === 'cmd' || part === 'command') hotkey.meta = true
    else if (part === 'shift') hotkey.shift = true
    else hotkey.key = part
  }
  return hotkey.key ? hotkey : null
}

const MODIFIER_SYMBOLS: Record<string, string> = {
  meta: '⌘',
  cmd: '⌘',
  command: '⌘',
  alt: '⌥',
  option: '⌥',
  shift: '⇧',
  ctrl: '⌃',
  control: '⌃'
}

const MODIFIER_ORDER = ['ctrl', 'meta', 'alt', 'shift'] as const

const SIMPLE_KEY = /^[a-z0-9]$/
const FUNCTION_KEY = /^f([1-9]|1[0-2])$/

/** 配置里允许出现的按键名：单字符、F1–F12、以及少量具名键 */
export function isValidHotkey(input: string | false | null | undefined): input is string {
  if (!input || typeof input !== 'string') return false
  const parsed = parseHotkey(input)
  if (!parsed) return false
  const allowedKey =
    SIMPLE_KEY.test(parsed.key) || FUNCTION_KEY.test(parsed.key) || NAMED_KEYS.test(parsed.key)
  if (!allowedKey) return false
  // 与录制规则一致：只有 F1–F12 允许不带 Ctrl / Meta / Alt
  return parsed.alt || parsed.ctrl || parsed.meta || FUNCTION_KEY.test(parsed.key)
}

/** 把 "alt+shift+d" 渲染成「⌥⇧D」，用于 tooltip 与状态栏 */
export function formatHotkey(input: string | false): string {
  if (!isValidHotkey(input)) return '未设置快捷键'
  return input
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const key = part.toLowerCase()
      if (MODIFIER_SYMBOLS[key]) return MODIFIER_SYMBOLS[key]
      if (key === 'space') return 'Space'
      return part.toUpperCase()
    })
    .join('')
}

const NAMED_KEYS = /^(f([1-9]|1[0-2])|space|home|end|pageup|pagedown|insert|delete|arrowup|arrowdown|arrowleft|arrowright|enter|backspace)$/
const BARE_KEYS = /^f([1-9]|1[0-2])$/

/**
 * 从键盘事件生成持久化用的快捷键字符串；不合法时返回 null。
 * 单字符必须搭配 Ctrl / Meta / Alt；Shift 单独不算修饰键，否则会和正常输入冲突。
 * 只有 F1–F12 允许不带修饰键。
 */
export function hotkeyFromEvent(event: KeyboardEvent): string | null {
  const raw = event.key
  if (!raw) return null
  const lower = raw.toLowerCase()
  if (['shift', 'control', 'alt', 'meta', 'capslock', 'escape', 'tab'].includes(lower)) return null
  const base = lower === ' ' ? 'space' : lower
  const modifiers: string[] = []
  if (event.ctrlKey) modifiers.push('ctrl')
  if (event.metaKey) modifiers.push('meta')
  if (event.altKey) modifiers.push('alt')
  if (event.shiftKey) modifiers.push('shift')
  const strongModifier = event.ctrlKey || event.metaKey || event.altKey
  const isNamed = NAMED_KEYS.test(base)
  const isBareAllowed = BARE_KEYS.test(base)
  if (!strongModifier && !isBareAllowed) return null
  if (base.length > 1 && !isNamed) return null
  return [...MODIFIER_ORDER.filter((modifier) => modifiers.includes(modifier)), base].join('+')
}

export function matchHotkey(event: KeyboardEvent, hotkey: Hotkey): boolean {
  const key = event.key.toLowerCase()
  const normalized = hotkey.key === 'space' ? ' ' : hotkey.key
  return (
    key === normalized &&
    Boolean(event.altKey) === hotkey.alt &&
    Boolean(event.ctrlKey) === hotkey.ctrl &&
    Boolean(event.metaKey) === hotkey.meta &&
    Boolean(event.shiftKey) === hotkey.shift
  )
}

/** 焦点位于输入控件时，避免无修饰键快捷键误触 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}
