import { describe, expect, it } from 'vitest'
import { persistTableState } from '../src/plugins/table-state'

function memoryStorage(seed: Record<string, unknown> = {}) {
  const data = new Map<string, unknown>(Object.entries(seed))
  return {
    data,
    get<T>(key: string, fallback: T): T {
      return data.has(key) ? (data.get(key) as T) : fallback
    },
    set(key: string, value: unknown) {
      data.set(key, value)
    }
  }
}

describe('表格排序与列宽持久化', () => {
  it('恢复上次保存的排序与列宽', () => {
    const storage = memoryStorage({ table: { sort: { key: 'status', direction: 'desc' }, widths: { url: 300 } } })
    const state = persistTableState(storage)
    expect(state.defaultSort).toEqual({ key: 'status', direction: 'desc' })
    expect(state.defaultColumnWidths).toEqual({ url: 300 })
  })

  it('非法的排序数据被忽略', () => {
    const storage = memoryStorage({ table: { sort: { key: 1, direction: 'up' }, widths: 'bad' } })
    const state = persistTableState(storage)
    expect(state.defaultSort).toBeUndefined()
    expect(state.defaultColumnWidths).toBeUndefined()
  })

  it('恢复上次保存的列显隐，非法数据被忽略', () => {
    expect(persistTableState(memoryStorage({ table: { hidden: ['size', 1, 'kind'] } })).defaultHiddenKeys).toEqual(['size', 'kind'])
    expect(persistTableState(memoryStorage({ table: { hidden: 'bad' } })).defaultHiddenKeys).toBeUndefined()
  })

  it('列显隐变化写回存储', () => {
    const storage = memoryStorage({ table: { widths: { url: 240 } } })
    persistTableState(storage).onColumnVisibilityChange(['size'])
    expect(storage.data.get('table')).toEqual({ widths: { url: 240 }, hidden: ['size'] })
  })

  it('排序与列宽变化写回存储，清除排序时保存 null', () => {
    const storage = memoryStorage()
    const state = persistTableState(storage)
    state.onSortChange({ key: 'duration', direction: 'asc' })
    state.onColumnWidthChange({ url: 240 })
    expect(storage.data.get('table')).toEqual({ sort: { key: 'duration', direction: 'asc' }, widths: { url: 240 } })
    state.onSortChange(null)
    expect(storage.data.get('table')).toEqual({ sort: null, widths: { url: 240 } })
    expect(persistTableState(storage).defaultSort).toBeUndefined()
  })
})
