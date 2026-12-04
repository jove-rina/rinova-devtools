import { describe, expect, it } from 'vitest'
import { shellQuote, toCurl } from '../src/utils/curl'
import { formatBytes, formatClock, formatDateTime, formatDuration, id, isProbablyJSON, minifyJSON, normalizeHeaders, prettyJSON, previewValue, requestUrl, shortUrl, truncate } from '../src/utils/format'

describe('toCurl', () => {
  it('生成带 header 与 JSON body 的 cURL', () => {
    const curl = toCurl({
      method: 'POST',
      url: 'https://api.example.com/quotes?id=42',
      requestHeaders: { 'content-type': 'application/json', authorization: 'Bearer abc' },
      requestBody: '{"amount":100}'
    })
    expect(curl).toContain("curl --url 'https://api.example.com/quotes?id=42'")
    expect(curl).toContain('-X POST')
    expect(curl).toContain("-H 'content-type: application/json'")
    expect(curl).toContain("-H 'authorization: Bearer abc'")
    expect(curl).toContain("--data-raw '{\"amount\":100}'")
  })

  it('GET 不输出 -X，且不追加空 body', () => {
    const curl = toCurl({ method: 'GET', url: 'https://a.dev/x', requestHeaders: {} })
    expect(curl).not.toContain('-X')
    expect(curl).not.toContain('--data')
  })

  it('原样发送表单 body，不读取以 @ 开头的文件名', () => {
    const curl = toCurl({
      method: 'POST',
      url: 'https://a.dev/x',
      requestHeaders: { 'Content-Type': 'application/x-www-form-urlencoded' },
      requestBody: '@literal&b=2'
    })
    expect(curl).toContain("--data-raw '@literal&b=2'")
  })

  it('从页面解析相对 URL，保留空请求头与空请求体', () => {
    const curl = toCurl({ method: 'POST', url: '/api/x', requestHeaders: { 'x-empty': '' }, requestBody: '' })
    expect(curl).toContain(`--url ${new URL('/api/x', document.baseURI).href}`)
    expect(curl).toContain("-H 'x-empty;'")
    expect(curl).toContain("--data-raw ''")
    expect(curl).not.toContain('--insecure')
  })

  it('安全转义单引号', () => {
    expect(shellQuote("a'b")).toBe("'a'\\''b'")
    expect(shellQuote('')).toBe("''")
    expect(shellQuote('plain-value_1')).toBe('plain-value_1')
  })
})

describe('format utils', () => {
  it('格式化字节', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1024 * 1024 * 3.2)).toBe('3.2 MB')
  })

  it('格式化耗时', () => {
    expect(formatDuration(0.4)).toBe('<1 ms')
    expect(formatDuration(123.4)).toBe('123 ms')
    expect(formatDuration(1500)).toBe('1.50 s')
  })

  it('JSON 预览处理循环引用', () => {
    const value: Record<string, unknown> = { a: 1 }
    value.self = value
    expect(previewValue(value)).toContain('[Circular]')
  })

  it('识别并美化 JSON', () => {
    expect(isProbablyJSON('{"a":1}')).toBe(true)
    expect(isProbablyJSON('hello')).toBe(false)
    expect(prettyJSON('{"a":1}')).toBe('{\n  "a": 1\n}')
    expect(prettyJSON('not json')).toBe('not json')
  })

  it('covers remaining format helpers', () => {
    expect(formatBytes(Number.NaN)).toBe('0 B')
    expect(formatBytes(-3)).toBe('0 B')
    expect(formatBytes(1024 ** 3 * 2)).toBe('2.0 GB')
    expect(formatDuration(Number.NaN)).toBe('—')
    expect(formatDuration(-1)).toBe('—')
    expect(formatClock(Date.UTC(2020, 0, 2, 3, 4, 5, 6))).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3}$/)
    expect(formatDateTime(new Date(2020, 0, 2, 3, 4, 5, 6).getTime())).toBe('01-02 03:04:05')
    expect(truncate('abcd', 10)).toBe('abcd')
    expect(truncate('abcdef', 3)).toBe('abc…')
    expect(previewValue(() => {})).toContain('[Function')
    expect(previewValue(undefined)).toBe('undefined')
    expect(prettyJSON(undefined)).toBe('')
    expect(prettyJSON('')).toBe('')
    expect(isProbablyJSON(undefined)).toBe(false)
    expect(isProbablyJSON('   ')).toBe(false)
    expect(isProbablyJSON('[1,')).toBe(false)
    expect(isProbablyJSON('[1,2]')).toBe(true)
    expect(shortUrl('https://example.com/very/long/path/that/should/be/truncated?x=1', 20)).toContain('…')
    expect(shortUrl('::::', 4).length).toBeLessThanOrEqual(5)
    expect(id('x')).toMatch(/^x_/)
    expect(requestUrl('https://a.test')).toBe('https://a.test')
    expect(requestUrl(new URL('https://a.test/path'))).toBe('https://a.test/path')
    expect(requestUrl(new Request('https://a.test/from-request'))).toBe('https://a.test/from-request')
    expect(normalizeHeaders(undefined)).toEqual({})
    expect(normalizeHeaders({ 'X-Test': '1' })['x-test']).toBe('1')
    expect(normalizeHeaders(new Headers({ accept: 'ok' })).accept).toBe('ok')
    expect(normalizeHeaders([['x-a', 'b']])['x-a']).toBe('b')
  })
})

describe('minifyJSON / prettyJSON 无损改写', () => {
  it('压缩去掉结构间空白，字符串内空白保留', () => {
    expect(minifyJSON('{\n  "a" : "x  y",\n  "b": [ 1, 2 ]\n}')).toBe('{"a":"x  y","b":[1,2]}')
    expect(minifyJSON('{"s":"quote \\" and \\n kept"}')).toBe('{"s":"quote \\" and \\n kept"}')
  })

  it('压缩与格式化不改写大整数与键的书写顺序', () => {
    const text = '{"id": 12345678901234567890, "2": 1, "1": 2, "f": 1.50e+2}'
    expect(minifyJSON(text)).toBe('{"id":12345678901234567890,"2":1,"1":2,"f":1.50e+2}')
    expect(prettyJSON(text)).toBe('{\n  "id": 12345678901234567890,\n  "2": 1,\n  "1": 2,\n  "f": 1.50e+2\n}')
  })

  it('格式化输出与 JSON.stringify(…, null, 2) 一致，空对象与空数组保持紧凑', () => {
    const value = { a: [1, { b: 'c' }], d: {}, e: [], f: null, g: true }
    expect(prettyJSON(JSON.stringify(value))).toBe(JSON.stringify(value, null, 2))
  })

  it('非 JSON 与空值原样返回', () => {
    expect(minifyJSON('plain  text\n')).toBe('plain  text\n')
    expect(minifyJSON('{"a":')).toBe('{"a":')
    expect(minifyJSON('')).toBe('')
    expect(prettyJSON('not json')).toBe('not json')
  })
})
