/**
 * D1 命令面板浮层控制器（里程碑 4 需求 3）。
 *
 * 形态与行为口径（PRD §4.2、设计规范 §4.4–4.10）：
 * - 面板级非模态浮层，DOM 挂在 `.rdt-panel` 内（仍是 devtools 的 DOM，宿主页面写不进去）。
 * - 透明捕获层盖住面板内容：第一次按下只关闭浮层、不穿透到下层控件；面板外（宿主页面）按下同样只关闭。
 * - 不复用 createPopup 的锚点定位，但借鉴其外部按下分层；浮层随面板几何变化重新计算位置。
 * - DOM 焦点始终留在搜索框；视觉选中行用 aria-activedescendant 同步；方向键循环导航。
 * - 危险动作两段确认：第一次回车/点击只在行内进入倒计时确认态，第二次才真正执行。
 *
 * 壳层负责条目目录、执行语义与最近使用记录；这里只管浮层交互。
 */

import {
  listPanels,
  normalizeCommandText,
  pickRecent,
  searchCommandItems,
  type CommandMatch,
  type CommandSearchItem
} from '../core/command-search'
import { tr } from '../i18n/active'
import { mount, type ComponentHandle } from './component'
import { clear, deepActiveElement, h, icon } from './dom'
import { BUTTON_CONFIRM_MS, Input, type InputProps } from './form-controls'
import { PANEL_MOVE_EVENT } from './layout-watch'
import type { IconName } from '../types'

export interface CommandPaletteEntry extends CommandSearchItem {
  /** 行首图标；缺省按分组用内置默认（circle / zap / sliders-horizontal） */
  icon?: IconName
  /** 右侧限定语：动作与配置项的所属面板名；面板条目留空 */
  qualifier?: string
  /** 名称是 i18n 键名兜底（所有层级缺失）时用 mono 渲染 */
  keyFallback?: boolean
  /** 危险动作：需要行内两段确认 */
  confirm?: boolean
  /** 动作色调：danger 常态行内图标用错误色（危险分类提示，设计规范 §4.5） */
  tone?: 'default' | 'danger'
  /** 壳层执行上下文：浮层不解读，execute 时原样回传 */
  payload?: unknown
}

export interface CommandPaletteHooks {
  /** 拉取当前目录：壳层按当前语言与注册状态构建，已合并最近使用序号 */
  items(): CommandPaletteEntry[]
  /** 执行已确认的条目（面板/配置定位或动作运行）；浮层已先行关闭 */
  execute(entry: CommandPaletteEntry): void
}

export interface CommandPaletteController {
  open(): void
  /** 关闭浮层；restoreFocus=false 时不把焦点拉回唤起处；instant 跳过淡出动画（面板整体关闭时用） */
  close(restoreFocus?: boolean, instant?: boolean): void
  toggle(): void
  isOpen(): boolean
  /** 目录、语言或面板顺序变化时重拉条目刷新结果；选中项被移除则选中下一条 */
  refresh(): void
  dispose(): void
}

interface DisplayGroup {
  id: string
  label: string
  matches: CommandMatch[]
}

const DEFAULT_ICONS: Record<string, IconName> = {
  panel: 'circle',
  action: 'zap',
  config: 'sliders-horizontal'
}

const EXIT_FADE_MS = 160

let paletteSeq = 0

function reducedMotion(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function highlightNodes(text: string, ranges: Array<[number, number]>): Array<Node | string> {
  if (!ranges.length) return [text]
  const nodes: Array<Node | string> = []
  let pos = 0
  for (const [start, end] of ranges) {
    if (start > pos) nodes.push(text.slice(pos, start))
    nodes.push(h('span', { class: 'rdt-command__hit', text: text.slice(start, end) }))
    pos = end
  }
  if (pos < text.length) nodes.push(text.slice(pos))
  return nodes
}

/**
 * 命令面板宽度（设计规范 §4.2 第 1 条 / M4-05）：整个面板**外框**宽度的 88%，上限 560px。
 * 浮层百分比在面板内盒（padding box）起算会系统性小 88%×2px（两侧 1px 边框），
 * 因此宽度按外框测量值（offsetWidth）计算后以像素写入，不依赖 CSS 百分比。
 */
export function commandWidthForPanel(panelOuterWidth: number): number {
  // 保留两位小数：乘积数学上最多两位小数，四舍五入消去浮点尾差，写出的内联值干净确定
  return Math.min(Math.round(panelOuterWidth * 0.88 * 100) / 100, 560)
}

/** 结果行截断优先级（设计规范 §4.4 / 根目录 §2.12）：先隐藏说明，再省略限定语，最后才截断名称。 */
export type CommandRowFit = 'full' | 'no-desc' | 'compact'

export interface CommandRowMeasure {
  /** 行内容盒可用宽（clientWidth − 左右 padding） */
  avail: number
  /** 行首图标宽（固定不缩） */
  iconW: number
  /** 名称自然宽（scrollWidth） */
  nameW: number
  /** 命中说明自然宽；无说明时为 0 */
  descW: number
  /** 右侧限定语自然宽（含自身 padding-left）；无限定语时为 0 */
  qualW: number
  /** flex gap */
  gap: number
}

/**
 * 纯几何判定：说明与限定语是「全显或全隐」，名称永远可以尾部省略兜底。
 * 依次尝试 全显 → 藏说明 → 藏说明+限定语；0.5px 容差与顶栏品牌区同一口径（subpixel 抖动）。
 */
export function fitCommandRow(measure: CommandRowMeasure): CommandRowFit {
  const { avail, iconW, nameW, descW, qualW, gap } = measure
  const needed = (showDesc: boolean, showQual: boolean): number => {
    let items = 2 // 图标 + 名称
    let width = iconW + nameW
    if (showDesc && descW > 0) {
      items += 1
      width += descW
    }
    if (showQual && qualW > 0) {
      items += 1
      width += qualW
    }
    return width + gap * (items - 1)
  }
  if (needed(true, true) <= avail + 0.5) return 'full'
  if (needed(false, true) <= avail + 0.5) return 'no-desc'
  return 'compact'
}

export function createCommandPalette(panel: HTMLElement, hooks: CommandPaletteHooks): CommandPaletteController {
  const instanceId = ++paletteSeq
  const doc = panel.ownerDocument

  let openState = false
  let disposed = false
  let layer: HTMLElement | null = null
  let inputEl: HTMLInputElement | null = null
  let resultsEl: HTMLElement | null = null
  let statusEl: HTMLElement | null = null
  let dialogEl: HTMLElement | null = null
  let invoker: HTMLElement | null = null
  let resizeObserver: ResizeObserver | null = null
  let flat: CommandMatch[] = []
  let inputView: ComponentHandle<InputProps, { input: string; change: string; enter: string }, HTMLElement> | null = null
  let selectedKey: string | null = null
  let armedKey: string | null = null
  let armedTimer: ReturnType<typeof setTimeout> | undefined
  let lastAnnounced = ''
  const rows = new Map<string, HTMLElement>()
  const rowGroups = new Map<string, string>()

  // ---------------------------------------------------------------- 小工具

  function ownerDocument(): Document {
    return doc
  }

  function activeInsideLayer(): boolean {
    if (!layer) return false
    const active = deepActiveElement(ownerDocument())
    return !!active && layer.contains(active)
  }

  function scrollRowIntoView(row: HTMLElement): void {
    try {
      row.scrollIntoView?.({ block: 'nearest' })
    } catch {
      /* jsdom 等环境无布局，忽略 */
    }
  }

  // ----------------------------------------------------------------  armed

  function disarm(): void {
    if (armedTimer !== undefined) {
      clearTimeout(armedTimer)
      armedTimer = undefined
    }
    if (!armedKey) return
    const key = armedKey
    armedKey = null
    repaintRow(key)
  }

  function arm(key: string): void {
    disarm()
    armedKey = key
    armedTimer = setTimeout(() => {
      armedTimer = undefined
      if (armedKey === key) {
        armedKey = null
        repaintRow(key)
      }
    }, BUTTON_CONFIRM_MS)
    repaintRow(key)
    announce(tr('command.confirmAgain'))
  }

  /** 行交互：悬停即选中，点击等同回车（PRD §4.3.7）；render 与就地重绘共用 */
  function wireRow(row: HTMLElement, key: string): void {
    row.addEventListener('mouseenter', () => select(key, false))
    row.addEventListener('click', () => {
      select(key, false)
      activateSelected()
    })
  }

  /** 就地重绘单行（armed 态切换时避免整表重建） */
  function repaintRow(key: string): void {
    const row = rows.get(key)
    if (!row) return
    const match = flat.find((candidate) => candidate.item.key === key)
    if (!match) return
    const fresh = buildRow(match, row.id, rowGroups.get(key) ?? match.item.kind)
    wireRow(fresh, key)
    row.replaceWith(fresh)
    rows.set(key, fresh)
    syncSelected()
    // 新行元素不携带上一轮的隐藏状态，armed 换上的确认提示也更长，需要重新适配
    fitRows()
  }

  // ----------------------------------------------------------------  渲染

  function buildGroups(entries: CommandPaletteEntry[], rawQuery: string): DisplayGroup[] {
    if (!normalizeCommandText(rawQuery)) {
      const recent = pickRecent(entries, 5)
      if (recent.length) return [{ id: 'recent', label: tr('command.recent'), matches: recent }]
      return [{ id: 'panel', label: tr('command.panels'), matches: listPanels(entries) }]
    }
    const labels: Record<string, string> = {
      panel: tr('command.panels'),
      action: tr('command.actions'),
      config: tr('command.config')
    }
    return searchCommandItems(entries, rawQuery, { perGroup: 10 }).map((group) => ({
      id: group.kind,
      label: labels[group.kind],
      matches: group.matches
    }))
  }

  function buildRow(match: CommandMatch, id: string, groupId: string): HTMLElement {
    const entry = match.item as CommandPaletteEntry
    const armed = armedKey === entry.key
    const nameSpan = h(
      'span',
      {
        class: `rdt-command__name${entry.keyFallback ? ' rdt-command__name--key' : ''}`,
        title: entry.name
      },
      highlightNodes(entry.name, match.nameRanges)
    )
    const children: HTMLElement[] = [
      h('span', { class: 'rdt-command__row-icon', 'aria-hidden': 'true' }, [
        icon(entry.icon ?? DEFAULT_ICONS[entry.kind] ?? 'circle', 'sm', 2)
      ]),
      nameSpan
    ]
    // 屏幕阅读器名称不受空间不足时的视觉隐藏影响：始终给全量信息（根目录设计规范 §2.12）
    const spoken: string[] = [entry.name]
    if (match.descriptionHit && entry.description) {
      spoken.push(entry.description)
      children.push(
        h(
          'span',
          { class: 'rdt-command__desc', title: entry.description },
          highlightNodes(entry.description, match.descriptionRanges)
        )
      )
    }
    let qualifier = entry.qualifier ?? ''
    if (groupId === 'recent' && !qualifier) qualifier = tr('command.panels')
    const qualifierText = armed ? tr('command.confirmAgain') : qualifier
    if (qualifierText) {
      spoken.push(qualifierText)
      children.push(
        h('span', {
          class: 'rdt-command__qualifier',
          text: qualifierText,
          title: qualifierText
        })
      )
    }
    if (armed) {
      children.push(h('span', { class: 'rdt-command__countdown', 'aria-hidden': 'true' }))
    }
    return h(
      'div',
      {
        class: `rdt-command__row${armed ? ' is-armed' : ''}`,
        id,
        role: 'option',
        'aria-selected': 'false',
        'aria-label': spoken.join(' '),
        dataset: { key: entry.key, kind: entry.kind, tone: entry.tone ?? 'default' }
      },
      children
    )
  }

  function announce(text: string): void {
    if (!statusEl || text === lastAnnounced) return
    lastAnnounced = text
    statusEl.textContent = text
  }

  function syncSelected(): void {
    let selectedId = ''
    for (const [key, row] of rows) {
      const selected = key === selectedKey
      row.setAttribute('aria-selected', selected ? 'true' : 'false')
      if (selected) selectedId = row.id
    }
    if (inputEl) {
      if (selectedId) inputEl.setAttribute('aria-activedescendant', selectedId)
      else inputEl.removeAttribute('aria-activedescendant')
    }
  }

  function select(key: string | null, scroll = false): void {
    if (key === selectedKey) return
    if (armedKey && key !== armedKey) disarm()
    selectedKey = key
    syncSelected()
    if (scroll && key) {
      const row = rows.get(key)
      if (row) scrollRowIntoView(row)
    }
  }

  function render(resetSelection: boolean): void {
    if (!openState || !resultsEl || !inputEl) return
    const prevIndex = selectedKey ? flat.findIndex((match) => match.item.key === selectedKey) : -1
    const entries = hooks.items()
    const groups = buildGroups(entries, inputEl.value)
    flat = groups.flatMap((group) => group.matches)

    // 选中项解析：输入变化/重新打开 → 第一条；数据刷新 → 保住原键，被移除则选中下一条
    if (resetSelection) {
      selectedKey = flat.length ? flat[0].item.key : null
    } else if (selectedKey && flat.some((match) => match.item.key === selectedKey)) {
      // 保留
    } else if (flat.length) {
      const at = prevIndex >= 0 ? Math.min(prevIndex, flat.length - 1) : 0
      selectedKey = flat[at].item.key
    } else {
      selectedKey = null
    }
    // 被刷新挤掉的 armed 行自动取消
    if (armedKey && !flat.some((match) => match.item.key === armedKey)) disarm()

    clear(resultsEl)
    rows.clear()
    if (!flat.length) {
      resultsEl.appendChild(h('div', { class: 'rdt-command__empty', text: tr('command.empty') }))
    }
    let index = 0
    for (const group of groups) {
      if (!group.matches.length) continue
      const headingId = `rdt-cmd${instanceId}-g${group.id}`
      const section = h('div', { class: 'rdt-command__section', role: 'group', 'aria-labelledby': headingId })
      section.appendChild(h('div', { class: 'rdt-command__heading', id: headingId, text: group.label }))
      for (const match of group.matches) {
        const rowId = `rdt-cmd${instanceId}-o${index++}`
        const row = buildRow(match, rowId, group.id)
        wireRow(row, match.item.key)
        rows.set(match.item.key, row)
        rowGroups.set(match.item.key, group.id)
        section.appendChild(row)
      }
      resultsEl.appendChild(section)
    }
    syncSelected()
    announce(flat.length ? tr('command.results', { count: flat.length }) : tr('command.noResults'))
    fitRows()
  }

  // ----------------------------------------------------------------  行截断优先级

  /**
   * 结果行空间适配（设计规范 §4.4 / 根目录 §2.12）：先隐藏命中说明，再省略右侧限定语，最后才截断名称。
   * 说明与限定语全显或全隐（hidden），名称用既有 text-overflow 尾部省略兜底；
   * 被隐藏的信息经行 title（换行拼接被隐藏部分）与行上始终全量的 aria-label 保留。
   * 测量前先把上一次隐藏的显形（display:none 量不到自然宽），读、算、写分三段批处理，
   * 同一同步任务内完成，不会逐行强制回流、也无中间态闪烁。
   */
  function fitRows(): void {
    if (!openState || !resultsEl) return
    const rowList = [...rows.values()]
    if (!rowList.length) return

    // 段 1：全部显形（重绘 / 几何变化后的再测量必须基于自然宽）
    for (const row of rowList) {
      const desc = row.querySelector<HTMLElement>('.rdt-command__desc')
      const qualifier = row.querySelector<HTMLElement>('.rdt-command__qualifier')
      if (desc) desc.hidden = false
      if (qualifier) qualifier.hidden = false
    }

    // 段 2：一次性读取布局（行间缓存行级常量：同行同 padding / gap）
    let padX = 0
    let gap = 0
    const first = rowList[0]
    if (typeof getComputedStyle === 'function') {
      const cs = getComputedStyle(first)
      padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
      gap = parseFloat(cs.columnGap || cs.gap) || 0
    }
    interface RowMeasure {
      row: HTMLElement
      desc: HTMLElement | null
      qualifier: HTMLElement | null
      measure: CommandRowMeasure
    }
    const measured: RowMeasure[] = rowList.map((row) => {
      const iconEl = row.querySelector<HTMLElement>('.rdt-command__row-icon')
      const nameEl = row.querySelector<HTMLElement>('.rdt-command__name')
      const desc = row.querySelector<HTMLElement>('.rdt-command__desc')
      const qualifier = row.querySelector<HTMLElement>('.rdt-command__qualifier')
      return {
        row,
        desc,
        qualifier,
        measure: {
          avail: row.clientWidth - padX,
          iconW: iconEl?.offsetWidth ?? 0,
          nameW: nameEl?.scrollWidth ?? 0,
          descW: desc?.scrollWidth ?? 0,
          qualW: qualifier?.scrollWidth ?? 0,
          gap
        }
      }
    })

    // 段 3：统一写回显隐与 title
    for (const { row, desc, qualifier, measure } of measured) {
      const fit = fitCommandRow(measure)
      const hiddenText: string[] = []
      if (desc) {
        desc.hidden = fit !== 'full'
        if (desc.hidden && desc.textContent) hiddenText.push(desc.textContent)
      }
      if (qualifier) {
        qualifier.hidden = fit === 'compact'
        if (qualifier.hidden && qualifier.textContent) hiddenText.push(qualifier.textContent)
      }
      if (hiddenText.length) row.title = hiddenText.join('\n')
      else row.removeAttribute('title')
    }
  }

  // ----------------------------------------------------------------  执行

  function activateSelected(): void {
    const match = flat.find((candidate) => candidate.item.key === selectedKey)
    if (!match) return
    const entry = match.item as CommandPaletteEntry
    if (entry.confirm) {
      if (armedKey !== entry.key) {
        arm(entry.key)
        return
      }
      // 第二次确认：先关闭并恢复焦点，再真正执行
      close()
      hooks.execute(entry)
      return
    }
    if (entry.kind === 'action') {
      // 普通动作：先关闭浮层、恢复唤起前焦点，再执行（动作自身弹的对话框落在恢复后的焦点上下文里）
      close()
    } else {
      // 面板 / 配置定位：关闭但不把焦点拉回唤起处，由壳层把焦点送进目标面板或控件
      close(false)
    }
    hooks.execute(entry)
  }

  function moveSelection(delta: number): void {
    if (!flat.length) return
    const current = selectedKey ? flat.findIndex((match) => match.item.key === selectedKey) : -1
    const next = (current + delta + flat.length) % flat.length
    select(flat[next].item.key, true)
  }

  // ----------------------------------------------------------------  键盘

  function onKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        event.stopPropagation()
        moveSelection(1)
        break
      case 'ArrowUp':
        event.preventDefault()
        event.stopPropagation()
        moveSelection(-1)
        break
      case 'Enter':
        event.preventDefault()
        event.stopPropagation()
        // 长按回车的自动重复不算第二次确认（危险动作必须两次独立按键）
        if (!event.repeat) activateSelected()
        break
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        close()
        break
      case 'Tab':
        // 焦点不离开命令面板：没有可停靠的第二个控件，保持在搜索框。
        // 与方向键 / Enter / Esc 一样 stopPropagation：被命令面板处理的键不触发宿主快捷键监听（PRD §4.5、UT-M4-57）
        event.preventDefault()
        event.stopPropagation()
        break
      default:
        break
    }
  }

  function onInput(): void {
    // 修改关键词即取消待确认
    disarm()
    render(true)
  }

  // ----------------------------------------------------------------  几何

  /** 由打开、PANEL_MOVE_EVENT（过渡起点，兜底）与 ResizeObserver（逐帧到最终尺寸，M4-06）触发；幂等 */
  function applyGeometry(): void {
    if (!dialogEl) return
    const header = panel.querySelector<HTMLElement>('.rdt-panel__header')
    const headerBottom = header ? header.offsetHeight : 0
    dialogEl.style.marginTop = `${headerBottom + 12}px`
    const maxHeight = panel.clientHeight - headerBottom - 24
    dialogEl.style.maxHeight = `${Math.max(120, maxHeight)}px`
    // M4-05：宽度按面板外框（border box）88% 写死像素；百分比起算盒是面板内盒会系统性偏小。
    // jsdom 等无布局环境测得 0 时不写内联宽度，退回 CSS width:88% 兜底。
    const outerWidth = panel.offsetWidth
    if (outerWidth > 0) dialogEl.style.width = `${commandWidthForPanel(outerWidth)}px`
    else dialogEl.style.removeProperty('width')
    // 宽度变化后行内容空间随之变化，重新适配截断优先级
    fitRows()
  }

  // ----------------------------------------------------------------  开合

  function onLayerPointerdown(event: PointerEvent): void {
    if (event.target !== layer) return
    // 透明捕获层：第一次按下只关闭、不穿透（设计规范 §4.2 第 7 条）。
    // 本次手势后续的 mousedown/pointerup/mouseup/click 由 document 捕获监听一并吞掉，
    // 否则浮层在 pointerdown 即移除后，click 会落到下层行或按钮上。
    event.preventDefault()
    armGestureSwallow()
    close()
  }

  /** 关闭手势的残余事件吞并标记：pointerup/mouseup/click 属于同一次按下，不得触发下层或宿主控件 */
  let gestureSwallow = false

  function swallowEvent(event: Event): void {
    event.preventDefault()
    event.stopPropagation()
  }

  function pathHitLayer(event: Event): boolean {
    if (!layer || typeof event.composedPath !== 'function') return false
    return event.composedPath().includes(layer)
  }

  function onDocumentPointerdown(event: PointerEvent): void {
    if (!openState) {
      gestureSwallow = false
      return
    }
    if (pathHitLayer(event)) return
    // 浮层外任何位置（宿主页面、悬浮球、其它实例）按下：只关闭，事件不下发（PRD §4.3.2、测试 UT-M4-28）
    swallowEvent(event)
    armGestureSwallow()
    close()
  }

  /** mousedown / pointerup / mouseup / click 共用：浮层仍开时吞外部事件；关闭手势的残余事件同样吞掉 */
  function onDocumentGestureEvent(event: Event): void {
    if (openState) {
      if (pathHitLayer(event)) return
      swallowEvent(event)
      return
    }
    if (gestureSwallow) {
      swallowEvent(event)
      if (event.type === 'click') endGestureSwallow()
    }
  }

  let swallowResetTimer: ReturnType<typeof setTimeout> | undefined

  function endGestureSwallow(): void {
    gestureSwallow = false
    if (swallowResetTimer !== undefined) {
      clearTimeout(swallowResetTimer)
      swallowResetTimer = undefined
    }
  }

  /** 残余吞并的兜底时限：手势被拖断（无 click）时不能永久吞掉后续合成点击 */
  function armGestureSwallow(): void {
    gestureSwallow = true
    if (swallowResetTimer !== undefined) clearTimeout(swallowResetTimer)
    swallowResetTimer = setTimeout(() => {
      swallowResetTimer = undefined
      gestureSwallow = false
    }, 800)
  }

  const GESTURE_EVENTS = ['mousedown', 'pointerup', 'mouseup', 'click'] as const

  // 文档级捕获监听常驻（控制器创建即绑定，dispose 才解绑）：关闭手势的残余事件在浮层关闭后仍要吞完，
  // 若随关闭解绑，pointerup / click 会漏到下层行、按钮或宿主页面上（UT-M4-28）。
  ownerDocument().addEventListener('pointerdown', onDocumentPointerdown, true)
  for (const type of GESTURE_EVENTS) ownerDocument().addEventListener(type, onDocumentGestureEvent, true)

  function unbindDocumentGesture(): void {
    ownerDocument().removeEventListener('pointerdown', onDocumentPointerdown, true)
    for (const type of GESTURE_EVENTS) ownerDocument().removeEventListener(type, onDocumentGestureEvent, true)
  }

  function onPalettePointerdown(event: PointerEvent): void {
    // 点击行、空白与清除按钮时不把 DOM 焦点从搜索框夺走
    if (inputEl && event.target !== inputEl) event.preventDefault()
  }

  function open(): void {
    if (openState || disposed) return
    // 快速关开时清掉仍在淡出动画里的旧浮层
    panel.querySelectorAll('.rdt-command-layer').forEach((el) => el.remove())

    invoker = deepActiveElement(ownerDocument())
    openState = true
    selectedKey = null
    armedKey = null
    lastAnnounced = ''

    layer = h('div', { class: 'rdt-command-layer' })
    dialogEl = h('div', {
      class: 'rdt-command',
      role: 'dialog',
      'aria-label': tr('command.title')
    })

    const search = h('div', { class: 'rdt-command__search' })
    // 标准高度 Input（--rdt-control-h，设计规范 §4.3 第 1 条），不用 sm 档
    inputView = mount(Input, {
      type: 'search',
      prefixIcon: 'search',
      ariaLabel: tr('command.title'),
      placeholder: tr('command.placeholder'),
      onInput
    })
    search.appendChild(inputView.el)
    inputEl = inputView.el.querySelector('input')
    const listboxId = `rdt-cmd${instanceId}-list`
    if (inputEl) {
      inputEl.setAttribute('role', 'combobox')
      inputEl.setAttribute('aria-expanded', 'true')
      inputEl.setAttribute('aria-controls', listboxId)
      inputEl.setAttribute('aria-autocomplete', 'list')
      inputEl.setAttribute('aria-keyshortcuts', 'Control+K Meta+K')
      inputEl.autocapitalize = 'off'
      inputEl.autocomplete = 'off'
      inputEl.spellcheck = false
      inputEl.addEventListener('keydown', onKeydown)
    }

    resultsEl = h('div', { class: 'rdt-command__results', role: 'listbox', id: listboxId, 'aria-label': tr('command.title') })
    statusEl = h('div', { class: 'rdt-sr-only', 'aria-live': 'polite' })

    dialogEl.appendChild(search)
    dialogEl.appendChild(resultsEl)
    dialogEl.appendChild(statusEl)
    layer.appendChild(dialogEl)
    panel.appendChild(layer)

    layer.addEventListener('pointerdown', onLayerPointerdown)
    dialogEl.addEventListener('pointerdown', onPalettePointerdown)
    // PANEL_MOVE_EVENT 在几何变更开始时同步派发（M4-06）：面板宽 / 高有 CSS transition，
    // 此时采样到的只是过渡早期尺寸，必须靠 ResizeObserver 逐帧跟踪到过渡结束做最终校正；
    // 事件监听保留为无 ResizeObserver 环境（jsdom / 旧浏览器）的兜底，两条路径写的是同一几何，幂等。
    panel.addEventListener(PANEL_MOVE_EVENT, applyGeometry)
    if (typeof ResizeObserver === 'function') {
      // 只在浮层打开期间观察；浮层在面板内绝对定位、不回影响面板尺寸，无 RO 环路
      resizeObserver = new ResizeObserver(() => applyGeometry())
      resizeObserver.observe(panel)
    }

    applyGeometry()
    render(true)
    inputEl?.focus()
  }

  function close(restoreFocus = true, instant = false): void {
    if (!openState) return
    const focusInside = activeInsideLayer()
    openState = false
    disarm()
    panel.removeEventListener(PANEL_MOVE_EVENT, applyGeometry)
    resizeObserver?.disconnect()
    resizeObserver = null
    const leaving = layer
    layer = null
    flat = []
    rows.clear()
    rowGroups.clear()
    selectedKey = null
    inputEl = null
    inputView = null
    resultsEl = null
    if (leaving) {
      if (instant || reducedMotion()) {
        leaving.remove()
      } else {
        leaving.classList.add('is-leaving')
        leaving.style.pointerEvents = 'none'
        setTimeout(() => leaving.remove(), EXIT_FADE_MS)
      }
    }
    if (restoreFocus && focusInside && invoker && invoker.isConnected) {
      invoker.focus()
    }
    invoker = null
  }

  return {
    open,
    close,
    toggle() {
      if (openState) close()
      else open()
    },
    isOpen: () => openState,
    refresh() {
      if (!openState) return
      if (dialogEl) dialogEl.setAttribute('aria-label', tr('command.title'))
      // 走组件 patchProps：Input 重绘时才不会把本地化文案冲掉
      inputView?.patchProps({ placeholder: tr('command.placeholder'), ariaLabel: tr('command.title') })
      render(false)
    },
    dispose() {
      if (disposed) return
      disposed = true
      close(false, true)
      unbindDocumentGesture()
      endGestureSwallow()
      panel.querySelectorAll('.rdt-command-layer').forEach((el) => el.remove())
    }
  }
}
