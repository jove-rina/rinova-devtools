import type { TableSort } from '../ui/table'

interface TableState {
  sort?: TableSort | null
  widths?: Record<string, number>
}

/** 表格排序与列宽持久化到插件命名空间（ctx.storage），刷新后恢复 */
export function persistTableState(storage: { get<T>(key: string, fallback: T): T; set(key: string, value: unknown): void }, key = 'table') {
  const saved = storage.get<TableState>(key, {})
  const sort = saved.sort && (saved.sort.direction === 'asc' || saved.sort.direction === 'desc') && typeof saved.sort.key === 'string'
    ? saved.sort
    : undefined
  const widths = saved.widths && typeof saved.widths === 'object' ? saved.widths : undefined
  const update = (patch: TableState) => storage.set(key, { ...storage.get<TableState>(key, {}), ...patch })
  return {
    defaultSort: sort,
    defaultColumnWidths: widths,
    onSortChange: (next: TableSort | null) => update({ sort: next }),
    onColumnWidthChange: (next: Record<string, number>) => update({ widths: next })
  }
}
