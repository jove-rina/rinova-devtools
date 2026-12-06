import { defineComponent, mount, type ComponentHandle } from './component'
import { h, icon } from './dom'
import { Checkbox, type CheckboxProps } from './form-controls'
import { createPopup, type PopupPoint } from './popup'
import { formatDuration, previewValue } from '../utils/format'
import { bindAttr, bindText, tr as translate, unbind } from '../i18n/active'

export type TableRowKey = string | number

export interface TableColumn<Row extends object = object> {
  key: string
  title: string
  /** 默认列宽，如 `'120px'` */
  width?: string
  /** 最小列宽（px）。未给时为 64，或 `width` 更小时取 `width` */
  minWidth?: number
  /** 填充列：列宽总和小于容器时吃掉剩余宽度；用户拖过后按拖后宽度 */
  fill?: boolean
  /** 为 `false` 时不渲染列宽把柄 */
  resizable?: boolean
  /** 为 `false` 时列设置里该项禁用，列始终显示 */
  hideable?: boolean
  align?: 'left' | 'center' | 'right'
  /** 默认可排序；为 `false` 时该列表头不提供排序（如操作列） */
  sortable?: boolean
  compare?: (a: Row, b: Row) => number
  render?: (value: unknown, row: Row) => Node | string | number
}

export interface TableSort {
  key: string
  direction: 'asc' | 'desc'
}

export interface TableVirtualOptions {
  /** 固定行高（px），默认 32 */
  rowHeight?: number
  /** 可视区上下各多渲染的行数，默认 6 */
  overscan?: number
}

export interface TableBatchAction<Row extends object = object> {
  key: string
  label: string
  tone?: 'default' | 'danger'
  onClick: (keys: TableRowKey[], rows: Row[]) => void
}

export interface TableFooterContext<Row extends object = object> {
  total: number
  filtered: number
  selectedCount: number
  activeKey: TableRowKey | undefined
  activeRow: Row | undefined
}

export type TableFooterValue = string | { left?: string; right?: string }

export interface TableProps<Row extends object = object> {
  ariaLabel?: string
  columns: readonly TableColumn<Row>[]
  rows: readonly Row[]
  rowKey?: string | ((row: Row) => TableRowKey)
  sort?: TableSort | null
  defaultSort?: TableSort
  selectable?: boolean
  selectedKeys?: readonly TableRowKey[]
  activeRowKey?: TableRowKey | null
  dense?: boolean
  maxHeight?: number
  empty?: string
  hiddenKeys?: readonly string[]
  defaultHiddenKeys?: readonly string[]
  columnWidths?: Readonly<Record<string, number>>
  defaultColumnWidths?: Readonly<Record<string, number>>
  columnSettings?: boolean
  /** 是否在表头右上角显示可见列设置图标按钮（默认在 columnSettings 开启时显示） */
  columnSettingsButton?: boolean
  /** 集成工具条过滤输入框 */
  filterable?: boolean
  filterPlaceholder?: string
  filter?: string
  defaultFilter?: string
  filterPredicate?: (row: Row, query: string) => boolean
  /** 工具条右侧「标准 34px / 高密 28px」密度切换 */
  densityToggle?: boolean
  /** 多选后在工具条浮现的批量操作按钮 */
  batchActions?: readonly TableBatchAction<Row>[]
  /** 表格底部摘要栏 */
  footer?: TableFooterValue | ((ctx: TableFooterContext<Row>) => TableFooterValue | null | undefined)
  /** 虚拟滚动：固定行高，只渲染可视行 ± 缓冲行。表格需要确定高度（`maxHeight` 或父容器高度） */
  virtual?: boolean | TableVirtualOptions
  /** 行级附加类 */
  rowClass?: (row: Row, key: TableRowKey) => string | undefined
  /** 行级可读名称（内置详情列表用于提供「方法 + 状态 + 路径」等关键信息） */
  rowAriaLabel?: (row: Row, key: TableRowKey) => string | undefined
  onSortChange?: (sort: TableSort | null) => void
  onSelectionChange?: (keys: TableRowKey[]) => void
  onRowClick?: (key: TableRowKey, row: Row) => void
  /** 键盘在数据行之间移动焦点后触发；点击、程序性 focusKey 与 focusin 收养不触发 */
  onRowFocus?: (key: TableRowKey, row: Row) => void
  onColumnVisibilityChange?: (hiddenKeys: string[]) => void
  onColumnWidthChange?: (widths: Record<string, number>) => void
  onFilterChange?: (query: string) => void
  onDenseChange?: (dense: boolean) => void
}

const MIN_COL_WIDTH = 64
const KEY_COL_MIN = 160
const SELECT_COL_WIDTH = 40
const DEFAULT_ROW_HEIGHT = 32
const DEFAULT_OVERSCAN = 6
/** 把柄热区宽度与越过列边界的左半宽（px） */
const GRIP_WIDTH = 11
const GRIP_HALF = 5
/** 出厂中文提示；组件内部按当前语言取 component.table.columnHint */
export const TABLE_SETTINGS_HINT = '右键或 Shift+F10 打开列设置'
/** 单元格内这些元素自己处理点击与按键，不触发行点击 */
const INTERACTIVE = 'button, a[href], input, select, textarea, label, summary, [role="button"], [role="checkbox"], [role="switch"], [contenteditable="true"]'

/** 内部表格行导航控制句柄；以 Table 根元素为键，供内置插件在关闭详情 / 删除行后还原焦点。 */
export interface TableNavController {
  /** 按 ordered 全量顺序返回行 key（包含虚拟滚动尚未渲染的行） */
  keys(): TableRowKey[]
  /** 聚焦指定行；`null` 聚焦当前 roving 行（无则第一行）。虚拟行先滚入渲染窗口。 */
  focusKey(key: TableRowKey | null): boolean
}

/** 内部 API：不作为消费端公共组件能力开放。 */
export const tableNav = new WeakMap<HTMLElement, TableNavController>()

const read = (row: object, key: string) => (row as Record<string, unknown>)[key]

function text(value: unknown): string {
  if (value == null) return '—'
  return typeof value === 'string' ? value : previewValue(value)
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return text(a).localeCompare(text(b), undefined, { numeric: true })
}

function isKeyColumn<Row extends object>(column: TableColumn<Row>): boolean {
  return /标题|路径|title|path|url|name/i.test(`${column.key} ${column.title}`)
}

function parseWidth(width?: string): number | undefined {
  if (!width) return undefined
  const value = Number.parseFloat(width)
  return Number.isFinite(value) ? value : undefined
}

function minOf<Row extends object>(column: TableColumn<Row>): number {
  if (column.minWidth !== undefined) return Math.max(1, column.minWidth)
  return Math.min(MIN_COL_WIDTH, parseWidth(column.width) ?? MIN_COL_WIDTH)
}

function defaultWidth<Row extends object>(column: TableColumn<Row>): number {
  const min = minOf(column)
  const parsed = parseWidth(column.width)
  if (parsed !== undefined) return Math.max(min, parsed)
  if (column.fill && column.minWidth !== undefined) return min
  if (isKeyColumn(column)) return Math.max(min, KEY_COL_MIN, column.title.length * 14 + 40)
  return Math.max(min, Math.min(240, column.title.length * 14 + 40))
}

interface RowEntry<Row> {
  row: Row
  version: number
  tr: HTMLTableRowElement
  check?: HTMLInputElement
}

/** 渲染归一化内嵌耗时条（>150ms 警示红、>100ms 琥珀、≤100ms 主强调，最小 6% 宽） */
export function renderDurationBar(ms: number, maxMs: number, label?: string): HTMLElement {
  const display = label ?? formatDuration(ms)
  if (!Number.isFinite(ms) || ms < 0) {
    return h('span', { class: 'rdt-table-dur__val', text: display })
  }
  const denom = Number.isFinite(maxMs) && maxMs > 0 ? maxMs : Math.max(1, ms)
  const pct = Math.min(100, Math.max(6, Math.round((ms / denom) * 100)))
  const tone = ms > 150 ? 'danger' : ms > 100 ? 'warn' : 'accent'
  const fill = h('span', { class: 'rdt-table-dur__fill', dataset: { tone } })
  fill.style.width = `${pct}%`
  return h('span', { class: 'rdt-table-dur' }, [
    h('span', { class: 'rdt-table-dur__track', 'aria-hidden': 'true' }, fill),
    h('span', { class: 'rdt-table-dur__val', text: display })
  ])
}

function defaultFilterMatch<Row extends object>(row: Row, columns: readonly TableColumn<Row>[], query: string): boolean {
  return columns.some((col) => text(read(row, col.key)).toLowerCase().includes(query))
}

export function defineTable<Row extends object = object>() {
  return defineComponent<TableProps<Row>, {
    sort: TableSort | null
    selection: TableRowKey[]
    rowClick: { key: TableRowKey; row: Row }
    columnVisibility: string[]
    columnWidth: Record<string, number>
    filter: string
    denseChange: boolean
  }>({
    name: 'Table',
    create(props, emit) {
      let localSort = props.defaultSort
      const selected = new Set<TableRowKey>()
      let localActive: TableRowKey | undefined
      let localHidden = [...(props.defaultHiddenKeys ?? [])]
      const localWidths: Record<string, number> = { ...(props.defaultColumnWidths ?? {}) }
      let localFilter = props.defaultFilter ?? ''
      let localDense = Boolean(props.dense)
      const el = h('div', { class: 'rdt-table' })
      const filterInput = h('input', {
        type: 'search',
        class: 'rdt-table__filter',
        hidden: true
      }) as HTMLInputElement
      bindAttr(filterInput, 'aria-label', 'component.table.filterLabel')
      const batchText = h('span', { class: 'rdt-table__batch-count' })
      const batchButtons = h('div', { class: 'rdt-table__batch-actions' })
      const batchBar = h('div', { class: 'rdt-table__batch', hidden: true }, [batchText, batchButtons])
      const toolbarLeft = h('div', { class: 'rdt-table__toolbar-left' }, [filterInput, batchBar])
      const densityStdBtn = h('button', { type: 'button', class: 'rdt-table__density-btn', dataset: { density: 'standard' } })
      const densityDenseBtn = h('button', { type: 'button', class: 'rdt-table__density-btn', dataset: { density: 'dense' } })
      bindText(densityStdBtn, 'component.table.densityStandard')
      bindText(densityDenseBtn, 'component.table.densityDense')
      const densityGrp = h('div', { class: 'rdt-table__density', role: 'group', hidden: true }, [densityStdBtn, densityDenseBtn])
      bindAttr(densityGrp, 'aria-label', 'component.table.densityLabel')
      const toolbar = h('div', { class: 'rdt-table__toolbar', hidden: true }, [toolbarLeft, densityGrp])

      const scroller = h('div', { class: 'rdt-table__scroller' })
      const colgroup = h('colgroup')
      const head = h('thead')
      const body = h('tbody')
      const table = h('table', null, [colgroup, head, body])
      // 列宽把柄叠层：吸顶、随横向滚动，层叠高于整个 thead，不依赖相邻 th 的层叠顺序
      const grips = h('div', { class: 'rdt-table__grips' })
      scroller.append(grips, table)
      const viewport = h('div', { class: 'rdt-table__viewport' })
      const footerLeft = h('span', { class: 'rdt-table__footer-left' })
      const footerRight = h('span', { class: 'rdt-table__footer-right' })
      const footerEl = h('div', { class: 'rdt-table__footer', hidden: true }, [footerLeft, footerRight])
      const widthTip = h('div', { class: 'rdt-table__width-tip', 'aria-hidden': 'true', hidden: true })
      const settingsPanel = h('div', {
        class: 'rdt-table__column-menu', role: 'dialog', 'aria-label': translate('component.table.columnSettings'), tabindex: -1
      })
      let returnFocus: (() => HTMLElement | undefined) | undefined
      // 没有可见入口：弹出层以表格为锚，打开位置由指针或表头单元格给出
      const popup = createPopup(el, settingsPanel, {
        placement: 'bottom',
        closeOnAnchorPress: true,
        onClose(reason) {
          settingsBtn.setAttribute('aria-expanded', 'false')
          if (reason === 'escape') returnFocus?.()?.focus({ preventScroll: true })
          returnFocus = undefined
        }
      })
      const optionHandles = new Map<string, ComponentHandle<CheckboxProps, { change: boolean }, HTMLLabelElement>>()
      let dragging: { column: TableColumn<Row>; startX: number; startWidth: number } | null = null
      let preview: { key: string; width: number } | null = null
      const guide = h('div', { class: 'rdt-table__resize-guide', hidden: true })
      const settingsBtn = h('button', {
        type: 'button',
        class: 'rdt-table__settings-btn',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false'
      }, [icon('sliders-horizontal', 'sm')])
      bindAttr(settingsBtn, 'aria-label', 'component.table.columnSettings')
      bindAttr(settingsBtn, 'title', 'component.table.columnSettings')
      el.append(toolbar, viewport, footerEl, widthTip)
      viewport.append(scroller, guide, settingsBtn)
      let gripMap = new Map<string, HTMLElement>()
      let hoverKey: string | undefined

      // 当前渲染状态，滚动时只重画表体
      let ordered: Array<{ row: Row; key: TableRowKey }> = []
      // D3 行键盘导航的 roving 行：按行 key 记忆，虚拟滚动 / 新数据插入时不按序号跳动
      let navKey: TableRowKey | undefined
      let navIndex = -1
      // 未进入过列表时 roving 停靠点始终跟视觉第一行；进入后才按行 key 保持稳定
      let navAdopted = false
      // 行键索引只在行点击、reveal 时用到，按需构建，避免每次刷新为千行建 Map
      let byKeyCache: Map<string, { row: Row; key: TableRowKey; index: number }> | null = null
      const byKey = () => {
        if (!byKeyCache) {
          byKeyCache = new Map()
          ordered.forEach((item, index) => byKeyCache!.set(String(item.key), { row: item.row, key: item.key, index }))
        }
        return byKeyCache
      }
      let columns: TableColumn<Row>[] = []
      let rendered = new Map<string, number>()
      let headerFocus: string | undefined
      let rowCache = new Map<string, RowEntry<Row>>()
      const spareRows = new Map<string, RowEntry<Row>>()
      let version = 0
      let structure = ''
      let lastColumns: readonly TableColumn<Row>[] | undefined
      let windowRange = [-1, -1]
      // 渲染缓存：行数组、排序、行键与列定义都没变时复用顺序；表头、colgroup、列设置按签名跳过重建
      let lastRows: readonly Row[] | undefined
      let lastSortSig = ''
      let lastRowKey: TableProps<Row>['rowKey']
      let lastOrderColumns: readonly TableColumn<Row>[] | undefined
      let lastFilterSig = ''
      let lastFilterPred: TableProps<Row>['filterPredicate']
      let lastLocaleSig = ''
      let colgroupSig = ''
      let headSig = ''
      let settingsSig = ''
      let settingsStale = true

      const keyOf = (row: Row, index: number) => {
        const key = typeof props.rowKey === 'function' ? props.rowKey(row) : read(row, props.rowKey ?? 'id')
        return typeof key === 'number' || typeof key === 'string' ? key : index
      }
      const selectionOf = () => props.selectedKeys === undefined ? selected : new Set(props.selectedKeys)
      const activeOf = () => props.activeRowKey === undefined ? localActive : props.activeRowKey ?? undefined
      const hiddenOf = () => new Set(props.hiddenKeys === undefined ? localHidden : props.hiddenKeys)
      const filterOf = () => props.filter === undefined ? localFilter : props.filter
      const isDense = () => props.dense === undefined ? localDense : Boolean(props.dense)
      const showSettings = () => props.columnSettings !== false
      const showSettingsButton = () => showSettings() && props.columnSettingsButton !== false
      const clickable = () => Boolean(props.onRowClick) || props.activeRowKey !== undefined
      const virtualOf = () => {
        if (!props.virtual) return null
        const options = props.virtual === true ? {} : props.virtual
        return {
          rowHeight: Math.max(1, options.rowHeight ?? DEFAULT_ROW_HEIGHT),
          overscan: Math.max(0, options.overscan ?? DEFAULT_OVERSCAN)
        }
      }
      const activeElement = () => (el.getRootNode() as Document | ShadowRoot).activeElement

      // ---- D3 行键盘导航（roving tabindex；只接管焦点正好在行上的按键） ----
      const sameRowKey = (a: TableRowKey | undefined, b: TableRowKey | undefined) =>
        a !== undefined && b !== undefined && String(a) === String(b)
      const orderedIndexOf = (key: TableRowKey | undefined) => key === undefined
        ? -1
        : ordered.findIndex((item) => sameRowKey(item.key, key))

      /** 数据重排 / 过滤 / 删除后校正 roving 行；失效时落到同一序号位置（原下一行），越界则末行 */
      function syncRowNav() {
        if (!ordered.length) {
          navKey = undefined
          navIndex = -1
          navAdopted = false
          return
        }
        let index = navAdopted ? orderedIndexOf(navKey) : -1
        if (index < 0) {
          index = navAdopted && navIndex >= 0 ? Math.min(navIndex, ordered.length - 1) : 0
          navKey = ordered[index]?.key
        }
        navIndex = index
      }

      function applyRowRoving() {
        if (!clickable()) return
        for (const row of body.querySelectorAll<HTMLElement>('tr[data-row-key]')) {
          row.tabIndex = row.dataset.rowKey === String(navKey) ? 0 : -1
        }
      }

      /** 虚拟列表的 roving 行可能尚未渲染：Tab 停靠点临时落在窗口第一行，focusin 时再收养 */
      function ensureRenderedRovingStop() {
        if (!clickable()) return
        const renderedRows = [...body.querySelectorAll<HTMLElement>('tr[data-row-key]')]
        if (!renderedRows.length) return
        if (renderedRows.some((row) => row.dataset.rowKey === String(navKey))) {
          applyRowRoving()
          return
        }
        renderedRows.forEach((row, index) => {
          row.tabIndex = index === 0 ? 0 : -1
        })
      }

      function revealStaticRow(row: HTMLElement) {
        if (typeof row.scrollIntoView === 'function') {
          try {
            row.scrollIntoView({ block: 'nearest' })
            return
          } catch {
            // jsdom 未实现时退到手写估算
          }
        }
        const viewport = scroller.clientHeight
        if (!viewport) return
        const headHeight = head.getBoundingClientRect().height
        const top = row.offsetTop
        const bottom = top + (row.offsetHeight || DEFAULT_ROW_HEIGHT)
        if (top < scroller.scrollTop + headHeight) scroller.scrollTop = Math.max(0, top - headHeight)
        else if (bottom > scroller.scrollTop + viewport) scroller.scrollTop = bottom - viewport
      }

      function rowPageStep() {
        const virtual = virtualOf()
        let rowHeight = virtual?.rowHeight ?? 0
        if (!rowHeight) {
          const first = body.querySelector<HTMLElement>('tr[data-row-key]')
          rowHeight = first ? first.getBoundingClientRect().height || first.offsetHeight || DEFAULT_ROW_HEIGHT : DEFAULT_ROW_HEIGHT
        }
        const viewport = virtual
          ? viewportOf(virtual)
          : Math.max(rowHeight, scroller.clientHeight - head.getBoundingClientRect().height)
        return Math.max(1, Math.floor(viewport / Math.max(1, rowHeight)))
      }

      /** 移动 roving 焦点到 ordered 全量顺序中的某一行；虚拟行先 reveal，再恢复 DOM 焦点 */
      function focusNavIndex(index: number, notify: boolean): boolean {
        if (!ordered.length) return false
        const clamped = Math.max(0, Math.min(ordered.length - 1, index))
        const item = ordered[clamped]
        if (!item) return false
        navKey = item.key
        navIndex = clamped
        navAdopted = true
        if (virtualOf()) reveal(item.key)
        applyRowRoving()
        const row = rowCache.get(String(item.key))?.tr
        if (!row) return false
        row.focus({ preventScroll: true })
        if (!virtualOf()) revealStaticRow(row)
        if (notify) props.onRowFocus?.(item.key, item.row)
        return true
      }

      /** 列宽是否由用户或消费端定下（定下后填充列不再填充） */
      function fixedWidth(column: TableColumn<Row>): number | undefined {
        if (preview?.key === column.key) return preview.width
        const controlled = props.columnWidths?.[column.key]
        if (controlled !== undefined) return controlled
        return localWidths[column.key]
      }

      function widthOf(column: TableColumn<Row>): number {
        return Math.max(minOf(column), fixedWidth(column) ?? defaultWidth(column))
      }

      const filling = (column: TableColumn<Row>) => Boolean(column.fill) && fixedWidth(column) === undefined

      function visibleColumns(): TableColumn<Row>[] {
        const hidden = hiddenOf()
        const visible = props.columns.filter((column) => column.hideable === false || !hidden.has(column.key))
        return visible.length ? visible : props.columns.slice(0, 1)
      }

      function commitSelection(keys: TableRowKey[]) {
        if (props.selectedKeys === undefined) {
          selected.clear()
          for (const key of keys) selected.add(key)
        }
        props.onSelectionChange?.(keys)
        emit('selection', keys)
        render()
      }

      function commitHidden(keys: string[]) {
        const allowed = new Set(props.columns.filter((column) => column.hideable !== false).map((column) => column.key))
        let next = [...new Set(keys)].filter((key) => allowed.has(key))
        if (next.length >= props.columns.length) next = next.slice(0, Math.max(0, props.columns.length - 1))
        if (props.hiddenKeys === undefined) localHidden = next
        props.onColumnVisibilityChange?.(next)
        emit('columnVisibility', next)
        render()
      }

      function collectWidths(): Record<string, number> {
        const next: Record<string, number> = {}
        for (const column of props.columns) if (!filling(column)) next[column.key] = widthOf(column)
        return next
      }

      function commitWidths(column: TableColumn<Row>, width: number) {
        const value = Math.max(minOf(column), Math.round(width))
        if (props.columnWidths === undefined) localWidths[column.key] = value
        const next = { ...collectWidths(), [column.key]: value }
        props.onColumnWidthChange?.(next)
        emit('columnWidth', next)
        applyWidths()
      }

      // 布局量值缓存：由 ResizeObserver 刷新；渲染时读缓存，不在写 DOM 之后强制同步布局
      const hasObserver = typeof ResizeObserver !== 'undefined'
      const metrics = { width: -1, height: -1, head: -1 }
      const measure = () => {
        metrics.width = scroller.clientWidth
        metrics.height = scroller.clientHeight
        metrics.head = head.getBoundingClientRect().height
      }
      const containerWidth = () => {
        if (!hasObserver) return scroller.clientWidth
        if (metrics.width < 0) metrics.width = scroller.clientWidth
        return metrics.width
      }
      function viewportOf(virtual: { rowHeight: number }): number {
        if (!hasObserver) {
          return Math.max(virtual.rowHeight, (scroller.clientHeight || 12 * virtual.rowHeight) - head.getBoundingClientRect().height)
        }
        if (metrics.height < 0) metrics.height = scroller.clientHeight
        if (metrics.head < 0) metrics.head = head.getBoundingClientRect().height
        return Math.max(virtual.rowHeight, (metrics.height || 12 * virtual.rowHeight) - metrics.head)
      }
      const setWidth = (node: HTMLElement | undefined, value: string) => {
        if (node && node.style.width !== value) node.style.width = value
      }

      /** 计算并写入各列宽；填充列分走容器剩余宽度 */
      function applyWidths() {
        const widths = new Map<string, number>()
        let fixedTotal = props.selectable ? SELECT_COL_WIDTH : 0
        const fillers: TableColumn<Row>[] = []
        for (const column of columns) {
          const width = widthOf(column)
          widths.set(column.key, width)
          if (filling(column)) fillers.push(column)
          else fixedTotal += width
        }
        if (fillers.length) {
          const base = fillers.reduce((sum, column) => sum + (widths.get(column.key) ?? 0), 0)
          const spare = Math.floor(containerWidth() - fixedTotal - base)
          if (spare > 0) {
            const share = Math.floor(spare / fillers.length)
            fillers.forEach((column, index) => {
              const extra = index === fillers.length - 1 ? spare - share * (fillers.length - 1) : share
              widths.set(column.key, (widths.get(column.key) ?? 0) + extra)
            })
          }
        }
        const cols = [...colgroup.children] as HTMLElement[]
        let index = 0
        let total = 0
        if (props.selectable) {
          setWidth(cols[index], `${SELECT_COL_WIDTH}px`)
          total += SELECT_COL_WIDTH
          index += 1
        }
        for (const column of columns) {
          const width = widths.get(column.key) ?? MIN_COL_WIDTH
          setWidth(cols[index], `${width}px`)
          total += width
          index += 1
        }
        setWidth(table, `${total}px`)
        rendered = widths
        positionGrips()
      }

      /** 按列右边界摆放把柄：中心压在边界上，末列收在列内；高度取表头高度 */
      function positionGrips() {
        if (!gripMap.size) return
        let edge = props.selectable ? SELECT_COL_WIDTH : 0
        const last = columns[columns.length - 1]
        for (const column of columns) {
          edge += rendered.get(column.key) ?? widthOf(column)
          const grip = gripMap.get(column.key)
          if (!grip) continue
          const value = `${column === last ? edge - GRIP_WIDTH : edge - GRIP_HALF}px`
          if (grip.style.left !== value) grip.style.left = value
        }
        // 有 ResizeObserver 时读缓存（表头尺寸变化会刷新），不在写 DOM 后强制同步布局
        const height = hasObserver ? metrics.head : head.getBoundingClientRect().height
        if (height > 0) el.style.setProperty('--rdt-table-head-h', `${height}px`)
      }

      function markGripHover(key: string | undefined) {
        hoverKey = key
        for (const [gripKey, grip] of gripMap) grip.classList.toggle('is-hover', gripKey === key)
      }

      const settingsChoices = () => [...settingsPanel.querySelectorAll<HTMLInputElement>('input:not(:disabled)')]

      function paintSettings() {
        const visible = new Set(visibleColumns().map((column) => column.key))
        const visibleCount = visible.size
        const focused = (settingsPanel.getRootNode() as Document | ShadowRoot).activeElement
        const keys = new Set(props.columns.map((column) => column.key))
        for (const [key, handle] of optionHandles) {
          if (!keys.has(key)) {
            handle.dispose()
            optionHandles.delete(key)
          }
        }
        const nodes: Node[] = []
        for (const column of props.columns) {
          let handle = optionHandles.get(column.key)
          const locked = column.hideable === false
          const checked = locked || visible.has(column.key)
          const option: CheckboxProps = {
            label: column.title,
            checked,
            disabled: locked || (checked && visibleCount <= 1),
            onChange: (value) => {
              const next = hiddenOf()
              if (value) next.delete(column.key)
              else {
                if (locked || visibleCount <= 1) return
                next.add(column.key)
              }
              commitHidden([...next])
            }
          }
          if (!handle) {
            handle = mount(Checkbox, option)
            optionHandles.set(column.key, handle)
          } else {
            handle.setProps(option)
          }
          nodes.push(handle.el)
        }
        if (nodes.length !== settingsPanel.children.length || nodes.some((node, i) => node !== settingsPanel.children[i])) {
          settingsPanel.replaceChildren(...nodes)
        }
        if (focused instanceof HTMLInputElement && nodes.some((node) => node.contains(focused))) {
          if (focused.disabled) (settingsChoices()[0] ?? settingsPanel).focus()
          else if (focused !== (settingsPanel.getRootNode() as Document | ShadowRoot).activeElement) focused.focus()
        }
      }

      const moveGuide = (x: number) => {
        const box = viewport.getBoundingClientRect()
        guide.style.left = `${Math.min(box.width, Math.max(0, x - box.left))}px`
      }

      const moveWidthTip = (clientX: number, clientY: number, width: number) => {
        widthTip.textContent = `${Math.round(width)}px`
        const maxLeft = typeof window !== 'undefined' ? Math.max(8, window.innerWidth - 68) : clientX + 10
        widthTip.style.left = `${Math.min(maxLeft, Math.max(8, clientX + 10))}px`
        widthTip.style.top = `${Math.max(8, clientY - 24)}px`
      }

      const startResize = (event: PointerEvent, column: TableColumn<Row>) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        dragging = { column, startX: event.clientX, startWidth: rendered.get(column.key) ?? widthOf(column) }
        el.classList.add('is-resizing')
        guide.hidden = false
        widthTip.hidden = false
        moveGuide(event.clientX)
        moveWidthTip(event.clientX, event.clientY, dragging.startWidth)
      }

      const dragWidth = (event: PointerEvent) => dragging
        ? Math.max(minOf(dragging.column), dragging.startWidth + (event.clientX - dragging.startX)) : 0

      const onPointerMove = (event: PointerEvent) => {
        if (!dragging) return
        const nextWidth = dragWidth(event)
        preview = { key: dragging.column.key, width: nextWidth }
        applyWidths()
        moveGuide(event.clientX)
        moveWidthTip(event.clientX, event.clientY, nextWidth)
      }

      const onPointerUp = (event: PointerEvent) => {
        if (!dragging) return
        const width = dragWidth(event)
        const column = dragging.column
        dragging = null
        preview = null
        el.classList.remove('is-resizing')
        guide.hidden = true
        widthTip.hidden = true
        commitWidths(column, width)
      }

      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)

      const isSortable = (column: TableColumn<Row>) => column.sortable !== false

      function toggleSort(column: TableColumn<Row>, direction: TableSort['direction'] | undefined) {
        const next: TableSort | null = direction === 'asc'
          ? { key: column.key, direction: 'desc' }
          : direction === 'desc' ? null : { key: column.key, direction: 'asc' }
        if (props.sort === undefined) {
          localSort = next ?? undefined
          render()
        }
        props.onSortChange?.(next)
        emit('sort', next)
      }

      // 表头整行一个 Tab 停靠点（交互设计 6.1）：selectable 时全选列也并入 roving，复选框本身不进 Tab 序列
      const HEADER_CELL = 'th[data-key], th.rdt-table__select'
      const SELECT_KEY = '__rdt_select__'
      const cellKey = (cell: HTMLElement) => cell.dataset.key ?? SELECT_KEY
      const headerCells = () => [...head.querySelectorAll<HTMLElement>(HEADER_CELL)]
      const dataHeaderCells = () => [...head.querySelectorAll<HTMLElement>('th[data-key]')]
      const headerCell = (key: string | undefined) => headerCells().find((cell) => cellKey(cell) === key)

      function setHeaderFocus(key: string | undefined) {
        headerFocus = key
        for (const cell of headerCells()) cell.tabIndex = cellKey(cell) === key ? 0 : -1
      }

      /** 键盘移动到的表头单元格横向滚入可见（focus 用 preventScroll，避免纵向跳动） */
      function revealHeaderCell(cell: HTMLElement) {
        const left = cell.offsetLeft
        const right = left + cell.offsetWidth
        const view = scroller.clientWidth
        if (!view) return
        if (left < scroller.scrollLeft) scroller.scrollLeft = left
        else if (right > scroller.scrollLeft + view) scroller.scrollLeft = right - view
      }

      function renderHead(sort: TableSort | undefined, sortColumn: TableColumn<Row> | undefined) {
        const focused = activeElement()
        const focusedCell = focused instanceof HTMLElement && head.contains(focused)
          ? focused.closest<HTMLElement>(HEADER_CELL) : null
        const focusedButton = focused instanceof HTMLButtonElement && head.contains(focused)
        const focusedSelectAll = focused instanceof HTMLInputElement && head.contains(focused)
        const selectFocus = Boolean(props.selectable) && headerFocus === SELECT_KEY
        if (!selectFocus && !columns.some((column) => column.key === headerFocus)) headerFocus = columns[0]?.key
        const settingsEnabled = showSettings()
        const headers = columns.map((item, index) => {
          const sortable = isSortable(item)
          const direction = item === sortColumn ? sort?.direction : undefined
          const title = h('span', { class: 'rdt-table__title', text: item.title })
          return h('th', {
            scope: 'col',
            tabindex: item.key === headerFocus ? 0 : -1,
            class: index === columns.length - 1 ? 'rdt-table__last-data-header' : undefined,
            dataset: sortable ? { key: item.key, sortable: 'true' } : { key: item.key },
            'aria-sort': direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined,
            'aria-description': settingsEnabled ? translate('component.table.columnHint') : undefined,
            style: { textAlign: item.align ?? 'left' }
          }, [
            sortable ? h('button', {
              type: 'button',
              tabindex: -1,
              dataset: { sortKey: item.key },
              onClick: () => toggleSort(item, direction)
            }, [
              title,
              h('span', { class: 'rdt-table__sort', 'aria-hidden': 'true', dataset: { dir: direction ?? '' } }, [
                icon(direction === 'asc' ? 'arrow-up' : direction === 'desc' ? 'arrow-down' : 'arrow-up-down', 12, 2)
              ])
            ]) : title
          ])
        })
        const nextGrips = new Map<string, HTMLElement>()
        columns.forEach((item, index) => {
          if (item.resizable === false) return
          nextGrips.set(item.key, h('span', {
            class: `rdt-table__resizer${index === columns.length - 1 ? ' is-last' : ''}${item.key === hoverKey ? ' is-hover' : ''}`,
            'aria-hidden': 'true',
            dataset: { key: item.key },
            onPointerDown: (event: PointerEvent) => startResize(event, item)
          }))
        })
        gripMap = nextGrips
        grips.replaceChildren(...nextGrips.values())
        positionGrips()
        if (props.selectable) {
          const keys = ordered.map((item) => item.key)
          const current = selectionOf()
          const checkedCount = keys.filter((key) => current.has(key)).length
          const all = keys.length > 0 && checkedCount === keys.length
          const headerCheck = h('input', {
            type: 'checkbox',
            tabindex: -1,
            checked: all,
            'aria-label': translate('component.table.selectAll'),
            onChange: () => commitSelection(all ? [] : keys)
          })
          headerCheck.indeterminate = checkedCount > 0 && !all
          headers.unshift(h('th', {
            scope: 'col',
            'aria-label': translate('component.table.select'),
            class: 'rdt-table__select',
            tabindex: headerFocus === SELECT_KEY ? 0 : -1
          }, headerCheck))
        }
        head.replaceChildren(h('tr', null, headers))
        if (focusedCell && !focusedSelectAll) {
          const cell = headerCell(cellKey(focusedCell))
          const target = focusedButton ? cell?.querySelector('button') ?? cell : cell
          target?.focus({ preventScroll: true })
        } else if (focusedSelectAll) {
          head.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus({ preventScroll: true })
        }
        return headers.length
      }

      function makeRow(row: Row, key: TableRowKey): RowEntry<Row> {
        const cells: HTMLElement[] = columns.map((item) => {
          const value = read(row, item.key)
          // 对齐走 data-align + CSS，不写内联样式（千行滚动时每格省一次样式解析）
          const attrs = item.align && item.align !== 'left' ? { dataset: { align: item.align } } : null
          return h('td', attrs, item.render?.(value, row) ?? text(value))
        })
        let check: HTMLInputElement | undefined
        if (props.selectable) {
          const box = h('input', {
            type: 'checkbox',
            'aria-label': translate('component.table.selectRow', { key }),
            onClick: (event: Event) => event.stopPropagation(),
            onChange: () => {
              const next = new Set(selectionOf())
              if (box.checked) next.add(key)
              else next.delete(key)
              commitSelection([...next])
            }
          })
          check = box
          cells.unshift(h('td', { class: 'rdt-table__select' }, box))
        }
        const tr = h('tr', { dataset: { rowKey: String(key) } }, cells) as HTMLTableRowElement
        return { row, version, tr, check }
      }

      /** 只在确有变化时写 DOM：滚动时窗口内大多数行状态不变 */
      function paintRow(entry: RowEntry<Row>, key: TableRowKey, active: TableRowKey | undefined, picked: Set<TableRowKey>, rowHeight?: number) {
        const canClick = clickable()
        let next = key === active ? 'is-active' : ''
        if (canClick) next = next ? `${next} is-clickable` : 'is-clickable'
        const extra = props.rowClass?.(entry.row, key)?.trim()
        if (extra) next = next ? `${next} ${extra.replace(/\s+/g, ' ')}` : extra.replace(/\s+/g, ' ')
        if (entry.tr.className !== next) {
          if (next) entry.tr.className = next
          else entry.tr.removeAttribute('class')
        }
        const rowLabel = props.rowAriaLabel?.(entry.row, key)
        if (rowLabel) entry.tr.setAttribute('aria-label', rowLabel)
        else entry.tr.removeAttribute('aria-label')
        if (canClick) {
          const stop = sameRowKey(key, navKey) ? 0 : -1
          if (entry.tr.tabIndex !== stop) entry.tr.tabIndex = stop
        } else if (entry.tr.hasAttribute('tabindex')) entry.tr.removeAttribute('tabindex')
        if (entry.check && entry.check.checked !== picked.has(key)) entry.check.checked = picked.has(key)
        const height = rowHeight ? `${rowHeight}px` : ''
        if (entry.tr.style.height !== height) entry.tr.style.height = height
      }

      // 虚拟滚动上下两条占位行复用，不在每次滚动时新建
      const makeSpacer = () => h('tr', { class: 'rdt-table__spacer', 'aria-hidden': 'true' }, h('td', null)) as HTMLTableRowElement
      const topSpacer = makeSpacer()
      const bottomSpacer = makeSpacer()
      function spacer(row: HTMLTableRowElement, height: number): HTMLElement {
        const cell = row.firstElementChild as HTMLElement
        const span = String(Math.max(1, columns.length + (props.selectable ? 1 : 0)))
        if (cell.getAttribute('colspan') !== span) cell.setAttribute('colspan', span)
        const value = `${height}px`
        if (row.style.height !== value) row.style.height = value
        return row
      }

      /** 重画表体；虚拟模式下只画当前窗口，并复用窗口内已有行 */
      function renderBody(force = true) {
        const virtual = virtualOf()
        const active = activeOf()
        const picked = selectionOf()
        const focused = activeElement()
        const focusedRow = focused instanceof HTMLElement && body.contains(focused)
          ? focused.closest<HTMLElement>('tr[data-row-key]') : null
        const focusedKey = focusedRow?.dataset.rowKey
        const focusedSelf = focusedRow === focused
        if (!ordered.length) {
          windowRange = [-1, -1]
          rowCache.clear()
          spareRows.clear()
          body.replaceChildren(h('tr', null, h('td', {
            colspan: Math.max(1, columns.length + (props.selectable ? 1 : 0)), text: props.empty ?? translate('common.empty')
          })))
          return
        }
        let start = 0
        let end = ordered.length
        if (virtual) {
          const viewport = viewportOf(virtual)
          const count = Math.ceil(viewport / virtual.rowHeight) + virtual.overscan * 2
          const first = Math.floor(scroller.scrollTop / virtual.rowHeight) - virtual.overscan
          start = Math.max(0, Math.min(first, ordered.length - count))
          end = Math.min(ordered.length, start + count)
          if (!force && windowRange[0] === start && windowRange[1] === end) return
        }
        windowRange = [start, end]
        const nextCache = new Map<string, RowEntry<Row>>()
        const nodes: Node[] = []
        if (virtual && start > 0) nodes.push(spacer(topSpacer, start * virtual.rowHeight))
        for (let index = start; index < end; index++) {
          const { row, key } = ordered[index]
          const id = String(key)
          let entry = virtual ? rowCache.get(id) ?? spareRows.get(id) : undefined
          if (!entry || entry.row !== row || entry.version !== version) entry = makeRow(row, key)
          paintRow(entry, key, active, picked, virtual?.rowHeight)
          nextCache.set(id, entry)
          nodes.push(entry.tr)
        }
        if (virtual && end < ordered.length) nodes.push(spacer(bottomSpacer, (ordered.length - end) * virtual.rowHeight))
        // 滑出窗口的行留在有界备用缓存里，来回滚动时复用，不重建单元格
        if (virtual) {
          for (const [id, entry] of rowCache) {
            if (nextCache.has(id)) continue
            spareRows.delete(id)
            spareRows.set(id, entry)
          }
          for (const id of nextCache.keys()) spareRows.delete(id)
          const limit = Math.max(64, (end - start) * 4)
          for (const id of spareRows.keys()) {
            if (spareRows.size <= limit) break
            spareRows.delete(id)
          }
        } else spareRows.clear()
        rowCache = nextCache
        // 增量对齐表体：先移除窗口外的行，再按顺序补入新行，已在位的行不动
        const keep = new Set(nodes)
        for (let child = body.firstChild; child;) {
          const following = child.nextSibling
          if (!keep.has(child)) body.removeChild(child)
          child = following
        }
        let cursor = body.firstChild
        for (const node of nodes) {
          if (cursor === node) cursor = cursor.nextSibling
          else body.insertBefore(node, cursor)
        }
        ensureRenderedRovingStop()
        if (focusedSelf && focusedKey !== undefined) {
          // 原行仍在则用原 key；被删除 / 过滤掉时 syncRowNav 已把 roving key 移到相邻行
          const restoreKey = rowCache.has(focusedKey) ? focusedKey : navKey === undefined ? undefined : String(navKey)
          const entry = restoreKey === undefined ? undefined : rowCache.get(restoreKey)
          if (entry && activeElement() !== entry.tr) entry.tr.focus({ preventScroll: true })
        }
      }

      function renderChrome() {
        const picked = selectionOf()
        const selectedCount = picked.size
        const showFilter = Boolean(props.filterable)
        const showDensity = Boolean(props.densityToggle)
        const actions = props.batchActions ?? []
        const showBatch = Boolean(props.selectable && selectedCount > 0 && actions.length)
        toolbar.hidden = !showFilter && !showDensity && !showBatch
        filterInput.hidden = !showFilter
        if (showFilter) {
          filterInput.placeholder = props.filterPlaceholder ?? translate('component.table.filterPlaceholder')
          const currentFilter = filterOf()
          if (activeElement() !== filterInput && filterInput.value !== currentFilter) filterInput.value = currentFilter
        }
        batchBar.hidden = !showBatch
        if (showBatch) {
          batchText.textContent = translate('component.table.selectedCount', { count: selectedCount })
          batchButtons.replaceChildren(...actions.map((action) => h('button', {
            type: 'button',
            class: `rdt-table__batch-btn${action.tone === 'danger' ? ' is-danger' : ''}`,
            text: action.label,
            onClick: () => {
              const keys = [...picked]
              const keySet = new Set(keys.map(String))
              const rows = props.rows.filter((row, index) => keySet.has(String(keyOf(row, index))))
              action.onClick(keys, rows)
            }
          })))
        } else {
          batchButtons.replaceChildren()
        }
        densityGrp.hidden = !showDensity
        if (showDensity) {
          const denseNow = isDense()
          densityStdBtn.classList.toggle('is-active', !denseNow)
          densityStdBtn.setAttribute('aria-pressed', String(!denseNow))
          densityDenseBtn.classList.toggle('is-active', denseNow)
          densityDenseBtn.setAttribute('aria-pressed', String(denseNow))
        }
        el.classList.toggle('is-dense', isDense())

        const active = activeOf()
        const activeEntry = active === undefined ? undefined : byKey().get(String(active))
        const rawFooter = typeof props.footer === 'function'
          ? props.footer({
              total: props.rows.length,
              filtered: ordered.length,
              selectedCount,
              activeKey: active,
              activeRow: activeEntry?.row
            })
          : props.footer
        if (!rawFooter) {
          footerEl.hidden = true
        } else {
          footerEl.hidden = false
          const left = typeof rawFooter === 'string' ? rawFooter : rawFooter.left ?? ''
          const right = typeof rawFooter === 'string' ? '' : rawFooter.right ?? ''
          footerLeft.textContent = left
          footerRight.textContent = right
          footerRight.hidden = !right
        }
      }

      function render() {
        const sort = props.sort === undefined ? localSort : props.sort ?? undefined
        columns = visibleColumns()
        const sortColumn = columns.find((item) => item.key === sort?.key && isSortable(item))
        const sortSig = sortColumn && sort ? `${sort.key}|${sort.direction}` : ''
        const filterQuery = filterOf().trim().toLowerCase()
        // 只改 activeRowKey 等时不必重新建键与排序
        if (
          props.rows !== lastRows || sortSig !== lastSortSig || props.rowKey !== lastRowKey ||
          props.columns !== lastOrderColumns || filterQuery !== lastFilterSig || props.filterPredicate !== lastFilterPred
        ) {
          let rows = props.rows.map((row, index) => ({ row, key: keyOf(row, index) }))
          if (filterQuery) {
            const pred = props.filterPredicate
            rows = rows.filter(({ row }) => pred ? pred(row, filterQuery) : defaultFilterMatch(row, props.columns, filterQuery))
          }
          if (sortColumn && sort) {
            const order = sort.direction === 'asc' ? 1 : -1
            rows.sort((a, b) => order * (sortColumn.compare
              ? sortColumn.compare(a.row, b.row)
              : compare(read(a.row, sortColumn.key), read(b.row, sortColumn.key))))
          }
          ordered = rows
          byKeyCache = null
          lastRows = props.rows
          lastSortSig = sortSig
          lastRowKey = props.rowKey
          lastOrderColumns = props.columns
          lastFilterSig = filterQuery
          lastFilterPred = props.filterPredicate
        }
        // ordered 是排序后的视觉 / 全量顺序；即使行数组未变，过滤外因导致的行数变化也要在这里校正 roving key
        syncRowNav()
        // 列结构变化时作废行缓存（rowClass 每次 paintRow 都会重新应用，不影响行内容，不作废缓存）
        const nextStructure = `${columns.map((column) => column.key).join('\u0000')}|${Boolean(props.selectable)}`
        const localeSig = `${translate('common.empty')}|${translate('component.table.columnHint')}|${translate('component.table.selectAll')}|${props.columns.map((column) => column.title).join('\u0000')}`
        if (nextStructure !== structure || lastColumns !== props.columns || localeSig !== lastLocaleSig) {
          structure = nextStructure
          lastColumns = props.columns
          lastLocaleSig = localeSig
          version += 1
        }
        if (colgroupSig !== nextStructure || colgroup.childElementCount === 0) {
          colgroupSig = nextStructure
          const cols: HTMLElement[] = []
          if (props.selectable) cols.push(h('col', { class: 'rdt-table__select-col' }))
          for (const item of columns) cols.push(h('col', { dataset: { key: item.key } }))
          colgroup.replaceChildren(...cols)
        }
        applyWidths()
        // 有选择列时表头全选态随数据变化，每次都画
        const enabled = showSettings()
        const buttonVisible = showSettingsButton()
        settingsBtn.hidden = !buttonVisible
        el.classList.toggle('has-column-settings', buttonVisible)
        const nextHeadSig = `${version}|${nextStructure}|${sortSig}|${enabled}`
        if (props.selectable || nextHeadSig !== headSig || !head.firstChild) {
          headSig = nextHeadSig
          renderHead(sort, sortColumn)
          // 表头重建后高度在下次需要时重读一次
          metrics.head = -1
        }
        renderBody(true)
        renderChrome()
        const nextSettingsSig = `${version}|${nextStructure}`
        if (nextSettingsSig !== settingsSig) {
          settingsSig = nextSettingsSig
          // 列设置选项按需构建：弹出层打开时才挂载勾选项，首屏不付这笔开销
          if (popup.isOpen()) paintSettings()
          else settingsStale = true
        }
      }

      /** 虚拟模式下把指定行滚进可视区 */
      function reveal(key: TableRowKey) {
        const virtual = virtualOf()
        const item = byKey().get(String(key))
        if (!virtual || !item) return
        const viewport = viewportOf(virtual)
        const top = item.index * virtual.rowHeight
        const bottom = top + virtual.rowHeight
        if (top < scroller.scrollTop) scroller.scrollTop = top
        else if (bottom > scroller.scrollTop + viewport) scroller.scrollTop = bottom - viewport
        else return
        renderBody(false)
      }

      function activate(key: TableRowKey, row: Row) {
        // 指针点击也更新 roving 记忆：详情关闭后 Escape 能回到刚操作过的行
        const index = orderedIndexOf(key)
        if (index >= 0) {
          navKey = key
          navIndex = index
          navAdopted = true
          applyRowRoving()
        }
        if (props.activeRowKey === undefined) {
          localActive = key
          renderBody(true)
          renderChrome()
        }
        props.onRowClick?.(key, row)
        emit('rowClick', { key, row })
      }

      const rowFromEvent = (event: Event) => {
        const target = event.target instanceof Element ? event.target : null
        const tr = target?.closest<HTMLElement>('tr[data-row-key]')
        if (!tr || !body.contains(tr)) return null
        const control = target?.closest(INTERACTIVE)
        if (control && control !== tr && tr.contains(control)) return null
        return { tr, item: byKey().get(tr.dataset.rowKey ?? '') }
      }

      body.addEventListener('click', (event) => {
        const hit = rowFromEvent(event)
        if (hit?.item) activate(hit.item.key, hit.item.row)
      })
      body.addEventListener('focusin', (event) => {
        const target = event.target instanceof Element ? event.target : null
        const tr = target?.closest<HTMLElement>('tr[data-row-key]')
        if (!tr || !body.contains(tr)) return
        const item = byKey().get(tr.dataset.rowKey ?? '')
        if (!item || sameRowKey(item.key, navKey)) return
        navKey = item.key
        navIndex = item.index
        navAdopted = true
        applyRowRoving()
      })
      body.addEventListener('keydown', (event) => {
        if (!clickable() || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
        const hit = rowFromEvent(event)
        if (!hit?.item || event.target !== hit.tr) return
        const index = orderedIndexOf(hit.item.key)
        if (index < 0) return
        const target = event.key === 'ArrowDown' ? Math.min(ordered.length - 1, index + 1)
          : event.key === 'ArrowUp' ? Math.max(0, index - 1)
            : event.key === 'Home' ? 0
              : event.key === 'End' ? ordered.length - 1
                : event.key === 'PageDown' ? Math.min(ordered.length - 1, index + rowPageStep())
                  : event.key === 'PageUp' ? Math.max(0, index - rowPageStep())
                    : undefined
        if (target !== undefined) {
          event.preventDefault()
          event.stopPropagation()
          if (target !== index) focusNavIndex(target, true)
          return
        }
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        event.stopPropagation()
        if (event.repeat) return
        activate(hit.item.key, hit.item.row)
      })

      scroller.addEventListener('scroll', () => {
        if (virtualOf()) renderBody(false)
      })
      // 回调内会改布局；放到下一帧，避免 "ResizeObserver loop completed with undelivered notifications"
      let observeFrame = 0
      const observer = hasObserver ? new ResizeObserver(() => {
        if (observeFrame) return
        observeFrame = requestAnimationFrame(() => {
          observeFrame = 0
          measure()
          applyWidths()
          if (virtualOf()) renderBody(false)
        })
      }) : null
      observer?.observe(scroller)
      // 档位或字号变化时表头高度会变，单独观察
      observer?.observe(head)

      function openSettings(origin: HTMLElement, point?: PopupPoint) {
        popup.close()
        if (settingsStale) {
          settingsStale = false
          paintSettings()
        }
        if (!popup.open(point)) return
        settingsBtn.setAttribute('aria-expanded', origin === settingsBtn ? 'true' : 'false')
        const key = origin.dataset.key
        returnFocus = () => (origin.isConnected ? origin : headerCell(key))
        ;(settingsChoices()[0] ?? settingsPanel).focus()
      }

      let suppressBtnClick = false
      settingsBtn.addEventListener('pointerdown', () => {
        suppressBtnClick = popup.isOpen() && settingsBtn.getAttribute('aria-expanded') === 'true'
      })
      settingsBtn.addEventListener('click', () => {
        if (suppressBtnClick) {
          suppressBtnClick = false
          return
        }
        if (!showSettingsButton()) return
        if (popup.isOpen() && settingsBtn.getAttribute('aria-expanded') === 'true') {
          popup.close()
          return
        }
        const { left, right, bottom } = settingsBtn.getBoundingClientRect()
        openSettings(settingsBtn, { x: right || left, y: bottom })
      })

      settingsPanel.addEventListener('keydown', (event) => {
        const delta = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1
          : event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : 0
        if (!delta) return
        const choices = settingsChoices()
        const index = choices.indexOf(event.target as HTMLInputElement)
        if (index < 0) return
        event.preventDefault()
        choices[(index + delta + choices.length) % choices.length].focus()
      })
      // 悬停表头时提亮该列把柄（把柄不在 th 内，不能再用 th:hover 选择器）
      head.addEventListener('pointerover', (event) => {
        const cell = event.target instanceof Element ? event.target.closest<HTMLElement>('th[data-key]') : null
        if (cell?.dataset.key !== hoverKey) markGripHover(cell?.dataset.key)
      })
      head.addEventListener('pointerleave', () => {
        if (hoverKey !== undefined) markGripHover(undefined)
      })
      head.addEventListener('focusin', (event) => {
        const cell = event.target instanceof Element ? event.target.closest<HTMLElement>(HEADER_CELL) : null
        if (cell && cellKey(cell) !== headerFocus) setHeaderFocus(cellKey(cell))
      })
      head.addEventListener('contextmenu', (event) => {
        if (!showSettings()) return
        // 只对数据列表头生效：选择列保留浏览器默认菜单
        if (event.target instanceof Element && event.target.closest('th.rdt-table__select')) return
        event.preventDefault()
        const target = event.target instanceof Element ? event.target.closest<HTMLElement>('th[data-key]') : null
        const origin = target ?? dataHeaderCells().find((cell) => cell.dataset.key === headerFocus) ?? dataHeaderCells()[0]
        if (origin) openSettings(origin, { x: event.clientX, y: event.clientY })
      })
      head.addEventListener('keydown', (event) => {
        const cell = event.target instanceof Element ? event.target.closest<HTMLElement>(HEADER_CELL) : null
        if (!cell || !head.contains(cell)) return
        const isSelect = cellKey(cell) === SELECT_KEY
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
          if (!showSettings() || isSelect) return
          event.preventDefault()
          if (event.repeat) return
          const { left, bottom } = cell.getBoundingClientRect()
          openSettings(cell, { x: left, y: bottom })
          return
        }
        const cells = headerCells()
        const index = cells.indexOf(cell)
        const target = event.key === 'ArrowLeft' ? index - 1
          : event.key === 'ArrowRight' ? index + 1
            : event.key === 'Home' ? 0
              : event.key === 'End' ? cells.length - 1 : undefined
        if (target !== undefined) {
          event.preventDefault()
          const next = cells[Math.max(0, Math.min(cells.length - 1, target))]
          setHeaderFocus(cellKey(next))
          next.focus({ preventScroll: true })
          revealHeaderCell(next)
          return
        }
        if (isSelect && (event.key === 'Enter' || event.key === ' ') && event.target === cell) {
          event.preventDefault()
          if (event.repeat) return
          cell.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
          return
        }
        if ((event.key === 'Enter' || event.key === ' ') && event.target === cell && cell.dataset.sortable === 'true') {
          event.preventDefault()
          if (event.repeat) return
          const column = columns.find((item) => item.key === cell.dataset.key)
          const direction = cell.getAttribute('aria-sort') === 'ascending' ? 'asc'
            : cell.getAttribute('aria-sort') === 'descending' ? 'desc' : undefined
          if (column) toggleSort(column, direction)
        }
      })

      tableNav.set(el, {
        keys: () => ordered.map((item) => item.key),
        focusKey(key) {
          syncRowNav()
          const index = key === null
            ? orderedIndexOf(navKey) >= 0 ? orderedIndexOf(navKey) : 0
            : orderedIndexOf(key)
          if (index < 0) return false
          return focusNavIndex(index, false)
        }
      })

      filterInput.addEventListener('input', () => {
        const next = filterInput.value
        if (props.filter === undefined) {
          localFilter = next
          render()
        }
        props.onFilterChange?.(next)
        emit('filter', next)
      })
      const setDensity = (nextDense: boolean) => {
        if (nextDense === isDense()) return
        if (props.dense === undefined) {
          localDense = nextDense
          renderChrome()
        }
        props.onDenseChange?.(nextDense)
        emit('denseChange', nextDense)
      }
      densityStdBtn.addEventListener('click', () => setDensity(false))
      densityDenseBtn.addEventListener('click', () => setDensity(true))

      const update = (next: TableProps<Row>) => {
        const previousActive = props.activeRowKey
        props = next
        // 只有确有非受控选中项时才建键集合剪除失效项（千行刷新时省掉一次全量遍历）
        if (props.selectedKeys === undefined && selected.size) {
          const available = new Set(props.rows.map(keyOf))
          for (const key of selected) if (!props.selectable || !available.has(key)) selected.delete(key)
        }
        const allowed = new Set(props.columns.map((column) => column.key))
        if (props.hiddenKeys === undefined) localHidden = localHidden.filter((key) => allowed.has(key))
        if (!showSettings()) popup.close()
        el.classList.toggle('is-dense', isDense())
        el.classList.toggle('is-interactive', clickable())
        el.classList.toggle('is-virtual', Boolean(props.virtual))
        el.style.maxHeight = props.maxHeight === undefined ? '' : `${Math.max(0, props.maxHeight)}px`
        if (props.ariaLabel) table.setAttribute('aria-label', props.ariaLabel)
        else table.removeAttribute('aria-label')
        render()
        const active = props.activeRowKey
        if (active !== undefined && active !== null && active !== previousActive) reveal(active)
      }
      update(props)
      return { el, update, dispose: () => {
        widthTip.hidden = true
        unbind(settingsBtn)
        unbind(filterInput)
        unbind(densityStdBtn)
        unbind(densityDenseBtn)
        unbind(densityGrp)
        tableNav.delete(el)
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
        observer?.disconnect()
        cancelAnimationFrame(observeFrame)
        popup.dispose()
        for (const handle of optionHandles.values()) handle.dispose()
        optionHandles.clear()
        rowCache.clear()
        spareRows.clear()
        head.replaceChildren()
        body.replaceChildren()
        grips.replaceChildren()
        gripMap.clear()
      } }
    }
  })
}

export const Table = defineTable()
