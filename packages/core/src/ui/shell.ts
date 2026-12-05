import styles from '../styles/index.less?inline'
import type {
  ConfigValue,
  DefaultCorner,
  DevtoolsAvatar,
  DevtoolsPlugin,
  DevtoolsTheme,
  DevtoolsThemeMode,
  PanelPosition,
  PanelSize,
  PluginContext,
  ToastTone,
  ValueMap
} from '../types'
import { themeDisplayName, themeSideTokens, isBuiltinThemeId } from '../themes'
import type { Runtime } from '../core/runtime'
import { copyText } from '../core/storage'
import { runDevtoolsAction } from '../core/action-runner'
import { mount, type ComponentHandle } from './component'
import { clear, h, icon } from './dom'
import { createMascot, mascotOf, type MascotInstance, type MascotMood, type MascotReaction } from './mascot'
import { PANEL_MOVE_EVENT } from './layout-watch'
import { Tooltip, type TooltipProps } from './overlays'
import { SideNav, TitleBar, WindowControls, type SideNavProps, type TitleBarProps, type WindowControlsProps } from './shell-chrome'
import { MIN_PANEL_HEIGHT, MIN_PANEL_WIDTH, SAFE_GAP, maximizedRect, pickMaximizeAnchor, type PanelRect } from './maximize'
import { createCommandPalette, type CommandPaletteController, type CommandPaletteEntry } from './command-palette'
import { tr } from '../i18n/active'
import { zhCN } from '../i18n/zh-CN'
import { enUS } from '../i18n/en-US'

export interface ShellUiState {
  /** 用户在设置里选的语言；null / 缺省表示未选过，按 options.locale */
  locale?: string | null
  theme: DevtoolsTheme
  /** 深浅模式：深 / 浅 / 跟随系统，与 theme 正交（交互设计 §3） */
  themeMode: DevtoolsThemeMode
  /** 侧栏排序记忆：可排序项的完整 id 序列（不含 settings）；null 表示按代码配置 */
  pluginOrder: string[] | null
  size: PanelSize
  panelDimensions: { width: number; height: number } | null
  /** 是否原位放大（交互设计 6.2） */
  maximized: boolean
  /** 展开面板的自由拖拽坐标；null 表示停靠在默认角（出厂为左下角）并与悬浮球错开 */
  panelPos: PanelPosition | null
  /** 悬浮球空闲 4s 自动向吸附边轻度半隐 */
  autoTuck: boolean
  activePlugin: string
  launcher: PanelPosition | null
  /** 悬浮球与面板品牌标的像素形象 */
  avatar: DevtoolsAvatar
  /** 网络列表栏占比（百分比），未拖过为 null */
  splitNetwork?: number | null
  /** 存储列表栏占比（百分比），未拖过为 null */
  splitStorage?: number | null
}

export interface SizeSpec {
  fontSize: number
  width: number
  height: number
  rowHeight: number
}

export const PANEL_SIZE_SPECS: Record<PanelSize, SizeSpec> = {
  sm: { fontSize: 12, width: 320, height: 360, rowHeight: 26 },
  md: { fontSize: 14, width: 420, height: 460, rowHeight: 32 },
  lg: { fontSize: 16, width: 640, height: 560, rowHeight: 36 }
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
/** 命令面板（D1）：内置面板标题的 i18n 键，双语别名取自内置文案表（不受消费端覆盖影响） */
const BUILTIN_PANEL_TITLE_KEYS: Record<string, keyof typeof zhCN> = {
  network: 'network.title',
  console: 'console.title',
  storage: 'storage.title',
  config: 'config.title',
  actions: 'actions.title',
  settings: 'settings.title'
}
/**
 * 命令面板索引的设置行目录（内部清单，与 settings.ts 的 data-setting 锚一一对应）。
 * 命令面板对这些行只定位、不执行（PRD §4.3.3）；「本地数据」行同样只定位。
 */
const SETTINGS_CATALOG: Array<{ id: string; labelKey: keyof typeof zhCN; hintKey: keyof typeof zhCN }> = [
  { id: 'locale', labelKey: 'settings.language', hintKey: 'settings.languageHint' },
  { id: 'size', labelKey: 'settings.size', hintKey: 'settings.sizeHint' },
  { id: 'theme', labelKey: 'settings.theme', hintKey: 'settings.themeHint' },
  { id: 'theme-mode', labelKey: 'settings.mode', hintKey: 'settings.modeHint' },
  { id: 'avatar', labelKey: 'settings.avatar', hintKey: 'settings.avatarHint' },
  { id: 'plugin-order', labelKey: 'settings.order', hintKey: 'settings.orderHint' },
  { id: 'position', labelKey: 'settings.position', hintKey: 'settings.positionHint' },
  { id: 'autotuck', labelKey: 'settings.autoTuck', hintKey: 'settings.autoTuckHint' },
  { id: 'data', labelKey: 'settings.data', hintKey: 'settings.dataHint' }
]
/** 设置面板的语言行标签固定双语（与 settings.ts 的 LANGUAGE_LABEL 一致） */
const SETTINGS_LANGUAGE_LABEL = '语言 · Language'
const COMMAND_RECENT_LIMIT = 20
/** 定位高亮常亮时长（设计规范 §4.10：900ms 后开始淡出） */
const LOCATE_FLASH_HOLD_MS = 900
/**
 * 定位高亮淡出收尾余量：淡出动画本身是 CSS transition（--rdt-duration-slow，当前 280ms），
 * 这里取略大于该令牌的固定余量，保证类清理发生在淡出播完之后；令牌若加大到超过 300ms 需同步调整
 */
const LOCATE_FLASH_FADE_MS = 300

type CommandPayload =
  | { type: 'panel'; id: string }
  | { type: 'action'; id: string }
  | { type: 'config-field'; key: string }
  | { type: 'setting'; id: string }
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
/** 无任何操作或消息多久后角色打瞌睡 */
const DOZE_MS = 45000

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

/** 行 / 面板内第一个可用控件：跳过 disabled 与 aria-disabled；roving tabindex=-1 的控件仍算可用（方向键可继续操作） */
function firstFocusableControl(root: HTMLElement): HTMLElement | null {
  const candidates = root.querySelectorAll<HTMLElement>(
    'input, textarea, select, button, [role="combobox"], [role="button"], [role="switch"], a[href], [tabindex]:not([tabindex="-1"])'
  )
  for (const candidate of candidates) {
    if (
      candidate instanceof HTMLButtonElement ||
      candidate instanceof HTMLInputElement ||
      candidate instanceof HTMLTextAreaElement ||
      candidate instanceof HTMLSelectElement
    ) {
      if (candidate.disabled) continue
    }
    if (candidate.getAttribute('aria-disabled') === 'true') continue
    // 隐藏控件不算可用（如 Input 无内容时的清除按钮）：禁用时才能落到行容器（§4.10 第 5 条）
    if (candidate.hidden || candidate.closest('[hidden]')) continue
    return candidate
  }
  return null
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
  private launcherHot = false
  private mascot: MascotInstance
  private titleMascot?: MascotInstance
  private dozing = false
  private dozeTimer: ReturnType<typeof setTimeout> | null = null
  private lastLogTotal = 0
  private readonly lastReactAt = new Map<MascotReaction, number>()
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
  /** 命令面板（D1）：状态栏右端搜索入口、浮层控制器与最近使用记录 */
  private commandEntry: HTMLButtonElement
  private commandEntryTip?: { dispose(): void; setProps(props: TooltipProps): void }
  private commandPalette: CommandPaletteController
  private commandRecentList: Array<{ kind: string; id: string }> | null = null
  private readonly locateGen = new WeakMap<HTMLElement, number>()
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
  /** 侧栏排序播报区（role=status，视觉隐藏） */
  private railLive: HTMLElement
  /** 拖拽落点指示线，拖拽期间临时挂到侧栏 */
  private railDropIndicator: HTMLElement | null = null
  /** 进行中的侧栏拖拽清理函数，dispose 时兜底释放监听 */
  private railDragCleanup: (() => void) | null = null
  private finishPanelResize?: () => void
  /** 进入放大态时锁定的基础矩形、锚定角与档位（交互设计 6.2）；视口变化只按快照重算放大矩形 */
  /** 放大态缩放进行中：首次有效移动退出放大态时不结束这次缩放 */
  private resizeFromMaximized = false
  private maxSnapshot: { base: PanelRect; anchor: DefaultCorner; size: PanelSize } | null = null
  /** 还原时把档位恢复为放大前的值，此时不重算位置、不清尺寸记忆 */
  private restoringSize = false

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
      'aria-label': tr('shell.toggleTheme'),
      onClick: () => this.toggleTheme()
    })
    this.windowControls = mount(WindowControls, {
      maximized: ui.maximized,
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
    this.mascot = createMascot({ avatar: ui.avatar })

    this.launcher = h(
      'button',
      {
        class: 'rdt-launcher',
        type: 'button',
        title: `${this.rt.options.appName} · Rinova DevTools`,
        'aria-label': tr('shell.openDevtools'),
        'aria-expanded': 'false',
        'data-open': 'false',
        'data-tucked': 'false'
      },
      [
        this.launcherPulse,
        h('span', { class: 'rdt-launcher__icon' }, this.mascot.el),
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
        'aria-label': tr('shell.launcherLabel')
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
    this.sideNav = mount(SideNav, { indicator: this.railIndicator })
    this.rail = this.sideNav.el
    this.titleEl = h('h2', { class: 'rdt-content__title', text: '' })
    this.subtitleEl = h('p', { class: 'rdt-content__subtitle', text: '' })
    this.bodyEl = h('div', { class: 'rdt-content__body' })
    this.statusNet = h('span', { class: 'rdt-statusbar__item' })
    this.statusLogs = h('span', { class: 'rdt-statusbar__item' })
    this.statusCapture = h('button', {
      class: 'rdt-statusbar__item rdt-statusbar__capture',
      type: 'button',
      title: tr('shell.toggleCapture'),
      onClick: () => {
        this.rt.network.setCapturing(!this.rt.network.capturing())
        this.refreshBadges()
      }
    })
    // 命令面板指针入口（设计规范 §4.1）：幽灵文本按钮，图标 + 文案 + 平台感知快捷键提示
    this.commandEntry = h(
      'button',
      {
        class: 'rdt-statusbar__item rdt-command-entry',
        type: 'button',
        'aria-keyshortcuts': 'Control+K Meta+K',
        onClick: () => {
          if (!this.openState) return
          this.commandPalette.toggle()
        }
      },
      [
        icon('search', 'sm', 2),
        h('span', { class: 'rdt-command-entry__label' }),
        h('span', { class: 'rdt-command-entry__keys' })
      ]
    )
    this.toastsEl = h('div', { class: 'rdt-toasts', role: 'status', 'aria-live': 'polite' })
    // 侧栏排序播报：每个面板一个视觉隐藏 aria-live 区（交互设计 1.3）
    this.railLive = h('div', { class: 'rdt-sr-only', role: 'status', 'aria-live': 'polite' })

    this.titleBar = mount(TitleBar, {
      appName: this.rt.options.appName,
      envLabel: env.label,
      envLocal: env.local,
      pageTitle: '',
      pageSubtitle: '',
      actions: this.windowControls.el,
      maximized: ui.maximized,
      avatar: ui.avatar,
      onDblClick: () => {
        if (this.suppressedHeaderDblClick) return
        this.rt.ui.setMaximized(!this.ui.maximized)
      }
    })
    this.headerEl = this.titleBar.el
    this.titleMascot = mascotOf(this.headerEl.querySelector('.rdt-mascot'))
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
        'data-corner': resolveDefaultCorner(this.rt.options.defaultCorner),
        'data-maximized': String(ui.maximized),
        'aria-label': 'Rinova DevTools'
      },
      [
        this.headerEl,
        h('div', { class: 'rdt-main' }, [this.rail, h('div', { class: 'rdt-content' }, [this.bodyEl])]),
        h('footer', { class: 'rdt-statusbar' }, [
          this.statusCapture,
          this.statusNet,
          this.statusLogs,
          h('span', { class: 'rdt-statusbar__spacer' }),
          this.commandEntry
        ]),
        this.railLive,
        // 边框拖拽动效的装饰层（设计规范 §2.12）：只负责画高亮线，不拦截指针
        h('div', { class: 'rdt-panel__edge-feedback', 'aria-hidden': 'true' }),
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

    // 命令面板（D1）：面板级浮层控制器 + 状态栏入口 Tooltip；Ctrl/⌘+K 走 shadow 捕获监听（只在本实例内响应）
    this.commandPalette = createCommandPalette(this.panel, {
      items: () => this.commandItems(),
      execute: (entry) => this.executeCommand(entry)
    })
    this.commandEntryTip = mount(Tooltip, {
      trigger: this.commandEntry,
      text: '',
      delay: 0,
      dismiss: 'immediate',
      placement: 'top'
    })
    this.syncCommandEntry()
    this.shadow.addEventListener('keydown', this.onCommandKeydown as EventListener, true)

    this.mascot.enter()
    this.titleMascot?.enter()

    this.lastNetTotal = this.rt.network.entries().length
    this.lastLogTotal = this.rt.logs.entries().length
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
      rt.logs.subscribeChange(() => {
        this.onLogActivity()
        this.refreshBadges()
      }),
      rt.bus.on('network:change', () => this.refreshBadges()),
      rt.bus.on('log:change', () => this.refreshBadges()),
      rt.bus.on('ui:locale', () => this.onLocaleChange()),
      rt.bus.on('ui:themes', () => {
        this.syncCustomThemeStyles()
        this.applyTheme()
      }),
      rt.bus.on('ui:theme', () => {
        this.applyTheme()
        this.react('cheer')
      }),
      rt.bus.on('ui:theme-mode', () => {
        this.applyTheme()
        this.react('cheer')
      }),
      rt.bus.on('ui:avatar', ({ avatar }: { avatar: DevtoolsAvatar }) => {
        this.ui.avatar = avatar
        this.mascot.setAvatar(avatar)
        this.titleMascot?.setAvatar(avatar)
        this.syncWindowControls()
        this.react('cheer')
        this.mascot.enter()
        this.titleMascot?.enter()
      }),
      rt.bus.on('ui:plugin-order', ({ reset }: { order: string[] | null; reset?: boolean }) => {
        this.renderRail()
        // 「恢复默认顺序」由设置面板触发，播报交给这里的统一出口
        if (reset) this.announceRail(tr('shell.orderReset'))
        this.commandPalette.refresh()
      }),
      // 命令面板索引动态刷新（PRD §4.3.3 规则 2）：动作 / 配置字段注册注销即时反映
      rt.bus.on('actions:change', () => this.commandPalette.refresh()),
      rt.bus.on('config:fields', () => this.commandPalette.refresh()),
      () => this.shadow.removeEventListener('keydown', this.onCommandKeydown as EventListener, true),
      rt.bus.on('ui:size', ({ size, prev }: { size: PanelSize; prev: PanelSize }) => {
        this.onSizeTransition(size, prev)
        if (size !== prev) this.react('cheer')
      }),
      rt.bus.on('ui:maximized', ({ maximized }: { maximized: boolean }) => {
        this.onMaximizedTransition(maximized)
      }),
      rt.bus.on('ui:autotuck', ({ autoTuck }: { autoTuck: boolean }) => {
        this.ui.autoTuck = autoTuck
        if (!autoTuck) this.wakeLauncher(0)
        else this.scheduleTuck()
      }),
      rt.bus.on('ui:pos', () => {
        this.finishPanelResize?.()
        this.applyPanelGeometry()
      }),
      rt.bus.on('ui:reset', () => this.applyReset()),
      rt.bus.on('ui:launcher-reset', () => this.applyLauncherPosition())
    )

    this.refreshBadges(true)
    this.applyLauncherPosition()
    // 面板里任意点按，角色点头回应；具体操作（Toast、切主题等）会用更强的反应覆盖
    this.panel.addEventListener('pointerdown', () => this.react('nod', 400))
    this.markActive()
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
  } {
    const spec = PANEL_SIZE_SPECS[size]
    const preferred = this.ui.panelDimensions ?? spec
    if (typeof window === 'undefined') return { width: preferred.width, height: preferred.height }
    const corner = this.defaultCorner()
    const edgeGap = positioned ? SAFE_GAP : DEFAULT_RIGHT_GAP
    const leftReserve = corner.endsWith('left') ? edgeGap : SAFE_GAP
    const rightReserve = corner.endsWith('right') ? edgeGap : SAFE_GAP
    const maxW = Math.max(0, window.innerWidth - leftReserve - rightReserve)
    const vertReserve = positioned ? SAFE_GAP : this.launcherClearance()
    const maxH = Math.max(0, window.innerHeight - vertReserve - SAFE_GAP)
    // 视口不足时取最小尺寸（交互设计 6.2 第 3 条），超出部分落在对边之外
    return {
      width: Math.max(MIN_PANEL_WIDTH, Math.min(preferred.width, maxW)),
      height: Math.max(MIN_PANEL_HEIGHT, Math.min(preferred.height, maxH))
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
    // 放大态下切档只改密度，保留放大前的位置、尺寸记忆与快照；还原时回到放大前档位同理
    const keepGeometry = this.ui.maximized || this.restoringSize
    if (!keepGeometry) {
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
    }
    this.ui.size = size
    this.root.dataset.size = size
    this.root.lang = this.rt.ui.getLocale()
    this.panel.dataset.size = size
    this.applyPanelGeometry()
    this.sideNav.setProps(this.sideNavProps())
    this.renderRail()
    this.schedule(() => this.syncRailIndicator(), 20)
  }

  private defaultCorner(): DefaultCorner {
    return resolveDefaultCorner(this.rt.options.defaultCorner)
  }

  /** 拖动悬浮球时按松手吸附后的落点算放大态避让（M4-04）；不拖动时为 null，取已保存位置 */
  private launcherPreview: PanelPosition | null = null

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
    const point = this.launcherPreview ?? this.launcherPoint()
    return { x: point.x, y: point.y, width: LAUNCHER_SIZE, height: LAUNCHER_SIZE }
  }

  private captureMaxSnapshot(): { base: PanelRect; anchor: DefaultCorner; size: PanelSize } {
    const base = this.restoredRect()
    return { base, anchor: this.maximizeAnchor(base), size: this.ui.size }
  }

  private onMaximizedTransition(maximized: boolean): void {
    // 放大态缩放首次有效移动时由缩放本身退出放大态，不能把正在进行的缩放结束掉
    if (!(this.resizeFromMaximized && !maximized)) this.finishPanelResize?.()
    if (maximized && typeof window !== 'undefined') this.maxSnapshot = this.captureMaxSnapshot()
    this.ui.maximized = maximized
    this.panel.dataset.maximized = String(maximized)
    this.syncWindowControls()
    if (maximized) {
      this.applyPanelGeometry()
      return
    }
    const snapshot = this.maxSnapshot
    this.maxSnapshot = null
    if (snapshot && snapshot.size !== this.ui.size) {
      this.restoringSize = true
      try {
        this.rt.ui.setSize(snapshot.size)
      } finally {
        this.restoringSize = false
      }
    }
    const before = this.ui.panelPos
    this.applyPanelGeometry()
    // 还原时的防越界夹取写回位置记忆（交互设计 6.2「还原」）
    const after = this.ui.panelPos
    if (before && after && (before.x !== after.x || before.y !== after.y)) this.saveUi({ panelPos: after })
  }

  private applyPanelGeometry(): void {
    const corner = this.defaultCorner()
    this.panel.dataset.corner = corner
    this.root.dataset.corner = corner
    const positioned = Boolean(this.ui.panelPos) || this.ui.maximized
    const dim = this.resolveDimensions(this.ui.size, positioned)
    this.root.style.setProperty('--rdt-w', `${dim.width}px`)
    this.root.style.setProperty('--rdt-h', `${dim.height}px`)

    if (this.ui.maximized && typeof window !== 'undefined') {
      // 原位放大（交互设计 6.2、设计规范 5.2）：锚定角像素不动，向另外两边长到安全边距；不改放大前的位置记忆。
      // 基础矩形与锚定角在进入放大态时锁定，视口变化只按快照重算（加载时即为放大态则首次计算时锁定）
      const snapshot = (this.maxSnapshot ??= this.captureMaxSnapshot())
      const anchor = snapshot.anchor
      const rect = maximizedRect(snapshot.base, anchor, { width: window.innerWidth, height: window.innerHeight }, this.launcherRect())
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
      maximized: this.ui.maximized,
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
      maximized: this.ui.maximized,
      avatar: this.ui.avatar,
      onDblClick: () => {
        if (this.suppressedHeaderDblClick) return
        this.rt.ui.setMaximized(!this.ui.maximized)
      }
    })
  }

  private sideNavProps(): SideNavProps {
    return { indicator: this.railIndicator }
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
      // 按深浅分套注入（设计规范 §3）：未声明的一侧回落到 default 同侧
      for (const side of ['dark', 'light'] as const) {
        const tokens = themeSideTokens(theme, side)
        if (!tokens) continue
        const decls: string[] = []
        for (const [rawKey, rawVal] of Object.entries(tokens)) {
          const key = sanitizeTokenName(rawKey)
          const val = sanitizeCssValue(rawVal)
          if (key && val) decls.push(`  ${key}: ${val};`)
        }
        if (decls.length) {
          rules.push(
            `.rdt-root[data-theme='${safeId}'][data-theme-base='${side}'] {\n${decls.join('\n')}\n}`
          )
        }
      }
    }
    this.styleEl.textContent = rules.length ? `${styles}\n${rules.join('\n')}` : styles
  }

  /** 解析后的深浅：themeMode='auto' 时随 prefers-color-scheme 实时解析 */
  private resolvedThemeBase(): 'dark' | 'light' {
    const mode = this.ui.themeMode
    if (mode === 'dark' || mode === 'light') return mode
    if (typeof window === 'undefined' || !window.matchMedia) return 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  private applyTheme(): void {
    const theme = this.ui.theme
    const base = this.resolvedThemeBase()
    if (theme === 'default' || (!isBuiltinThemeId(theme) && !this.rt.themes.has(theme))) {
      // 默认主题沿用旧属性口径：data-theme='dark'|'light'，不写 data-theme-base（设计规范 §2.1）
      this.root.dataset.theme = base
      delete this.root.dataset.themeBase
    } else {
      this.root.dataset.theme = theme
      this.root.dataset.themeBase = base
    }
    clear(this.themeButton)
    this.themeButton.appendChild(icon(base === 'dark' ? 'sun' : 'moon', 13, 1.9))
    this.themeButton.removeAttribute('title')
    // 无障碍名称与 Tooltip 写当前「主题 · 模式」（交互设计 §3），点击只切深浅
    this.themeButton.setAttribute('aria-label', this.themeLabel())
    this.syncThemeTip()

    if (!this.mediaQuery && typeof window !== 'undefined' && window.matchMedia) {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      this.mediaQuery.addEventListener('change', this.onMediaChange)
    }
  }

  private themeLabel(): string {
    const name = themeDisplayName(this.ui.theme, this.rt.themes)
    const mode = this.ui.themeMode
    const modeText = mode === 'auto' ? tr('common.system') : mode === 'dark' ? tr('common.dark') : tr('common.light')
    return tr('shell.themeTitle', { name, mode: modeText })
  }

  private toggleTheme(): void {
    // 侧栏太阳 / 月亮只切深浅：按当前解析结果取反；跟随系统时变为显式的相反档
    this.rt.ui.setThemeMode(this.resolvedThemeBase() === 'dark' ? 'light' : 'dark')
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
          h('p', { class: 'rdt-empty__text', text: tr('shell.noPluginsTitle') }),
          h('p', {
            class: 'rdt-empty__text',
            text: tr('shell.noPluginsHint')
          })
        ])
      ])
      this.bodyEl.appendChild(this.emptyView)
      this.titleEl.textContent = tr('shell.title')
      this.subtitleEl.textContent = tr('shell.noPlugins')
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
          // 拖拽排序刚结束时抑制一次 click，避免误触发切换
          if (this.suppressedClick) return
          this.open(plugin.id)
        }
      },
      [icon(plugin.icon ?? 'circle', 15, 1.85), badgeEl]
    )

    const entry: PluginEntry = {
      plugin, view, railButton, badgeEl, disposers: [], activateHandlers: new Set(), mounted: false
    }
    // 「设置」吸底：不可拖、不参与键盘排序，也不声明快捷键（交互设计 1.2、1.5）
    if (plugin.id !== 'settings') {
      railButton.setAttribute(
        'aria-keyshortcuts',
        'Control+ArrowUp Control+ArrowDown Meta+ArrowUp Meta+ArrowDown ' +
          'Control+ArrowLeft Control+ArrowRight Meta+ArrowLeft Meta+ArrowRight'
      )
      railButton.addEventListener('keydown', (event) => this.onRailKeydown(event, entry))
      railButton.addEventListener('pointerdown', (event) => this.onRailPointerDown(event, entry))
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
          h('p', { class: 'rdt-empty__text', text: tr('shell.renderFailed', { title: plugin.title, error: String(error) }) })
        ])
      )
      console.error(`[rinova-devtools] plugin "${plugin.id}" failed to render`, error)
    }

    if (wasEmpty && !this.activeId) this.activate(plugin.id)
    else if (this.activeId === plugin.id) this.applyActive(this.activeId)
    this.refreshBadges(true)
    // 命令面板索引动态刷新（PRD §4.3.3 规则 2）：新注册面板即时可搜
    this.commandPalette.refresh()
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
    // 命令面板索引动态刷新：已注销条目即时消失；选中项被移除时浮层选中下一条
    this.commandPalette.refresh()
  }

  /**
   * 全部已注册插件按当前生效顺序排序。
   * 优先级（交互设计 1.4，用户已确认）：拖拽 / 键盘排序记忆 > 代码配置（pluginOrder > order + title）。
   * 「设置」始终垫底，不参排也不进记忆。
   */
  private sortedEntries(): PluginEntry[] {
    const all = [...this.entries.values()]
    const settings = all.find((entry) => entry.plugin.id === 'settings')
    const sortable = settings ? all.filter((entry) => entry !== settings) : all
    const memorized = this.ui.pluginOrder?.length ? this.ui.pluginOrder : null
    let ordered: PluginEntry[]
    if (memorized) {
      // 记忆为准：读出时丢弃已不存在的 id；未记忆项（动态注册 / 新列入白名单）按代码顺序追加在后
      const byId = new Map(sortable.map((entry) => [entry.plugin.id, entry]))
      const head: PluginEntry[] = []
      for (const id of memorized) {
        const entry = byId.get(id)
        if (entry) {
          head.push(entry)
          byId.delete(id)
        }
      }
      ordered = [...head, ...this.codeSorted([...byId.values()])]
    } else {
      ordered = this.codeSorted(sortable)
    }
    return settings ? [...ordered, settings] : ordered
  }

  /**
   * 代码配置顺序：传了 options.pluginOrder 时按序列排（未注册的 id 不占位），
   * 未列入的插件按 order（缺省 100）→ title 字典序追加在后；不传时保持 order + title 现状。
   */
  private codeSorted(entries: PluginEntry[]): PluginEntry[] {
    const byOrderTitle = (a: PluginEntry, b: PluginEntry) => {
      const orderA = a.plugin.order ?? 100
      const orderB = b.plugin.order ?? 100
      return orderA === orderB ? a.plugin.title.localeCompare(b.plugin.title) : orderA - orderB
    }
    const configured = this.rt.options.pluginOrder
    if (!configured?.length) return [...entries].sort(byOrderTitle)
    const rank = new Map<string, number>()
    configured.forEach((id, index) => {
      if (!rank.has(id)) rank.set(id, index)
    })
    return [...entries].sort((a, b) => {
      const rankA = rank.get(a.plugin.id)
      const rankB = rank.get(b.plugin.id)
      if (rankA !== undefined && rankB !== undefined) return rankA - rankB
      if (rankA !== undefined) return -1
      if (rankB !== undefined) return 1
      return byOrderTitle(a, b)
    })
  }

  /** 当前可排序项的 id 序列（按生效顺序，不含 settings） */
  private sortableIds(): string[] {
    return this.sortedEntries()
      .filter((entry) => entry.plugin.id !== 'settings')
      .map((entry) => entry.plugin.id)
  }

  /** 侧栏排序播报：先清空再写，保证连续移动能重复播报（交互设计 1.3） */
  private announceRail(text: string): void {
    this.railLive.textContent = ''
    this.railLive.textContent = text
  }

  /** 键盘排序：聚焦项上移 / 下移一位并立即写入记忆，焦点保持在被移项上 */
  private moveRailEntry(entry: PluginEntry, delta: number): void {
    const ids = this.sortableIds()
    const index = ids.indexOf(entry.plugin.id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= ids.length) return
    ids.splice(target, 0, ...ids.splice(index, 1))
    this.rt.ui.setPluginOrder(ids)
    entry.railButton.focus()
    this.announceRail(tr('shell.pluginMoved', { title: entry.plugin.title, position: target + 1, total: ids.length }))
  }

  private onRailKeydown(event: KeyboardEvent, entry: PluginEntry): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
    // 小档顶部图标条为横向排列，用 ←/→；其余档用 ↑/↓（交互设计 1.3）
    const horizontal = this.ui.size === 'sm'
    const delta =
      event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')
        ? -1
        : event.key === (horizontal ? 'ArrowRight' : 'ArrowDown')
          ? 1
          : 0
    if (!delta) return
    event.preventDefault()
    this.moveRailEntry(entry, delta)
  }

  /**
   * 侧栏拖拽排序（交互设计 1.2）：按住移动超过阈值进入拖拽；
   * 松手按最近间隙插入并写记忆，Escape 或移出侧栏松开则取消。
   */
  private onRailPointerDown(event: PointerEvent, entry: PluginEntry): void {
    if (event.button !== 0) return
    // 兜底结束上一次未收尾的拖拽会话（多指 / 异常路径）
    this.railDragCleanup?.()
    const button = entry.railButton
    const startX = event.clientX
    const startY = event.clientY
    const pointerId = event.pointerId
    const horizontal = this.ui.size === 'sm'
    let dragging = false
    let cancelled = false
    let fromIndex = -1
    let targetIndex = -1

    // 项距 = 项尺寸 + 间隙；取不到布局（如测试环境）时按 md 档兜底
    const pitch = () => {
      const size = horizontal
        ? button.offsetWidth || button.getBoundingClientRect().width
        : button.offsetHeight || button.getBoundingClientRect().height
      return size > 4 ? size + 2 : 32
    }

    const cleanup = () => {
      if (this.railDragCleanup !== cleanup) return
      this.railDragCleanup = null
      this.shadow.removeEventListener('pointermove', onMove as EventListener)
      this.shadow.removeEventListener('pointerup', onEnd as EventListener)
      this.shadow.removeEventListener('pointercancel', onEnd as EventListener)
      window.removeEventListener('keydown', onKey, true)
      this.rail.classList.remove('is-reordering')
      this.rail.querySelector('.rdt-rail__items')?.classList.remove('is-shifting')
      button.classList.remove('is-dragging')
      for (const item of this.entries.values()) item.railButton.style.transform = ''
      this.railDropIndicator?.remove()
      this.railDropIndicator = null
    }

    const syncDropIndicator = (gap: number) => {
      if (!this.railDropIndicator) return
      const others = this.sortableIds()
        .filter((id) => id !== entry.plugin.id)
        .map((id) => this.entries.get(id)?.railButton)
        .filter((el): el is HTMLButtonElement => Boolean(el))
      const railRect = this.rail.getBoundingClientRect()
      let offset = 0
      if (gap < others.length) {
        const rect = others[gap].getBoundingClientRect()
        offset = (horizontal ? rect.left : rect.top) - (horizontal ? railRect.left : railRect.top) - 1
      } else if (others.length) {
        const rect = others[others.length - 1].getBoundingClientRect()
        offset = (horizontal ? rect.right : rect.bottom) - (horizontal ? railRect.left : railRect.top) + 1
      }
      if (horizontal) this.railDropIndicator.style.left = `${offset}px`
      else this.railDropIndicator.style.top = `${offset}px`
    }

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return
      const dx = move.clientX - startX
      const dy = move.clientY - startY
      if (!dragging) {
        // 不足阈值松开仍是点击切换
        if (Math.hypot(dx, dy) <= 6) return
        dragging = true
        fromIndex = this.sortableIds().indexOf(entry.plugin.id)
        targetIndex = fromIndex
        this.rail.classList.add('is-reordering')
        this.rail.querySelector('.rdt-rail__items')?.classList.add('is-shifting')
        button.classList.add('is-dragging')
        try {
          button.setPointerCapture(pointerId)
        } catch {
          // 合成事件无指针捕获
        }
        this.railDropIndicator = h('span', { class: 'rdt-rail__drop-indicator', 'aria-hidden': 'true' })
        this.rail.appendChild(this.railDropIndicator)
      }
      const delta = horizontal ? dx : dy
      // 被拖项跟手
      button.style.transform = horizontal ? `translateX(${delta}px)` : `translateY(${delta}px)`
      const ids = this.sortableIds()
      targetIndex = Math.max(0, Math.min(ids.length - 1, fromIndex + Math.round(delta / pitch())))
      const step = pitch()
      // 其余项平移让位
      for (const item of this.entries.values()) {
        if (item === entry || item.plugin.id === 'settings') continue
        const index = ids.indexOf(item.plugin.id)
        let shift = 0
        if (index >= 0) {
          if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) shift = -step
          else if (fromIndex > targetIndex && index >= targetIndex && index < fromIndex) shift = step
        }
        item.railButton.style.transform = shift
          ? horizontal
            ? `translateX(${shift}px)`
            : `translateY(${shift}px)`
          : ''
      }
      // 落点 = 去掉被拖项后的第 targetIndex 个间隙
      syncDropIndicator(targetIndex)
    }

    const finish = (commit: boolean) => {
      const canCommit =
        commit && !cancelled && fromIndex >= 0 && targetIndex >= 0 && targetIndex !== fromIndex
      cleanup()
      if (canCommit) {
        const ids = this.sortableIds()
        ids.splice(targetIndex, 0, ...ids.splice(fromIndex, 1))
        this.rt.ui.setPluginOrder(ids)
        this.announceRail(tr('shell.pluginMoved', { title: entry.plugin.title, position: targetIndex + 1, total: ids.length }))
      }
      this.suppressedClick = true
      this.schedule(() => {
        this.suppressedClick = false
      }, 0)
    }

    const onEnd = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) return
      if (!dragging) {
        cleanup()
        return
      }
      // 指针移出侧栏后松开 → 取消；无布局信息（测试环境）时按在栏内处理
      const rect = this.rail.getBoundingClientRect()
      const inside =
        !(rect.width || rect.height) ||
        (up.clientX >= rect.left && up.clientX <= rect.right && up.clientY >= rect.top && up.clientY <= rect.bottom)
      finish(inside)
    }

    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== 'Escape') return
      cancelled = true
      keyEvent.preventDefault()
      keyEvent.stopPropagation()
      finish(false)
    }

    this.shadow.addEventListener('pointermove', onMove as EventListener)
    this.shadow.addEventListener('pointerup', onEnd as EventListener)
    this.shadow.addEventListener('pointercancel', onEnd as EventListener)
    window.addEventListener('keydown', onKey, true)
    this.railDragCleanup = cleanup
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

  /** 语言切换（里程碑 4 需求 4）：原地刷新壳层文字，不重建插件、不关面板、不改当前页 */
  private onLocaleChange(): void {
    // 面板根节点 lang 跟随当前语言（里程碑 4 设计规范 §3.1 第 7 条）
    this.root.lang = this.rt.ui.getLocale()
    this.renderRail()
    this.syncRailTips()
    const id = this.rt.ui.activePlugin()
    if (this.entries.has(id)) this.applyActive(id)
    this.syncWindowControls()
    this.renderQuickPill()
    // 命令面板：已输入的关键词保留，结果与浮层自身文字按新语言原地刷新（PRD §4.3.5 第 4 条）
    this.syncCommandEntry()
    this.commandPalette.refresh()
    // 读屏播报新语言名称一次（设计规范 §3.1 第 6 条），不弹 Toast
    const def = this.rt.ui.getLocales().find((item) => item.code === this.rt.ui.getLocale())
    if (def) this.announceRail(def.label)
  }

  private syncRailTips(): void {
    for (const tip of this.railTips) tip.dispose()
    this.railTips = []
    this.syncThemeTip()
    for (const btn of this.rail.querySelectorAll<HTMLButtonElement>('.rdt-rail__item')) {
      const text = btn.getAttribute('aria-label') ?? ''
      if (!text) continue
      this.railTips.push(mount(Tooltip, {
        trigger: btn,
        text,
        delay: 0,
        // 侧栏专用：离开即收起（交互设计 6.3），其它浮层保留默认 120ms
        dismiss: 'immediate',
        placement: this.ui.size === 'sm' ? 'bottom' : 'right'
      }))
    }
  }

  private syncThemeTip(): void {
    this.themeTip?.dispose()
    this.themeTip = undefined
    this.themeButton.removeAttribute('title')
    const text = this.themeButton.getAttribute('aria-label') || tr('shell.toggleTheme')
    this.themeTip = mount(Tooltip, {
      trigger: this.themeButton,
      text,
      delay: 0,
      dismiss: 'immediate',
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
      // 竖条高为项高 50%（设计规范 5.3），与选中项垂直居中
      const barHeight = this.railIndicator.offsetHeight || height * 0.5
      const y = Math.round(btn.getBoundingClientRect().top - railTop + (height - barHeight) / 2)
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
            title: tr('shell.openPlugin', { title: entry.plugin.title }),
            'aria-label': tr('shell.openPluginLabel', { title: entry.plugin.title }),
            dataset: { quickPlugin: entry.plugin.id },
            onClick: () => {
              this.hidePill(true)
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
      t: (key, params) => rt.t(key, params),
      getLocale: () => rt.ui.getLocale(),
      toast: (text, tone) => rt.toast(text, tone),
      copy: async (text: string) => {
        const ok = await copyText(text)
        rt.toast(rt.t(ok ? 'common.copiedToClipboard' : 'common.copyFailedManual'), ok ? 'success' : 'error')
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
    this.react('nod')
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
    const visible = this.openState && selected?.mounted ? selected : undefined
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
      this.react('notice', PULSE_THROTTLE_MS)
    }
    this.lastNetTotal = current
  }

  private onLogActivity(): void {
    const current = this.rt.logs.entries().length
    if (current > this.lastLogTotal) this.react('talk', 900)
    this.lastLogTotal = current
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
        this.react('shock')
      }
    } else {
      this.launcherBadge.style.display = 'none'
      this.launcherStatus.dataset.state = capturing ? 'capturing' : 'paused'
    }
    this.lastErrorCount = errors
    this.syncMascot()

    clear(this.statusNet)
    this.statusNet.appendChild(h('span', { text: tr('shell.statusRequests', { count: net.length }) }))
    clear(this.statusLogs)
    this.statusLogs.appendChild(h('span', { text: tr('shell.statusLogs', { count: this.rt.logs.entries().length }) }))

    clear(this.statusCapture)
    const dot = h('span', { class: `rdt-statusbar__dot${capturing ? '' : ' is-off'}` })
    this.statusCapture.append(dot, h('span', { text: capturing ? tr('shell.capturing') : tr('shell.paused') }))
    this.updateSubtitle()
    this.syncQuickPillBadges()
  }

  // ---------------------------------------------------- command palette

  /** 平台感知的快捷键提示（设计规范 §4.1 第 3 条）：macOS `⌘K`，其它 `Ctrl+K` */
  private commandKeyHint(): string {
    if (typeof navigator === 'undefined') return 'Ctrl+K'
    const platform = `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`
    return /mac/i.test(platform) ? '⌘K' : 'Ctrl+K'
  }

  private syncCommandEntry(): void {
    const keys = this.commandKeyHint()
    const hint = tr('command.entryHint', { keys })
    const label = this.commandEntry.querySelector('.rdt-command-entry__label')
    if (label) label.textContent = tr('command.entry')
    const keysEl = this.commandEntry.querySelector('.rdt-command-entry__keys')
    if (keysEl) keysEl.textContent = keys
    // 无论收起程度，无障碍名称与 Tooltip 始终给完整名称与快捷键（设计规范 §4.1 第 5 条）
    this.commandEntry.setAttribute('aria-label', hint)
    this.commandEntryTip?.setProps({
      trigger: this.commandEntry,
      text: hint,
      delay: 0,
      dismiss: 'immediate',
      placement: 'top'
    })
  }

  /**
   * Ctrl/⌘+K 捕获监听：挂在本实例 shadow root 上，焦点在哪个实例哪个实例响应（PRD §4.5）。
   * 输入框内同样生效（带修饰键不与文字输入冲突）；宿主页面按键根本到不了这里，天然隔离。
   */
  private onCommandKeydown = (event: KeyboardEvent): void => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
    if (event.key !== 'k' && event.key !== 'K') return
    // 输入法组字中不响应（PRD §4.5）
    if (event.isComposing) return
    // 命令面板属于打开中的面板；面板关闭时不响应，也不负责打开面板（PRD §4.2 规则 2）
    if (!this.openState) return
    // 面板内有锁定交互的对话框打开时不响应唤起（PRD §4.3.2）；已打开的浮层仍可用唤起键关闭
    if (!this.commandPalette.isOpen() && this.shadow.querySelector('.rdt-dialog[open]')) return
    event.preventDefault()
    event.stopPropagation()
    // 长按 repeat 不反复开关，但事件仍消费掉，不落浏览器默认行为
    if (event.repeat) return
    this.commandPalette.toggle()
  }

  /** 最近使用读取 + schema 清洗：只留 kind/id 合法的条目，按 kind+id 去重，限量 */
  private loadCommandRecent(): Array<{ kind: string; id: string }> {
    if (this.commandRecentList) return this.commandRecentList
    const raw = this.rt.storage.getJSON<unknown>('command-recent', [])
    const list: Array<{ kind: string; id: string }> = []
    const seen = new Set<string>()
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue
        const { kind, id } = item as { kind?: unknown; id?: unknown }
        if (kind !== 'panel' && kind !== 'action' && kind !== 'config') continue
        if (typeof id !== 'string' || !id) continue
        const dedupeKey = `${kind}:${id}`
        if (seen.has(dedupeKey)) continue
        seen.add(dedupeKey)
        list.push({ kind, id })
        if (list.length >= COMMAND_RECENT_LIMIT) break
      }
    }
    this.commandRecentList = list
    return list
  }

  private recordCommandUsage(kind: string, id: string): void {
    const list = this.loadCommandRecent().filter((item) => !(item.kind === kind && item.id === id))
    list.unshift({ kind, id })
    this.commandRecentList = list.slice(0, COMMAND_RECENT_LIMIT)
    this.rt.storage.setJSON('command-recent', this.commandRecentList)
  }

  /**
   * 命令目录（PRD §4.3.3）：面板按生效顺序，动作 / 配置项带所属面板限定语；
   * 内置条目的双语别名取内置文案表原文，不受当前语言、回退组合与消费端覆盖影响（PRD §4.3.5）。
   */
  private commandItems(): CommandPaletteEntry[] {
    const items: CommandPaletteEntry[] = []
    const locale = this.rt.ui.getLocale()
    for (const entry of this.sortedEntries()) {
      const titleKey = BUILTIN_PANEL_TITLE_KEYS[entry.plugin.id]
      const variants: string[] = []
      if (titleKey) {
        for (const text of [zhCN[titleKey], enUS[titleKey]]) {
          if (text && text !== entry.plugin.title && !variants.includes(text)) variants.push(text)
        }
      }
      items.push({
        key: `panel:${entry.plugin.id}`,
        kind: 'panel',
        name: entry.plugin.title,
        variants,
        icon: entry.plugin.icon ?? 'circle',
        // 与设置行同一规则（设计规范 §4.4 第 8 条）：文字全层级缺失、显示为键名本身时用 mono 渲染
        keyFallback: titleKey !== undefined && this.rt.i18n.lookup(titleKey, locale) === undefined,
        payload: { type: 'panel', id: entry.plugin.id } satisfies CommandPayload
      })
    }
    // 动作随快捷操作面板的存在与否进出索引（规则 3：未启用 / 已注销不出现）
    const actionsPanel = this.entries.get('actions')
    if (actionsPanel) {
      for (const action of this.rt.actions) {
        items.push({
          key: `action:${action.id}`,
          kind: 'action',
          name: action.label,
          description: action.description,
          icon: action.icon ?? 'zap',
          qualifier: actionsPanel.plugin.title,
          confirm: Boolean(action.confirm),
          tone: action.tone ?? 'default',
          payload: { type: 'action', id: action.id } satisfies CommandPayload
        })
      }
    }
    const configPanel = this.entries.get('config')
    if (configPanel) {
      for (const field of this.rt.config.fields) {
        items.push({
          key: `config:field:${field.key}`,
          kind: 'config',
          name: field.label,
          description: field.description,
          icon: 'sliders-horizontal',
          qualifier: configPanel.plugin.title,
          payload: { type: 'config-field', key: field.key } satisfies CommandPayload
        })
      }
    }
    // 设置行走内部目录（PRD §4.3.3 配置项组）：只定位，不直接修改、不直接执行
    const settingsPanel = this.entries.get('settings')
    if (settingsPanel) {
      for (const row of SETTINGS_CATALOG) {
        const bilingual = row.id === 'locale'
        const name = bilingual ? SETTINGS_LANGUAGE_LABEL : this.rt.t(row.labelKey)
        const variants: string[] = []
        for (const text of [zhCN[row.labelKey], enUS[row.labelKey]]) {
          if (text && text !== name && !variants.includes(text)) variants.push(text)
        }
        items.push({
          key: `config:setting:${row.id}`,
          kind: 'config',
          name,
          description: this.rt.t(row.hintKey),
          variants,
          icon: 'settings',
          // 文字全层级缺失时显示的是键名本身，用 mono 渲染（设计规范 §4.4 第 8 条）
          keyFallback: !bilingual && this.rt.i18n.lookup(row.labelKey, locale) === undefined,
          qualifier: settingsPanel.plugin.title,
          payload: { type: 'setting', id: row.id } satisfies CommandPayload
        })
      }
    }
    // 合并最近使用序号：序号越大越近，供同档排序 tie-break 与空输入「最近使用」
    const recent = this.loadCommandRecent()
    if (recent.length) {
      const scores = new Map<string, number>()
      recent.forEach((item, index) => scores.set(`${item.kind}:${item.id}`, recent.length - index))
      for (const item of items) item.recent = scores.get(item.key) ?? 0
    }
    return items
  }

  /**
   * 执行已确认条目。浮层已先行关闭：动作已恢复唤起前焦点，面板 / 配置定位未恢复（焦点去目标）。
   * 动作到达这里即「真正执行」（两段确认在浮层内完成），面板与配置定位即使用，统一记最近使用。
   */
  private executeCommand(entry: CommandPaletteEntry): void {
    const payload = entry.payload as CommandPayload | undefined
    if (!payload) return
    this.recordCommandUsage(entry.kind, entry.key.slice(entry.kind.length + 1))
    switch (payload.type) {
      case 'panel': {
        if (!this.entries.has(payload.id)) return
        this.activate(payload.id)
        // 焦点去向与点击侧栏对应项一致：落在该面板的侧栏按钮上（PRD §4.3.3）
        this.entries.get(payload.id)?.railButton.focus()
        break
      }
      case 'config-field':
        if (!this.entries.has('config')) return
        this.activate('config')
        this.locateRow('config', `[data-config-key="${CSS.escape(payload.key)}"]`)
        break
      case 'setting':
        if (!this.entries.has('settings')) return
        this.activate('settings')
        this.locateRow('settings', `[data-setting="${CSS.escape(payload.id)}"]`)
        break
      case 'action':
        this.runCommandAction(payload.id)
        break
    }
  }

  /** 经命令面板执行动作：与快捷操作面板同一执行上下文与反馈（共享助手，X1 收口） */
  private runCommandAction(id: string): void {
    const action = this.rt.actions.find((item) => item.id === id)
    if (!action) return
    void runDevtoolsAction(this.rt, action)
  }

  /** 定位配置字段 / 设置行：滚动可见、聚焦行内首个可用控件（禁用则落行容器）、播一次行级高亮；绝不改值 */
  private locateRow(panelId: string, selector: string): void {
    const entry = this.entries.get(panelId)
    if (!entry) return
    const row = entry.view.querySelector<HTMLElement>(selector)
    if (!row) {
      entry.railButton.focus()
      return
    }
    try {
      row.scrollIntoView?.({ block: 'nearest' })
    } catch {
      /* jsdom 无布局，忽略 */
    }
    const control = firstFocusableControl(row)
    if (control) {
      control.focus()
    } else {
      // 禁用字段没有可聚焦控件：焦点落在行容器上（设计规范 §4.10 第 5 条）
      if (!row.hasAttribute('tabindex')) row.tabIndex = -1
      row.focus()
    }
    this.flashLocate(row)
  }

  /** 行级定位高亮（设计规范 §4.10）：立即出现 900ms 后淡出；减少动态效果时静态 2s；同一行重复定位重新计时 */
  private flashLocate(row: HTMLElement): void {
    const gen = (this.locateGen.get(row) ?? 0) + 1
    this.locateGen.set(row, gen)
    const stillCurrent = () => this.locateGen.get(row) === gen && row.isConnected
    row.classList.remove('rdt-locate-flash', 'is-fading')
    row.classList.add('rdt-locate-flash')
    const reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      this.schedule(() => {
        if (stillCurrent()) row.classList.remove('rdt-locate-flash', 'is-fading')
      }, 2000)
      return
    }
    // 淡出本身由 CSS transition 承担，时长取 --rdt-duration-slow（当前 280ms）：
    // is-fading 在 900ms 准点加上即开始淡出；类清理只是淡出播完后的不可见收尾，
    // 因此取略大于 slow 令牌的 300ms 余量（900+300=1200ms > 900+280ms 淡出结束点）。
    this.schedule(() => {
      if (stillCurrent()) row.classList.add('is-fading')
    }, LOCATE_FLASH_HOLD_MS)
    this.schedule(() => {
      if (stillCurrent()) row.classList.remove('rdt-locate-flash', 'is-fading')
    }, LOCATE_FLASH_HOLD_MS + LOCATE_FLASH_FADE_MS)
  }

  // ---------------------------------------------------------------- panel

  open(pluginId?: string): void {
    const wasOpen = this.openState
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
    this.syncMascot()
    if (!wasOpen) this.react('wave')
    this.schedule(() => this.syncRailIndicator(), 20)
    this.syncPluginVisibility()
    this.rt.bus.emit('open', { plugin: this.activeId })
    this.rt.options.onOpen?.()
  }

  close(): void {
    if (!this.openState) return
    this.finishPanelResize?.()
    // 面板关闭时命令面板一并关闭（PRD §4.3.2），不恢复焦点、不播淡出（面板整体已不可见）
    this.commandPalette.close(false, true)
    this.openState = false
    this.panel.classList.remove('is-open')
    this.launcher.dataset.open = 'false'
    this.launcher.setAttribute('aria-expanded', 'false')
    this.syncMascot()
    this.react('nod')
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

  /** 表情优先级：拖拽 > 未读错误 > 悬停 / 面板展开 > 抓包暂停（睡觉）> 常态 */
  private syncMascot(): void {
    const mood: MascotMood = this.launcher.classList.contains('is-dragging')
      ? 'surprised'
      : this.lastErrorCount > 0
        ? 'alert'
        : this.launcherHot || this.openState
          ? 'happy'
          : this.rt.network.capturing() && !this.dozing
            ? 'idle'
            : 'sleep'
    this.mascot.setMood(mood)
  }

  /** 操作与消息的即时反馈：悬浮球与面板品牌标同步做一次短反应；throttleMs 内同类反应只做一次 */
  private react(kind: MascotReaction, throttleMs = 0): void {
    if (this.launcher.classList.contains('is-dragging')) return
    const now = Date.now()
    if (throttleMs && now - (this.lastReactAt.get(kind) ?? -Infinity) < throttleMs) return
    this.lastReactAt.set(kind, now)
    this.markActive()
    this.mascot.react(kind)
    this.titleMascot?.react(kind)
  }

  /** 记一次活动：重置瞌睡计时；正在打瞌睡则醒来 */
  private markActive(): void {
    this.dozeTimer = this.clearTimer(this.dozeTimer)
    this.dozeTimer = this.schedule(() => {
      this.dozeTimer = null
      this.dozing = true
      this.syncMascot()
    }, DOZE_MS)
    if (!this.dozing) return
    this.dozing = false
    this.syncMascot()
  }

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
      this.launcherHot = true
      this.markActive()
      this.syncMascot()
      if (!this.pillVisible && !dragging) {
        this.pillOpenTimer = this.clearTimer(this.pillOpenTimer)
        this.pillOpenTimer = this.schedule(() => this.showPill(), 220)
      }
    }

    const onLeave = () => {
      this.pillOpenTimer = this.clearTimer(this.pillOpenTimer)
      if (!dragging) this.hidePill(false)
      this.launcherHot = false
      this.syncMascot()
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
        this.syncMascot()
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
      if (this.ui.maximized) {
        const target = this.snapTarget(pos.x, pos.y).pos
        const prev = this.launcherPreview
        if (!prev || prev.x !== target.x || prev.y !== target.y) {
          this.launcherPreview = target
          this.applyPanelGeometry()
        }
      }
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
        this.syncMascot()
        launcher.style.removeProperty('--rdt-drag-tilt')
        launcher.classList.add('is-snapping')
        this.schedule(() => launcher.classList.remove('is-snapping'), 300)
        const currentX = Number.parseFloat(launcher.style.left) || 0
        const currentY = Number.parseFloat(launcher.style.top) || 0
        const projectedX = Math.abs(vx) > 0.25 ? currentX + vx * 55 : currentX
        const snapped = this.snapLauncher(projectedX, currentY)
        this.positionLauncher(snapped.x, snapped.y)
        this.saveUi({ launcher: snapped })
        this.launcherPreview = null
        // 松手吸附后按新位置重算放大矩形（M4-04）
        if (this.ui.maximized) this.applyPanelGeometry()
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
      // 悬浮球单击只开关面板（交互设计 6.2）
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
    const { pos, edge } = this.snapTarget(x, y)
    this.launcher.dataset.edge = edge
    return pos
  }

  /** 吸附落点（无副作用）：拖动中预判松手后的位置 */
  private snapTarget(x: number, y: number): { pos: PanelPosition; edge: string } {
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
    return { pos: this.clampLauncher(nextX, nextY), edge }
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

  /** 放大态下面板当前的矩形：取 applyPanelGeometry 写入的几何变量，避免读到过渡中的中间值。 */
  private currentMaximizedRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
    const read = (name: string) => Number.parseFloat(this.root.style.getPropertyValue(name))
    const left = read('--rdt-x')
    const top = read('--rdt-y')
    const width = read('--rdt-w')
    const height = read('--rdt-h')
    if ([left, top, width, height].every(Number.isFinite)) {
      return { left, top, width, height, right: left + width, bottom: top + height }
    }
    return this.panel.getBoundingClientRect()
  }

  private startPanelResize(
    event: PointerEvent,
    handle: HTMLElement,
    horizontal: number,
    vertical: number
  ): void {
    if (event.button !== 0 || !this.openState || this.finishPanelResize ||
      this.panel.classList.contains('is-moving')) return
    // 里程碑 4 需求 2（方案 B）：放大态下缩放以放大后的矩形为起点；按下不还原、不跳变，
    // 首次有效移动才退出放大态并保持拖出的尺寸与位置，放大前记录作废。
    // 标题栏拖动仍是「先还原再拖动」，见 restoreFromMaximized。
    const wasMaximized = this.ui.maximized
    event.preventDefault()

    const { pointerId, clientX, clientY } = event
    const origin = wasMaximized ? this.currentMaximizedRect() : this.panel.getBoundingClientRect()
    const originWidth = Math.round(origin.width)
    const originHeight = Math.round(origin.height)
    const originPos = wasMaximized ? { x: Math.round(origin.left), y: Math.round(origin.top) } : this.ui.panelPos
    const originDimensions = wasMaximized ? { width: originWidth, height: originHeight } : this.ui.panelDimensions
    const preferred = originDimensions ?? PANEL_SIZE_SPECS[this.ui.size]
    const edge = handle.dataset.edge ?? ''
    let width = originWidth
    let height = originHeight
    let active = false
    let exitedMaximized = false

    const activate = () => {
      active = true
      this.panel.classList.add('is-resizing')
      if (wasMaximized) {
        this.resizeFromMaximized = true
        this.maxSnapshot = null
        this.ui.panelPos = originPos
        this.ui.panelDimensions = originDimensions
        this.rt.ui.setMaximized(false)
        exitedMaximized = true
      }
      this.panel.style.setProperty('--rdt-resize-origin-x', `${Math.round(clientX - origin.left)}px`)
      this.panel.style.setProperty('--rdt-resize-origin-y', `${Math.round(clientY - origin.top)}px`)
      this.panel.dataset.resizeEdge = edge
      this.panel.dataset.resizeActive = 'true'
    }

    const limit = (value: number, minimum: number, available: number) => {
      const max = Math.max(0, Math.floor(available))
      return Math.min(max, Math.max(minimum, Math.round(value)))
    }
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return
      if (!active) {
        // 与标题栏拖动同一阈值：按下但未移动不改变任何状态
        if (Math.hypot(move.clientX - clientX, move.clientY - clientY) <= 3) return
        activate()
      }
      // Keep the opposite edge fixed; an unpositioned dock keeps its default-corner edges anchored.
      // 放大态起步时上限就是放大后的范围（已含安全边距与启动器避让）。
      let maxWidth = wasMaximized
        ? originWidth
        : horizontal < 0 ? origin.right - SAFE_GAP : window.innerWidth - origin.left - SAFE_GAP
      let maxHeight = wasMaximized
        ? originHeight
        : vertical < 0 ? origin.bottom - SAFE_GAP : window.innerHeight - origin.top - SAFE_GAP
      // 向外拖动与放大态同一上限：同一列上的悬浮球不被盖住，止于球外 SAFE_GAP（设计规范「视口断点与默认几何」）
      const ball = wasMaximized ? null : this.launcherRect()
      if (ball && ball.y < origin.bottom && origin.top < ball.y + ball.height) {
        if (horizontal > 0 && ball.x >= origin.right) maxWidth = Math.min(maxWidth, ball.x - SAFE_GAP - origin.left)
        if (horizontal < 0 && ball.x + ball.width <= origin.left) {
          maxWidth = Math.min(maxWidth, origin.right - ball.x - ball.width - SAFE_GAP)
        }
      }
      if (ball && ball.x < origin.right && origin.left < ball.x + ball.width) {
        if (vertical > 0 && ball.y >= origin.bottom) maxHeight = Math.min(maxHeight, ball.y - SAFE_GAP - origin.top)
        if (vertical < 0 && ball.y + ball.height <= origin.top) {
          maxHeight = Math.min(maxHeight, origin.bottom - ball.y - ball.height - SAFE_GAP)
        }
      }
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
      this.resizeFromMaximized = false
      // 保留 data-resize-edge，让高亮线按原边淡出
      delete this.panel.dataset.resizeActive
      if (exitedMaximized || width !== originWidth || height !== originHeight) {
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

  /**
   * 放大态下拖动标题栏：先还原（缩放手柄不走这里，见 startPanelResize）。传入按下点时，还原后的面板保持按下点在面板内的相对位置，
   * 不会跳到还原位置的角上；仅缩放时（pointer 为 null）只还原，尺寸从还原后的值开始调整。
   */
  private restoreFromMaximized(pointer: { x: number; y: number } | null): void {
    const before = this.panel.getBoundingClientRect()
    this.rt.ui.setMaximized(false)
    if (!pointer) return
    const rect = this.panel.getBoundingClientRect()
    const offsetX = Math.min(Math.max(pointer.x - before.left, 0), rect.width)
    const offsetY = Math.min(Math.max(pointer.y - before.top, 0), rect.height)
    this.ui.panelPos = this.clampExpandedPos(pointer.x - offsetX, pointer.y - offsetY, this.ui.size)
    this.applyPanelGeometry()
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
      const pos = this.ui.panelPos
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
        // 只有真正开始移动才还原：单击或双击标题栏仍是放大 / 还原切换
        if (this.ui.maximized) this.restoreFromMaximized({ x: startX, y: startY })
        moving = true
        captureCurrentOrigin()
        this.panel.classList.add('is-moving')
      }
      if (!moving) return

      this.ui.panelPos = this.clampExpandedPos(originX + dx, originY + dy, this.ui.size)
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
        this.saveUi({ panelPos: this.ui.panelPos })
        this.suppressedHeaderDblClick = true
        this.schedule(() => {
          this.suppressedHeaderDblClick = false
        }, 120)
      }
    }

    this.headerEl.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || this.finishPanelResize) return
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
    style.top = 'auto'
    style.bottom = `${Math.round(window.innerHeight - rect.bottom + 40)}px`
  }

  addToast(text: string, tone: ToastTone = 'info'): void {
    this.react(tone === 'success' ? 'cheer' : tone === 'error' ? 'shock' : tone === 'warning' ? 'notice' : 'talk')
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
    this.ui.maximized = false
    this.maxSnapshot = null
    this.ui.panelPos = null
    // 「清除本工具数据」：命令面板最近使用一并清空（PRD §4.3.4 第 4 条）；命名空间已被清，只重置缓存
    this.commandRecentList = []
    this.root.dataset.size = this.ui.size
    this.panel.dataset.size = this.ui.size
    this.panel.dataset.maximized = 'false'
    this.applyPanelGeometry()
    this.syncWindowControls()
    this.renderRail()
    this.applyLauncherPosition()
    const first = [...this.entries.keys()][0]
    if (first) this.activate(first)
  }

  dispose(): void {
    this.mascot.dispose()
    this.titleMascot?.dispose()
    this.finishPanelResize?.()
    this.railDragCleanup?.()
    this.railDragCleanup = null
    this.commandPalette.dispose()
    this.commandEntryTip?.dispose()
    this.commandEntryTip = undefined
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
