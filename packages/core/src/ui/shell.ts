import styles from '../styles/index.less?inline'
import type {
  ConfigValue,
  DefaultCorner,
  DevtoolsPlugin,
  DevtoolsTheme,
  PanelPosition,
  PanelSize,
  PluginContext,
  ToastTone,
  ValueMap
} from '../types'
import type { Runtime } from '../core/runtime'
import { copyText } from '../core/storage'
import { mount, type ComponentHandle } from './component'
import { clear, h, icon } from './dom'
import { PANEL_MOVE_EVENT } from './layout-watch'
import { Tooltip, type TooltipProps } from './overlays'
import { SideNav, TitleBar, WindowControls, type SideNavProps, type TitleBarProps, type WindowControlsProps } from './shell-chrome'
import { MIN_PANEL_HEIGHT, MIN_PANEL_WIDTH, SAFE_GAP, maximizedRect, pickMaximizeAnchor, type PanelRect } from './maximize'

export interface ShellUiState {
  theme: DevtoolsTheme
  size: PanelSize
  panelDimensions: { width: number; height: number } | null
  /** 是否收起为迷你胶囊 */
  collapsed: boolean
  /** 是否放大至视口安全区 */
  maximized: boolean
  /** 侧栏是否展开为图标+名称；默认收起。会话内记忆。 */
  railExpanded: boolean
  /** 收起胶囊的自由停放坐标 */
  collapsedPos?: PanelPosition | null
  /** 展开面板的自由拖拽坐标；null 表示停靠在默认角（出厂为左下角）并与悬浮球错开 */
  panelPos: PanelPosition | null
  /** 悬浮球空闲 4s 自动向吸附边轻度半隐 */
  autoTuck: boolean
  activePlugin: string
  launcher: PanelPosition | null
  /** 网络列表栏占比（百分比），未拖过为 null */
  splitNetwork?: number | null
  /** 存储列表栏占比（百分比），未拖过为 null */
  splitStorage?: number | null
}

export interface SizeSpec {
  fontSize: number
  width: number
  height: number
  collapsedWidth: number
  collapsedHeight: number
  rowHeight: number
}

export const PANEL_SIZE_SPECS: Record<PanelSize, SizeSpec> = {
  sm: { fontSize: 12, width: 320, height: 360, collapsedWidth: 228, collapsedHeight: 32, rowHeight: 26 },
  md: { fontSize: 14, width: 420, height: 460, collapsedWidth: 264, collapsedHeight: 38, rowHeight: 32 },
  lg: { fontSize: 16, width: 640, height: 560, collapsedWidth: 304, collapsedHeight: 44, rowHeight: 36 }
}

interface PluginEntry {
  plugin: DevtoolsPlugin
  view: HTMLElement
  railButton: HTMLButtonElement
  badgeEl: HTMLElement | null
  disposers: Array<() => void>
  activateHandlers: Set<() => void>
  mounted: boolean
}

const DEFAULT_RIGHT_GAP = 12
const DEFAULT_BOTTOM_OFFSET = 56
const RESIZE_HANDLES = {
  top: [0, -1],
  bottom: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  'top-left': [-1, -1],
  'top-right': [1, -1],
  'bottom-left': [-1, 1],
  'bottom-right': [1, 1]
} as const
const LAUNCHER_MARGIN = 12
const LAUNCHER_SIZE = 36
const SNAP_THRESHOLD = 46
const IDLE_TUCK_MS = 4000
const PULSE_THROTTLE_MS = 600

export function resolveDefaultCorner(value: unknown): DefaultCorner {
  if (value === 'top-left' || value === 'top-right' || value === 'bottom-left' || value === 'bottom-right') {
    return value
  }
  return 'bottom-left'
}


function sanitizeTokenName(raw: string): string | null {
  const name = raw.startsWith('--rdt-') ? raw : raw.startsWith('--') ? null : `--rdt-${raw}`
  if (!name || !/^--rdt-[a-zA-Z0-9_-]+$/.test(name)) return null
  return name
}

function sanitizeCssValue(raw: string): string {
  return String(raw).replace(/[{}<>\\;]/g, '').trim()
}

export class Shell {
  readonly root: HTMLElement
  private styleEl: HTMLStyleElement
  private launcher: HTMLButtonElement
  private launcherPulse: HTMLElement
  private launcherStatus: HTMLElement
  private launcherBadge: HTMLElement
  private launcherPill: HTMLElement
  private pillNav: HTMLElement
  private panel: HTMLElement
  private headerEl: HTMLElement
  private rail: HTMLElement
  private railIndicator: HTMLElement
  private titleEl: HTMLElement
  private subtitleEl: HTMLElement
  private bodyEl: HTMLElement
  private themeButton: HTMLButtonElement
  private titleBar: ComponentHandle<TitleBarProps, Record<never, never>>
  private windowControls: ComponentHandle<WindowControlsProps, Record<never, never>>
  private sideNav: ComponentHandle<SideNavProps, Record<never, never>>
  private titleTooltip: { dispose(): void; setProps(props: TooltipProps): void }
  private themeTip?: { dispose(): void }
  private railTips: Array<{ dispose(): void }> = []
  private toastsEl: HTMLElement
  private statusNet: HTMLElement
  private statusLogs: HTMLElement
  private statusCapture: HTMLButtonElement
  private entries = new Map<string, PluginEntry>()
  private emptyView: HTMLElement | null = null
  private openState = false
  private activeId = ''
  private visibleEntry: PluginEntry | undefined
  private listeners: Array<() => void> = []
  private timers = new Set<ReturnType<typeof setTimeout>>()
  private tuckTimer: ReturnType<typeof setTimeout> | null = null
  private pillOpenTimer: ReturnType<typeof setTimeout> | null = null
  private pillCloseTimer: ReturnType<typeof setTimeout> | null = null
  private pillVisible = false
  private lastNetTotal = 0
  private lastErrorCount = 0
  private lastPulseAt = 0
  private mediaQuery?: MediaQueryList
  private onMediaChange = () => this.applyTheme()
  private suppressedClick = false
  private suppressedHeaderDblClick = false
  private finishPanelResize?: () => void

  constructor(
    private shadow: ShadowRoot,
    private rt: Runtime,
    private ui: ShellUiState,
    private saveUi: (patch: Partial<ShellUiState>) => void
  ) {
    this.styleEl = document.createElement('style')
    const nonce = this.resolveNonce()
    if (nonce) {
      this.styleEl.nonce = nonce
      this.styleEl.setAttribute('nonce', nonce)
    }
    this.syncCustomThemeStyles()
    shadow.appendChild(this.styleEl)

    this.root = h('div', {
      class: 'rdt-root',
      dataset: { size: ui.size }
    })
    shadow.appendChild(this.root)

    const env = this.envLabel()

    this.themeButton = h('button', {
      class: 'rdt-iconbtn rdt-rail__theme',
      type: 'button',
      'aria-label': '切换主题',
      onClick: () => this.toggleTheme()
    })
    this.windowControls = mount(WindowControls, {
      collapsed: ui.collapsed,
      maximized: ui.maximized,
      onMinimize: () => this.rt.ui.setCollapsed(true),
      onExpand: () => this.rt.ui.setCollapsed(false),
      onToggleMaximize: () => this.rt.ui.setMaximized(!this.ui.maximized),
      onClose: () => this.close()
    })

    this.launcherPulse = h('span', { class: 'rdt-launcher__pulse', 'aria-hidden': 'true' })
    this.launcherStatus = h('span', {
      class: 'rdt-launcher__status',
      dataset: { state: 'capturing' },
      'aria-hidden': 'true'
    })
    this.launcherBadge = h('span', { class: 'rdt-launcher__badge' })
    this.launcherBadge.style.display = 'none'

    this.launcher = h(
      'button',
      {
        class: 'rdt-launcher',
        type: 'button',
        title: `${this.rt.options.appName} · 开发者工具`,
        'aria-label': '打开 Rinova 开发者工具',
        'aria-expanded': 'false',
        'data-open': 'false',
        'data-tucked': 'false'
      },
      [
        this.launcherPulse,
        h('span', { class: 'rdt-launcher__icon' }, icon('terminal', 15, 2)),
        this.launcherStatus,
        this.launcherBadge
      ]
    )

    this.pillNav = h('div', { class: 'rdt-launcher-pill__nav' })
    this.launcherPill = h(
      'div',
      {
        class: 'rdt-launcher-pill',
        role: 'toolbar',
        'aria-label': '开发者工具快捷入口'
      },
      [
        h('span', { class: 'rdt-launcher-pill__env' }, [
          h('span', {
            class: 'rdt-launcher-pill__dot',
            dataset: { local: env.local ? 'true' : 'false' }
          }),
          h('span', { text: env.label })
        ]),
        this.pillNav
      ]
    )

    this.railIndicator = h('span', { class: 'rdt-rail__indicator', 'aria-hidden': 'true' })
    this.sideNav = mount(SideNav, {
      expanded: ui.railExpanded,
      expandable: ui.size !== 'sm',
      indicator: this.railIndicator,
      onToggleExpand: () => this.rt.ui.setRailExpanded(!this.ui.railExpanded)
    })
    this.rail = this.sideNav.el
    this.titleEl = h('h2', { class: 'rdt-content__title', text: '' })
    this.subtitleEl = h('p', { class: 'rdt-content__subtitle', text: '' })
    this.bodyEl = h('div', { class: 'rdt-content__body' })
    this.statusNet = h('span', { class: 'rdt-statusbar__item' })
    this.statusLogs = h('span', { class: 'rdt-statusbar__item' })
    this.statusCapture = h('button', {
      class: 'rdt-statusbar__item rdt-statusbar__capture',
      type: 'button',
      title: '暂停 / 恢复网络采集',
      onClick: () => {
        this.rt.network.setCapturing(!this.rt.network.capturing())
        this.refreshBadges()
      }
    })
    this.toastsEl = h('div', { class: 'rdt-toasts', role: 'status', 'aria-live': 'polite' })

    this.titleBar = mount(TitleBar, {
      appName: this.rt.options.appName,
      envLabel: env.label,
      envLocal: env.local,
      pageTitle: '',
      pageSubtitle: '',
      actions: this.windowControls.el,
      collapsed: ui.collapsed,
      maximized: ui.maximized,
      onDblClick: () => {
        if (this.suppressedHeaderDblClick || this.ui.collapsed) return
        this.rt.ui.setMaximized(!this.ui.maximized)
      }
    })
    this.headerEl = this.titleBar.el
    const mountedTitle = this.headerEl.querySelector('.rdt-content__title')
    const mountedSubtitle = this.headerEl.querySelector('.rdt-content__subtitle')
    if (mountedTitle instanceof HTMLElement) this.titleEl = mountedTitle
    if (mountedSubtitle instanceof HTMLElement) this.subtitleEl = mountedSubtitle
    this.titleTooltip = mount(Tooltip, { trigger: this.titleEl, text: '', delay: 0, placement: 'bottom' })

    this.panel = h(
      'section',
      {
        class: 'rdt-panel',
        role: 'region',
        'data-size': ui.size,
        'data-collapsed': String(ui.collapsed),
        'data-corner': resolveDefaultCorner(this.rt.options.defaultCorner),
        'data-maximized': String(ui.maximized),
        'aria-label': 'Rinova 开发者工具'
      },
      [
        this.headerEl,
        h('div', { class: 'rdt-main' }, [this.rail, h('div', { class: 'rdt-content' }, [this.bodyEl])]),
        h('footer', { class: 'rdt-statusbar' }, [
          this.statusCapture,
          this.statusNet,
          this.statusLogs
        ]),
        ...Object.entries(RESIZE_HANDLES).map(([edge, [horizontal, vertical]]) => {
          const handle = h('div', {
            class: 'rdt-panel__resize',
            'data-edge': edge,
            'aria-hidden': 'true'
          })
          handle.addEventListener('pointerdown', (event) => {
            this.startPanelResize(event, handle, horizontal, vertical)
          })
          return handle
        })
      ]
    )

    this.root.append(this.panel, this.launcherPill, this.launcher, this.toastsEl)

    this.lastNetTotal = this.rt.network.entries().length
    this.lastErrorCount = this.computeErrorCount()

    this.applyPanelGeometry()
    this.applyTheme()
    this.syncWindowControls()
    this.bindLauncher()
    this.bindPanelDrag()
    this.bindGlobal()

    this.listeners.push(
      rt.network.subscribeChange(() => {
        this.onNetworkActivity()
        this.refreshBadges()
      }),
      rt.logs.subscribeChange(() => this.refreshBadges()),
      rt.bus.on('network:change', () => this.refreshBadges()),
      rt.bus.on('log:change', () => this.refreshBadges()),
      rt.bus.on('ui:themes', () => {
        this.syncCustomThemeStyles()
        this.applyTheme()
      }),
      rt.bus.on('ui:theme', () => this.applyTheme()),
      rt.bus.on('ui:size', ({ size, prev }: { size: PanelSize; prev: PanelSize }) => {
        this.onSizeTransition(size, prev)
      }),
      rt.bus.on('ui:collapsed', ({ collapsed }: { collapsed: boolean }) => {
        this.onCollapsedTransition(collapsed)
      }),
      rt.bus.on('ui:maximized', ({ maximized }: { maximized: boolean }) => {
        this.onMaximizedTransition(maximized)
      }),
      rt.bus.on('ui:rail', ({ expanded }: { expanded: boolean }) => {
        this.onRailExpandedTransition(expanded)
      }),
      rt.bus.on('ui:autotuck', ({ autoTuck }: { autoTuck: boolean }) => {
        this.ui.autoTuck = autoTuck
        if (!autoTuck) this.wakeLauncher(0)
        else this.scheduleTuck()
      }),
      rt.bus.on('ui:pos', () => {
        this.finishPanelResize?.()
        if (!this.ui.panelPos) {
          this.ui.collapsedPos = null
          this.saveUi({ collapsedPos: null })
        }
        this.applyPanelGeometry()
      }),
      rt.bus.on('ui:reset', () => this.applyReset()),
      rt.bus.on('ui:launcher-reset', () => this.applyLauncherPosition())
    )

    this.refreshBadges(true)
    this.applyLauncherPosition()
  }

  private schedule(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
    const timer = setTimeout(() => {
      this.timers.delete(timer)
      fn()
    }, ms)
    this.timers.add(timer)
    return timer
  }

  private clearTimer(timer: ReturnType<typeof setTimeout> | null): null {
    if (timer) {
      clearTimeout(timer)
      this.timers.delete(timer)
    }
    return null
  }

  /** 按当前视口计算指定档位的实际安全宽高（小屏自动收敛，绝不超出视口） */
  private resolveDimensions(size: PanelSize = this.ui.size, positioned = Boolean(this.ui.panelPos)): {
    width: number
    height: number
    collapsedWidth: number
    collapsedHeight: number
  } {
    const spec = PANEL_SIZE_SPECS[size]
    const preferred = this.ui.panelDimensions ?? spec
    if (typeof window === 'undefined') {
      return {
        width: preferred.width,
        height: preferred.height,
        collapsedWidth: Math.min(spec.collapsedWidth, preferred.width),
        collapsedHeight: spec.collapsedHeight
      }
    }
    const corner = this.defaultCorner()
    const edgeGap = positioned ? SAFE_GAP : DEFAULT_RIGHT_GAP
    const leftReserve = corner.endsWith('left') ? edgeGap : SAFE_GAP
    const rightReserve = corner.endsWith('right') ? edgeGap : SAFE_GAP
    const maxW = Math.max(0, window.innerWidth - leftReserve - rightReserve)
    const vertReserve = positioned ? SAFE_GAP : this.launcherClearance()
    const maxH = Math.max(0, window.innerHeight - vertReserve - SAFE_GAP)
    const width = Math.min(Math.max(preferred.width, MIN_PANEL_WIDTH), maxW)
    return {
      width,
      height: Math.min(Math.max(preferred.height, MIN_PANEL_HEIGHT), maxH),
      collapsedWidth: Math.min(spec.collapsedWidth, width),
      collapsedHeight: spec.collapsedHeight
    }
  }

  private clampCollapsedPos(x: number, y: number): PanelPosition {
    if (typeof window === 'undefined') return { x: Math.round(x), y: Math.round(y) }
    const { collapsedWidth, collapsedHeight } = this.resolveDimensions(this.ui.size, true)
    const maxX = Math.max(SAFE_GAP, window.innerWidth - collapsedWidth - SAFE_GAP)
    const maxY = Math.max(SAFE_GAP, window.innerHeight - collapsedHeight - SAFE_GAP)
    return {
      x: Math.max(SAFE_GAP, Math.min(maxX, Math.round(x))),
      y: Math.max(SAFE_GAP, Math.min(maxY, Math.round(y)))
    }
  }

  private clampExpandedPos(x: number, y: number, size: PanelSize = this.ui.size): PanelPosition {
    if (typeof window === 'undefined') return { x: Math.round(x), y: Math.round(y) }
    const { width, height } = this.resolveDimensions(size, true)
    const maxX = Math.max(SAFE_GAP, window.innerWidth - width - SAFE_GAP)
    const maxY = Math.max(SAFE_GAP, window.innerHeight - height - SAFE_GAP)
    return {
      x: Math.max(SAFE_GAP, Math.min(maxX, Math.round(x))),
      y: Math.max(SAFE_GAP, Math.min(maxY, Math.round(y)))
    }
  }

  /** 在设置面板切换 小 / 默认 / 大 档位：若已自定义拖拽坐标，按屏幕左/右半区锚定并严格防越界 */
  private onSizeTransition(size: PanelSize, prev: PanelSize): void {
    this.finishPanelResize?.()
    const oldDim = this.resolveDimensions(prev, true)
    const hadCustomDimensions = Boolean(this.ui.panelDimensions)
    this.ui.panelDimensions = null
    if (this.ui.panelPos && typeof window !== 'undefined') {
      const newDim = this.resolveDimensions(size, true)
      const onRightHalf = this.ui.panelPos.x + oldDim.width / 2 >= window.innerWidth / 2
      const rawX = onRightHalf ? this.ui.panelPos.x + oldDim.width - newDim.width : this.ui.panelPos.x
      this.ui.panelPos = this.clampExpandedPos(rawX, this.ui.panelPos.y, size)
    }
    if (hadCustomDimensions || this.ui.panelPos) {
      this.saveUi({ panelDimensions: null, panelPos: this.ui.panelPos })
    }
    this.ui.size = size
    this.root.dataset.size = size
    this.panel.dataset.size = size
    this.applyPanelGeometry()
    this.sideNav.setProps({
      ...this.sideNavProps(),
      expandable: size !== 'sm',
      expanded: size !== 'sm' && this.ui.railExpanded
    })
    this.renderRail()
    this.schedule(() => this.syncRailIndicator(), 20)
  }

  private defaultCorner(): DefaultCorner {
    return resolveDefaultCorner(this.rt.options.defaultCorner)
  }

  private launcherClearance(): number {
    return this.rt.options.launcher === false ? SAFE_GAP : DEFAULT_BOTTOM_OFFSET
  }

  private defaultLauncherPos(): PanelPosition {
    if (typeof window === 'undefined') return { x: LAUNCHER_MARGIN, y: LAUNCHER_MARGIN }
    const corner = this.defaultCorner()
    return {
      x: corner.endsWith('left') ? LAUNCHER_MARGIN : window.innerWidth - LAUNCHER_SIZE - LAUNCHER_MARGIN,
      y: corner.startsWith('top') ? LAUNCHER_MARGIN : window.innerHeight - LAUNCHER_SIZE - LAUNCHER_MARGIN
    }
  }

  private launcherPoint(): PanelPosition {
    return this.ui.launcher ?? this.defaultLauncherPos()
  }

  private defaultCollapsedPos(): PanelPosition {
    const corner = this.defaultCorner()
    const { collapsedWidth, collapsedHeight } = this.resolveDimensions(this.ui.size, true)
    if (typeof window === 'undefined') return { x: SAFE_GAP, y: SAFE_GAP }
    if (this.rt.options.launcher === false) {
      const x = corner.endsWith('left') ? SAFE_GAP : window.innerWidth - collapsedWidth - SAFE_GAP
      const y = corner.startsWith('top') ? SAFE_GAP : window.innerHeight - collapsedHeight - SAFE_GAP
      return this.clampCollapsedPos(x, y)
    }
    const launcher = this.launcherPoint()
    const x = corner.endsWith('left') ? launcher.x : launcher.x + LAUNCHER_SIZE - collapsedWidth
    const y = corner.startsWith('bottom')
      ? launcher.y - collapsedHeight - SAFE_GAP
      : launcher.y + LAUNCHER_SIZE + SAFE_GAP
    return this.clampCollapsedPos(x, y)
  }

  /** 非放大态的面板矩形：自由定位取 panelPos；停靠时与 panel.less 默认角规则一致（左右 12px、上下 56px） */
  private restoredRect(): PanelRect {
    const dim = this.resolveDimensions(this.ui.size, Boolean(this.ui.panelPos))
    if (this.ui.panelPos) {
      const pos = this.clampExpandedPos(this.ui.panelPos.x, this.ui.panelPos.y, this.ui.size)
      return { x: pos.x, y: pos.y, width: dim.width, height: dim.height }
    }
    const corner = this.defaultCorner()
    return {
      x: corner.endsWith('left') ? DEFAULT_RIGHT_GAP : window.innerWidth - DEFAULT_RIGHT_GAP - dim.width,
      y: corner.startsWith('top') ? DEFAULT_BOTTOM_OFFSET : window.innerHeight - DEFAULT_BOTTOM_OFFSET - dim.height,
      width: dim.width,
      height: dim.height
    }
  }

  /** 锚定角：停在默认角时为默认角；拖离后按面板中心所在象限选最近视口角（中线上水平取左、垂直取下） */
  private maximizeAnchor(base: PanelRect): DefaultCorner {
    return pickMaximizeAnchor(base, { width: window.innerWidth, height: window.innerHeight }, this.defaultCorner(), !this.ui.panelPos)
  }

  private launcherRect(): PanelRect | null {
    if (this.rt.options.launcher === false) return null
    const point = this.launcherPoint()
    return { x: point.x, y: point.y, width: LAUNCHER_SIZE, height: LAUNCHER_SIZE }
  }

  private onCollapsedTransition(collapsed: boolean): void {
    this.finishPanelResize?.()
    if (collapsed) {
      this.ui.collapsedPos = this.defaultCollapsedPos()
      this.saveUi({ collapsedPos: this.ui.collapsedPos })
    } else {
      this.ui.collapsedPos = null
      this.saveUi({ collapsedPos: null })
    }
    this.ui.collapsed = collapsed
    this.panel.dataset.collapsed = String(collapsed)
    this.syncWindowControls()
    this.applyPanelGeometry()
    if (!collapsed) this.schedule(() => this.syncRailIndicator(), 20)
    this.syncPluginVisibility()
  }

  private onMaximizedTransition(maximized: boolean): void {
    this.finishPanelResize?.()
    this.ui.maximized = maximized
    this.panel.dataset.maximized = String(maximized)
    this.syncWindowControls()
    this.applyPanelGeometry()
  }

  private onRailExpandedTransition(expanded: boolean): void {
    this.ui.railExpanded = expanded
    this.renderRail()
    this.schedule(() => this.syncRailIndicator(), 20)
  }

  private applyPanelGeometry(): void {
    const corner = this.defaultCorner()
    this.panel.dataset.corner = corner
    this.root.dataset.corner = corner
    const positioned = Boolean(this.ui.panelPos) || (this.ui.maximized && !this.ui.collapsed)
    const dim = this.resolveDimensions(this.ui.size, positioned)
    this.root.style.setProperty('--rdt-w', `${dim.width}px`)
    this.root.style.setProperty('--rdt-h', `${dim.height}px`)

    if (this.ui.collapsed) {
      const raw = this.ui.collapsedPos ?? this.defaultCollapsedPos()
      const pos = this.clampCollapsedPos(raw.x, raw.y)
      this.ui.collapsedPos = pos
      this.root.style.setProperty('--rdt-collapsed-x', `${pos.x}px`)
      this.root.style.setProperty('--rdt-collapsed-y', `${pos.y}px`)
      this.panel.dataset.hasCollapsedPos = 'true'
      this.panel.dataset.maximized = 'false'
      this.panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
      return
    }

    this.root.style.removeProperty('--rdt-collapsed-x')
    this.root.style.removeProperty('--rdt-collapsed-y')
    delete this.panel.dataset.hasCollapsedPos

    if (this.ui.maximized && typeof window !== 'undefined') {
      // 原位放大（交互设计 6.2、设计规范 5.2）：锚定角像素不动，向另外两边长到安全边距；不改放大前的位置记忆
      const base = this.restoredRect()
      const anchor = this.maximizeAnchor(base)
      const rect = maximizedRect(base, anchor, { width: window.innerWidth, height: window.innerHeight }, this.launcherRect())
      this.root.style.setProperty('--rdt-w', `${rect.width}px`)
      this.root.style.setProperty('--rdt-h', `${rect.height}px`)
      this.root.style.setProperty('--rdt-x', `${rect.x}px`)
      this.root.style.setProperty('--rdt-y', `${rect.y}px`)
      this.panel.dataset.anchor = anchor
      this.panel.dataset.positioned = 'true'
      this.panel.dataset.maximized = 'true'
      this.panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
      return
    }

    this.panel.dataset.maximized = 'false'
    delete this.panel.dataset.anchor
    if (!this.ui.panelPos) {
      this.root.style.removeProperty('--rdt-x')
      this.root.style.removeProperty('--rdt-y')
      delete this.panel.dataset.positioned
      this.panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
      return
    }
    const clamped = this.clampExpandedPos(this.ui.panelPos.x, this.ui.panelPos.y, this.ui.size)
    this.ui.panelPos = clamped
    this.root.style.setProperty('--rdt-x', `${clamped.x}px`)
    this.root.style.setProperty('--rdt-y', `${clamped.y}px`)
    this.panel.dataset.positioned = 'true'
    this.panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
  }

  private envLabel(): { label: string; local: boolean } {
    const hostname = typeof location === 'undefined' ? '' : location.hostname
    const local = !hostname || hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
    return { label: local ? 'local' : hostname.replace(/^www\./, ''), local }
  }

  private resolveNonce(): string {
    const nonce = this.rt.options.styleNonce
    if (!nonce) return ''
    try {
      return typeof nonce === 'function' ? nonce() : nonce
    } catch {
      return ''
    }
  }

  private syncWindowControls(): void {
    this.windowControls.setProps({
      collapsed: this.ui.collapsed,
      maximized: this.ui.maximized,
      onMinimize: () => this.rt.ui.setCollapsed(true),
      onExpand: () => this.rt.ui.setCollapsed(false),
      onToggleMaximize: () => this.rt.ui.setMaximized(!this.ui.maximized),
      onClose: () => this.close()
    })
    this.titleBar.setProps({
      appName: this.rt.options.appName,
      envLabel: this.envLabel().label,
      envLocal: this.envLabel().local,
      pageTitle: this.titleEl.textContent ?? '',
      pageSubtitle: this.subtitleEl.style.display === 'none' ? '' : (this.subtitleEl.textContent ?? ''),
      actions: this.windowControls.el,
      collapsed: this.ui.collapsed,
      maximized: this.ui.maximized,
      onDblClick: () => {
        if (this.suppressedHeaderDblClick || this.ui.collapsed) return
        this.rt.ui.setMaximized(!this.ui.maximized)
      }
    })
  }

  private sideNavProps(): SideNavProps {
    return {
      expanded: this.ui.size !== 'sm' && this.ui.railExpanded,
      expandable: this.ui.size !== 'sm',
      indicator: this.railIndicator,
      onToggleExpand: () => this.rt.ui.setRailExpanded(!this.ui.railExpanded)
    }
  }

  private syncTitleTooltip(): void {
    const title = this.titleEl.textContent ?? ''
    const truncated = this.titleEl.scrollWidth > this.titleEl.clientWidth
    this.titleTooltip.setProps({ trigger: this.titleEl, text: truncated ? title : '', delay: 0, placement: 'bottom' })
  }

  // ---------------------------------------------------------------- theme

  private syncCustomThemeStyles(): void {
    const rules: string[] = []
    for (const theme of this.rt.themes.values()) {
      const safeId = theme.id.replace(/[^a-zA-Z0-9_-]/g, '')
      if (!safeId) continue
      const decls: string[] = []
      for (const [rawKey, rawVal] of Object.entries(theme.tokens)) {
        const key = sanitizeTokenName(rawKey)
        const val = sanitizeCssValue(rawVal)
        if (key && val) decls.push(`  ${key}: ${val};`)
      }
      if (decls.length) {
        rules.push(`.rdt-root[data-theme='${safeId}'] {\n${decls.join('\n')}\n}`)
      }
    }
    this.styleEl.textContent = rules.length ? `${styles}\n${rules.join('\n')}` : styles
  }

  private resolvedBaseTheme(): 'dark' | 'light' {
    const custom = this.rt.themes.get(this.ui.theme)
    if (custom) return custom.base
    if (this.ui.theme === 'dark') return 'dark'
    if (this.ui.theme === 'light') return 'light'
    if (typeof window === 'undefined' || !window.matchMedia) return 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  private applyTheme(): void {
    const custom = this.rt.themes.get(this.ui.theme)
    const base = this.resolvedBaseTheme()
    if (custom) {
      this.root.dataset.theme = custom.id
      this.root.dataset.themeBase = custom.base
    } else {
      this.root.dataset.theme = base
      delete this.root.dataset.themeBase
    }
    clear(this.themeButton)
    this.themeButton.appendChild(icon(base === 'dark' ? 'sun' : 'moon', 13, 1.9))
    this.themeButton.appendChild(h('span', {
      class: 'rdt-rail__theme-label',
      text: base === 'dark' ? '深色' : '浅色'
    }))
    this.themeButton.removeAttribute('title')
    this.themeButton.setAttribute('aria-label', base === 'dark' ? '切换到浅色主题' : '切换到深色主题')
    this.syncThemeTip()

    if (!this.mediaQuery && typeof window !== 'undefined' && window.matchMedia) {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      this.mediaQuery.addEventListener('change', this.onMediaChange)
    }
  }

  private toggleTheme(): void {
    this.rt.ui.setTheme(this.resolvedBaseTheme() === 'dark' ? 'light' : 'dark')
  }

  // --------------------------------------------------------------- plugins

  mountPlugins(plugins: DevtoolsPlugin[]): void {
    plugins.forEach((plugin) => this.registerPlugin(plugin))
    this.syncEmptyState()
    if (!this.entries.size) return
    const preferred = this.ui.activePlugin || plugins[0]?.id
    this.activate(this.entries.has(preferred) ? preferred : this.entries.keys().next().value ?? '')
  }

  private syncEmptyState(): void {
    if (this.entries.size === 0) {
      if (this.emptyView) return
      this.emptyView = h('div', { class: 'rdt-plugin-view is-active', dataset: { plugin: '__empty__' } }, [
        h('div', { class: 'rdt-empty' }, [
          icon('layers', 20, 1.6),
          h('p', { class: 'rdt-empty__text', text: '还没有可用的调试面板' }),
          h('p', {
            class: 'rdt-empty__text',
            text: '通过 options.plugins 或 devtools.registerPlugin() 注册第一个面板。'
          })
        ])
      ])
      this.bodyEl.appendChild(this.emptyView)
      this.titleEl.textContent = '开发者工具'
      this.subtitleEl.textContent = '暂无面板'
      this.subtitleEl.style.display = ''
      this.schedule(() => this.syncTitleTooltip(), 0)
      return
    }
    if (this.emptyView) {
      this.emptyView.remove()
      this.emptyView = null
    }
  }

  registerPlugin(plugin: DevtoolsPlugin): void {
    if (this.entries.has(plugin.id)) this.unregisterPlugin(plugin.id)

    const view = h('div', { class: 'rdt-plugin-view', dataset: { plugin: plugin.id } })
    this.bodyEl.appendChild(view)

    const badgeEl = h('span', { class: 'rdt-rail__badge' })
    badgeEl.style.display = 'none'
    const railButton = h(
      'button',
      {
        class: 'rdt-rail__item',
        type: 'button',
        role: 'tab',
        'aria-selected': 'false',
        'aria-label': plugin.title,
        dataset: { plugin: plugin.id },
        onClick: () => {
          if (this.ui.collapsed) {
            this.activate(plugin.id)
            this.rt.ui.setCollapsed(false)
            this.open()
            return
          }
          this.open(plugin.id)
        }
      },
      [icon(plugin.icon ?? 'circle', 15, 1.85), h('span', { class: 'rdt-rail__label', text: plugin.title }), badgeEl]
    )

    const entry: PluginEntry = {
      plugin, view, railButton, badgeEl, disposers: [], activateHandlers: new Set(), mounted: false
    }
    const wasEmpty = this.emptyView !== null
    this.entries.set(plugin.id, entry)
    this.syncEmptyState()
    this.renderRail()

    const ctx = this.createContext(plugin, view, entry)
    try {
      plugin.render(view, ctx)
      entry.mounted = true
    } catch (error) {
      view.appendChild(
        h('div', { class: 'rdt-empty' }, [
          h('p', { class: 'rdt-empty__text', text: `面板「${plugin.title}」渲染失败：${String(error)}` })
        ])
      )
      console.error(`[rinova-devtools] plugin "${plugin.id}" failed to render`, error)
    }

    if (wasEmpty && !this.activeId) this.activate(plugin.id)
    else if (this.activeId === plugin.id) this.applyActive(this.activeId)
    this.refreshBadges(true)
  }

  unregisterPlugin(id: string): void {
    const entry = this.entries.get(id)
    if (!entry) return
    this.entries.delete(id)
    entry.activateHandlers.clear()
    if (this.visibleEntry === entry) this.visibleEntry = undefined
    for (const dispose of [...entry.disposers]) {
      try {
        dispose()
      } catch {
        // ignore
      }
    }
    entry.view.remove()
    entry.railButton.remove()
    this.syncEmptyState()
    if (this.activeId === id) {
      const next = [...this.entries.keys()][0]
      if (next) this.activate(next)
      this.activeId = next ?? ''
    }
    this.renderRail()
    this.renderQuickPill()
  }

  private sortedEntries(): PluginEntry[] {
    return [...this.entries.values()].sort((a, b) => {
      const orderA = a.plugin.order ?? 100
      const orderB = b.plugin.order ?? 100
      return orderA === orderB ? a.plugin.title.localeCompare(b.plugin.title) : orderA - orderB
    })
  }

  private renderRail(): void {
    const sorted = this.sortedEntries()
    const settingsEntry = sorted.find((entry) => entry.plugin.id === 'settings')
    const items: Node[] = []
    for (const entry of sorted) {
      if (entry === settingsEntry) continue
      const active = entry.plugin.id === this.activeId
      entry.railButton.classList.toggle('is-active', active)
      entry.railButton.setAttribute('aria-selected', String(active))
      items.push(entry.railButton)
    }
    const footer: Node[] = []
    const sm = this.ui.size === 'sm'
    if (settingsEntry) {
      const active = settingsEntry.plugin.id === this.activeId
      settingsEntry.railButton.classList.toggle('is-active', active)
      settingsEntry.railButton.setAttribute('aria-selected', String(active))
      if (sm) footer.push(settingsEntry.railButton, this.themeButton)
      else footer.push(this.themeButton, settingsEntry.railButton)
    } else if (sm) {
      footer.push(this.themeButton)
    } else {
      footer.push(this.themeButton)
    }
    if (!sm) {
      const shortVersion = this.rt.options.version.match(/(\d+\.\d+)/)?.[1] ?? this.rt.options.version
      footer.push(h('div', { class: 'rdt-rail__version', text: `v${shortVersion}` }))
    }
    this.sideNav.setProps({
      ...this.sideNavProps(),
      items,
      footer
    })
    this.syncRailTips()
    this.syncRailIndicator()
    this.renderQuickPill()
  }

  private syncRailTips(): void {
    for (const tip of this.railTips) tip.dispose()
    this.railTips = []
    const showTips = this.ui.size === 'sm' || !this.ui.railExpanded
    this.syncThemeTip()
    if (!showTips) return
    for (const btn of this.rail.querySelectorAll<HTMLButtonElement>('.rdt-rail__item')) {
      const text = btn.getAttribute('aria-label') ?? ''
      if (!text) continue
      this.railTips.push(mount(Tooltip, {
        trigger: btn,
        text,
        delay: 0,
        placement: this.ui.size === 'sm' ? 'bottom' : 'right'
      }))
    }
  }

  private syncThemeTip(): void {
    this.themeTip?.dispose()
    this.themeTip = undefined
    this.themeButton.removeAttribute('title')
    const showTips = this.ui.size === 'sm' || !this.ui.railExpanded
    const text = this.themeButton.getAttribute('aria-label') || '切换主题'
    if (!showTips) return
    this.themeTip = mount(Tooltip, {
      trigger: this.themeButton,
      text,
      delay: 0,
      placement: this.ui.size === 'sm' ? 'bottom' : 'right'
    })
  }

  private syncRailIndicator(): void {
    const activeEntry = this.entries.get(this.activeId)
    if (!activeEntry || this.ui.size === 'sm') {
      this.railIndicator.classList.remove('is-ready')
      return
    }
    const btn = activeEntry.railButton
    const height = btn.offsetHeight
    if (height > 0) {
      const railTop = this.rail.getBoundingClientRect().top
      const y = Math.round(btn.getBoundingClientRect().top - railTop + (height - 14) / 2)
      this.railIndicator.style.transform = `translate3d(0, ${y}px, 0)`
      this.railIndicator.classList.add('is-ready')
    } else {
      const buttons = [...this.rail.querySelectorAll<HTMLButtonElement>('.rdt-rail__item')]
      const idx = buttons.indexOf(btn)
      if (idx >= 0) {
        this.railIndicator.style.transform = `translate3d(0, ${4 + idx * 32 + 8}px, 0)`
        this.railIndicator.classList.add('is-ready')
      }
    }
  }

  private renderQuickPill(): void {
    clear(this.pillNav)
    const sorted = this.sortedEntries().slice(0, 5)
    for (const entry of sorted) {
      this.pillNav.appendChild(
        h(
          'button',
          {
            class: 'rdt-launcher-pill__btn',
            type: 'button',
            title: `打开「${entry.plugin.title}」`,
            'aria-label': `打开${entry.plugin.title}`,
            dataset: { quickPlugin: entry.plugin.id },
            onClick: () => {
              this.hidePill(true)
              if (this.ui.collapsed) this.rt.ui.setCollapsed(false)
              this.open(entry.plugin.id)
            }
          },
          icon(entry.plugin.icon ?? 'circle', 13, 1.9)
        )
      )
    }
    this.syncQuickPillBadges()
  }

  private syncQuickPillBadges(): void {
    const buttons = this.pillNav.querySelectorAll<HTMLButtonElement>('.rdt-launcher-pill__btn')
    for (const btn of buttons) {
      const id = btn.dataset.quickPlugin ?? ''
      const entry = this.entries.get(id)
      let hasBadge = false
      if (entry) {
        try {
          const b = entry.plugin.badge?.()
          hasBadge = Boolean(b && b !== 0 && b !== '')
        } catch {
          hasBadge = false
        }
      }
      btn.classList.toggle('has-badge', hasBadge)
    }
  }

  private createContext(plugin: DevtoolsPlugin, view: HTMLElement, entry: PluginEntry): PluginContext {
    const rt = this.rt
    const disposers = entry.disposers
    const pluginStorageKey = (key: string) => `plugin:${plugin.id}:${key}`

    const context: PluginContext = {
      id: plugin.id,
      root: this.shadow,
      container: view,
      isActive: () => this.visibleEntry === entry,
      onActivate: (fn) => {
        if (this.entries.get(plugin.id) === entry) entry.activateHandlers.add(fn)
        return () => { entry.activateHandlers.delete(fn) }
      },
      addStyle: (cssText) => {
        if (this.entries.get(plugin.id) !== entry) return () => {}
        const style = view.ownerDocument.createElement('style')
        if (this.styleEl.nonce) style.nonce = this.styleEl.nonce
        style.textContent = cssText
        this.shadow.appendChild(style)
        const remove = () => style.remove()
        disposers.push(remove)
        return () => {
          remove()
          const index = disposers.indexOf(remove)
          if (index !== -1) disposers.splice(index, 1)
        }
      },
      app: { name: this.rt.options.appName, version: this.rt.options.version },
      get values(): ValueMap {
        return rt.config.get()
      },
      getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T): T {
        return rt.config.getValue(key, fallback as T)
      },
      setValue(key: string, value: ConfigValue): void {
        rt.config.set(key, value, 'program')
      },
      onChange(handler) {
        const off = rt.config.subscribe(handler)
        disposers.push(off)
        return off
      },
      on<T>(event: string, handler: (payload: T) => void) {
        const off = rt.bus.on(event, handler)
        disposers.push(off)
        return off
      },
      emit(event, payload) {
        rt.bus.emit(event, payload)
      },
      storage: {
        get<T>(key: string, fallback: T): T {
          return rt.storage.getJSON<T>(pluginStorageKey(key), fallback)
        },
        set(key: string, value: unknown): void {
          rt.storage.setJSON(pluginStorageKey(key), value)
        },
        remove(key: string): void {
          rt.storage.remove(pluginStorageKey(key))
        }
      },
      network: {
        entries: () => rt.network.entries(),
        clear: () => rt.network.clear(),
        replay: (id: string) => rt.network.replay(id),
        capturing: () => rt.network.capturing(),
        setCapturing: (value: boolean) => rt.network.setCapturing(value)
      },
      toast: (text, tone) => rt.toast(text, tone),
      copy: async (text: string) => {
        const ok = await copyText(text)
        rt.toast(ok ? '已复制到剪贴板' : '复制失败，请手动选择', ok ? 'success' : 'error')
        return ok
      },
      onDispose(fn) {
        disposers.push(fn)
      },
      devtools: rt.getInstance()
    }

    return context
  }

  activate(id: string): void {
    if (!this.entries.has(id)) return
    this.activeId = id
    this.saveUi({ activePlugin: id })
    this.applyActive(id)
    this.renderRail()
    this.rt.bus.emit('plugin:activate', { id })
  }

  private applyActive(id: string): void {
    for (const entry of this.entries.values()) {
      const active = entry.plugin.id === id
      entry.view.classList.toggle('is-active', active)
      entry.railButton.classList.toggle('is-active', active)
      entry.railButton.setAttribute('aria-selected', String(active))
    }
    const entry = this.entries.get(id)
    if (!entry) return
    this.titleEl.textContent = entry.plugin.title
    this.updateSubtitle()
    this.schedule(() => this.syncTitleTooltip(), 0)
    this.syncRailIndicator()
    this.syncPluginVisibility()
  }

  private syncPluginVisibility(): void {
    const selected = this.entries.get(this.activeId)
    const visible = this.openState && !this.ui.collapsed && selected?.mounted ? selected : undefined
    if (visible === this.visibleEntry) return
    this.visibleEntry = visible
    if (!visible) return
    for (const handler of [...visible.activateHandlers]) {
      if (this.visibleEntry !== visible) break
      if (!visible.activateHandlers.has(handler)) continue
      try {
        handler()
      } catch (error) {
        console.error(`[rinova-devtools] plugin "${visible.plugin.id}" failed to activate`, error)
      }
    }
  }

  private updateSubtitle(): void {
    const entry = this.entries.get(this.activeId)
    if (!entry) return
    const subtitle =
      typeof entry.plugin.subtitle === 'function' ? entry.plugin.subtitle() : entry.plugin.subtitle ?? ''
    this.subtitleEl.textContent = subtitle
    this.subtitleEl.style.display = subtitle ? '' : 'none'
    this.schedule(() => this.syncTitleTooltip(), 0)
  }

  private computeErrorCount(): number {
    const netErrors = this.rt.network
      .entries()
      .filter((entry) => !entry.pending && (!entry.ok || entry.error)).length
    const logErrors = this.rt.logs.entries().filter((entry) => entry.level === 'error').length
    return netErrors + logErrors
  }

  private onNetworkActivity(): void {
    const current = this.rt.network.entries().length
    if (current > this.lastNetTotal) {
      const now = Date.now()
      if (now - this.lastPulseAt >= PULSE_THROTTLE_MS) {
        this.lastPulseAt = now
        this.launcherPulse.classList.remove('is-pulsing')
        void this.launcherPulse.offsetWidth
        this.launcherPulse.classList.add('is-pulsing')
      }
    }
    this.lastNetTotal = current
  }

  refreshBadges(silent = false): void {
    for (const entry of this.entries.values()) {
      let badge: number | string | null = null
      try {
        badge = entry.plugin.badge?.() ?? null
      } catch {
        badge = null
      }
      const el = entry.badgeEl
      if (!el) continue
      if (badge === null || badge === '' || badge === 0) {
        el.style.display = 'none'
      } else {
        el.style.display = ''
        el.textContent = String(badge)
      }
    }

    const net = this.rt.network.entries()
    const capturing = this.rt.network.capturing()
    const errors = this.computeErrorCount()

    if (errors > 0) {
      this.launcherBadge.style.display = ''
      this.launcherBadge.textContent = errors > 99 ? '99+' : String(errors)
      this.launcherStatus.dataset.state = 'error'
      if (!silent && errors > this.lastErrorCount) {
        this.wakeLauncher(6000)
        this.launcher.classList.remove('is-alerting')
        this.launcherBadge.classList.remove('is-popping')
        void this.launcher.offsetWidth
        this.launcher.classList.add('is-alerting')
        this.launcherBadge.classList.add('is-popping')
      }
    } else {
      this.launcherBadge.style.display = 'none'
      this.launcherStatus.dataset.state = capturing ? 'capturing' : 'paused'
    }
    this.lastErrorCount = errors

    clear(this.statusNet)
    this.statusNet.appendChild(h('span', { text: `${net.length} 请求` }))
    clear(this.statusLogs)
    this.statusLogs.appendChild(h('span', { text: `${this.rt.logs.entries().length} 日志` }))

    clear(this.statusCapture)
    const dot = h('span', { class: `rdt-statusbar__dot${capturing ? '' : ' is-off'}` })
    this.statusCapture.append(dot, h('span', { text: capturing ? 'capturing' : 'paused' }))
    this.updateSubtitle()
    this.syncQuickPillBadges()
  }

  // ---------------------------------------------------------------- panel

  open(pluginId?: string): void {
    if (pluginId) this.activate(pluginId)
    else if (!this.activeId) {
      const first = [...this.entries.keys()][0]
      if (first) this.activate(first)
    }
    this.openState = true
    this.hidePill(true)
    this.tuckTimer = this.clearTimer(this.tuckTimer)
    this.launcher.dataset.tucked = 'false'
    this.applyPanelGeometry()
    this.panel.classList.add('is-open')
    this.launcher.dataset.open = 'true'
    this.launcher.setAttribute('aria-expanded', 'true')
    this.schedule(() => this.syncRailIndicator(), 20)
    this.syncPluginVisibility()
    this.rt.bus.emit('open', { plugin: this.activeId })
    this.rt.options.onOpen?.()
  }

  close(): void {
    if (!this.openState) return
    this.finishPanelResize?.()
    this.openState = false
    this.panel.classList.remove('is-open')
    this.launcher.dataset.open = 'false'
    this.launcher.setAttribute('aria-expanded', 'false')
    this.panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
    this.scheduleTuck()
    this.syncPluginVisibility()
    this.rt.bus.emit('close', undefined)
    this.rt.options.onClose?.()
  }

  toggle(): void {
    if (this.openState) this.close()
    else this.open()
  }

  isOpen(): boolean {
    return this.openState
  }

  // ------------------------------------------------------------- launcher

  private wakeLauncher(holdMs = IDLE_TUCK_MS): void {
    this.tuckTimer = this.clearTimer(this.tuckTimer)
    this.launcher.dataset.tucked = 'false'
    if (holdMs > 0) this.scheduleTuck(holdMs)
  }

  private scheduleTuck(delay = IDLE_TUCK_MS): void {
    this.tuckTimer = this.clearTimer(this.tuckTimer)
    if (!this.ui.autoTuck || this.openState || this.pillVisible) return
    const edge = this.launcher.dataset.edge || ''
    if (!edge) return
    this.tuckTimer = this.schedule(() => {
      if (!this.ui.autoTuck || this.openState || this.pillVisible) return
      this.launcher.dataset.tucked = 'true'
    }, delay)
  }

  private syncPillPosition(): void {
    const x = Number.parseFloat(this.launcher.style.left) || 0
    const y = Number.parseFloat(this.launcher.style.top) || 0
    const edge = this.launcher.dataset.edge || ''
    this.launcherPill.dataset.edge = edge
    if (edge === 'left') {
      this.launcherPill.style.left = `${x + LAUNCHER_SIZE + 8}px`
      this.launcherPill.style.top = `${y}px`
      this.launcherPill.style.right = 'auto'
      this.launcherPill.style.bottom = 'auto'
    } else if (edge === 'right') {
      this.launcherPill.style.right = `${Math.max(8, window.innerWidth - x + 8)}px`
      this.launcherPill.style.top = `${y}px`
      this.launcherPill.style.left = 'auto'
      this.launcherPill.style.bottom = 'auto'
    } else {
      this.launcherPill.style.left = `${x + LAUNCHER_SIZE / 2}px`
      this.launcherPill.style.bottom = `${Math.max(8, window.innerHeight - y + 8)}px`
      this.launcherPill.style.right = 'auto'
      this.launcherPill.style.top = 'auto'
    }
  }

  private showPill(): void {
    if (this.openState && this.ui.collapsed) return
    if (this.rt.options.launcher === false || !this.entries.size) return
    this.pillCloseTimer = this.clearTimer(this.pillCloseTimer)
    this.wakeLauncher(0)
    this.syncPillPosition()
    this.pillVisible = true
    this.launcher.classList.add('is-pill-open')
    this.launcherPill.classList.add('is-visible')
  }

  private hidePill(immediate = false): void {
    this.pillOpenTimer = this.clearTimer(this.pillOpenTimer)
    this.pillCloseTimer = this.clearTimer(this.pillCloseTimer)
    const apply = () => {
      this.pillVisible = false
      this.launcher.classList.remove('is-pill-open')
      this.launcherPill.classList.remove('is-visible')
      this.scheduleTuck()
    }
    if (immediate) apply()
    else this.pillCloseTimer = this.schedule(apply, 180)
  }

  private bindLauncher(): void {
    const launcher = this.launcher
    const pill = this.launcherPill
    const draggable =
      this.rt.options.launcher === false
        ? false
        : typeof this.rt.options.launcher === 'object'
          ? this.rt.options.launcher.draggable !== false
          : true
    let startX = 0
    let startY = 0
    let originX = 0
    let originY = 0
    let lastX = 0
    let lastTime = 0
    let vx = 0
    let dragging = false
    let launcherPointerId: number | null = null

    const onEnter = () => {
      this.pillCloseTimer = this.clearTimer(this.pillCloseTimer)
      this.wakeLauncher(0)
      if (this.openState && this.ui.collapsed) {
        this.hidePill(true)
        return
      }
      if (!this.pillVisible && !dragging) {
        this.pillOpenTimer = this.clearTimer(this.pillOpenTimer)
        this.pillOpenTimer = this.schedule(() => this.showPill(), 220)
      }
    }

    const onLeave = () => {
      this.pillOpenTimer = this.clearTimer(this.pillOpenTimer)
      if (!dragging) this.hidePill(false)
    }

    launcher.addEventListener('pointerenter', onEnter)
    launcher.addEventListener('pointerleave', onLeave)
    pill.addEventListener('pointerenter', () => {
      this.pillCloseTimer = this.clearTimer(this.pillCloseTimer)
    })
    pill.addEventListener('pointerleave', onLeave)
    launcher.addEventListener('focus', () => this.wakeLauncher(6000))

    const onPointerMove = (event: PointerEvent) => {
      if (launcherPointerId === null || event.pointerId !== launcherPointerId) return
      const dx = event.clientX - startX
      const dy = event.clientY - startY
      if (!dragging && Math.hypot(dx, dy) > 4) {
        dragging = true
        this.hidePill(true)
        launcher.classList.remove('is-snapping')
        launcher.classList.add('is-dragging')
      }
      if (!dragging) return
      const now = performance.now()
      const dt = now - lastTime
      if (dt > 4) {
        vx = (event.clientX - lastX) / dt
        const tilt = Math.max(-7, Math.min(7, vx * 16))
        launcher.style.setProperty('--rdt-drag-tilt', `${tilt.toFixed(1)}deg`)
        lastX = event.clientX
        lastTime = now
      }
      const pos = this.clampLauncher(originX + dx, originY + dy)
      this.positionLauncher(pos.x, pos.y)
    }

    const finish = (event: PointerEvent) => {
      if (launcherPointerId === null || event.pointerId !== launcherPointerId) return
      launcherPointerId = null
      try {
        if (launcher.hasPointerCapture(event.pointerId)) launcher.releasePointerCapture(event.pointerId)
      } catch {
        // ignore synthetic pointer events
      }
      this.shadow.removeEventListener('pointermove', onPointerMove as EventListener)
      this.shadow.removeEventListener('pointerup', finish as EventListener)
      this.shadow.removeEventListener('pointercancel', finish as EventListener)
      if (dragging) {
        launcher.classList.remove('is-dragging')
        launcher.style.removeProperty('--rdt-drag-tilt')
        launcher.classList.add('is-snapping')
        this.schedule(() => launcher.classList.remove('is-snapping'), 300)
        const currentX = Number.parseFloat(launcher.style.left) || 0
        const currentY = Number.parseFloat(launcher.style.top) || 0
        const projectedX = Math.abs(vx) > 0.25 ? currentX + vx * 55 : currentX
        const snapped = this.snapLauncher(projectedX, currentY)
        this.positionLauncher(snapped.x, snapped.y)
        this.saveUi({ launcher: snapped })
        this.scheduleTuck()
        this.suppressedClick = true
        this.schedule(() => {
          this.suppressedClick = false
        }, 0)
      }
      vx = 0
      dragging = false
    }

    launcher.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !draggable) return
      launcherPointerId = event.pointerId
      this.pillOpenTimer = this.clearTimer(this.pillOpenTimer)
      this.wakeLauncher(0)
      const rect = launcher.getBoundingClientRect()
      startX = event.clientX
      startY = event.clientY
      lastX = event.clientX
      lastTime = performance.now()
      vx = 0
      originX = Number.parseFloat(launcher.style.left) || rect.left
      originY = Number.parseFloat(launcher.style.top) || rect.top
      try {
        launcher.setPointerCapture(event.pointerId)
      } catch {
        // ignore synthetic pointer events
      }
      this.shadow.addEventListener('pointermove', onPointerMove as EventListener)
      this.shadow.addEventListener('pointerup', finish as EventListener)
      this.shadow.addEventListener('pointercancel', finish as EventListener)
    })

    launcher.addEventListener('click', () => {
      if (this.suppressedClick) return
      if (this.openState && this.ui.collapsed) {
        this.hidePill(true)
        this.rt.ui.setCollapsed(false)
        return
      }
      this.toggle()
    })

    this.listeners.push(() => {
      this.shadow.removeEventListener('pointermove', onPointerMove as EventListener)
      this.shadow.removeEventListener('pointerup', finish as EventListener)
      this.shadow.removeEventListener('pointercancel', finish as EventListener)
    })
  }

  private clampLauncher(x: number, y: number): PanelPosition {
    return {
      x: Math.max(4, Math.min(window.innerWidth - LAUNCHER_SIZE - 4, Math.round(x))),
      y: Math.max(4, Math.min(window.innerHeight - LAUNCHER_SIZE - 4, Math.round(y)))
    }
  }

  private snapLauncher(x: number, y: number): PanelPosition {
    const maxX = window.innerWidth - LAUNCHER_SIZE
    const maxY = window.innerHeight - LAUNCHER_SIZE
    let nextX = x
    let nextY = y
    let edge = ''
    if (x < SNAP_THRESHOLD) {
      nextX = LAUNCHER_MARGIN
      edge = 'left'
    } else if (maxX - x < SNAP_THRESHOLD) {
      nextX = maxX - LAUNCHER_MARGIN
      edge = 'right'
    }
    if (maxY - y < SNAP_THRESHOLD) {
      nextY = maxY - LAUNCHER_MARGIN
      if (!edge) edge = 'bottom'
    }
    this.launcher.dataset.edge = edge
    return this.clampLauncher(nextX, nextY)
  }

  private positionLauncher(x: number, y: number): void {
    this.launcher.style.left = `${x}px`
    this.launcher.style.top = `${y}px`
    this.launcher.style.right = 'auto'
    this.launcher.style.bottom = 'auto'
    if (this.pillVisible) this.syncPillPosition()
  }

  private applyLauncherPosition(): void {
    if (this.rt.options.launcher === false) {
      this.launcher.style.display = 'none'
      this.launcherPill.style.display = 'none'
      return
    }
    this.launcher.style.display = ''
    this.launcherPill.style.display = ''
    this.launcher.dataset.tucked = 'false'
    const saved = this.ui.launcher
    if (saved) {
      const pos = this.snapLauncher(saved.x, saved.y)
      this.positionLauncher(pos.x, pos.y)
      this.scheduleTuck()
      return
    }
    const pos = this.defaultLauncherPos()
    this.positionLauncher(pos.x, pos.y)
    this.launcher.dataset.edge = this.defaultCorner().endsWith('left') ? 'left' : 'right'
    this.scheduleTuck()
  }

  // -------------------------------------------------------------- panel resize and drag

  private startPanelResize(
    event: PointerEvent,
    handle: HTMLElement,
    horizontal: number,
    vertical: number
  ): void {
    if (event.button !== 0 || !this.openState || this.ui.collapsed || this.ui.maximized || this.finishPanelResize ||
      this.panel.classList.contains('is-moving')) return
    event.preventDefault()
    this.panel.classList.add('is-resizing')

    const { pointerId, clientX, clientY } = event
    const origin = this.panel.getBoundingClientRect()
    const originWidth = Math.round(origin.width)
    const originHeight = Math.round(origin.height)
    const originPos = this.ui.panelPos
    const originDimensions = this.ui.panelDimensions
    const preferred = originDimensions ?? PANEL_SIZE_SPECS[this.ui.size]
    let width = originWidth
    let height = originHeight

    const limit = (value: number, minimum: number, available: number) => {
      const max = Math.max(0, Math.floor(available))
      return Math.min(max, Math.max(minimum, Math.round(value)))
    }
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return
      // Keep the opposite edge fixed; an unpositioned dock keeps its default-corner edges anchored.
      const maxWidth = horizontal < 0 ? origin.right - SAFE_GAP : window.innerWidth - origin.left - SAFE_GAP
      const maxHeight = vertical < 0 ? origin.bottom - SAFE_GAP : window.innerHeight - origin.top - SAFE_GAP
      const nextWidth = horizontal
        ? limit(originWidth + horizontal * (move.clientX - clientX), MIN_PANEL_WIDTH, maxWidth)
        : originWidth
      const nextHeight = vertical
        ? limit(originHeight + vertical * (move.clientY - clientY), MIN_PANEL_HEIGHT, maxHeight)
        : originHeight
      if (width === nextWidth && height === nextHeight) return
      width = nextWidth
      height = nextHeight
      this.ui.panelDimensions = width === originWidth && height === originHeight
        ? originDimensions
        : {
            width: width === originWidth ? preferred.width : width,
            height: height === originHeight ? preferred.height : height
          }
      if (originPos) {
        this.ui.panelPos = {
          x: originPos.x + (horizontal < 0 ? originWidth - width : 0),
          y: originPos.y + (vertical < 0 ? originHeight - height : 0)
        }
      }
      this.applyPanelGeometry()
    }
    const finish = () => {
      this.finishPanelResize = undefined
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onEnd, true)
      window.removeEventListener('pointercancel', onEnd, true)
      window.removeEventListener('blur', finish)
      handle.removeEventListener('lostpointercapture', onEnd)
      if (handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId)
      this.panel.classList.remove('is-resizing')
      if (width !== originWidth || height !== originHeight) {
        this.saveUi({ panelDimensions: this.ui.panelDimensions, panelPos: this.ui.panelPos })
      }
    }
    const onEnd = (end: PointerEvent) => {
      if (end.pointerId === pointerId) finish()
    }

    this.finishPanelResize = finish
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onEnd, true)
    window.addEventListener('pointercancel', onEnd, true)
    window.addEventListener('blur', finish)
    handle.addEventListener('lostpointercapture', onEnd)
    try {
      handle.setPointerCapture(pointerId)
    } catch {
      // Synthetic events do not have an active pointer to capture.
    }
  }

  /** 面板展开态（小/默认/大）与收起胶囊态均支持按住顶栏任意拖拽位置，松手持久化 */
  private bindPanelDrag(): void {
    let pointerActive = false
    let moving = false
    let startX = 0
    let startY = 0
    let originX = 0
    let originY = 0

    const captureCurrentOrigin = () => {
      const pos = (this.ui.collapsed ? this.ui.collapsedPos : null) ?? this.ui.panelPos
      if (pos) {
        originX = pos.x
        originY = pos.y
        return
      }
      const rect = this.panel.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        originX = Math.round(rect.left)
        originY = Math.round(rect.top)
        return
      }
      const rectFallback = this.panel.getBoundingClientRect()
      originX = Math.round(rectFallback.left)
      originY = Math.round(rectFallback.top)
    }

    const onHeaderMove = (event: PointerEvent) => {
      if (!pointerActive) return
      const dx = event.clientX - startX
      const dy = event.clientY - startY
      if (!moving && Math.hypot(dx, dy) > 3) {
        moving = true
        captureCurrentOrigin()
        this.panel.classList.add('is-moving')
      }
      if (!moving) return

      if (this.ui.collapsed) {
        this.ui.collapsedPos = this.clampCollapsedPos(originX + dx, originY + dy)
      } else {
        this.ui.collapsedPos = null
        this.ui.panelPos = this.clampExpandedPos(originX + dx, originY + dy, this.ui.size)
      }
      this.applyPanelGeometry()
    }

    const onHeaderUp = (event: PointerEvent) => {
      if (!pointerActive) return
      pointerActive = false
      try {
        if (this.headerEl.hasPointerCapture(event.pointerId)) {
          this.headerEl.releasePointerCapture(event.pointerId)
        }
      } catch {
        // ignore synthetic pointer events
      }
      this.shadow.removeEventListener('pointermove', onHeaderMove as EventListener)
      this.shadow.removeEventListener('pointerup', onHeaderUp as EventListener)
      this.shadow.removeEventListener('pointercancel', onHeaderUp as EventListener)
      if (moving) {
        moving = false
        this.panel.classList.remove('is-moving')
        this.saveUi({
          panelPos: this.ui.panelPos,
          collapsedPos: this.ui.collapsedPos ?? null
        })
        this.suppressedHeaderDblClick = true
        this.schedule(() => {
          this.suppressedHeaderDblClick = false
        }, 120)
      } else if (this.openState && this.ui.collapsed) {
        this.rt.ui.setCollapsed(false)
      }
    }

    this.headerEl.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || this.finishPanelResize || this.ui.maximized) return
      if ((event.target as Element | null)?.closest('button')) return
      pointerActive = true
      moving = false
      startX = event.clientX
      startY = event.clientY
      try {
        this.headerEl.setPointerCapture(event.pointerId)
      } catch {
        // ignore synthetic pointer events
      }
      this.shadow.addEventListener('pointermove', onHeaderMove as EventListener)
      this.shadow.addEventListener('pointerup', onHeaderUp as EventListener)
      this.shadow.addEventListener('pointercancel', onHeaderUp as EventListener)
    })
  }

  // ---------------------------------------------------------------- global

  private bindGlobal(): void {
    const onResize = () => {
      this.finishPanelResize?.()
      this.applyPanelGeometry()
      if (!this.launcher.style.left) return
      const pos = this.clampLauncher(
        Number.parseFloat(this.launcher.style.left) || 0,
        Number.parseFloat(this.launcher.style.top) || 0
      )
      this.positionLauncher(pos.x, pos.y)
    }

    window.addEventListener('resize', onResize)
    this.listeners.push(() => {
      window.removeEventListener('resize', onResize)
    })
  }

  // ----------------------------------------------------------------- toast

  /** 面板打开时让 toast 跟随面板（底部居中；收起态在标题条下方），否则回退到默认右下角 */
  private positionToasts(): void {
    const style = this.toastsEl.style
    const rect = this.openState ? this.panel.getBoundingClientRect() : null
    if (!rect || !rect.width) {
      style.cssText = ''
      return
    }
    style.left = `${Math.round(rect.left + rect.width / 2)}px`
    style.right = 'auto'
    style.transform = 'translateX(-50%)'
    style.alignItems = 'center'
    if (this.ui.collapsed) {
      style.top = `${Math.round(rect.bottom + 8)}px`
      style.bottom = 'auto'
    } else {
      style.top = 'auto'
      style.bottom = `${Math.round(window.innerHeight - rect.bottom + 40)}px`
    }
  }

  addToast(text: string, tone: ToastTone = 'info'): void {
    const el = h('div', { class: 'rdt-toast', dataset: { tone }, role: 'status' }, [
      h('span', { class: 'rdt-toast__dot' }),
      h('span', { text })
    ])
    this.positionToasts()
    this.toastsEl.appendChild(el)
    this.schedule(() => {
      el.classList.add('is-leaving')
      this.schedule(() => el.remove(), 160)
    }, 2100)
  }

  // ----------------------------------------------------------------- reset

  private applyReset(): void {
    this.ui.launcher = null
    this.ui.size = this.rt.options.size
    this.ui.collapsed = false
    this.ui.maximized = false
    this.ui.collapsedPos = null
    this.ui.panelPos = null
    this.root.dataset.size = this.ui.size
    this.panel.dataset.size = this.ui.size
    this.panel.dataset.collapsed = 'false'
    this.panel.dataset.maximized = 'false'
    this.applyPanelGeometry()
    this.syncWindowControls()
    this.renderRail()
    this.applyLauncherPosition()
    const first = [...this.entries.keys()][0]
    if (first) this.activate(first)
  }

  dispose(): void {
    this.finishPanelResize?.()
    for (const tip of this.railTips) tip.dispose()
    this.railTips = []
    this.themeTip?.dispose()
    this.themeTip = undefined
    this.titleTooltip.dispose()
    this.titleBar.dispose()
    this.windowControls.dispose()
    this.sideNav.dispose()
    this.timers.forEach((timer) => clearTimeout(timer))
    this.timers.clear()
    this.tuckTimer = null
    this.pillOpenTimer = null
    this.pillCloseTimer = null
    this.listeners.forEach((off) => off())
    this.listeners = []
    if (this.mediaQuery) this.mediaQuery.removeEventListener('change', this.onMediaChange)
    const entries = [...this.entries.values()]
    this.entries.clear()
    this.visibleEntry = undefined
    for (const entry of entries) {
      entry.activateHandlers.clear()
      for (const dispose of [...entry.disposers]) {
        try {
          dispose()
        } catch {
          // ignore
        }
      }
    }
    this.root.remove()
  }
}
