import { describe, expect, it } from 'vitest'
import {
  foldFullwidth,
  listPanels,
  matchRanges,
  normalizeCommandText,
  pickRecent,
  searchCommandItems,
  type CommandSearchItem
} from '../src/core/command-search'

function item(partial: Partial<CommandSearchItem> & { key: string; kind: CommandSearchItem['kind']; name: string }): CommandSearchItem {
  return { ...partial }
}

describe('command-search：规范化', () => {
  it('忽略大小写与首尾空格，合并连续空白', () => {
    expect(normalizeCommandText('  Network   Capture  ')).toBe('network capture')
    expect(normalizeCommandText('\t NET\n\rwork ')).toBe('net work')
  })

  it('全角字母数字与半角视为相同，全角空格算空白', () => {
    expect(foldFullwidth('Ｎｅｔｗｏｒｋ１２３')).toBe('Network123')
    expect(normalizeCommandText('Ｎｅｔｗｏｒｋ　Ｃａｐｔｕｒｅ')).toBe('network capture')
    expect(normalizeCommandText('ＡＢＣ１２３')).toBe('abc123')
  })

  it('空查询规范化后为空串', () => {
    expect(normalizeCommandText('  　 ')).toBe('')
    expect(searchCommandItems([item({ key: 'panel:a', kind: 'panel', name: 'A' })], '  ')).toEqual([])
  })
})

describe('command-search：匹配与分层排序', () => {
  const items = [
    item({ key: 'panel:network', kind: 'panel', name: 'Network' }),
    item({ key: 'panel:netcap', kind: 'panel', name: 'Network capture' }),
    item({ key: 'action:work', kind: 'action', name: 'Work order' }),
    item({ key: 'config:net', kind: 'config', name: 'Net filter' })
  ]

  it('多词需全部命中（AND），顺序不限', () => {
    const groups = searchCommandItems(items, 'capture network')
    expect(groups).toHaveLength(1)
    expect(groups[0].matches.map((m) => m.item.key)).toEqual(['panel:netcap'])
    // 有一个词不命中即整条不命中
    expect(searchCommandItems(items, 'capture missing')).toEqual([])
  })

  it('层级：完全相同 > 开头命中 > 中间命中', () => {
    const ranked = searchCommandItems([
      item({ key: 'panel:a', kind: 'panel', name: 'Network' }),
      item({ key: 'panel:b', kind: 'panel', name: 'Network capture' }),
      item({ key: 'panel:c', kind: 'panel', name: 'The network panel' })
    ], 'network')
    expect(ranked[0].matches.map((m) => [m.item.key, m.tier])).toEqual([
      ['panel:a', 0],
      ['panel:b', 1],
      ['panel:c', 2]
    ])
  })

  it('名称命中排在说明命中之前；说明只在说明命中时作为证据', () => {
    const groups = searchCommandItems([
      item({ key: 'action:a', kind: 'action', name: 'Copy token', description: '复制访问令牌' }),
      item({ key: 'action:b', kind: 'action', name: '复制', description: 'copy token 到剪贴板' })
    ], 'token')
    const matches = groups[0].matches
    expect(matches[0].item.key).toBe('action:a')
    expect(matches[0].tier).toBeLessThan(3)
    expect(matches[0].descriptionHit).toBe(false)
    expect(matches[1].item.key).toBe('action:b')
    expect(matches[1].tier).toBe(3)
    expect(matches[1].descriptionHit).toBe(true)
    expect(matches[1].descriptionRanges.length).toBeGreaterThan(0)
  })

  it('多词混合：一词命中名称一词只命中说明时整体按说明档，说明为证据', () => {
    const groups = searchCommandItems([
      item({ key: 'action:a', kind: 'action', name: 'Clear', description: 'network records 全部清空' })
    ], 'clear network')
    expect(groups).toHaveLength(1)
    expect(groups[0].matches[0].tier).toBe(3)
    expect(groups[0].matches[0].descriptionHit).toBe(true)
  })

  it('整串完全相同的多词查询为 tier 0', () => {
    const groups = searchCommandItems([
      item({ key: 'panel:a', kind: 'panel', name: 'Network capture' }),
      item({ key: 'panel:b', kind: 'panel', name: 'Network capture rules' })
    ], 'network capture')
    expect(groups[0].matches[0]).toMatchObject({ item: expect.objectContaining({ key: 'panel:a' }), tier: 0 })
    expect(groups[0].matches[1]).toMatchObject({ item: expect.objectContaining({ key: 'panel:b' }), tier: 1 })
  })

  it('别名（variants）参与名称层级匹配但不展示', () => {
    const groups = searchCommandItems([
      item({ key: 'panel:network', kind: 'panel', name: '网络', variants: ['网络', 'Network'] })
    ], 'net')
    expect(groups).toHaveLength(1)
    expect(groups[0].matches[0].tier).toBe(1)
    // 显示名里没有英文片段，不高亮
    expect(groups[0].matches[0].nameRanges).toEqual([])
  })

  it('不区分大小写与全角输入', () => {
    const groups = searchCommandItems([
      item({ key: 'panel:network', kind: 'panel', name: 'Network' })
    ], 'ＮＥＴ')
    expect(groups).toHaveLength(1)
    expect(groups[0].matches[0].tier).toBe(1)
  })

  it('同档内最近使用过的靠前，其余按录入顺序', () => {
    const groups = searchCommandItems([
      item({ key: 'panel:a', kind: 'panel', name: 'Network alpha' }),
      item({ key: 'panel:b', kind: 'panel', name: 'Network beta', recent: 3 }),
      item({ key: 'panel:c', kind: 'panel', name: 'Network gamma', recent: 9 }),
      item({ key: 'panel:d', kind: 'panel', name: 'Network delta' })
    ], 'network')
    expect(groups[0].matches.map((m) => m.item.key)).toEqual(['panel:c', 'panel:b', 'panel:a', 'panel:d'])
  })

  it('组顺序固定 panel → action → config，跨组不受匹配度影响', () => {
    const groups = searchCommandItems([
      item({ key: 'config:a', kind: 'config', name: 'Network', }),
      item({ key: 'action:a', kind: 'action', name: 'Network' }),
      item({ key: 'panel:a', kind: 'panel', name: 'Network x' })
    ], 'network')
    expect(groups.map((g) => g.kind)).toEqual(['panel', 'action', 'config'])
  })

  it('每组最多 perGroup 条，超出截尾', () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      item({ key: `action:a${i}`, kind: 'action', name: `Net action ${i}` }))
    const groups = searchCommandItems(many, 'net')
    expect(groups[0].matches).toHaveLength(10)
    const limited = searchCommandItems(many, 'net', { perGroup: 3 })
    expect(limited[0].matches).toHaveLength(3)
  })
})

describe('command-search：高亮区间', () => {
  it('命中区间映射回原串下标并合并重叠', () => {
    expect(matchRanges('Network capture', ['net'.toLowerCase()])).toEqual([[0, 3]])
    expect(matchRanges('Network capture', ['network', 'cap'])).toEqual([
      [0, 7],
      [8, 11]
    ])
    // 相邻与重叠合并
    expect(matchRanges('abab', ['ab'])).toEqual([[0, 4]])
  })

  it('全角名称中的命中区间仍按原串下标', () => {
    const ranges = matchRanges('Ｎｅｔｗｏｒｋ抓包', ['net'])
    expect(ranges).toEqual([[0, 3]])
    expect('Ｎｅｔｗｏｒｋ抓包'.slice(ranges[0][0], ranges[0][1])).toBe('Ｎｅｔ')
  })

  it('中文按原文命中', () => {
    expect(matchRanges('清空网络记录', ['网络'])).toEqual([[2, 4]])
  })

  it('空词与无命中返回空数组', () => {
    expect(matchRanges('abc', [])).toEqual([])
    expect(matchRanges('abc', ['zzz'])).toEqual([])
  })
})

describe('command-search：空输入条目', () => {
  it('pickRecent 按使用序号倒序并限量', () => {
    const items = [
      item({ key: 'panel:a', kind: 'panel', name: 'A', recent: 2 }),
      item({ key: 'panel:b', kind: 'panel', name: 'B', recent: 9 }),
      item({ key: 'panel:c', kind: 'panel', name: 'C' }),
      item({ key: 'action:d', kind: 'action', name: 'D', recent: 5 }),
      item({ key: 'config:e', kind: 'config', name: 'E', recent: 7 }),
      item({ key: 'panel:f', kind: 'panel', name: 'F', recent: 1 }),
      item({ key: 'panel:g', kind: 'panel', name: 'G', recent: 3 })
    ]
    const recent = pickRecent(items, 5)
    expect(recent.map((m) => m.item.key)).toEqual(['panel:b', 'config:e', 'action:d', 'panel:g', 'panel:a'])
    // 无高亮、无说明证据的空匹配
    expect(recent[0].nameRanges).toEqual([])
    expect(recent[0].descriptionHit).toBe(false)
  })

  it('pickRecent 默认最多 5 条，无记录时为空', () => {
    expect(pickRecent([item({ key: 'panel:a', kind: 'panel', name: 'A' })])).toEqual([])
  })

  it('listPanels 只含面板且不受条数限制', () => {
    const items = [
      ...Array.from({ length: 12 }, (_, i) => item({ key: `panel:p${i}`, kind: 'panel' as const, name: `P${i}` })),
      item({ key: 'action:a', kind: 'action', name: 'A' })
    ]
    const panels = listPanels(items)
    expect(panels).toHaveLength(12)
    expect(panels.every((m) => m.item.kind === 'panel')).toBe(true)
  })
})
