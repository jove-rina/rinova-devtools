import { defineComponent, mount, type ComponentHandle } from './component'
import { h, icon } from './dom'
import { Checkbox, type CheckboxProps } from './form-controls'
import { createPopup, type PopupPoint } from './popup'
import { previewValue } from '../utils/format'

export type TableRowKey = string | number

export interface TableColumn<Row extends object = object> {
  key: string
  title: string
  width?: string
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  compare?: (a: Row, b: Row) => number
  render?: (value: unknown, row: Row) => Node | string | number
}

export interface TableSort {
  key: string
  direction: 'asc' | 'desc'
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
  onSortChange?: (sort: TableSort | null) => void
  onSelectionChange?: (keys: TableRowKey[]) => void
  onRowClick?: (key: TableRowKey, row: Row) => void
  onColumnVisibilityChange?: (hiddenKeys: string[]) => void
  onColumnWidthChange?: (widths: Record<string, number>) => void
}

const MIN_COL_WIDTH = 64
const KEY_COL_MIN = 160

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

function defaultWidth<Row extends object>(column: TableColumn<Row>): number {
  const parsed = parseWidth(column.width)
  if (parsed !== undefined) return Math.max(MIN_COL_WIDTH, parsed)
  if (isKeyColumn(column)) return Math.max(KEY_COL_MIN, column.title.length * 14 + 40)
  return Math.max(MIN_COL_WIDTH, Math.min(240, column.title.length * 14 + 40))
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
      const settingsButton = h('button', {
        type: 'button', class: 'rdt-table__settings', title: '列设置',
        'aria-label': '列设置', 'aria-haspopup': 'dialog', 'aria-expanded': 'false'
      }, icon('settings', 'sm'))
      const settingsSlot = h('div', { class: 'rdt-table__settings-slot' }, settingsButton)
      const settingsPanel = h('div', {
        class: 'rdt-table__column-menu', role: 'dialog', 'aria-label': '列设置', tabindex: -1
      })
      let returnFocus: (() => HTMLElement | undefined) | undefined
      const popup = createPopup(settingsButton, settingsPanel, {
        placement: 'bottom',
        onClose(reason) {
          settingsButton.setAttribute('aria-expanded', 'false')
          if (reason === 'escape') (returnFocus?.() ?? settingsButton).focus({ preventScroll: true })
          returnFocus = undefined
        }
      })
      const optionHandles = new Map<string, ComponentHandle<CheckboxProps, { change: boolean }, HTMLLabelElement>>()
      let dragging: { key: string; startX: number; startWidth: number } | null = null
      const guide = h('div', { class: 'rdt-table__resize-guide', hidden: true })
      el.append(guide)

      const keyOf = (row: Row, index: number) => {
        const key = typeof props.rowKey === 'function' ? props.rowKey(row) : read(row, props.rowKey ?? 'id')
        return typeof key === 'number' || typeof key === 'string' ? key : index
      }
      const selectionOf = () => props.selectedKeys === undefined ? selected : new Set(props.selectedKeys)
      const activeOf = () => props.activeRowKey === undefined ? localActive : props.activeRowKey ?? undefined
      const hiddenOf = () => new Set(props.hiddenKeys === undefined ? localHidden : props.hiddenKeys)
      const showSettings = () => props.columnSettings !== false

      function widthOf(column: TableColumn<Row>): number {
        const controlled = props.columnWidths?.[column.key]
        if (controlled !== undefined) return Math.max(MIN_COL_WIDTH, controlled)
        if (localWidths[column.key] !== undefined) return Math.max(MIN_COL_WIDTH, localWidths[column.key])
        return defaultWidth(column)
      }

      function visibleColumns(): TableColumn<Row>[] {
        const hidden = hiddenOf()
        const visible = props.columns.filter((column) => !hidden.has(column.key))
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
        const allowed = new Set(props.columns.map((column) => column.key))
        let next = keys.filter((key) => allowed.has(key))
        if (next.length >= props.columns.length) next = next.slice(0, Math.max(0, props.columns.length - 1))
        if (props.hiddenKeys === undefined) localHidden = next
        props.onColumnVisibilityChange?.(next)
        emit('columnVisibility', next)
        render()
      }

      function commitWidths(key: string, width: number) {
        const next = { ...collectWidths(), [key]: Math.max(MIN_COL_WIDTH, Math.round(width)) }
        if (props.columnWidths === undefined) Object.assign(localWidths, next)
        props.onColumnWidthChange?.(next)
        emit('columnWidth', next)
        applyWidths(visibleColumns())
      }

      function collectWidths(): Record<string, number> {
        const next: Record<string, number> = {}
        for (const column of props.columns) next[column.key] = widthOf(column)
        return next
      }

      function applyWidths(columns: TableColumn<Row>[]) {
        const cols = [...colgroup.children] as HTMLElement[]
        let index = 0
        if (props.selectable) {
          cols[index]?.style.setProperty('width', '2.5rem')
          index += 1
        }
        let total = props.selectable ? 40 : 0
        for (const column of columns) {
          const width = widthOf(column)
          cols[index]?.style.setProperty('width', `${width}px`)
          total += width
          index += 1
        }
        table.style.width = `${total}px`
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
          const checked = visible.has(column.key)
          const disabled = checked && visibleCount <= 1
          const option: CheckboxProps = {
            label: column.title,
            checked,
            disabled,
            onChange: (value) => {
              const next = hiddenOf()
              if (value) next.delete(column.key)
              else {
                if (visibleCount <= 1) return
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

      const startResize = (event: PointerEvent, column: TableColumn<Row>) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        dragging = { key: column.key, startX: event.clientX, startWidth: widthOf(column) }
        el.classList.add('is-resizing')
        guide.hidden = false
        moveGuide(event.clientX)
      }

      const moveGuide = (x: number) => {
        const box = el.getBoundingClientRect()
        guide.style.left = `${Math.min(box.width, Math.max(0, x - box.left))}px`
      }

      const onPointerMove = (event: PointerEvent) => {
        if (!dragging) return
        const width = Math.max(MIN_COL_WIDTH, dragging.startWidth + (event.clientX - dragging.startX))
        if (props.columnWidths === undefined) localWidths[dragging.key] = width
        applyWidths(visibleColumns())
        moveGuide(event.clientX)
      }

      const onPointerUp = (event: PointerEvent) => {
        if (!dragging) return
        const width = Math.max(MIN_COL_WIDTH, dragging.startWidth + (event.clientX - dragging.startX))
        const key = dragging.key
        dragging = null
        el.classList.remove('is-resizing')
        guide.hidden = true
        commitWidths(key, width)
      }

      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)

      function render() {
        const focused = (el.getRootNode() as Document | ShadowRoot).activeElement
        const focusedKey = focused && head.contains(focused)
          ? (focused as HTMLElement).dataset.sortKey : undefined
        const focusedSelectAll = focused instanceof HTMLInputElement && head.contains(focused)
        const settingsEnabled = showSettings()
        if (settingsEnabled && !settingsSlot.parentNode) scroller.prepend(settingsSlot)
        if (!settingsEnabled) {
          popup.close()
          settingsSlot.remove()
        }
        el.classList.toggle('has-column-settings', settingsEnabled)
        const sort = props.sort === undefined ? localSort : props.sort ?? undefined
        const columns = visibleColumns()
        const column = columns.find((item) => item.key === sort?.key && (item.sortable || item.compare))
        const rows = props.rows.map((row, index) => ({ row, key: keyOf(row, index) }))
        if (column && sort) {
          const order = sort.direction === 'asc' ? 1 : -1
          rows.sort((a, b) => order * (column.compare
            ? column.compare(a.row, b.row)
            : compare(read(a.row, column.key), read(b.row, column.key))))
        }
        const currentSelection = selectionOf()
        const active = activeOf()
        const clickable = Boolean(props.onRowClick) || props.activeRowKey !== undefined

        const cols: HTMLElement[] = []
        if (props.selectable) cols.push(h('col', { class: 'rdt-table__select-col' }))
        for (const item of columns) cols.push(h('col', { dataset: { key: item.key } }))
        colgroup.replaceChildren(...cols)
        applyWidths(columns)

        const headers = columns.map((item) => {
          const sortable = Boolean(item.sortable || item.compare)
          const direction = item === column ? sort?.direction : undefined
          const resizer = h('span', {
            class: 'rdt-table__resizer',
            dataset: { key: item.key },
            onPointerDown: (event: PointerEvent) => startResize(event, item)
          })
          const title = h('span', { class: 'rdt-table__title', text: item.title })
          const header = h('th', {
            scope: 'col',
            'aria-sort': direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined,
            style: { textAlign: item.align ?? 'left', minWidth: `${widthOf(item)}px` }
          }, [
            sortable ? h('button', {
              type: 'button',
              dataset: { sortKey: item.key },
              onClick: () => {
                const next: TableSort | null = direction === 'asc'
                  ? { key: item.key, direction: 'desc' }
                  : direction === 'desc' ? null : { key: item.key, direction: 'asc' }
                if (props.sort === undefined) {
                  localSort = next ?? undefined
                  render()
                }
                props.onSortChange?.(next)
                emit('sort', next)
              }
            }, [
              title,
              h('span', { class: 'rdt-table__sort', 'aria-hidden': 'true', dataset: { dir: direction ?? '' } })
            ]) : title,
            resizer
          ])
          return header
        })
        headers.at(-1)?.classList.add('rdt-table__last-data-header')
        if (props.selectable) {
          const keys = rows.map((item) => item.key)
          const checkedCount = keys.filter((key) => currentSelection.has(key)).length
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
        if (focusedKey !== undefined) {
          Array.from(head.querySelectorAll('button')).find((control) => control.dataset.sortKey === focusedKey)?.focus()
        } else if (focusedSelectAll) {
          head.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus()
        }
        if (!rows.length) {
          body.replaceChildren(h('tr', null, h('td', { colspan: Math.max(1, headers.length), text: props.empty ?? '暂无数据' })))
          paintSettings()
          return
        }
        body.replaceChildren(...rows.map(({ row, key }) => {
          const cells = columns.map((item) => {
            const value = read(row, item.key)
            return h('td', { style: { textAlign: item.align ?? 'left', minWidth: `${widthOf(item)}px` } }, item.render?.(value, row) ?? text(value))
          })
          if (props.selectable) {
            const check = h('input', {
              type: 'checkbox',
              checked: currentSelection.has(key),
              'aria-label': `选择行 ${key}`,
              onClick: (event: Event) => event.stopPropagation(),
              onChange: () => {
                const next = new Set(selectionOf())
                if (check.checked) next.add(key)
                else next.delete(key)
                commitSelection([...next])
              }
            })
            cells.unshift(h('td', { class: 'rdt-table__select' }, check))
          }
          return h('tr', {
            class: [key === active ? 'is-active' : '', clickable ? 'is-clickable' : ''].filter(Boolean).join(' ') || undefined,
            dataset: { rowKey: String(key) },
            onClick: () => {
              if (props.activeRowKey === undefined) {
                localActive = key
                render()
              }
              props.onRowClick?.(key, row)
              emit('rowClick', { key, row })
            }
          }, cells)
        }))
        paintSettings()
      }
      function openSettings(origin: HTMLElement, point?: PopupPoint) {
        popup.close()
        const sortKey = origin.dataset.sortKey
        const selectAll = head.contains(origin) && origin instanceof HTMLInputElement
        if (!popup.open(point)) return
        returnFocus = () => {
          if (origin.isConnected) return origin
          if (sortKey !== undefined) return [...head.querySelectorAll('button')].find((button) => button.dataset.sortKey === sortKey)
          if (selectAll) return head.querySelector<HTMLInputElement>('input') ?? undefined
          return undefined
        }
        settingsButton.setAttribute('aria-expanded', 'true')
        ;(settingsChoices()[0] ?? settingsPanel).focus()
      }

      settingsButton.addEventListener('click', () => {
        if (popup.isOpen()) popup.close()
        else openSettings(settingsButton)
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
      head.addEventListener('contextmenu', (event) => {
        if (!showSettings()) return
        event.preventDefault()
        const target = event.target instanceof Element ? event.target.closest<HTMLElement>('button, input') : null
        openSettings(target ?? settingsButton, { x: event.clientX, y: event.clientY })
      })
      head.addEventListener('keydown', (event) => {
        if (!showSettings() || (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10'))) return
        const origin = event.target
        if (!(origin instanceof HTMLElement)) return
        event.preventDefault()
        if (event.repeat) return
        const { left, bottom } = origin.getBoundingClientRect()
        openSettings(origin, { x: left, y: bottom })
      })
      const update = (next: TableProps<Row>) => {
        props = next
        const available = new Set(props.rows.map(keyOf))
        if (props.selectedKeys === undefined) {
          for (const key of selected) if (!props.selectable || !available.has(key)) selected.delete(key)
        }
        const allowed = new Set(props.columns.map((column) => column.key))
        if (props.hiddenKeys === undefined) localHidden = localHidden.filter((key) => allowed.has(key))
        el.classList.toggle('is-dense', Boolean(props.dense))
        el.classList.toggle('is-interactive', Boolean(props.onRowClick) || props.activeRowKey !== undefined)
        el.style.maxHeight = props.maxHeight === undefined ? '' : `${Math.max(0, props.maxHeight)}px`
        if (props.ariaLabel) table.setAttribute('aria-label', props.ariaLabel)
        else table.removeAttribute('aria-label')
        render()
      }
      update(props)
      return { el, update, dispose: () => {
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
        popup.dispose()
        for (const handle of optionHandles.values()) handle.dispose()
        optionHandles.clear()
        head.replaceChildren()
        body.replaceChildren()
      } }
    }
  })
}

export const Table = defineTable()
