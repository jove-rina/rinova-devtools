import type { Runtime, SplitPlugin } from '../core/runtime'
import { mount, type ComponentHandle } from '../ui/component'
import { h } from '../ui/dom'
import { Button, type ButtonProps } from '../ui/form-controls'
import { Tooltip, type TooltipProps } from '../ui/overlays'
import { Splitter, type SplitterProps } from '../ui/splitter'
import { tr } from '../i18n/active'

/** 插件内容区实宽 W 达到该值且详情打开时才分栏（交互设计 6.4） */
export const SPLIT_MIN_WIDTH = 584
/** Splitter 手柄宽度，两栏可分配宽度 A = W − 8 */
export const SPLIT_HANDLE = 8
/** 列表默认占 A 的百分比；双击回到该值 */
export const SPLIT_DEFAULT = 67
/** 列表比例的绝对下限 / 上限（%） */
export const SPLIT_MIN = 50
export const SPLIT_MAX = 75
/** 详情宽度下限（px） */
export const SPLIT_DETAIL_MIN = 176
/** 列表宽度下限 L（px）：默认列合计 + 18px 滚动条与舍入余量 */
export const SPLIT_LIST_MIN: Readonly<Record<SplitPlugin, number>> = { network: 314, storage: 376 }

/**
 * 按插件内容区实宽 W 计算列表比例的拖动范围（交互设计 6.4、设计规范 5.4）：
 * A = W − 8；min = max(50, ceil(100 × L / A))；max = min(75, floor(100 × (A − 176) / A))。
 * 窄到上下限交叉时（W 低于阈值，本不该分栏）上限取下限，保证范围非空。
 */
export function splitRange(width: number, plugin: SplitPlugin): { min: number; max: number } {
  const available = width - SPLIT_HANDLE
  if (!(available > 0)) return { min: SPLIT_MIN, max: SPLIT_MIN }
  // 先在整数上乘 100 再除，避免 0.1 级浮点误差把整除结果多进一位
  const min = Math.max(SPLIT_MIN, Math.ceil((100 * SPLIT_LIST_MIN[plugin]) / available))
  const max = Math.min(SPLIT_MAX, Math.floor((100 * (available - SPLIT_DETAIL_MIN)) / available))
  return { min, max: Math.max(min, max) }
}

export interface MasterDetail {
  /** 承载列表与详情的容器 */
  readonly el: HTMLElement
  /** 详情顶栏「返回」之后的标题区 */
  readonly title: HTMLElement
  /** 详情顶栏之下的可滚动内容区 */
  readonly content: HTMLElement
  /** 当前是否显示详情 */
  isOpen(): boolean
  /** 当前是否为分栏形态 */
  isSplit(): boolean
  /** 打开详情（已打开时只换内容，不重放进入动效） */
  open(): void
  /** 关闭详情回到列表占满；`focus` 为 true 时调用 onClosed 让插件把焦点还给列表 */
  close(focus?: boolean): void
  /** 重新判断分栏 / 替换形态 */
  relayout(): void
  /** 窄屏替换形态打开详情后，把焦点交给顶栏「返回」控件 */
  focusBack(): void
  /** 更新详情区域的无障碍标签（语言切换时同步） */
  setDetailLabel(label: string): void
  /** 把 Escape 监听挂到插件根（含工具栏、页签与详情），焦点在其中任一处都能先关详情 */
  bindEscape(scope: HTMLElement): void
  dispose(): void
}

export interface MasterDetailOptions {
  rt: Runtime
  plugin: SplitPlugin
  /** 列表区域（工具栏之下） */
  list: HTMLElement
  /** 列表的滚动容器，形态切换时保留其滚动位置 */
  scroller: () => HTMLElement | null
  detailLabel: string
  /** 是否在顶栏左侧渲染「返回」按钮，默认 true */
  showBack?: boolean
  /** 用户点「返回」或按 Escape 关闭详情后调用 */
  onClosed: (focus: boolean) => void
  /**
   * Escape 分层（交互设计 2.4）：未被内层控件消费且详情打开时先调用；
   * 返回 true 表示已消费（如先退出详情内的编辑态），本次不再关详情。
   */
  onEscape?: () => boolean
  /**
   * 「返回」按钮分层：详情打开且插件内部还有可退出的状态（如编辑态）时先调用；
   * 返回 true 表示已消费（回到只读详情），本次不回到列表。
   */
  onBack?: () => boolean
}

/** 网络、存储共用的「列表 + 详情」两栏：宽时官方 Splitter，窄时详情替换列表 */
export function createMasterDetail(options: MasterDetailOptions): MasterDetail {
  const { rt, plugin, list, showBack = true } = options
  const back: ComponentHandle<ButtonProps, { click: MouseEvent }, HTMLButtonElement> | null = showBack
    ? mount(Button, {
        label: tr('common.back'),
        icon: 'arrow-left',
        tone: 'ghost',
        size: 'sm',
        title: tr('component.masterDetail.backToList'),
        ariaLabel: tr('component.masterDetail.backToList'),
        onClick: () => {
          // 编辑态等内层状态先消费「返回」：回到只读详情而不是列表
          if (options.onBack?.()) return
          close(true)
        }
      })
    : null
  back?.el.classList.add('rdt-detail-bar__back')
  const title = h('div', { class: 'rdt-detail-bar__title' })
  const bar = h('div', { class: 'rdt-detail-bar' }, back ? [back.el, title] : [title])
  const content = h('div', { class: 'rdt-detail__body' })
  const detail = h('section', { class: 'rdt-detail-pane', 'aria-label': options.detailLabel }, [bar, content])
  const listPane = h('div', { class: 'rdt-master-pane' }, list)
  const el = h('div', { class: 'rdt-master-detail' })
  let opened = false
  let split = false
  let splitter: ComponentHandle<SplitterProps, { resize: number }> | null = null
  let savedTop = 0

  // 已存比例原样交给 Splitter，由它按当前范围显示夹取后的值；夹取不回写记忆，变宽后恢复已存比例
  const ratio = () => rt.ui.getSplit(plugin) ?? SPLIT_DEFAULT
  const wide = () => el.clientWidth >= SPLIT_MIN_WIDTH
  const range = () => {
    const { min, max } = splitRange(el.clientWidth, plugin)
    return { minSize: min, maxSize: max }
  }
  let lastWidth = -1
  /** 宽度变化时只重算拖动范围与显示比例 */
  const syncRange = () => {
    const width = el.clientWidth
    if (!splitter || width === lastWidth) return
    lastWidth = width
    splitter.patchProps({ size: ratio(), ...range() })
  }

  function layout(animate: boolean) {
    const nextSplit = opened && wide()
    const nextLayout = !opened ? 'list' : nextSplit ? 'split' : 'detail'
    // 形态没变时不动 DOM，也不读滚动位置（避免打开面板时多做一次强制布局）
    if (el.dataset.layout === nextLayout && el.childNodes.length === 1) {
      detail.classList.toggle('is-entering', animate && opened && !nextSplit)
      split = nextSplit
      if (nextSplit) syncRange()
      return
    }
    const scroller = options.scroller()
    // 列表脱离文档后 scrollTop 读作 0，只在列表还挂着时记下位置
    if (scroller && listPane.isConnected) savedTop = scroller.scrollTop
    const top = savedTop
    el.classList.toggle('is-split', nextSplit)
    el.classList.toggle('has-detail', opened)
    el.dataset.layout = !opened ? 'list' : nextSplit ? 'split' : 'detail'
    if (nextSplit) {
      if (!splitter) {
        splitter = mount(Splitter, {
          direction: 'horizontal',
          first: listPane,
          second: detail,
          defaultSize: SPLIT_DEFAULT,
          ...range(),
          size: ratio(),
          ariaLabel: tr('component.masterDetail.resize', { detail: options.detailLabel }),
          onResize: (size) => {
            rt.ui.setSplit(plugin, size === SPLIT_DEFAULT ? null : size)
            splitter?.patchProps({ size })
          }
        })
        splitter.el.classList.add('rdt-master-detail__split')
        lastWidth = el.clientWidth
      } else {
        lastWidth = -1
        syncRange()
      }
      if (el.firstChild !== splitter.el || el.childNodes.length !== 1) el.replaceChildren(splitter.el)
    } else {
      if (splitter) {
        splitter.dispose()
        splitter = null
      }
      const nodes = opened ? [detail] : [listPane]
      if (el.childNodes.length !== 1 || el.firstChild !== nodes[0]) el.replaceChildren(...nodes)
    }
    detail.classList.toggle('is-entering', animate && opened && !nextSplit)
    split = nextSplit
    // 列表在两种形态之间被移动时，浏览器会把滚动位置归零
    if (scroller && listPane.isConnected && scroller.scrollTop !== top) {
      scroller.scrollTop = top
      scroller.dispatchEvent(new Event('scroll'))
    }
  }

  function close(focus = false) {
    if (!opened) return
    opened = false
    layout(false)
    options.onClosed(focus)
  }

  // Escape（交互设计 6.2、6.4）：内层控件（确认态按钮、列设置、对话框等）先处理并消费；
  // 未被消费且详情打开时只关详情并还焦点；详情未打开时不处理，面板没有全局 Escape 关闭
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !opened) return
    event.preventDefault()
    event.stopPropagation()
    // 插件内部还有可退出的状态（如编辑态）时先退一层，再按 Escape 才关详情
    if (options.onEscape?.()) return
    close(true)
  }
  let escapeScope: HTMLElement = el
  escapeScope.addEventListener('keydown', onKeydown)

  let observeFrame = 0
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    if (observeFrame) return
    observeFrame = requestAnimationFrame(() => {
      observeFrame = 0
      if (!opened) return
      if (wide() !== split) layout(false)
      else if (split) syncRange()
    })
  })
  observer?.observe(el)
  const offReset = rt.bus.on('ui:reset', () => splitter?.patchProps({ size: SPLIT_DEFAULT }))

  layout(false)

  return {
    el,
    title,
    content,
    isOpen: () => opened,
    isSplit: () => split,
    open() {
      const first = !opened
      opened = true
      layout(first)
    },
    close,
    relayout: () => layout(false),
    focusBack() {
      const target = back?.el ?? bar.querySelector<HTMLElement>('[data-detail-close]') ?? bar.querySelector<HTMLElement>('button')
      target?.focus({ preventScroll: true })
    },
    setDetailLabel(label: string) {
      detail.setAttribute('aria-label', label)
    },
    bindEscape(scope) {
      escapeScope.removeEventListener('keydown', onKeydown)
      escapeScope = scope
      escapeScope.addEventListener('keydown', onKeydown)
    },
    dispose() {
      observer?.disconnect()
      cancelAnimationFrame(observeFrame)
      offReset()
      escapeScope.removeEventListener('keydown', onKeydown)
      splitter?.dispose()
      back?.dispose()
    }
  }
}

/**
 * 一个委托式 Tooltip：鼠标停在或焦点落在 `[data-tip]` 元素上时立即显示全文。
 * 千行表格里不必为每个单元格各挂一个 Tooltip。
 */
export function createCellTooltip(root: HTMLElement) {
  const anchor = h('span', { class: 'rdt-cell-tip-anchor', 'aria-hidden': 'true' })
  let target: HTMLElement | null = null
  const tip: ComponentHandle<TooltipProps, unknown, HTMLElement> = mount(Tooltip, { trigger: anchor, text: '', delay: 0, placement: 'top', maxWidth: 420 })
  const place = (next: HTMLElement) => {
    const box = next.getBoundingClientRect()
    const host = root.getBoundingClientRect()
    Object.assign(anchor.style, {
      left: `${box.left - host.left + root.scrollLeft}px`,
      top: `${box.top - host.top + root.scrollTop}px`,
      width: `${box.width}px`,
      height: `${box.height}px`
    })
  }
  const show = (next: HTMLElement | null) => {
    if (next === target) return
    target = next
    if (!next) {
      tip.patchProps({ open: false, text: '' })
      return
    }
    // 没被截断时不出提示
    if (next.scrollWidth <= next.clientWidth && next.dataset.tipAlways !== 'true') {
      tip.patchProps({ open: false, text: '' })
      return
    }
    if (!anchor.isConnected) root.append(anchor)
    place(next)
    // 先关后开，让浮层按新单元格重新定位
    tip.patchProps({ open: false, text: next.dataset.tip ?? '' })
    tip.patchProps({ open: true })
  }
  const find = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null)
  const over = (event: Event) => show(find(event))
  const out = (event: Event) => {
    const related = (event as PointerEvent | FocusEvent).relatedTarget
    if (related instanceof Node && target?.contains(related)) return
    show(null)
  }
  root.addEventListener('pointerover', over)
  root.addEventListener('pointerout', out)
  root.addEventListener('focusin', over)
  root.addEventListener('focusout', out)
  return {
    hide: () => show(null),
    dispose() {
      root.removeEventListener('pointerover', over)
      root.removeEventListener('pointerout', out)
      root.removeEventListener('focusin', over)
      root.removeEventListener('focusout', out)
      tip.dispose()
      anchor.remove()
    }
  }
}
