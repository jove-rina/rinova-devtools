import { defineComponent } from './component'
import { h } from './dom'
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
  onSortChange?: (sort: TableSort | null) => void
  onSelectionChange?: (keys: TableRowKey[]) => void
  onRowClick?: (key: TableRowKey, row: Row) => void
}

const read = (row: object, key: string) => (row as Record<string, unknown>)[key]

function text(value: unknown): string {
  if (value == null) return '—'
  return typeof value === 'string' ? value : previewValue(value)
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return text(a).localeCompare(text(b), undefined, { numeric: true })
}

export function defineTable<Row extends object = object>() {
  return defineComponent<TableProps<Row>, {
    sort: TableSort | null
    selection: TableRowKey[]
    rowClick: { key: TableRowKey; row: Row }
  }>({
    name: 'Table',
    create(props, emit) {
      let localSort = props.defaultSort
      const selected = new Set<TableRowKey>()
      let localActive: TableRowKey | undefined
      const el = h('div', { class: 'rdt-table' })
      const head = h('thead')
      const body = h('tbody')
      const table = h('table', null, [head, body])
      el.append(table)
      const keyOf = (row: Row, index: number) => {
        const key = typeof props.rowKey === 'function' ? props.rowKey(row) : read(row, props.rowKey ?? 'id')
        return typeof key === 'number' || typeof key === 'string' ? key : index
      }
      const selectionOf = () => props.selectedKeys === undefined ? selected : new Set(props.selectedKeys)
      const activeOf = () => props.activeRowKey === undefined ? localActive : props.activeRowKey ?? undefined

      function commitSelection(keys: TableRowKey[]) {
        if (props.selectedKeys === undefined) {
          selected.clear()
          for (const key of keys) selected.add(key)
        }
        props.onSelectionChange?.(keys)
        emit('selection', keys)
        render()
      }

      function render() {
        const focused = (el.getRootNode() as Document | ShadowRoot).activeElement
        const focusedKey = focused && head.contains(focused)
          ? (focused as HTMLElement).dataset.sortKey : undefined
        const focusedSelectAll = focused instanceof HTMLInputElement && focused.closest('th') === head.querySelector('th')
        const sort = props.sort === undefined ? localSort : props.sort ?? undefined
        const column = props.columns.find((item) => item.key === sort?.key && (item.sortable || item.compare))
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

        const headers = props.columns.map((item) => {
          const sortable = Boolean(item.sortable || item.compare)
          const direction = item === column ? sort?.direction : undefined
          const header = h('th', {
            scope: 'col',
            'aria-sort': direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined,
            style: { width: item.width ?? '', textAlign: item.align ?? 'left' }
          }, sortable ? h('button', {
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
            h('span', { class: 'rdt-table__title', text: item.title }),
            h('span', { class: 'rdt-table__sort', 'aria-hidden': 'true', dataset: { dir: direction ?? '' } })
          ]) : item.title)
          return header
        })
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
          return
        }
        body.replaceChildren(...rows.map(({ row, key }) => {
          const cells = props.columns.map((item) => {
            const value = read(row, item.key)
            return h('td', { style: { textAlign: item.align ?? 'left' } }, item.render?.(value, row) ?? text(value))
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
      }
      const update = (next: TableProps<Row>) => {
        props = next
        const available = new Set(props.rows.map(keyOf))
        if (props.selectedKeys === undefined) {
          for (const key of selected) if (!props.selectable || !available.has(key)) selected.delete(key)
        }
        el.classList.toggle('is-dense', Boolean(props.dense))
        el.classList.toggle('is-interactive', Boolean(props.onRowClick) || props.activeRowKey !== undefined)
        el.style.maxHeight = props.maxHeight === undefined ? '' : `${Math.max(0, props.maxHeight)}px`
        if (props.ariaLabel) table.setAttribute('aria-label', props.ariaLabel)
        else table.removeAttribute('aria-label')
        render()
      }
      update(props)
      return { el, update, dispose: () => { head.replaceChildren(); body.replaceChildren() } }
    }
  })
}

export const Table = defineTable()
