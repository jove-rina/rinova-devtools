import type { LogEntry, LogLevel } from '../types'
import { previewValue } from '../utils/format'

type LogListener = (entry: LogEntry) => void

const METHODS: LogLevel[] = ['log', 'info', 'warn', 'error', 'debug']

function serializeArg(arg: unknown): string {
  try {
    if (typeof arg === 'string') return arg
    if (arg instanceof Error) return `${arg.name}: ${arg.message}`
    if (arg instanceof Element) return `<${arg.tagName.toLowerCase()}>`
  } catch {
    // instanceof / 属性读取在异常代理对象（revoked Proxy 等）上可能抛错，降级为安全预览
  }
  return previewValue(arg, 600)
}

function serialize(args: unknown[]): string {
  return args.map(serializeArg).join(' ')
}

/** console 采集：保留原 console 行为，只做旁路记录 */
export class ConsoleCapture {
  private list: LogEntry[] = []
  private listeners = new Set<LogListener>()
  private changeListeners = new Set<() => void>()
  private originals = new Map<LogLevel, (...args: unknown[]) => void>()
  private started = false
  private seq = 0
  private pendingEntries: LogEntry[] = []
  private notifyQueued = false
  private flushTimer: ReturnType<typeof setTimeout> | undefined

  private onError = (event: ErrorEvent) => {
    try {
      // 通知延后到下一个任务：error 事件可能在 ResizeObserver 派发过程内触发，
      // 同步通知会让订阅者（徽标、日志列表）在派发中同步写布局，再制造新的 loop 报错
      this.append('error', [`${event.message} (${event.filename}:${event.lineno})`], true)
    } catch {
      // 采集失败不能打断宿主
    }
  }
  private onRejection = (event: PromiseRejectionEvent) => {
    try {
      this.append('error', ['Unhandled rejection:', event.reason], true)
    } catch {
      // 采集失败不能打断宿主
    }
  }

  constructor(private maxEntries = 300) {}

  start(): void {
    if (this.started || typeof window === 'undefined') return
    this.started = true
    for (const level of METHODS) {
      const original = console[level]
      this.originals.set(level, original)
      console[level] = (...args: unknown[]) => {
        original.apply(console, args)
        try {
          this.append(level, args)
        } catch {
          // 采集失败不能打断宿主的 console 调用方（例如 Vue 渲染）
        }
      }
    }
    window.addEventListener('error', this.onError)
    window.addEventListener('unhandledrejection', this.onRejection)
  }

  stop(): void {
    if (!this.started) return
    this.started = false
    for (const [level, original] of this.originals) console[level] = original as typeof console.log
    this.originals.clear()
    if (this.flushTimer !== undefined) clearTimeout(this.flushTimer)
    this.flushTimer = undefined
    this.pendingEntries = []
    this.notifyQueued = false
    window.removeEventListener('error', this.onError)
    window.removeEventListener('unhandledrejection', this.onRejection)
  }

  entries(): LogEntry[] {
    return this.list
  }

  subscribe(listener: LogListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  subscribeChange(listener: () => void): () => void {
    this.changeListeners.add(listener)
    return () => this.changeListeners.delete(listener)
  }

  clear(): void {
    this.list = []
    for (const listener of this.changeListeners) listener()
  }

  private append(level: LogLevel, args: unknown[], deferNotify = false): void {
    const text = serialize(args)
    const last = this.list[0]
    if (last && last.level === level && last.args === text && Date.now() - last.at < 1200) {
      last.count += 1
      last.at = Date.now()
      this.notify(undefined, deferNotify)
      return
    }
    const entry: LogEntry = { id: ++this.seq, level, at: Date.now(), args: text, count: 1 }
    this.list.unshift(entry)
    if (this.list.length > this.maxEntries) this.list.length = this.maxEntries
    this.notify(entry, deferNotify)
  }

  /** 通知订阅者；error 事件路径走延迟合并，避免在事件派发中同步写布局 */
  private notify(entry: LogEntry | undefined, defer: boolean): void {
    if (!defer) {
      for (const listener of this.changeListeners) listener()
      if (entry) for (const listener of this.listeners) listener(entry)
      return
    }
    this.notifyQueued = true
    if (entry) this.pendingEntries.push(entry)
    if (this.flushTimer === undefined) {
      this.flushTimer = setTimeout(() => this.flushNotify(), 0)
    }
  }

  private flushNotify(): void {
    this.flushTimer = undefined
    const queued = this.notifyQueued
    const entries = this.pendingEntries
    this.notifyQueued = false
    this.pendingEntries = []
    if (!this.started || !queued) return
    for (const listener of this.changeListeners) listener()
    for (const entry of entries) {
      for (const listener of this.listeners) listener(entry)
    }
  }
}
