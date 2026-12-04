import { afterEach, describe, expect, it, vi } from 'vitest'
import { previewValue } from '../src/utils/format'
import { ConsoleCapture } from '../src/core/console-capture'
import { watchLayout } from '../src/ui/layout-watch'
import type { LogEntry } from '../src/types'

/** M3 需求 9/10 缺陷修复回归：console 参数退化与面板自身 RO loop 污染 */
describe('previewValue 复杂对象兜底（需求 9）', () => {
  it('抛错 getter 不再退化为 [object Object]，保留其它键', () => {
    const value = {
      a: 1,
      list: [1, 2],
      get evil() {
        throw new Error('nope')
      }
    }
    const out = previewValue(value)
    expect(out).toContain('a: 1')
    expect(out).toContain('evil')
    expect(out).not.toContain('[object Object]')
  })

  it('抛错 toJSON 退化为结构化预览而非 [object Object]', () => {
    const value = {
      msg: 'deprecated prop',
      toJSON() {
        throw new Error('bad toJSON')
      }
    }
    const out = previewValue(value)
    expect(out).toContain('msg')
    expect(out).toContain('deprecated prop')
    expect(out).not.toContain('[object Object]')
  })

  it('get trap 抛错的 Proxy 保留键名标注', () => {
    const evil = new Proxy({ a: 1 }, {
      get() {
        throw new Error('trap')
      }
    })
    const out = previewValue(evil)
    expect(out).toContain('a')
    expect(out).not.toContain('[object Object]')
  })

  it('revoked Proxy 不抛异常，输出类型标注', () => {
    const { proxy, revoke } = Proxy.revocable({ a: 1 }, {})
    revoke()
    let out = ''
    expect(() => {
      out = previewValue(proxy)
    }).not.toThrow()
    expect(out).toMatch(/^\[.+\]$/)
    expect(out).not.toBe('[object Object]')
  })

  it('Map / Set 保留内容而非 {}', () => {
    expect(previewValue(new Map([['k', 1]]))).toContain('k')
    expect(previewValue(new Set([7]))).toContain('7')
  })

  it('嵌套 Error 保留 name 与 message', () => {
    expect(previewValue({ err: new TypeError('oops') })).toContain('oops')
    expect(previewValue({ err: new TypeError('oops') })).toContain('TypeError')
  })

  it('空枚举的特殊对象标注类型（WeakMap、Promise）', () => {
    expect(previewValue(new WeakMap())).toContain('WeakMap')
    expect(previewValue(Promise.resolve(1))).toContain('Promise')
  })

  it('正常对象输出与循环引用口径不变', () => {
    const value: Record<string, unknown> = { a: 1 }
    value.self = value
    expect(previewValue({ a: 1 })).toContain('"a": 1')
    expect(previewValue(value)).toContain('[Circular]')
    expect(previewValue(undefined)).toBe('undefined')
    expect(previewValue(() => {})).toContain('[Function')
  })
})

describe('ConsoleCapture 参数序列化（需求 9）', () => {
  let capture: ConsoleCapture | null = null
  afterEach(() => {
    capture?.stop()
    capture = null
  })

  it('单个参数退化不影响其余参数，整体不出现 [object Object]', () => {
    capture = new ConsoleCapture()
    capture.start()
    console.warn('console[', { msg: 'bad', toJSON() { throw new Error('x') } }, 'tail')
    const text = capture.entries()[0].args
    expect(text).toContain('console[')
    expect(text).toContain('tail')
    expect(text).toContain('msg')
    expect(text).not.toContain('[object Object]')
  })

  it('宿主 console 调用不被采集异常打断', () => {
    capture = new ConsoleCapture()
    capture.start()
    const { proxy, revoke } = Proxy.revocable({ a: 1 }, {})
    revoke()
    expect(() => console.log(proxy, 'after')).not.toThrow()
    expect(capture.entries()[0].args).toContain('after')
  })
})

describe('ConsoleCapture 错误事件延迟通知（需求 10）', () => {
  let capture: ConsoleCapture | null = null
  afterEach(() => {
    capture?.stop()
    capture = null
    vi.useRealTimers()
  })

  it('宿主 ResizeObserver loop 错误仍照常记录', async () => {
    capture = new ConsoleCapture()
    capture.start()
    window.dispatchEvent(
      new ErrorEvent('error', { message: 'ResizeObserver loop completed with undelivered notifications' })
    )
    // 条目同步可见
    expect(capture.entries().some((e) => e.args.includes('ResizeObserver loop'))).toBe(true)
  })

  it('error 事件的通知不在派发中同步触发，合并到下一任务一次发出', async () => {
    capture = new ConsoleCapture()
    const change = vi.fn()
    const entry = vi.fn()
    capture.subscribeChange(change)
    capture.subscribe(entry)
    capture.start()
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom-1' }))
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom-2' }))
    // 事件派发期间不同步通知订阅者（订阅者会写布局）
    expect(change).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(change).toHaveBeenCalledTimes(1)
    expect(entry).toHaveBeenCalledTimes(2)
    expect((entry.mock.calls[0][0] as LogEntry).args).toContain('boom-1')
  })

  it('stop 后不再发出挂起的延迟通知', async () => {
    capture = new ConsoleCapture()
    const change = vi.fn()
    capture.subscribeChange(change)
    capture.start()
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom' }))
    capture.stop()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(change).not.toHaveBeenCalled()
    capture = null
  })

  it('console 调用路径的通知仍同步触发', () => {
    capture = new ConsoleCapture()
    const change = vi.fn()
    capture.subscribeChange(change)
    capture.start()
    console.log('sync')
    expect(change).toHaveBeenCalledTimes(1)
  })
})

describe('watchLayout 的 ResizeObserver 合帧（需求 10）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('RO 回调只排程不直接回调，rAF 合帧后只执行一次', async () => {
    let roCallback: (() => void) | null = null
    class FakeRO {
      constructor(cb: () => void) {
        roCallback = cb
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeRO)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))

    const onChange = vi.fn()
    const watch = watchLayout([document.body], onChange)
    expect(roCallback).not.toBeNull()
    roCallback!()
    roCallback!()
    roCallback!()
    // RO 回调内不同步调用 onChange（不能同步写布局）
    expect(onChange).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(onChange).toHaveBeenCalledTimes(1)
    watch.stop()
  })

  it('onChange 抛错不会冒到宿主', async () => {
    let roCallback: (() => void) | null = null
    class FakeRO {
      constructor(cb: () => void) {
        roCallback = cb
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeRO)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))

    const watch = watchLayout([document.body], () => {
      throw new Error('layout boom')
    })
    roCallback!()
    await new Promise((resolve) => setTimeout(resolve, 10))
    watch.stop()
  })
})
