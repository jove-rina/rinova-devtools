// 原位放大（交互设计 6.2、设计规范 5.2）：锚点选择与放大矩形的纯函数，以及接入壳层后的还原
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MIN_PANEL_HEIGHT, MIN_PANEL_WIDTH, maximizedRect, pickMaximizeAnchor, type PanelRect } from '../src/ui/maximize'
import { click, mountDevtools, q } from './helpers'

const viewport = { width: 1280, height: 800 }
const base: PanelRect = { x: 100, y: 300, width: 400, height: 300 }

describe('pickMaximizeAnchor', () => {
  it('停在默认角时锚定默认角', () => {
    expect(pickMaximizeAnchor(base, viewport, 'top-right', true)).toBe('top-right')
  })

  it('拖离后按面板中心所在象限选最近视口角；中线上水平取左、垂直取下', () => {
    expect(pickMaximizeAnchor({ x: 800, y: 50, width: 300, height: 200 }, viewport, 'bottom-left', false)).toBe('top-right')
    expect(pickMaximizeAnchor({ x: 50, y: 500, width: 300, height: 200 }, viewport, 'top-right', false)).toBe('bottom-left')
    expect(pickMaximizeAnchor({ x: 490, y: 300, width: 300, height: 200 }, viewport, 'top-right', false)).toBe('bottom-left')
  })
})

describe('maximizedRect', () => {
  it('四个锚定角：锚点角坐标不动，另外两边长到 8px 安全边距', () => {
    const right = base.x + base.width
    const bottom = base.y + base.height
    expect(maximizedRect(base, 'bottom-left', viewport, null)).toEqual({ x: 100, y: 8, width: 1280 - 8 - 100, height: bottom - 8 })
    expect(maximizedRect(base, 'bottom-right', viewport, null)).toEqual({ x: 8, y: 8, width: right - 8, height: bottom - 8 })
    expect(maximizedRect(base, 'top-left', viewport, null)).toEqual({ x: 100, y: 300, width: 1180 - 8, height: 800 - 8 - 300 })
    expect(maximizedRect(base, 'top-right', viewport, null)).toEqual({ x: 8, y: 300, width: right - 8, height: 492 })
  })

  it('只增不减；可用区域小于最小尺寸时取最小尺寸并贴住锚点', () => {
    const nearEdge = maximizedRect({ x: 1000, y: 300, width: 400, height: 300 }, 'top-left', viewport, null)
    expect(nearEdge.width).toBe(400)
    const tiny = maximizedRect({ x: 8, y: 8, width: 100, height: 100 }, 'top-left', { width: 200, height: 150 }, null)
    expect(tiny).toMatchObject({ x: 8, y: 8, width: MIN_PANEL_WIDTH, height: MIN_PANEL_HEIGHT })
  })

  it('锚点越界先夹回安全区', () => {
    const rect = maximizedRect({ x: -40, y: 300, width: 400, height: 300 }, 'bottom-left', viewport, null)
    expect(rect.x).toBe(8)
    expect(rect.y + rect.height).toBe(600)
  })

  it('极小视口：沿锚定角一侧贴安全边距，超出部分落在对边之外', () => {
    const rect = maximizedRect({ x: 50, y: 40, width: 100, height: 80 }, 'bottom-right', { width: 200, height: 150 }, null)
    expect(rect.x + rect.width).toBe(200 - 8)
    expect(rect.y + rect.height).toBe(150 - 8)
    expect(rect).toMatchObject({ width: MIN_PANEL_WIDTH, height: MIN_PANEL_HEIGHT })
  })

  it('放大前矩形超出视口时先按可用区域收窄，与壳层入口一致', () => {
    const rect = maximizedRect({ x: 8, y: 8, width: 1500, height: 1000 }, 'top-left', viewport, null)
    expect(rect).toEqual({ x: 8, y: 8, width: 1280 - 16, height: 800 - 16 })
  })

  it('长大区域与悬浮球相交时，该方向止于悬浮球外 8px', () => {
    const launcher = { x: 1100, y: 400, width: 36, height: 36 }
    const rect = maximizedRect({ x: 100, y: 300, width: 400, height: 300 }, 'bottom-left', viewport, launcher)
    expect(rect.x + rect.width).toBe(1100 - 8)
  })
})

describe('壳层原位放大', () => {
  it('出厂左下：放大后左边与下边不动，还原后几何与放大前一致', () => {
    const devtools = mountDevtools({ storagePrefix: 'max-inplace' })
    devtools.open('settings')
    const root = q('.rdt-root')
    const before = { w: root.style.getPropertyValue('--rdt-w'), h: root.style.getPropertyValue('--rdt-h'), positioned: q('.rdt-panel').dataset.positioned }
    click(q('button[aria-label="放大"]'))
    const panel = q('.rdt-panel')
    expect(panel.dataset.maximized).toBe('true')
    expect(panel.dataset.anchor).toBe('bottom-left')
    const x = Number.parseFloat(root.style.getPropertyValue('--rdt-x'))
    const y = Number.parseFloat(root.style.getPropertyValue('--rdt-y'))
    const h = Number.parseFloat(root.style.getPropertyValue('--rdt-h'))
    expect(x).toBe(12)
    expect(y).toBe(8)
    expect(y + h).toBe(window.innerHeight - 56)
    click(q('button[aria-label="还原"]'))
    expect(panel.dataset.maximized).toBe('false')
    expect(root.style.getPropertyValue('--rdt-w')).toBe(before.w)
    expect(root.style.getPropertyValue('--rdt-h')).toBe(before.h)
    expect(panel.dataset.positioned).toBe(before.positioned)
  })

  const setViewport = (width: number, height: number) => {
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true })
    Object.defineProperty(window, 'innerHeight', { value: height, configurable: true, writable: true })
  }
  const px = (name: string) => Number.parseFloat(q('.rdt-root').style.getPropertyValue(name))

  it('放大态下视口变化：锚定角与锚点坐标锁定，不随新视口重选', () => {
    const original = { w: window.innerWidth, h: window.innerHeight }
    try {
      setViewport(1024, 768)
      localStorage.setItem('max-lock:ui', JSON.stringify({ size: 'md', panelPos: { x: 400, y: 300 } }))
      const devtools = mountDevtools({ storagePrefix: 'max-lock' })
      devtools.open('settings')
      click(q('button[aria-label="放大"]'))
      const panel = q('.rdt-panel')
      const anchor = panel.dataset.anchor!
      const corner = () => ({
        x: anchor.endsWith('left') ? px('--rdt-x') : px('--rdt-x') + px('--rdt-w'),
        y: anchor.startsWith('top') ? px('--rdt-y') : px('--rdt-y') + px('--rdt-h')
      })
      const before = corner()
      setViewport(3000, 2400)
      window.dispatchEvent(new Event('resize'))
      expect(panel.dataset.anchor).toBe(anchor)
      expect(corner()).toEqual(before)
    } finally {
      setViewport(original.w, original.h)
    }
  })

  it('还原时越界矩形被夹回，夹取结果写回位置记忆', () => {
    const original = { w: window.innerWidth, h: window.innerHeight }
    try {
      setViewport(1024, 768)
      localStorage.setItem('max-restore-save:ui', JSON.stringify({ size: 'md', panelPos: { x: 560, y: 200 } }))
      const devtools = mountDevtools({ storagePrefix: 'max-restore-save' })
      devtools.open('settings')
      click(q('button[aria-label="放大"]'))
      setViewport(700, 768)
      window.dispatchEvent(new Event('resize'))
      click(q('button[aria-label="还原"]'))
      const saved = JSON.parse(localStorage.getItem('max-restore-save:ui') ?? '{}').panelPos
      expect(saved.x).toBe(px('--rdt-x'))
      expect(saved.x).toBeLessThan(560)
    } finally {
      setViewport(original.w, original.h)
    }
  })

  it('放大态下切换视图档位，还原后回到放大前的档位与尺寸记忆', () => {
    localStorage.setItem(
      'max-size:ui',
      JSON.stringify({ size: 'md', panelPos: { x: 100, y: 100 }, panelDimensions: { width: 500, height: 400 } })
    )
    const devtools = mountDevtools({ storagePrefix: 'max-size' })
    devtools.open('settings')
    click(q('button[aria-label="放大"]'))
    const small = [...q('.rdt-panel').querySelectorAll<HTMLButtonElement>('.rdt-segmented__item')].find(
      (button) => button.textContent?.trim() === '小'
    )
    click(small!)
    click(q('button[aria-label="还原"]'))
    expect(q('.rdt-panel').dataset.size).toBe('md')
    expect(px('--rdt-w')).toBe(500)
    expect(px('--rdt-h')).toBe(400)
    const saved = JSON.parse(localStorage.getItem('max-size:ui') ?? '{}')
    expect(saved.size).toBe('md')
    expect(saved.panelDimensions).toEqual({ width: 500, height: 400 })
  })

  it('视口小于最小尺寸时面板仍取 280×220', () => {
    const original = { w: window.innerWidth, h: window.innerHeight }
    try {
      setViewport(250, 200)
      const devtools = mountDevtools({ storagePrefix: 'max-min' })
      devtools.open('settings')
      expect(px('--rdt-w')).toBe(MIN_PANEL_WIDTH)
      expect(px('--rdt-h')).toBe(MIN_PANEL_HEIGHT)
    } finally {
      setViewport(original.w, original.h)
    }
  })
})

describe('面板样式最小尺寸约束', () => {
  it('max-width / max-height 不得把面板压到最小尺寸以下', () => {
    const less = readFileSync(path.join(process.cwd(), 'src/styles/panel.less'), 'utf8')
    const block = less.slice(less.indexOf('.rdt-panel {'), less.indexOf('}', less.indexOf('.rdt-panel {')))
    expect(block).toMatch(new RegExp(`max-width:[^;]*max\\(${MIN_PANEL_WIDTH}px`))
    expect(block).toMatch(new RegExp(`max-height:[^;]*max\\(${MIN_PANEL_HEIGHT}px`))
  })
})
