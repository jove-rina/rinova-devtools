import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountDevtools, q, shadow, tick } from './helpers'
import type { DevtoolsInstance } from '../src'

let devtools: DevtoolsInstance | null = null
const size = { w: window.innerWidth, h: window.innerHeight }

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1280 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 800 })
  localStorage.setItem('rdt-test:ui', JSON.stringify({ launcher: { x: 12, y: 376 } }))
})
afterEach(() => {
  devtools?.destroy()
  devtools = null
  localStorage.clear()
  document.body.innerHTML = ''
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: size.w })
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: size.h })
})

function panelRect() {
  const host = Array.from(shadow().querySelectorAll<HTMLElement>('*')).find((el) => el.style.getPropertyValue('--rdt-w'))!
  const v = (name: string) => Number.parseFloat(host.style.getPropertyValue(name))
  return { x: v('--rdt-x'), y: v('--rdt-y'), width: v('--rdt-w'), height: v('--rdt-h') }
}

function pointer(el: Element, type: string, x: number, y: number) {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, button: 0, clientX: x, clientY: y, pointerId: 7 }))
}

describe('M4-04 拖动悬浮球时放大态按吸附后的位置避让', () => {
  it('左边拖到右边：拖动中即让出右边窄条，松手后按吸附位置重算，间距 8px', async () => {
    devtools = mountDevtools()
    devtools.open()
    await tick()
    q<HTMLButtonElement>('button[aria-label="放大"]').click()
    await tick()
    expect(panelRect().x).toBe(12 + 36 + 8) // LAUNCHER_SIZE 36

    const ball = q('.rdt-launcher')
    pointer(ball, 'pointerdown', 36, 400)
    pointer(ball, 'pointermove', 600, 400)
    pointer(ball, 'pointermove', 1260, 400)
    const during = panelRect()
    expect(during.x).toBe(12) // 锚定角像素不动（停靠左下，x 12）
    pointer(ball, 'pointerup', 1260, 400)
    await tick()
    const saved = JSON.parse(localStorage.getItem('rdt-test:ui') ?? '{}').launcher
    const after = panelRect()
    expect(saved.x).toBeGreaterThan(1100)
    expect(after.x).toBe(12)
    expect(after.x + after.width).toBe(saved.x - 8)
    expect(during.x + during.width).toBe(after.x + after.width)
  })
})
