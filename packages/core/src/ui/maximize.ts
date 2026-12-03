import type { DefaultCorner } from '../types'

/** 视口安全边距（防越界） */
export const SAFE_GAP = 8
export const MIN_PANEL_WIDTH = 280
export const MIN_PANEL_HEIGHT = 220

export interface PanelRect {
  x: number
  y: number
  width: number
  height: number
}

export interface ViewportSize {
  width: number
  height: number
}

/**
 * 放大锚定角（交互设计 6.2）：
 * - 停在默认角（未拖过或复位之后）：锚定默认角；
 * - 拖离默认角：按面板中心所在象限选最近的视口角；中心恰在中线上时水平取左、垂直取下。
 */
export function pickMaximizeAnchor(
  base: PanelRect,
  viewport: ViewportSize,
  defaultCorner: DefaultCorner,
  docked: boolean
): DefaultCorner {
  if (docked) return defaultCorner
  const horizontal = base.x + base.width / 2 > viewport.width / 2 ? 'right' : 'left'
  const vertical = base.y + base.height / 2 < viewport.height / 2 ? 'top' : 'bottom'
  return `${vertical}-${horizontal}` as DefaultCorner
}

/**
 * 原位放大矩形（设计规范 5.2）：锚定角不动，另外两边长到视口安全边距。
 * - 锚点越界先夹回安全区（唯一允许移动锚点的情况）；
 * - 只增不减：每个方向取 max(放大前尺寸, 可长到的尺寸, 最小尺寸)，可用区域不足时取最小尺寸并贴住锚点一侧；
 * - 长大区域与悬浮球相交时，该方向止于悬浮球外 SAFE_GAP。
 */
export function maximizedRect(
  base: PanelRect,
  anchor: DefaultCorner,
  viewport: ViewportSize,
  launcher: PanelRect | null
): PanelRect {
  const g = SAFE_GAP
  const left = anchor.endsWith('left')
  const top = anchor.startsWith('top')
  const clampAxis = (value: number, size: number) => Math.min(Math.max(value, g), Math.max(g, size - g))
  const ax = clampAxis(left ? base.x : base.x + base.width, viewport.width)
  const ay = clampAxis(top ? base.y : base.y + base.height, viewport.height)
  let width = Math.max(MIN_PANEL_WIDTH, base.width, left ? viewport.width - g - ax : ax - g)
  let height = Math.max(MIN_PANEL_HEIGHT, base.height, top ? viewport.height - g - ay : ay - g)
  const rect = (): PanelRect => ({ x: left ? ax : ax - width, y: top ? ay : ay - height, width, height })
  if (launcher) {
    const hit = (r: PanelRect) => r.x < launcher.x + launcher.width && launcher.x < r.x + r.width &&
      r.y < launcher.y + launcher.height && launcher.y < r.y + r.height
    if (hit(rect())) {
      if (left && launcher.x >= ax + base.width) width = Math.max(base.width, launcher.x - g - ax)
      else if (!left && launcher.x + launcher.width <= ax - base.width) width = Math.max(base.width, ax - launcher.x - launcher.width - g)
    }
    if (hit(rect())) {
      if (top && launcher.y >= ay + base.height) height = Math.max(base.height, launcher.y - g - ay)
      else if (!top && launcher.y + launcher.height <= ay - base.height) height = Math.max(base.height, ay - launcher.y - launcher.height - g)
    }
  }
  return rect()
}
