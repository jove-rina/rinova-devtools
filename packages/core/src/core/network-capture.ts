import type { NetworkCaptureOptions, NetworkEntry, ReplayOverrides } from '../types'
import { id, normalizeHeaders, requestUrl } from '../utils/format'

type EntryListener = (entry: NetworkEntry) => void

const TEXTUAL =
  /json|text|xml|javascript|graphql|x-www-form-urlencoded|html|plain/i

function headerValue(headers: Record<string, string>, name: string): string {
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name)
  return key ? headers[key] : ''
}

function appendHeader(headers: Record<string, string>, name: string, value: string): void {
  const key = name.toLowerCase()
  const normalized = value.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, '')
  headers[key] = Object.hasOwn(headers, key) ? `${headers[key]}, ${normalized}` : normalized
}

function withBodyContentType(headers: Record<string, string>, body: unknown): Record<string, string> {
  if (!Object.hasOwn(headers, 'content-type')) {
    if (typeof body === 'string') headers['content-type'] = 'text/plain;charset=UTF-8'
    else if (body instanceof URLSearchParams) {
      headers['content-type'] = 'application/x-www-form-urlencoded;charset=UTF-8'
    } else if (body instanceof Blob && body.type) headers['content-type'] = body.type
  }
  return headers
}

function bodyToString(body: BodyInit | null | undefined): string | undefined {
  if (body === undefined || body === null) return undefined
  if (typeof body === 'string') return body
  if (body instanceof URLSearchParams) return body.toString()
  if (body instanceof FormData) {
    const parts: string[] = []
    body.forEach((value, key) => {
      if (typeof value === 'string') {
        parts.push(`${key}=${value}`)
      } else if (typeof File !== 'undefined' && value instanceof File) {
        const mime = value.type ? `, ${value.type}` : ''
        parts.push(`${key}=[File ${value.name} (${value.size} bytes${mime})]`)
      } else {
        parts.push(`${key}=[Blob ${value.size} bytes]`)
      }
    })
    return parts.join('&')
  }
  if (body instanceof Blob) return `[Blob ${body.size} bytes]`
  if (body instanceof ArrayBuffer) return `[ArrayBuffer ${body.byteLength} bytes]`
  return '[binary body]'
}

async function readLimited(response: Response, max = 200_000): Promise<string | undefined> {
  const type = response.headers.get('content-type') ?? ''
  if (!TEXTUAL.test(type)) return undefined
  try {
    const text = await Promise.race([
      response.text(),
      new Promise<string>((resolve) => setTimeout(() => resolve(''), 4000))
    ])
    return text.length > max ? `${text.slice(0, max)}\n… [truncated ${text.length - max} chars]` : text
  } catch {
    return undefined
  }
}

/**
 * 网络采集器：直接补丁 window.fetch / XMLHttpRequest。
 * 只在 mount 时启动一次，面板打开/关闭不影响采集。
 */
export class NetworkCapture {
  private list: NetworkEntry[] = []
  private listeners = new Set<EntryListener>()
  private changeListeners = new Set<() => void>()
  private maxEntries: number
  private captureResponseBody: boolean
  private ignore: string[]
  private started = false
  private originalFetch?: typeof window.fetch
  private originalXhrOpen?: XMLHttpRequest['open']
  private originalXhrSend?: XMLHttpRequest['send']
  private originalXhrSetRequestHeader?: XMLHttpRequest['setRequestHeader']
  private originalWebSocket?: typeof WebSocket
  private resourceObserver?: PerformanceObserver
  private enabled = true
  private changeScheduled = false

  constructor(options: NetworkCaptureOptions = {}) {
    this.maxEntries = options.maxEntries ?? 200
    this.captureResponseBody = options.responseBody ?? true
    this.ignore = options.ignore ?? []
  }

  start(): void {
    if (this.started || typeof window === 'undefined') return
    this.started = true
    this.patchFetch()
    this.patchXhr()
    this.patchWebSocket()
    this.observeImages()
  }

  stop(): void {
    if (!this.started) return
    this.started = false
    if (this.originalFetch) window.fetch = this.originalFetch
    if (this.originalWebSocket) window.WebSocket = this.originalWebSocket
    this.resourceObserver?.disconnect()
    this.resourceObserver = undefined
    if (this.originalXhrOpen) XMLHttpRequest.prototype.open = this.originalXhrOpen
    if (this.originalXhrSend) XMLHttpRequest.prototype.send = this.originalXhrSend
    if (this.originalXhrSetRequestHeader) {
      XMLHttpRequest.prototype.setRequestHeader = this.originalXhrSetRequestHeader
    }
  }

  capturing(): boolean {
    return this.enabled
  }

  setCapturing(value: boolean): void {
    this.enabled = value
    this.notifyChange()
  }

  entries(): NetworkEntry[] {
    return this.list
  }

  clear(): void {
    this.list = []
    this.notifyChange()
  }

  subscribe(listener: EntryListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  subscribeChange(listener: () => void): () => void {
    this.changeListeners.add(listener)
    return () => this.changeListeners.delete(listener)
  }

  private shouldIgnore(url: string): boolean {
    return this.ignore.some((part) => part && url.includes(part))
  }

  /** replay 在调用 fetch 的同步阶段挂上，本次请求入列时交回条目（避免把并发请求误当重放结果） */
  private replayHook: ((entry: NetworkEntry) => void) | null = null

  private push(entry: NetworkEntry): void {
    const hook = this.replayHook
    this.replayHook = null
    hook?.(entry)
    this.list.unshift(entry)
    if (this.list.length > this.maxEntries) this.list.length = this.maxEntries
    this.scheduleChange()
  }

  private update(entry: NetworkEntry): void {
    this.scheduleChange()
    for (const listener of [...this.listeners]) listener(entry)
  }

  /**
   * 同一 tick 内的多次 push/update 合并成一次通知：
   * 1000 条记录批量到达时，面板只重建一次可视窗口。
   */
  private scheduleChange(): void {
    if (this.changeScheduled) return
    this.changeScheduled = true
    queueMicrotask(() => {
      this.changeScheduled = false
      this.notifyChange()
    })
  }

  private notifyChange(): void {
    for (const listener of [...this.changeListeners]) listener()
  }

  private patchFetch(): void {
    const original = window.fetch
    if (!original) return
    this.originalFetch = original
    const self = this
    window.fetch = async function patchedFetch(input: RequestInfo | URL, init?: RequestInit) {
      if (!self.enabled) return original.call(window, input, init)
      const url = requestUrl(input)
      if (self.shouldIgnore(url)) return original.call(window, input, init)

      const request = input instanceof Request ? input : undefined
      const method = (init?.method ?? request?.method ?? 'GET').toUpperCase()
      const entry: NetworkEntry = {
        id: id('net'),
        kind: 'fetch',
        method,
        url,
        status: 0,
        statusText: '',
        ok: false,
        pending: true,
        startAt: Date.now(),
        duration: 0,
        requestHeaders: withBodyContentType(normalizeHeaders(init?.headers ?? request?.headers), init?.body),
        requestBody: bodyToString(init?.body),
        responseHeaders: {},
        responseSize: 0
      }

      if (init?.body == null && request?.body && !request.bodyUsed && method !== 'GET' && method !== 'HEAD') {
        // 不阻塞真实请求：克隆体异步读取，读到后补写
        try {
          void request.clone().text().then((text) => {
            entry.requestBody = text
            self.update(entry)
          }).catch(() => {})
        } catch {
          // A locked or otherwise unclonable body must not affect the real request.
        }
      }

      self.push(entry)
      const started = performance.now()
      const pending = original.call(window, input, init)

      try {
        const response = await pending
        entry.status = response.status
        entry.statusText = response.statusText
        // 与 XHR 同口径：2xx / 3xx 为成功（交互设计 6.4「非 2xx/3xx 才算失败」），不用只认 2xx 的 response.ok
        entry.ok = response.status >= 200 && response.status < 400
        entry.pending = false
        entry.duration = performance.now() - started

        const headers: Record<string, string> = Object.create(null)
        response.headers.forEach((value, key) => {
          headers[key] = value
        })
        entry.responseHeaders = { ...headers }
        const length = Number(headerValue(headers, 'content-length'))
        entry.responseSize = Number.isFinite(length) && length > 0 ? length : 0
        self.update(entry)

        if (self.captureResponseBody) {
          let cloned: Response | undefined
          try {
            cloned = response.clone()
          } catch {
            cloned = undefined
          }
          if (cloned) {
            void readLimited(cloned).then((body) => {
              if (body !== undefined) {
                entry.responseBody = body
                if (!entry.responseSize) entry.responseSize = new Blob([body]).size
                self.update(entry)
              }
            })
          }
        }
        return response
      } catch (error) {
        entry.pending = false
        entry.error = error instanceof Error ? error.message : String(error)
        entry.duration = performance.now() - started
        self.update(entry)
        throw error
      }
    }
  }

  private patchXhr(): void {
    if (typeof XMLHttpRequest === 'undefined') return
    const self = this
    const originalOpen = XMLHttpRequest.prototype.open
    const originalSend = XMLHttpRequest.prototype.send
    const originalSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader
    const requests = new WeakMap<XMLHttpRequest, { method: string; url: string; headers: Record<string, string> }>()
    this.originalXhrOpen = originalOpen
    this.originalXhrSend = originalSend
    this.originalXhrSetRequestHeader = originalSetRequestHeader

    XMLHttpRequest.prototype.open = function patchedOpen(
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      const previous = requests.get(this)
      requests.set(this, {
        method: String(method).toUpperCase(),
        url: String(url),
        headers: Object.create(null)
      })
      try {
        // @ts-expect-error 透传原生重载
        return originalOpen.call(this, method, url, ...rest)
      } catch (error) {
        if (previous) requests.set(this, previous)
        else requests.delete(this)
        throw error
      }
    }

    XMLHttpRequest.prototype.setRequestHeader = function patchedSetRequestHeader(name, value) {
      originalSetRequestHeader.call(this, name, value)
      const request = requests.get(this)
      if (request) appendHeader(request.headers, String(name), String(value))
    }

    XMLHttpRequest.prototype.send = function patchedSend(body?: Document | XMLHttpRequestBodyInit | null) {
      const meta = requests.get(this)
      if (!self.enabled || !meta || self.shouldIgnore(meta.url)) {
        return originalSend.call(this, body ?? null)
      }

      const requestBody = meta.method === 'GET' || meta.method === 'HEAD' ? null : body
      const entry: NetworkEntry = {
        id: id('net'),
        kind: 'xhr',
        method: meta.method,
        url: meta.url,
        status: 0,
        statusText: '',
        ok: false,
        pending: true,
        startAt: Date.now(),
        duration: 0,
        requestHeaders: withBodyContentType({ ...meta.headers }, requestBody),
        requestBody: bodyToString(requestBody as BodyInit | null | undefined),
        responseHeaders: {},
        responseSize: 0
      }
      self.push(entry)
      const started = performance.now()

      const finish = () => {
        try {
          entry.pending = false
          entry.duration = performance.now() - started
          entry.status = this.status
          entry.statusText = this.statusText
          entry.ok = this.status >= 200 && this.status < 400
          if (this.status === 0) entry.error = 'Network error'
          try {
            const raw = this.getAllResponseHeaders()
            const headers: Record<string, string> = Object.create(null)
            raw
              .trim()
              .split(/[\r\n]+/)
              .filter(Boolean)
              .forEach((line) => {
                const index = line.indexOf(':')
                if (index > 0) appendHeader(headers, line.slice(0, index).trim(), line.slice(index + 1))
              })
            entry.responseHeaders = { ...headers }
          } catch {
            // ignore
          }
          try {
            if (self.captureResponseBody && (this.responseType === '' || this.responseType === 'text')) {
              const text = this.responseText
              entry.responseBody = text.length > 200_000 ? `${text.slice(0, 200_000)}\n… [truncated]` : text
              entry.responseSize = new Blob([text]).size
            } else if (this.responseType === 'json') {
              const text = JSON.stringify(this.response)
              entry.responseBody = text
              entry.responseSize = new Blob([text]).size
            }
          } catch {
            // ignore
          }
          self.update(entry)
        } catch {
          // 采集失败不能打断 axios 的 onloadend
        }
      }

      this.addEventListener('loadend', finish, { once: true })
      try {
        return originalSend.call(this, body ?? null)
      } catch (error) {
        this.removeEventListener('loadend', finish)
        throw error
      }
    }
  }

  private patchWebSocket(): void {
    if (typeof WebSocket === 'undefined') return
    const self = this
    const Original = WebSocket
    this.originalWebSocket = Original
    window.WebSocket = new Proxy(Original, {
      construct(target, args: [string | URL, (string | string[])?], newTarget) {
        const socket = Reflect.construct(target, args, newTarget) as WebSocket
        const url = String(args[0])
        if (!self.enabled || self.shouldIgnore(url)) return socket
        const started = performance.now()
        const entry: NetworkEntry = {
          id: id('net'),
          kind: 'socket',
          method: 'WS',
          url,
          status: 0,
          statusText: '',
          ok: false,
          pending: true,
          startAt: Date.now(),
          duration: 0,
          requestHeaders: {},
          responseHeaders: {},
          responseSize: 0
        }
        self.push(entry)
        const settle = (patch: () => void) => {
          if (!entry.pending) return
          entry.pending = false
          entry.duration = performance.now() - started
          patch()
          self.update(entry)
        }
        socket.addEventListener('open', () => settle(() => {
          entry.status = 101
          entry.statusText = 'Switching Protocols'
          entry.ok = true
        }), { once: true })
        socket.addEventListener('error', () => settle(() => {
          entry.error = 'WebSocket error'
        }), { once: true })
        socket.addEventListener('close', (event) => settle(() => {
          entry.error = event.reason || `WebSocket closed (${event.code})`
        }), { once: true })
        return socket
      }
    })
  }

  private observeImages(): void {
    if (typeof PerformanceObserver === 'undefined') return
    try {
      const observer = new PerformanceObserver((list) => {
        if (!this.enabled) return
        for (const item of list.getEntries() as PerformanceResourceTiming[]) {
          if (item.initiatorType !== 'img' || this.shouldIgnore(item.name)) continue
          const status = (item as PerformanceResourceTiming & { responseStatus?: number }).responseStatus ?? 0
          const failed = status >= 400
          this.push({
            id: id('net'),
            kind: 'img',
            method: 'GET',
            url: item.name,
            status,
            statusText: '',
            ok: !failed,
            pending: false,
            startAt: Date.now() - (performance.now() - item.startTime),
            duration: item.duration,
            requestHeaders: {},
            responseHeaders: {},
            responseSize: item.transferSize || item.encodedBodySize || 0
          })
        }
      })
      observer.observe({ type: 'resource' })
      this.resourceObserver = observer
    } catch {
      // 不支持 resource 观察的环境直接跳过 IMG 采集
    }
  }

  async replay(entryId: string, overrides: ReplayOverrides = {}): Promise<NetworkEntry | undefined> {
    const source = this.list.find((entry) => entry.id === entryId)
    if (!source) return undefined
    const method = (overrides.method ?? source.method).toUpperCase()
    // 只返回本次重放产生的条目：采集暂停或被忽略时没有条目，如实返回 undefined
    let replayed: NetworkEntry | undefined
    this.replayHook = (entry) => {
      replayed = entry
    }
    let request: Promise<Response> | undefined
    try {
      request = window.fetch(overrides.url ?? source.url, {
        method,
        headers: overrides.headers ?? source.requestHeaders,
        body: ['GET', 'HEAD'].includes(method) ? undefined : (overrides.body ?? source.requestBody),
        credentials: 'same-origin'
      })
    } catch {
      // 同步抛错：交给下面按是否入列判断
    } finally {
      this.replayHook = null
    }
    try {
      await request
    } catch {
      // 重放失败也会作为一条错误记录出现在列表里
    }
    return replayed
  }
}
