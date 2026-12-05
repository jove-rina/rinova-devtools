/**
 * D1 命令面板的纯搜索模块（里程碑 4 需求 3）：不依赖 DOM，可完整单测。
 *
 * 口径（PRD §4.3.4、第 7 节 #41）：
 * - 不区分大小写，忽略首尾空格；多个以空格分隔的词需全部命中（顺序不限）。
 * - 全角与半角字母数字视为相同（全角空格也算空白）。
 * - 排序：名称完全相同 > 名称开头命中 > 名称中间命中 > 说明命中；同档内最近使用过的靠前。
 * - 组顺序固定 panel → action → config；普通结果每组最多 perGroup 条。
 */

export type CommandKind = 'panel' | 'action' | 'config'

export interface CommandSearchItem {
  /** 全局唯一键：`${kind}:${id}` */
  key: string
  kind: CommandKind
  /** 当前语言下的显示名 */
  name: string
  /** 说明文字：参与匹配但层级最低，且只在命中说明时作为命中证据展示 */
  description?: string
  /** 只参与匹配、永不展示的别名（内置条目的 zh-CN / en-US 双语名称） */
  variants?: string[]
  /** 最近使用序号：越大越近；0 / 缺省表示从未使用 */
  recent?: number
}

export interface CommandMatch {
  item: CommandSearchItem
  /** 0 完全相同 · 1 开头命中 · 2 中间命中 · 3 说明命中 */
  tier: number
  /** 显示名中的命中区间（原串下标，已合并），用于高亮 */
  nameRanges: Array<[number, number]>
  /** 说明文字中的命中区间（原串下标，已合并） */
  descriptionRanges: Array<[number, number]>
  /** 是否有词只在说明中命中（说明此时是命中证据，应展示） */
  descriptionHit: boolean
}

export interface CommandSearchGroup {
  kind: CommandKind
  matches: CommandMatch[]
}

const FULLWIDTH_SHIFT = 0xfee0

/** 全角字母（Ａ-Ｚａ-ｚ）、数字（０-９）与全角空格转半角，逐字符等长替换 */
export function foldFullwidth(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ０-９　]/g, (ch) =>
    ch === '　' ? ' ' : String.fromCharCode(ch.charCodeAt(0) - FULLWIDTH_SHIFT)
  )
}

/**
 * 等长折叠：转小写 + 全角转半角，不做空白合并，保证下标可映射回原串。
 * 注意：个别字符（如 U+0130）toLowerCase 后长度会变，调用方对长度不一致的情况降级处理。
 */
function foldKeepLength(text: string): string {
  return foldFullwidth(text).toLowerCase()
}

/** 匹配用规范化：等长折叠后合并连续空白为单个空格并去首尾空白 */
export function normalizeCommandText(text: string): string {
  return foldKeepLength(text).replace(/\s+/g, ' ').trim()
}

/** 单词在名称（含别名）中的最佳命中层级：0 完全相同 · 1 开头 · 2 中间 · Infinity 未命中 */
function wordNameTier(word: string, nameNorms: string[]): number {
  let best = Infinity
  for (const norm of nameNorms) {
    if (!norm) continue
    if (norm === word) best = Math.min(best, 0)
    else if (norm.startsWith(word)) best = Math.min(best, 1)
    else if (norm.includes(word)) best = Math.min(best, 2)
    if (best === 0) break
  }
  return best
}

/**
 * 在原始文本中找各词的命中区间（原串下标）。
 * 用等长折叠串做 indexOf，下标与原串一一对应；个别字符折叠后变长时长度不一致，整段放弃高亮（装饰性降级）。
 */
export function matchRanges(text: string, words: string[]): Array<[number, number]> {
  if (!text || !words.length) return []
  const folded = foldKeepLength(text)
  if (folded.length !== text.length) return []
  const ranges: Array<[number, number]> = []
  for (const word of words) {
    if (!word) continue
    let from = 0
    for (;;) {
      const at = folded.indexOf(word, from)
      if (at === -1) break
      ranges.push([at, at + word.length])
      from = at + Math.max(1, word.length)
    }
  }
  if (!ranges.length) return []
  // 合并重叠与相邻区间
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged: Array<[number, number]> = []
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

function matchItem(item: CommandSearchItem, query: string, words: string[]): CommandMatch | null {
  const nameNorms = [item.name, ...(item.variants ?? [])].map((text) => normalizeCommandText(text))
  const descNorm = normalizeCommandText(item.description ?? '')
  let tier = 0
  let descriptionHit = false
  for (const word of words) {
    const nameTier = wordNameTier(word, nameNorms)
    if (nameTier !== Infinity) {
      tier = Math.max(tier, nameTier)
      continue
    }
    if (descNorm && descNorm.includes(word)) {
      tier = Math.max(tier, 3)
      descriptionHit = true
      continue
    }
    return null
  }
  // 整串修正：多词按序命中时整串往往就是名称的完全相同 / 开头 / 中间片段
  if (nameNorms.some((norm) => norm && norm === query)) tier = 0
  else if (tier > 1 && nameNorms.some((norm) => norm.startsWith(query))) tier = 1
  else if (tier > 2 && nameNorms.some((norm) => norm.includes(query))) tier = 2
  return {
    item,
    tier,
    nameRanges: matchRanges(item.name, words),
    descriptionRanges: descriptionHit ? matchRanges(item.description ?? '', words) : [],
    descriptionHit
  }
}

const KIND_RANK: Record<CommandKind, number> = { panel: 0, action: 1, config: 2 }

/**
 * 非空查询搜索。返回按 panel → action → config 排好的组，空组不出现；
 * 组内按 tier → 最近使用 → 录入顺序，最多 perGroup 条（超出按排序截尾，不分页）。
 */
export function searchCommandItems(
  items: CommandSearchItem[],
  rawQuery: string,
  options: { perGroup?: number } = {}
): CommandSearchGroup[] {
  const query = normalizeCommandText(rawQuery)
  if (!query) return []
  const words = query.split(' ')
  const perGroup = Math.max(1, options.perGroup ?? 10)
  const scored: Array<{ match: CommandMatch; index: number }> = []
  items.forEach((item, index) => {
    const match = matchItem(item, query, words)
    if (match) scored.push({ match, index })
  })
  scored.sort((a, b) =>
    KIND_RANK[a.match.item.kind] - KIND_RANK[b.match.item.kind] ||
    a.match.tier - b.match.tier ||
    (b.match.item.recent ?? 0) - (a.match.item.recent ?? 0) ||
    a.index - b.index
  )
  const groups: CommandSearchGroup[] = []
  for (const { match } of scored) {
    let group = groups[groups.length - 1]
    if (!group || group.kind !== match.item.kind) {
      group = { kind: match.item.kind, matches: [] }
      groups.push(group)
    }
    if (group.matches.length < perGroup) group.matches.push(match)
  }
  return groups
}

function plainMatch(item: CommandSearchItem): CommandMatch {
  return { item, tier: 0, nameRanges: [], descriptionRanges: [], descriptionHit: false }
}

/** 空输入有记录时的「最近使用」：按使用序号倒序，最多 limit 条（设计规范 §4.4：≤ 5） */
export function pickRecent(items: CommandSearchItem[], limit = 5): CommandMatch[] {
  return items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => (item.recent ?? 0) > 0)
    .sort((a, b) => (b.item.recent ?? 0) - (a.item.recent ?? 0) || a.index - b.index)
    .slice(0, Math.max(1, limit))
    .map(({ item }) => plainMatch(item))
}

/** 空输入无记录时列出全部面板（面板数量本身有限，不受每组条数限制） */
export function listPanels(items: CommandSearchItem[]): CommandMatch[] {
  return items.filter((item) => item.kind === 'panel').map((item) => plainMatch(item))
}
