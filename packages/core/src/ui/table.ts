import { defineComponent, mount, type ComponentHandle } from './component'
import { h } from './dom'
import { Checkbox, type CheckboxProps } from './form-controls'
import { createPopup, type PopupPoint } from './popup'
import { previewValue } from '../utils/format'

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
  /** 虚拟滚动：固定行高，只渲染可视行 ± 缓冲行。表格需要确定高度（`maxHeight` 或父容器高度） */
  virtual?: boolean | TableVirtualOptions
  /** 行级附加类 */
  rowClass?: (row: Row, key: TableRowKey) => string | undefined
  onSortChange?: (sort: TableSort | null) => void
  onSelectionChange?: (keys: TableRowKey[]) => void
  onRowClick?: (key: TableRowKey, row: Row) => void
  onColumnVisibilityChange?: (hiddenKeys: string[]) => void
  onColumnWidthChange?: (widths: Record<string, number>) => void
}

const MIN_COL_WIDTH = 64
const KEY_COL_MIN = 160
const SELECT_COL_WIDTH = 40
const DEFAULT_ROW_HEIGHT = 32
const DEFAULT_OVERSCAN = 6
export const TABLE_SETTINGS_HINT = '右键或 Shift+F10 打开列设置'
/** 单元格内这些元素自己处理点击与按键，不触发行点击 */
const INTERACTIVE = 'button, a[href], input, select, textarea, label, summary, [role="button"], [role="checkbox"], [role="switch"], [contenteditable="true"]'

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

export function defineTable<Row extends object = object>() {
  return defineComponent<TableProps<Row>, {
    sort: TableSort | null
    selection: TableRowKey[]
    rowClick: { key: TableRowKey; row: Row }
    columnVisibility: string[]
    columnWidth: Record<string, number>
  }>({
    name: 'Table',
    create(props, emit) {
      let localSort = props.defaultSort
      const selected = new Set<TableRowKey>()
      let localActive: TableRowKey | undefined
      let localHidden = [...(props.defaultHiddenKeys ?? [])]
      const localWidths: Record<string, number> = { ...(props.defaultColumnWidths ?? {}) }
      const el = h('div', { class: 'rdt-table' })
      const scroller = h('div', { class: 'rdt-table__scroller' })
      const colgroup = h('colgroup')
      const head = h('thead')
      const body = h('tbody')
      const table = h('table', null, [colgroup, head, body])
      scroller.append(table)
      el.append(scroller)
      const settingsPanel = h('div', {
        class: 'rdt-table__column-menu', role: 'dialog', 'aria-label': '列设置', tabindex: -1
      })
      let returnFocus: (() => HTMLElement | undefined) | undefined
      // 没有可见入口：弹出层以表格为锚，打开位置由指针或表头单元格给出
      const popup = createPopup(el, settingsPanel, {
        placement: 'bottom',
        onClose(reason) {
          if (reason === 'escape') returnFocus?.()?.focus({ preventScroll: true })
          returnFocus = undefined
        }
      })
      const optionHandles = new Map<string, ComponentHandle<CheckboxProps, { change: boolean }, HTMLLabelElement>>()
      let dragging: { column: TableColumn<Row>; startX: number; startWidth: number } | null = null
      let preview: { key: string; width: number } | null = null
      const guide = h('div', { class: 'rdt-table__resize-guide', hidden: true })
      el.append(guide)

      // 当前渲染状态，滚动时只重画表体
      let ordered: Array<{ row: Row; key: TableRowKey }> = []
      let byKey = new Map<string, { row: Row; key: TableRowKey; index: number }>()
      let columns: TableColumn<Row>[] = []
      let rendered = new Map<string, number>()
      let headerFocus: string | undefined
      let rowCache = new Map<string, RowEntry<Row>>()
      let version = 0
      let structure = ''
      let lastColumns: readonly TableColumn<Row>[] | undefined
      let lastRowClass: TableProps<Row>['rowClass']
      let windowRange = [-1, -1]

      const keyOf = (row: Row, index: number) => {
        const key = typeof props.rowKey === 'function' ? props.rowKey(row) : read(row, props.rowKey ?? 'id')
        return typeof key === 'number' || typeof key === 'string' ? key : index
      }
      const selectionOf = () => props.selectedKeys === undefined ? selected : new Set(props.selectedKeys)
      const activeOf = () => props.activeRowKey === undefined ? localActive : props.activeRowKey ?? undefined
      const hiddenOf = () => new Set(props.hiddenKeys === undefined ? localHidden : props.hiddenKeys)
      const showSettings = () => props.columnSettings !== false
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
          const spare = Math.floor(scroller.clientWidth - fixedTotal - base)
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
          cols[index]?.style.setProperty('width', `${SELECT_COL_WIDTH}px`)
          total += SELECT_COL_WIDTH
          index += 1
        }
        for (const column of columns) {
          const width = widths.get(column.key) ?? MIN_COL_WIDTH
          cols[index]?.style.setProperty('width', `${width}px`)
          total += width
          index += 1
        }
        table.style.width = `${total}px`
        rendered = widths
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
        const box = el.getBoundingClientRect()
        guide.style.left = `${Math.min(box.width, Math.max(0, x - box.left))}px`
      }

      const startResize = (event: PointerEvent, column: TableColumn<Row>) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        dragging = { column, startX: event.clientX, startWidth: rendered.get(column.key) ?? widthOf(column) }
        el.classList.add('is-resizing')
        guide.hidden = false
        moveGuide(event.clientX)
      }

      const dragWidth = (event: PointerEvent) => dragging
        ? Math.max(minOf(dragging.column), dragging.startWidth + (event.clientX - dragging.startX)) : 0

      const onPointerMove = (event: PointerEvent) => {
        if (!dragging) return
        preview = { key: dragging.column.key, width: dragWidth(event) }
        applyWidths()
        moveGuide(event.clientX)
      }

      const onPointerUp = (event: PointerEvent) => {
        if (!dragging) return
        const width = dragWidth(event)
        const column = dragging.column
        dragging = null
        preview = null
        el.classList.remove('is-resizing')
        guide.hidden = true
        commitWidths(column, width)
      }

      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)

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

      const headerCells = () => [...head.querySelectorAll<HTMLElement>('th[data-key]')]
      const headerCell = (key: string | undefined) => headerCells().find((cell) => cell.dataset.key === key)

      function setHeaderFocus(key: string | undefined) {
        headerFocus = key
        for (const cell of headerCells()) cell.tabIndex = cell.dataset.key === key ? 0 : -1
      }

      function renderHead(sort: TableSort | undefined, sortColumn: TableColumn<Row> | undefined) {
        const focused = activeElement()
        const focusedCell = focused instanceof HTMLElement && head.contains(focused)
          ? focused.closest<HTMLElement>('th[data-key]') : null
        const focusedButton = focused instanceof HTMLButtonElement && head.contains(focused)
        const focusedSelectAll = focused instanceof HTMLInputElement && head.contains(focused)
        if (!columns.some((column) => column.key === headerFocus)) headerFocus = columns[0]?.key
        const settingsEnabled = showSettings()
        const headers = columns.map((item, index) => {
          const sortable = Boolean(item.sortable || item.compare)
          const direction = item === sortColumn ? sort?.direction : undefined
          const title = h('span', { class: 'rdt-table__title', text: item.title })
          return h('th', {
            scope: 'col',
            tabindex: item.key === headerFocus ? 0 : -1,
            class: index === columns.length - 1 ? 'rdt-table__last-data-header' : undefined,
            dataset: sortable ? { key: item.key, sortable: 'true' } : { key: item.key },
            'aria-sort': direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined,
            'aria-description': settingsEnabled ? TABLE_SETTINGS_HINT : undefined,
            style: { textAlign: item.align ?? 'left' }
          }, [
            sortable ? h('button', {
              type: 'button',
              tabindex: -1,
              dataset: { sortKey: item.key },
              onClick: () => toggleSort(item, direction)
            }, [
              title,
              h('span', { class: 'rdt-table__sort', 'aria-hidden': 'true', dataset: { dir: direction ?? '' } })
            ]) : title,
            item.resizable === false ? null : h('span', {
              class: 'rdt-table__resizer',
              'aria-hidden': 'true',
              dataset: { key: item.key },
              onPointerDown: (event: PointerEvent) => startResize(event, item)
            })
          ])
        })
        if (props.selectable) {
          const keys = ordered.map((item) => item.key)
          const current = selectionOf()
          const checkedCount = keys.filter((key) => current.has(key)).length
          const all = keys.length > 0 && checkedCount === keys.length
          const headerCheck = h('input', {
            type: 'checkbox',
            checked: all,
            'aria-label': '全选',
            onChange: () => commitSelection(all ? [] : keys)
          })
          headerCheck.indeterminate = checkedCount > 0 && !all
          headers.unshift(h('th', { scope: 'col', 'aria-label': '选择', class: 'rdt-table__select' }, headerCheck))
        }
        head.replaceChildren(h('tr', null, headers))
        if (focusedCell) {
          const cell = headerCell(focusedCell.dataset.key)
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
          return h('td', { style: { textAlign: item.align ?? 'left' } }, item.render?.(value, row) ?? text(value))
        })
        let check: HTMLInputElement | undefined
        if (props.selectable) {
          const box = h('input', {
            type: 'checkbox',
            'aria-label': `选择行 ${key}`,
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

      function paintRow(entry: RowEntry<Row>, key: TableRowKey, active: TableRowKey | undefined, picked: Set<TableRowKey>, rowHeight?: number) {
        const classes = [key === active ? 'is-active' : '', clickable() ? 'is-clickable' : '', props.rowClass?.(entry.row, key) ?? '']
          .join(' ').split(/\s+/).filter(Boolean)
        const next = classes.join(' ')
        if (entry.tr.className !== next) entry.tr.className = next
        if (!next) entry.tr.removeAttribute('class')
        if (clickable()) entry.tr.tabIndex = 0
        else entry.tr.removeAttribute('tabindex')
        if (entry.check) entry.check.checked = picked.has(key)
        if (rowHeight) entry.tr.style.height = `${rowHeight}px`
        else entry.tr.style.removeProperty('height')
      }

      function spacer(height: number): HTMLElement {
        const cell = h('td', { colspan: Math.max(1, columns.length + (props.selectable ? 1 : 0)) })
        return h('tr', { class: 'rdt-table__spacer', 'aria-hidden': 'true', style: { height: `${height}px` } }, cell)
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
          body.replaceChildren(h('tr', null, h('td', {
            colspan: Math.max(1, columns.length + (props.selectable ? 1 : 0)), text: props.empty ?? '暂无数据'
          })))
          return
        }
        let start = 0
        let end = ordered.length
        if (virtual) {
          const headHeight = head.getBoundingClientRect().height
          const viewport = Math.max(virtual.rowHeight, (scroller.clientHeight || 12 * virtual.rowHeight) - headHeight)
          const count = Math.ceil(viewport / virtual.rowHeight) + virtual.overscan * 2
          const first = Math.floor(scroller.scrollTop / virtual.rowHeight) - virtual.overscan
          start = Math.max(0, Math.min(first, ordered.length - count))
          end = Math.min(ordered.length, start + count)
          if (!force && windowRange[0] === start && windowRange[1] === end) return
        }
        windowRange = [start, end]
        const nextCache = new Map<string, RowEntry<Row>>()
        const nodes: Node[] = []
        if (virtual && start > 0) nodes.push(spacer(start * virtual.rowHeight))
        for (let index = start; index < end; index++) {
          const { row, key } = ordered[index]
          const id = String(key)
          let entry = virtual ? rowCache.get(id) : undefined
          if (!entry || entry.row !== row || entry.version !== version) entry = makeRow(row, key)
          paintRow(entry, key, active, picked, virtual?.rowHeight)
          nextCache.set(id, entry)
          nodes.push(entry.tr)
        }
        if (virtual && end < ordered.length) nodes.push(spacer((ordered.length - end) * virtual.rowHeight))
        rowCache = nextCache
        if (nodes.length !== body.childNodes.length || nodes.some((node, i) => node !== body.childNodes[i])) {
          body.replaceChildren(...nodes)
        }
        if (focusedKey !== undefined) {
          const entry = rowCache.get(focusedKey)
          if (entry && focusedSelf && activeElement() !== entry.tr) entry.tr.focus({ preventScroll: true })
        }
      }

      function render() {
        const sort = props.sort === undefined ? localSort : props.sort ?? undefined
        columns = visibleColumns()
        const sortColumn = columns.find((item) => item.key === sort?.key && (item.sortable || item.compare))
        const rows = props.rows.map((row, index) => ({ row, key: keyOf(row, index) }))
        if (sortColumn && sort) {
          const order = sort.direction === 'asc' ? 1 : -1
          rows.sort((a, b) => order * (sortColumn.compare
            ? sortColumn.compare(a.row, b.row)
            : compare(read(a.row, sortColumn.key), read(b.row, sortColumn.key))))
        }
        ordered = rows
        byKey = new Map(rows.map((item, index) => [String(item.key), { ...item, index }]))
        // 列结构变化时作废行缓存
        const nextStructure = `${columns.map((column) => column.key).join('\u0000')}|${Boolean(props.selectable)}`
        if (nextStructure !== structure || lastColumns !== props.columns || lastRowClass !== props.rowClass) {
          structure = nextStructure
          lastColumns = props.columns
          lastRowClass = props.rowClass
          version += 1
        }
        const cols: HTMLElement[] = []
        if (props.selectable) cols.push(h('col', { class: 'rdt-table__select-col' }))
        for (const item of columns) cols.push(h('col', { dataset: { key: item.key } }))
        colgroup.replaceChildren(...cols)
        applyWidths()
        renderHead(sort, sortColumn)
        renderBody(true)
        paintSettings()
      }

      /** 虚拟模式下把指定行滚进可视区 */
      function reveal(key: TableRowKey) {
        const virtual = virtualOf()
        const item = byKey.get(String(key))
        if (!virtual || !item) return
        const headHeight = head.getBoundingClientRect().height
        const viewport = Math.max(virtual.rowHeight, (scroller.clientHeight || 12 * virtual.rowHeight) - headHeight)
        const top = item.index * virtual.rowHeight
        const bottom = top + virtual.rowHeight
        if (top < scroller.scrollTop) scroller.scrollTop = top
        else if (bottom > scroller.scrollTop + viewport) scroller.scrollTop = bottom - viewport
        else return
        renderBody(false)
      }

      function activate(key: TableRowKey, row: Row) {
        if (props.activeRowKey === undefined) {
          localActive = key
          renderBody(true)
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
        return { tr, item: byKey.get(tr.dataset.rowKey ?? '') }
      }

      body.addEventListener('click', (event) => {
        const hit = rowFromEvent(event)
        if (hit?.item) activate(hit.item.key, hit.item.row)
      })
      body.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        if (!clickable()) return
        const hit = rowFromEvent(event)
        if (!hit?.item || event.target !== hit.tr) return
        event.preventDefault()
        if (event.repeat) return
        activate(hit.item.key, hit.item.row)
      })

      scroller.addEventListener('scroll', () => {
        if (virtualOf()) renderBody(false)
      })
      const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
        applyWidths()
        if (virtualOf()) renderBody(false)
      })
      observer?.observe(scroller)

      function openSettings(origin: HTMLElement, point?: PopupPoint) {
        popup.close()
        if (!popup.open(point)) return
        const key = origin.dataset.key
        returnFocus = () => (origin.isConnected ? origin : headerCell(key))
        ;(settingsChoices()[0] ?? settingsPanel).focus()
      }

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
      head.addEventListener('focusin', (event) => {
        const cell = event.target instanceof Element ? event.target.closest<HTMLElement>('th[data-key]') : null
        if (cell && cell.dataset.key !== headerFocus) setHeaderFocus(cell.dataset.key)
      })
      head.addEventListener('contextmenu', (event) => {
        if (!showSettings()) return
        event.preventDefault()
        const target = event.target instanceof Element ? event.target.closest<HTMLElement>('th[data-key]') : null
        const origin = target ?? headerCell(headerFocus) ?? headerCells()[0]
        if (origin) openSettings(origin, { x: event.clientX, y: event.clientY })
      })
      head.addEventListener('keydown', (event) => {
        const cell = event.target instanceof Element ? event.target.closest<HTMLElement>('th[data-key]') : null
        if (!cell || !head.contains(cell)) return
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
          if (!showSettings()) return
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
          setHeaderFocus(next.dataset.key)
          next.focus({ preventScroll: true })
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

      const update = (next: TableProps<Row>) => {
        const previousActive = props.activeRowKey
        props = next
        const available = new Set(props.rows.map(keyOf))
        if (props.selectedKeys === undefined) {
          for (const key of selected) if (!props.selectable || !available.has(key)) selected.delete(key)
        }
        const allowed = new Set(props.columns.map((column) => column.key))
        if (props.hiddenKeys === undefined) localHidden = localHidden.filter((key) => allowed.has(key))
        if (!showSettings()) popup.close()
        el.classList.toggle('is-dense', Boolean(props.dense))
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
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
        observer?.disconnect()
        popup.dispose()
        for (const handle of optionHandles.values()) handle.dispose()
        optionHandles.clear()
        rowCache.clear()
        head.replaceChildren()
        body.replaceChildren()
      } }
    }
  })
}

export const Table = defineTable()
