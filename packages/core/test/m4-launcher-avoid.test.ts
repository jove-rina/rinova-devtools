import { describe, expect, it } from 'vitest'
import { maximizedRect, SAFE_GAP } from '../src/ui/maximize'

// 里程碑 4 阶段 B 缺陷：悬浮球与锚定角同角时，放大后的面板不得盖住悬浮球（设计规范「视口断点与默认几何」）
const viewport = { width: 1280, height: 800 }
const ball = 48
const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

describe('放大态避让同角悬浮球', () => {
  it('左下：底边止于球上方 8px，宽度铺满，不压球', () => {
    const launcher = { x: SAFE_GAP, y: viewport.height - SAFE_GAP - ball, width: ball, height: ball }
    const base = { x: SAFE_GAP, y: launcher.y - SAFE_GAP - 520, width: 480, height: 520 }
    const rect = maximizedRect(base, 'bottom-left', viewport, launcher)
    expect(overlaps(rect, launcher)).toBe(false)
    expect(rect.y + rect.height).toBe(launcher.y - SAFE_GAP)
    expect(rect.y).toBe(SAFE_GAP)
    expect(rect.x).toBe(SAFE_GAP)
    expect(rect.width).toBe(viewport.width - 2 * SAFE_GAP)
  })

  it('右下：同样止于球上方', () => {
    const launcher = { x: viewport.width - SAFE_GAP - ball, y: viewport.height - SAFE_GAP - ball, width: ball, height: ball }
    const base = { x: viewport.width - SAFE_GAP - 480, y: launcher.y - SAFE_GAP - 520, width: 480, height: 520 }
    const rect = maximizedRect(base, 'bottom-right', viewport, launcher)
    expect(overlaps(rect, launcher)).toBe(false)
    expect(rect.y + rect.height).toBe(launcher.y - SAFE_GAP)
    expect(rect.width).toBe(viewport.width - 2 * SAFE_GAP)
  })

  it('左上 / 右上：顶边止于球下方 8px，底边到安全边距', () => {
    for (const corner of ['top-left', 'top-right'] as const) {
      const left = corner === 'top-left'
      const launcher = { x: left ? SAFE_GAP : viewport.width - SAFE_GAP - ball, y: SAFE_GAP, width: ball, height: ball }
      const base = { x: left ? SAFE_GAP : viewport.width - SAFE_GAP - 480, y: launcher.y + ball + SAFE_GAP, width: 480, height: 520 }
      const rect = maximizedRect(base, corner, viewport, launcher)
      expect(overlaps(rect, launcher), corner).toBe(false)
      expect(rect.y, corner).toBe(launcher.y + ball + SAFE_GAP)
      expect(rect.y + rect.height, corner).toBe(viewport.height - SAFE_GAP)
      expect(rect.width, corner).toBe(viewport.width - 2 * SAFE_GAP)
    }
  })

  it('不同角时不受影响', () => {
    const launcher = { x: viewport.width - SAFE_GAP - ball, y: viewport.height - SAFE_GAP - ball, width: ball, height: ball }
    const base = { x: SAFE_GAP, y: SAFE_GAP, width: 480, height: 520 }
    const rect = maximizedRect(base, 'top-left', viewport, launcher)
    expect(overlaps(rect, launcher)).toBe(false)
  })

  it('球贴左边中段：左边止于球右侧 8px，其余三边铺满', () => {
    const launcher = { x: 12, y: 600 - ball / 2, width: ball, height: ball }
    const base = { x: SAFE_GAP, y: viewport.height - SAFE_GAP - 520, width: 480, height: 520 }
    const rect = maximizedRect(base, 'bottom-left', viewport, launcher)
    expect(overlaps(rect, launcher)).toBe(false)
    expect(rect.x).toBe(launcher.x + ball + SAFE_GAP)
    expect(rect.x + rect.width).toBe(viewport.width - SAFE_GAP)
    expect(rect.y).toBe(SAFE_GAP)
    expect(rect.y + rect.height).toBe(viewport.height - SAFE_GAP)
  })

  it('球贴右边中段与底边中段', () => {
    const right = { x: viewport.width - SAFE_GAP - ball, y: 300, width: ball, height: ball }
    const r1 = maximizedRect({ x: viewport.width - SAFE_GAP - 480, y: SAFE_GAP, width: 480, height: 520 }, 'top-right', viewport, right)
    expect(overlaps(r1, right)).toBe(false)
    expect(r1.x + r1.width).toBe(right.x - SAFE_GAP)
    expect(r1.height).toBe(viewport.height - 2 * SAFE_GAP)
    const bottom = { x: 600, y: viewport.height - SAFE_GAP - ball, width: ball, height: ball }
    const r2 = maximizedRect({ x: SAFE_GAP, y: 200, width: 480, height: 520 }, 'top-left', viewport, bottom)
    expect(overlaps(r2, bottom)).toBe(false)
    expect(r2.y + r2.height).toBe(bottom.y - SAFE_GAP)
    expect(r2.width).toBe(viewport.width - 2 * SAFE_GAP)
  })

  it('让出后不足最小宽度改让另一轴', () => {
    const small = { width: 340, height: 800 }
    const launcher = { x: 12, y: 700, width: ball, height: ball }
    const rect = maximizedRect({ x: SAFE_GAP, y: SAFE_GAP, width: 300, height: 400 }, 'top-left', small, launcher)
    expect(overlaps(rect, launcher)).toBe(false)
    expect(rect.y + rect.height).toBe(launcher.y - SAFE_GAP)
  })
})
