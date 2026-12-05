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
 * - 放大前尺寸先按视口可用区域（视口减两侧安全边距）收窄，再不低于最小尺寸；与壳层 resolveDimensions 同一口径；
 * - 锚点越界先夹回安全区（唯一允许移动锚点的情况）；
 * - 只增不减：每个方向取 max(收窄后的放大前尺寸, 可长到的尺寸)；
 * - 可用区域小于最小尺寸时取最小尺寸，锚定角所在一侧贴安全边距，超出部分落在对边之外；
 * - 长大区域与悬浮球相交时，该方向止于悬浮球外 SAFE_GAP；
 * - 仍压住悬浮球时让出球所贴视口边的窄条（球在角上让上下），不够最小尺寸改让另一轴，两轴都不够才允许盖住。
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
  const availW = viewport.width - 2 * g
  const availH = viewport.height - 2 * g
  const baseW = Math.max(MIN_PANEL_WIDTH, Math.min(base.width, availW))
  const baseH = Math.max(MIN_PANEL_HEIGHT, Math.min(base.height, availH))
  const clampAxis = (value: number, size: number, low: boolean, tiny: boolean) =>
    tiny ? (low ? g : size - g) : Math.min(Math.max(value, g), size - g)
  const ax = clampAxis(left ? base.x : base.x + base.width, viewport.width, left, availW < MIN_PANEL_WIDTH)
  let ay = clampAxis(top ? base.y : base.y + base.height, viewport.height, top, availH < MIN_PANEL_HEIGHT)
  let width = Math.max(baseW, left ? viewport.width - g - ax : ax - g)
  let height = Math.max(baseH, top ? viewport.height - g - ay : ay - g)
  const rect = (): PanelRect => ({ x: left ? ax : ax - width, y: top ? ay : ay - height, width, height })
  if (launcher) {
    const hit = (r: PanelRect) => r.x < launcher.x + launcher.width && launcher.x < r.x + r.width &&
      r.y < launcher.y + launcher.height && launcher.y < r.y + r.height
    // 球在角上才沿用按方向收缩的旧规则；贴边（不在角上）直接走下面的让边规则
    const reach = Math.max(launcher.width, launcher.height)
    const atCorner = Math.min(launcher.x, viewport.width - launcher.x - launcher.width) <= reach &&
      Math.min(launcher.y, viewport.height - launcher.y - launcher.height) <= reach
    if (atCorner && hit(rect())) {
      if (left && launcher.x >= ax + baseW) width = Math.max(baseW, launcher.x - g - ax)
      else if (!left && launcher.x + launcher.width <= ax - baseW) width = Math.max(baseW, ax - launcher.x - launcher.width - g)
    }
    if (atCorner && hit(rect())) {
      if (top && launcher.y >= ay + baseH) height = Math.max(baseH, launcher.y - g - ay)
      else if (!top && launcher.y + launcher.height <= ay - baseH) height = Math.max(baseH, ay - launcher.y - launcher.height - g)
    }
    // 仍压住悬浮球（里程碑 4 阶段 B，设计规范「视口断点与默认几何」）：让出球所贴那条视口边的窄条，
    // 该边止于球外 SAFE_GAP，其余三边照常铺满；球在角上按同角规则让上下；让出后小于最小尺寸改让另一轴，两轴都不够才允许盖住
    if (hit(rect())) {
      const r = rect()
      const toLeft = launcher.x
      const toRight = viewport.width - launcher.x - launcher.width
      const toTop = launcher.y
      const toBottom = viewport.height - launcher.y - launcher.height
      const near = Math.max(launcher.width, launcher.height)
      const minH = Math.min(toLeft, toRight)
      const minV = Math.min(toTop, toBottom)
      const corner = minH <= near && minV <= near
      const yieldX = (): PanelRect | null => {
        const x0 = toLeft <= toRight ? Math.max(r.x, launcher.x + launcher.width + g) : r.x
        const x1 = toLeft <= toRight ? r.x + r.width : Math.min(r.x + r.width, launcher.x - g)
        return x1 - x0 >= MIN_PANEL_WIDTH ? { x: x0, y: r.y, width: x1 - x0, height: r.height } : null
      }
      const yieldY = (): PanelRect | null => {
        const y0 = toTop <= toBottom ? Math.max(r.y, launcher.y + launcher.height + g) : r.y
        const y1 = toTop <= toBottom ? r.y + r.height : Math.min(r.y + r.height, launcher.y - g)
        return y1 - y0 >= MIN_PANEL_HEIGHT ? { x: r.x, y: y0, width: r.width, height: y1 - y0 } : null
      }
      const horizontalFirst = !corner && minH < minV
      const yielded = horizontalFirst ? (yieldX() ?? yieldY()) : (yieldY() ?? yieldX())
      if (yielded) return yielded
    }
  }
  return rect()
}
