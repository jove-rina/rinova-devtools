/** 纯函数工具：不依赖 DOM，可单独测试 */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  return `${value >= 100 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  if (ms < 1) return '<1 ms'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function formatClock(at: number): string {
  const date = new Date(at)
  const pad = (n: number, len = 2) => String(n).padStart(len, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

/** 列表「开始时间」列：`MM-DD HH:mm:ss`，便于跨天排查 */
export function formatDateTime(at: number): string {
  const date = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** 详情「时间」字段：完整日期与时间 `YYYY-MM-DD HH:mm:ss` */
export function formatTimestamp(at: number): string {
  const date = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text
}

/** 对象的可读类型名：优先 constructor.name，退到 [object X] 标签；读取全程不抛错 */
function typeName(value: object): string {
  try {
    const name = (value as { constructor?: { name?: unknown } }).constructor?.name
    if (typeof name === 'string' && name) return name
  } catch {
    // Proxy 等对象的 constructor 读取本身可能抛错
  }
  try {
    const match = /^\[object (.+)\]$/.exec(Object.prototype.toString.call(value))
    if (match) return match[1]
  } catch {
    // revoked Proxy 等连 toString 标签都取不到
  }
  return 'Object'
}

/**
 * JSON.stringify 抛错时的兜底：逐属性安全读取，永不抛错。
 * 保证异常 getter、抛错的 toJSON、revoked Proxy 等也能输出结构化信息，
 * 不再整体退化为 [object Object]，也不会让采集方拿到异常。
 */
function fallbackPreview(value: unknown, maxLength: number): string {
  const seen = new WeakSet<object>()
  const read = (obj: object, key: string | number, depth: number): string => {
    try {
      return render((obj as Record<string | number, unknown>)[key], depth)
    } catch {
      return '[Getter error]'
    }
  }
  const render = (val: unknown, depth: number): string => {
    switch (typeof val) {
      case 'string':
        return truncate(JSON.stringify(val), 120)
      case 'number':
      case 'boolean':
        return String(val)
      case 'bigint':
        return `${val}n`
      case 'undefined':
        return 'undefined'
      case 'symbol':
        try {
          return String(val)
        } catch {
          return '[Symbol]'
        }
      case 'function': {
        let name = ''
        try {
          name = (val as { name?: string }).name ?? ''
        } catch {
          // 代理函数的 name 可能读取失败
        }
        return `[Function ${name || 'anonymous'}]`
      }
    }
    if (val === null) return 'null'
    const obj = val as object
    if (seen.has(obj)) return '[Circular]'
    seen.add(obj)
    if (depth >= 4) return `[${typeName(obj)}]`
    try {
      if (Array.isArray(obj)) {
        const len = obj.length
        const items = Array.from({ length: Math.min(len, 20) }, (_, i) => read(obj, i, depth + 1))
        return `[${items.join(', ')}${len > 20 ? `, …+${len - 20}` : ''}]`
      }
      if (obj instanceof Error) {
        let message = ''
        try {
          message = String(obj.message)
        } catch {
          // message 读取失败则只留类型名
        }
        return `[${typeName(obj)}${message ? `: ${message}` : ''}]`
      }
      if (obj instanceof Map || obj instanceof Set) {
        const isMap = obj instanceof Map
        const parts: string[] = []
        let size = 0
        try {
          size = obj.size
          let i = 0
          obj.forEach((v, k) => {
            if (i++ >= 20) return
            parts.push(isMap ? `${render(k, depth + 1)} => ${render(v, depth + 1)}` : render(v, depth + 1))
          })
        } catch {
          parts.push('…')
        }
        return `${typeName(obj)}(${size}) {${parts.join(', ')}${size > 20 ? ', …' : ''}}`
      }
    } catch {
      // Array.isArray / instanceof 在异常 Proxy 上可能抛错
      return `[${typeName(obj)}]`
    }
    let keys: string[]
    try {
      keys = Object.keys(obj)
    } catch {
      return `[${typeName(obj)}]`
    }
    const parts = keys.slice(0, 20).map((key) => `${key}: ${read(obj, key, depth + 1)}`)
    const tag = typeName(obj)
    const rest = keys.length > 20 ? `, …+${keys.length - 20}` : ''
    return `${tag === 'Object' ? '' : `${tag} `}{${parts.join(', ')}${rest}}`
  }
  try {
    return truncate(render(value, 0), maxLength)
  } catch {
    return truncate(`[${typeName(value as object)}]`, maxLength)
  }
}

/** 安全 JSON 预览：处理循环引用、函数、超长字符串；序列化抛错时降级为结构化兜底预览 */
export function previewValue(value: unknown, maxLength = 400): string {
  const seen = new WeakSet<object>()
  try {
    const json = JSON.stringify(
      value,
      (_key, val) => {
        if (typeof val === 'function') return `[Function ${val.name || 'anonymous'}]`
        if (typeof val === 'bigint') return `${val}n`
        if (val && typeof val === 'object') {
          try {
            if (val instanceof Error) return `[${val.name}: ${val.message}]`
            if (val instanceof Map) return [...val.entries()]
            if (val instanceof Set) return [...val]
          } catch {
            // 异常代理对象（如 revoked Proxy）展开失败，交给外层 catch 兜底
          }
          if (seen.has(val)) return '[Circular]'
          seen.add(val)
        }
        return val
      },
      2
    )
    if (json === undefined) {
      try {
        return truncate(String(value), maxLength)
      } catch {
        return fallbackPreview(value, maxLength)
      }
    }
    if (json === '{}' && value && typeof value === 'object') {
      // Map/Set 之外的空枚举对象（WeakMap、Promise、class 实例等）带上类型标注
      const tag = typeName(value)
      if (tag !== 'Object') return truncate(`${tag} ${json}`, maxLength)
    }
    return truncate(json, maxLength)
  } catch {
    return fallbackPreview(value, maxLength)
  }
}

export function isProbablyJSON(text: string | undefined): boolean {
  if (!text) return false
  const trimmed = text.trim()
  if (!/^[[{]/.test(trimmed)) return false
  try {
    JSON.parse(trimmed)
    return true
  } catch {
    return false
  }
}

const stripOutsideStrings = (text: string) => text.replace(/("(?:\\.|[^"\\])*")|\s+/g, (_, str?: string) => str ?? '')

export function minifyJSON(text: string): string {
  return isProbablyJSON(text) ? stripOutsideStrings(text) : text
}

export function prettyJSON(text: string | undefined): string {
  if (!text || !isProbablyJSON(text)) return text ?? ''
  const tokens = stripOutsideStrings(text).match(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^"{}\[\],:]+/g) ?? []
  const indent = (level: number) => '  '.repeat(level)
  let depth = 0
  let out = ''
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token === '{' || token === '[') {
      if (tokens[i + 1] === (token === '{' ? '}' : ']')) {
        out += token + tokens[++i]
        continue
      }
      depth++
      out += `${token}\n${indent(depth)}`
    } else if (token === '}' || token === ']') {
      depth--
      out += `\n${indent(depth)}${token}`
    } else if (token === ',') out += `,\n${indent(depth)}`
    else if (token === ':') out += ': '
    else out += token
  }
  return out
}

/**
 * 网络列表「路径」列与详情顶栏的统一口径：只显 `pathname + query`，
 * 同源与跨域同一口径、不再带 host；无法解析时回退原文（交互设计 2.1）。
 */
export function displayPath(url: string): string {
  try {
    const parsed = new URL(url, typeof location === 'undefined' ? undefined : location.href)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return url
  }
}

/**
 * 详情信息区「URL」行的完整地址：相对路径解析为绝对 URL，
 * 协议 + 域名 + 端口 + 路径 + query 一应俱全；无法解析时回退原文（交互设计 2.1）。
 */
export function fullUrl(url: string): string {
  try {
    return new URL(url, typeof location === 'undefined' ? undefined : location.href).href
  } catch {
    return url
  }
}

/** URL 的查询参数（保留顺序与重复键）；无法解析时返回 undefined */
export function queryEntries(url: string): Array<[string, string]> | undefined {
  try {
    return Array.from(new URL(url, location.href).searchParams)
  } catch {
    return undefined
  }
}

/** 用给定参数替换 URL 的查询串，保留 # 之前的基础部分与片段；参数为空时去掉 ? */
export function withQuery(url: string, pairs: Array<[string, string]>): string {
  const hashAt = url.indexOf('#')
  const hash = hashAt < 0 ? '' : url.slice(hashAt)
  const head = hashAt < 0 ? url : url.slice(0, hashAt)
  const queryAt = head.indexOf('?')
  const base = queryAt < 0 ? head : head.slice(0, queryAt)
  const search = new URLSearchParams(pairs).toString()
  return `${base}${search ? `?${search}` : ''}${hash}`
}

export function shortUrl(url: string, max = 90): string {
  try {
    const parsed = new URL(url, location.href)
    const rest = `${parsed.pathname}${parsed.search}`
    return truncate(rest === '/' ? parsed.host : rest, max)
  } catch {
    return truncate(url, max)
  }
}

export function id(prefix = 'rdt'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

/** 从 RequestInfo 推导 URL 字符串 */
export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.toString()
  return input.url
}

/** 简易 headers 归一化 */
export function normalizeHeaders(headers: HeadersInit | undefined | null): Record<string, string> {
  const out: Record<string, string> = Object.create(null)
  if (!headers) return {}
  try {
    // Do not consume a one-shot iterable before the real fetch can read it.
    if (!Array.isArray(headers) && !(headers instanceof Headers) &&
      Symbol.iterator in headers && Object.prototype.toString.call(headers) !== '[object Headers]') return {}
    new Headers(headers).forEach((value, key) => {
      out[key] = value
    })
  } catch {
    // Leave validation and errors to the original fetch.
  }
  return { ...out }
}
