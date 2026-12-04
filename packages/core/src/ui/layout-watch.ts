/** 面板拖拽 / 尺寸变化时派发，供 popup 与 Dialog 重新定位或关闭 */
export const PANEL_MOVE_EVENT = 'rdt-panel-move'

export interface LayoutWatch {
  stop(): void
}

/**
 * 用 scroll（capture）、resize、ResizeObserver 和面板拖拽事件驱动回调。
 * 只用一次性 rAF 合并同一帧内的多次事件，不再常驻每帧空转。
 */
export function watchLayout(
  targets: Array<Element | null | undefined>,
  onChange: () => void
): LayoutWatch {
  const nodes = targets.filter((node): node is Element => Boolean(node))
  const doc = nodes[0]?.ownerDocument ?? document
  const win = doc.defaultView
  let frame: number | undefined

  const schedule = () => {
    if (!win || frame !== undefined) return
    frame = win.requestAnimationFrame(() => {
      frame = undefined
      try {
        onChange()
      } catch {
        // 回调抛错不能冒到宿主 window.onerror，避免面板自身错误记为页面错误
      }
    })
  }

  doc.addEventListener('scroll', schedule, true)
  win?.addEventListener('resize', schedule)
  const viewport = win?.visualViewport
  viewport?.addEventListener('resize', schedule)
  viewport?.addEventListener('scroll', schedule)
  doc.addEventListener(PANEL_MOVE_EVENT, schedule)

  // RO 回调只做 schedule（rAF 合帧），不在这里同步写布局，
  // 避免 "ResizeObserver loop completed with undelivered notifications"
  const observer = win && 'ResizeObserver' in win ? new ResizeObserver(schedule) : null
  for (const node of nodes) observer?.observe(node)

  const panels = new Set<Element>()
  for (const node of nodes) {
    const panel = node.closest('.rdt-panel')
    if (panel) panels.add(panel)
  }
  for (const panel of panels) panel.addEventListener(PANEL_MOVE_EVENT, schedule)

  return {
    stop() {
      if (frame !== undefined) win?.cancelAnimationFrame(frame)
      frame = undefined
      doc.removeEventListener('scroll', schedule, true)
      win?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
      doc.removeEventListener(PANEL_MOVE_EVENT, schedule)
      observer?.disconnect()
      for (const panel of panels) panel.removeEventListener(PANEL_MOVE_EVENT, schedule)
    }
  }
}
