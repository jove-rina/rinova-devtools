import type { NetworkEntry, ReplayOverrides } from '../types'
import type { Runtime } from '../core/runtime'
import { toCurl } from '../utils/curl'
import { displayPath, formatBytes, formatDateTime, formatDuration, formatTimestamp, fullUrl, isProbablyJSON, prettyJSON, queryEntries } from '../utils/format'
import { button, clear, empty, flashCopied, h, icon } from '../ui/dom'
import { mount } from '../ui/component'
import { Button, Switch } from '../ui/form-controls'
import { bindFilterOverflow, ToolbarSearch } from '../ui/toolbar-search'
import { CodeEditor } from '../ui/code-editor'
import { Toolbar } from '../ui/layout'
import { SegmentedTabs, type SegmentedTabItem } from '../ui/tabs'
import { PANEL_SIZE_SPECS } from '../ui/shell'
import { defineTable, renderDurationBar, tableNav, type TableColumn, type TableProps } from '../ui/table'
import { createCellTooltip, createMasterDetail } from './master-detail'
import { mountReplayEditor } from './replay-edit'
import { persistTableState } from './table-state'
import { bindText, tr } from '../i18n/active'

type Filter = 'all' | 'fetchxhr' | 'error' | 'img' | 'socket'

/** 网络列表的一行（按条目内容签名缓存，内容不变时复用同一对象，表格据此复用 DOM 行） */
interface NetRow {
  id: string
  method: string
  status: number
  url: string
  duration: number
  maxDuration: number
  size: number
  kind: string
  startAt: number
  entry: NetworkEntry
}

function statusText(entry: NetworkEntry): string {
  if (entry.pending) return '…'
  if (entry.error) return 'ERR'
  return String(entry.status || '—')
}

function statusTone(entry: NetworkEntry): 'ok' | 'error' | 'neutral' {
  if (entry.pending) return 'neutral'
  if (entry.error || !entry.ok) return 'error'
  return 'ok'
}

const isFailed = (entry: NetworkEntry) => !entry.pending && (!entry.ok || Boolean(entry.error))
const isWarnStatus = (entry: NetworkEntry) => !entry.pending && !entry.error && entry.status >= 400 && entry.status < 500

/** URL 路径解析结果缓存：虚拟滚动反复建行时不必每次 new URL（有上限，超出即清空） */
const pathCache = new Map<string, string>()
const PATH_CACHE_LIMIT = 2000

/** 列表「路径」列与详情顶栏统一口径：只显 pathname + query（交互设计 2.1） */
function pathOf(url: string): string {
  let path = pathCache.get(url)
  if (path === undefined) {
    path = displayPath(url)
    if (pathCache.size >= PATH_CACHE_LIMIT) pathCache.clear()
    pathCache.set(url, path)
  }
  return path
}

/** 只显路径；列宽不足截断时悬停 Tooltip 仍给完整 URL */
function pathLabel(url: string): HTMLElement {
  return h('span', { class: 'rdt-net-url', text: pathOf(url), dataset: { tip: fullUrl(url) } })
}

type DetailTab = 'overview' | 'headers' | 'payload' | 'response' | 'replay'

function statusPillText(entry: NetworkEntry): string {
  if (entry.pending) return tr('network.pending')
  if (entry.error) return entry.status ? `${entry.status} ${entry.statusText}`.trim() : entry.error
  return `${entry.status} ${entry.statusText}`.trim()
}

const NetTable = defineTable<NetRow>()

const statusRank = (row: NetRow) => (row.entry.pending ? 1e6 : row.entry.error ? 1e6 - 1 : row.status)

/** 交互设计 6.4「网络列表」 */
const COLUMNS: TableColumn<NetRow>[] = [
  { key: 'url', get title() { return tr('network.path') }, fill: true, minWidth: 114, render: (_value, row) => pathLabel(row.url) },
  {
    key: 'method', get title() { return tr('common.method') }, width: '78px',
    render: (_value, row) => h('span', { class: 'rdt-net-method', text: row.method, dataset: { method: row.method } })
  },
  {
    key: 'status', get title() { return tr('common.status') }, width: '64px', sortable: true,
    compare: (a, b) => statusRank(a) - statusRank(b),
    render: (_value, row) => h('span', {
      class: 'rdt-net-status',
      text: statusText(row.entry),
      dataset: { error: String(isFailed(row.entry)), pending: String(row.entry.pending) }
    })
  },
  {
    key: 'duration', get title() { return tr('common.duration') }, width: '126px', align: 'right', sortable: true,
    compare: (a, b) => (a.entry.pending ? Infinity : a.duration) - (b.entry.pending ? Infinity : b.duration),
    render: (_value, row) => row.entry.pending
      ? h('span', { class: 'rdt-net-num', text: '…' })
      : renderDurationBar(row.duration, row.maxDuration, formatDuration(row.duration))
  },
  {
    key: 'size', get title() { return tr('common.size') }, width: '76px', align: 'right', sortable: true,
    render: (_value, row) => h('span', { class: 'rdt-net-num', text: row.size ? formatBytes(row.size) : '—' })
  },
  { key: 'kind', get title() { return tr('common.type') }, width: '72px', render: (_value, row) => h('span', { class: 'rdt-net-num', text: row.kind }) },
  {
    key: 'startAt', get title() { return tr('network.startTime') }, width: '120px', align: 'right', sortable: true,
    render: (_value, row) => h('span', { class: 'rdt-net-num', text: formatDateTime(row.startAt) })
  }
]

export function networkPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'network',
    get title() {
      return rt.t('network.title')
    },
    icon: 'activity',
    order: 40,
    padding: false,
    badge: () => {
      const failed = rt.network.entries().filter(isFailed).length
      return failed || null
    },
    render(container, ctx) {
      let filter: Filter = 'all'
      let query = ''
      /** 详情里正在看的请求 */
      let selectedId: string | null = null
      /** 关闭详情后仍高亮的「刚看过的行」 */
      let lastViewedId: string | null = null
      /** 处于重放页签的条目 id；编辑期间不被实时采集刷新打断 */
      let editingId: string | null = null
      let activeTab: DetailTab = 'overview'
      let resHeadersOpen = true
      let reqHeadersOpen = true
      let detailSignature = ''
      /** 详情内挂载的组件（分段页签、代码编辑器、重放表单、按钮等），重建详情前统一销毁 */
      const detailHandles: Array<{ dispose(): void }> = []
      const disposeDetail = () => {
        for (const handle of detailHandles.splice(0)) handle.dispose()
      }
      const rowCache = new Map<string, { row: NetRow; pending: boolean; error: string | undefined; ok: boolean }>()

      const searchView = mount(ToolbarSearch, {
        placeholder: tr('network.filterPlaceholder'),
        ariaLabel: tr('network.filterLabel'),
        onInput: (value) => {
          query = value.trim().toLowerCase()
          renderList()
        }
      })

      const filterbar = h('div', { class: 'rdt-filterbar' })
      const filterOverflow = bindFilterOverflow(filterbar)
      const freshIds = new Set<string>()
      const seenIds = new Set<string>()
      let listPrimed = false
      const freshTimers = new Set<ReturnType<typeof setTimeout>>()
      const netRowClass = (row: NetRow) => {
        const names: string[] = []
        if (isWarnStatus(row.entry)) names.push('is-warn')
        else if (isFailed(row.entry)) names.push('is-failed')
        if (freshIds.has(row.id)) names.push('is-fresh')
        return names.length ? names.join(' ') : undefined
      }

      const captureSwitch = mount(Switch, {
        ariaLabel: tr('network.captureLabel'),
        defaultValue: ctx.network.capturing(),
        onChange: (next) => {
          ctx.network.setCapturing(next)
          renderList()
        }
      })
      captureSwitch.el.title = tr('network.toggleCapture')

      const clearButton = mount(Button, {
        label: '',
        icon: 'trash',
        tone: 'ghost',
        title: tr('network.clear'),
        ariaLabel: tr('network.clear'),
        confirm: tr('common.clickAgainToClear'),
        onClick: () => {
          ctx.network.clear()
          rowCache.clear()
          lastViewedId = null
          renderAll()
        }
      })

      const toolbar = mount(Toolbar, {
        content: [searchView.el, filterbar],
        actions: [
          h('label', { class: 'rdt-selectall' }, [bindText(h('span'), 'network.capture'), captureSwitch.el]),
          clearButton.el
        ]
      })
      toolbar.el.classList.add('rdt-toolbar')

      const rowHeight = () => PANEL_SIZE_SPECS[rt.ui.getSize()].rowHeight
      const persisted = persistTableState(ctx.storage)
      const tableProps = (rows: NetRow[]): TableProps<NetRow> => ({
        ariaLabel: tr('network.list'),
        columns: COLUMNS,
        rows,
        rowKey: 'id',
        dense: true,
        columnSettingsButton: false,
        ...persisted,
        virtual: { rowHeight: rowHeight(), overscan: 6 },
        defaultHiddenKeys: persisted.defaultHiddenKeys ?? ['size', 'kind'],
        // 当前行底色只表示详情正在展示该行；详情关闭后不再保留第二处高亮
        activeRowKey: selectedId,
        rowClass: netRowClass,
        // 读屏逐行移动时先听到关键信息：方法 + 状态 + 路径；完整 URL 仍在路径列 Tooltip
        rowAriaLabel: (row) => `${row.method} ${statusText(row.entry)} ${pathOf(row.url)}`,
        onRowClick: (key) => openDetail(String(key)),
        onRowFocus: (key) => {
          // 分栏详情打开时键盘移动只换详情内容，不抢列表行焦点
          if (master.isOpen()) openDetail(String(key), { focusDetail: false })
        }
      })
      const table = mount(NetTable, tableProps([]))
      table.el.classList.add('rdt-netlist')
      const scroller = () => table.el.querySelector<HTMLElement>('.rdt-table__scroller')
      const listEl = h('div', { class: 'rdt-net__list' }, table.el)
      let emptyEl: HTMLElement | null = null

      const master = createMasterDetail({
        rt,
        plugin: 'network',
        list: listEl,
        scroller,
        detailLabel: tr('network.detail'),
        showBack: false,
        onClosed: (focus) => {
          if (selectedId) lastViewedId = selectedId
          selectedId = null
          editingId = null
          detailSignature = ''
          disposeDetail()
          master.content.classList.remove('rdt-net-detail')
          clear(master.content)
          clear(master.title)
          renderList()
          if (focus) focusRow(lastViewedId)
        },
        // Escape 分层：重放页签中未被输入控件消费的 Escape 先回到概览，再按才关详情
        onEscape: () => {
          if (!editingId) return false
          exitEdit()
          return true
        },
        // 「返回」分层：改包重放页签中点返回回到概览，不是列表
        onBack: () => {
          if (!editingId) return false
          exitEdit()
          return true
        }
      })
      master.el.classList.add('rdt-net__body')
      master.content.classList.add('rdt-detail')

      const netRoot = h('div', { class: 'rdt-net' }, [toolbar.el, master.el])
      container.append(netRoot)
      const nav = () => tableNav.get(table.el)
      master.bindEscape(netRoot)
      // 没有任何行可聚焦时（全空）焦点落在列表区域
      listEl.tabIndex = -1
      const tips = createCellTooltip(netRoot)

      const focusRow = (id: string | null) => {
        const control = nav()
        if (id && control?.focusKey(id)) return
        // 原行被过滤或删除时，Table 的 roving key 已移到相邻行
        if (control?.focusKey(null)) return
        listEl.focus({ preventScroll: true })
      }

      const matches = (entry: NetworkEntry): boolean => {
        if (filter === 'error' && !isFailed(entry)) return false
        if (filter === 'fetchxhr' && entry.kind !== 'fetch' && entry.kind !== 'xhr') return false
        if (filter === 'img' && entry.kind !== 'img') return false
        if (filter === 'socket' && entry.kind !== 'socket') return false
        if (!query) return true
        return (
          entry.url.toLowerCase().includes(query) ||
          entry.method.toLowerCase().includes(query) ||
          statusText(entry).toLowerCase().includes(query)
        )
      }

      const renderFilterbar = (entries: NetworkEntry[]) => {
        const items: Array<{ id: Filter; label: string; count: number }> = [
          { id: 'all', label: tr('common.all'), count: entries.length },
          { id: 'fetchxhr', label: 'Fetch/XHR', count: entries.filter((entry) => entry.kind === 'fetch' || entry.kind === 'xhr').length },
          { id: 'error', label: tr('network.failed'), count: entries.filter(isFailed).length },
          { id: 'img', label: 'IMG', count: entries.filter((entry) => entry.kind === 'img').length },
          { id: 'socket', label: 'Socket', count: entries.filter((entry) => entry.kind === 'socket').length }
        ]
        clear(filterbar)
        for (const item of items) {
          filterbar.appendChild(h('button', {
            class: `rdt-chip${filter === item.id ? ' is-active' : ''}`,
            type: 'button',
            'aria-pressed': String(filter === item.id),
            onClick: () => {
              filter = item.id
              renderList()
            }
          }, [h('span', { text: item.label }), h('span', { class: 'rdt-count', text: String(item.count) })]))
        }
        filterOverflow.sync()
      }

      const viewRow = (entry: NetworkEntry, maxDuration: number): NetRow => {
        const cached = rowCache.get(entry.id)
        // 逐字段比较，避免每次刷新为千条记录拼接签名字符串
        if (
          cached && cached.row.entry === entry && cached.pending === entry.pending && cached.row.status === entry.status &&
          cached.error === entry.error && cached.row.duration === entry.duration && cached.row.maxDuration === maxDuration &&
          cached.row.size === (entry.responseSize ?? 0) && cached.ok === entry.ok
        ) return cached.row
        const row: NetRow = {
          id: entry.id,
          method: entry.method,
          status: entry.status,
          url: entry.url,
          duration: entry.duration,
          maxDuration,
          size: entry.responseSize ?? 0,
          kind: entry.kind,
          startAt: entry.startAt,
          entry
        }
        rowCache.set(entry.id, { row, pending: entry.pending, error: entry.error, ok: entry.ok })
        return row
      }

      const setEmpty = (node: HTMLElement | null) => {
        emptyEl?.remove()
        emptyEl = node
        table.el.hidden = Boolean(node)
        if (node) {
          // 清空或过滤为空后再出现数据时从顶部开始（与旧列表一致）
          const sc = scroller()
          if (sc && sc.scrollTop) sc.scrollTop = 0
          listEl.append(node)
        }
      }

      const renderList = () => {
        const entries = rt.network.entries()
        if (!listPrimed) {
          for (const entry of entries) seenIds.add(entry.id)
          listPrimed = true
        } else {
          for (const entry of entries) {
            if (seenIds.has(entry.id)) continue
            seenIds.add(entry.id)
            freshIds.add(entry.id)
            const timer = setTimeout(() => {
              freshTimers.delete(timer)
              freshIds.delete(entry.id)
              table.el.querySelector(`[data-row-key="${CSS.escape(entry.id)}"]`)?.classList.remove('is-fresh')
            }, 240)
            freshTimers.add(timer)
          }
        }
        const alive = new Set(entries.map((entry) => entry.id))
        for (const id of rowCache.keys()) if (!alive.has(id)) rowCache.delete(id)
        if (lastViewedId && !alive.has(lastViewedId)) lastViewedId = null
        // 捕获顺序：新请求在下
        const filtered: NetworkEntry[] = []
        let maxDuration = 1
        for (let index = entries.length - 1; index >= 0; index--) {
          const entry = entries[index]
          if (!matches(entry)) continue
          filtered.push(entry)
          if (!entry.pending && Number.isFinite(entry.duration) && entry.duration > maxDuration) {
            maxDuration = entry.duration
          }
        }
        const rows = filtered.map((entry) => viewRow(entry, maxDuration))
        renderFilterbar(entries)
        table.setProps(tableProps(rows))
        if (!entries.length) setEmpty(empty(tr('network.empty'), 'activity'))
        else if (!rows.length) setEmpty(empty(tr('network.noMatch'), 'search'))
        else setEmpty(null)
      }

      /** 复制文本并在触发按钮上闪现反馈 */
      const performCopy = (btn: HTMLButtonElement, text: string) => {
        flashCopied(btn)
        void ctx.copy(text)
      }

      /** 构造 3 列悬停复制 KV 行（Label | Mono Value | Copy Button） */
      const buildKvRow = (label: string, valueNode: string | HTMLElement, copyValue: string): HTMLElement => {
        const copyBtn = h('button', {
          type: 'button',
          class: 'rdt-net-kv__copy',
          text: tr('common.copy'),
          'aria-label': `${tr('common.copy')} ${label}`
        }) as HTMLButtonElement
        copyBtn.addEventListener('click', () => performCopy(copyBtn, copyValue))
        return h('div', { class: 'rdt-net-kv__row' }, [
          h('div', { class: 'rdt-net-kv__key', text: label }),
          typeof valueNode === 'string'
            ? h('div', { class: 'rdt-net-kv__value', text: valueNode })
            : h('div', { class: 'rdt-net-kv__value' }, [valueNode]),
          copyBtn
        ])
      }

      /** 直接使用 CodeEditor 组件渲染请求体 / 响应体 */
      const buildCodeEditor = (title: string, text: string): HTMLElement => {
        const json = isProbablyJSON(text)
        const view = mount(CodeEditor, {
          code: json ? prettyJSON(text) : text,
          language: json ? 'json' : 'text',
          ariaLabel: title
        })
        view.el.classList.add('rdt-net-code-editor')
        detailHandles.push(view)
        return view.el
      }

      /** IMG 详情「预览」区块：直接引用 URL 渲染，失败给文字说明不出现破图 */
      const imgPreview = (entry: NetworkEntry) => {
        const openOriginal = () => window.open(entry.url, '_blank', 'noopener')
        const openBtn = button('', {
          icon: 'external-link',
          tone: 'ghost',
          title: tr('network.openImage'),
          ariaLabel: tr('network.openImage'),
          onClick: openOriginal
        })
        const box = h('div', { class: 'rdt-img-preview' })
        const fail = () => {
          box.replaceChildren(
            h('div', { class: 'rdt-img-preview__fallback' }, [
              icon('eye-off', 'sm'),
              h('span', { text: tr('network.imageFailed') })
            ])
          )
        }
        const img = h('img', { class: 'rdt-img-preview__img', alt: '', role: 'button', 'aria-label': tr('network.openImage') })
        img.addEventListener('load', () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            box.append(h('div', {
              class: 'rdt-img-preview__size',
              text: `${img.naturalWidth} × ${img.naturalHeight} px`
            }))
          } else {
            fail()
          }
        })
        img.addEventListener('error', fail)
        img.addEventListener('click', openOriginal)
        img.src = entry.url
        box.append(img)
        return h('div', { class: 'rdt-net-card rdt-net-card--padded' }, [
          h('div', { class: 'rdt-detail__title' }, [h('span', { text: tr('network.preview') }), openBtn]),
          box
        ])
      }

      /** 退出重放页签：回到当前条目的概览页签（不回列表） */
      const exitEdit = () => {
        editingId = null
        activeTab = 'overview'
        detailSignature = ''
        renderDetail()
      }

      const openDetail = (entryId: string, options: { focusDetail?: boolean } = {}) => {
        const changed = selectedId !== entryId
        if (changed) {
          editingId = null
          activeTab = 'overview'
        }
        selectedId = entryId
        lastViewedId = entryId
        table.patchProps({ activeRowKey: entryId })
        renderDetail()
        // 列表首次并入 Splitter 时 DOM 移动会让行焦点丢失；分栏下按当前行恢复，窄屏则交给顶栏控件
        if (master.isOpen() && master.isSplit()) nav()?.focusKey(entryId)
        else if ((options.focusDetail ?? true) && master.isOpen()) master.focusBack()
      }

      const switchTab = (next: DetailTab) => {
        if (activeTab === next) return
        if (activeTab === 'replay') editingId = null
        activeTab = next
        detailSignature = ''
        renderDetail()
      }

      const renderOverviewTab = (entry: NetworkEntry): HTMLElement[] => {
        const full = fullUrl(entry.url)
        const statusPill = h('span', { class: `rdt-net-status-pill is-${statusTone(entry)}` }, [
          h('span', { class: 'rdt-net-status-pill__dot' }),
          h('span', { text: statusPillText(entry) })
        ])
        const durationText = entry.pending ? tr('network.pending') : formatDuration(entry.duration)
        const sizeText = entry.responseSize ? formatBytes(entry.responseSize) : '—'
        const timeText = formatTimestamp(entry.startAt)

        const generalCard = h('div', { class: 'rdt-net-card' }, [
          h('div', { class: 'rdt-net-kv' }, [
            buildKvRow(tr('network.requestUrl'), full, full),
            buildKvRow(tr('common.status'), statusPill, statusPillText(entry)),
            buildKvRow(tr('common.duration'), durationText, durationText),
            buildKvRow(tr('network.transferSize'), sizeText, sizeText),
            buildKvRow(tr('network.timestamp'), timeText, timeText)
          ])
        ])

        const blocks: HTMLElement[] = [generalCard]
        if (entry.error) {
          blocks.push(
            h('div', { class: 'rdt-net-card rdt-net-card--padded' }, [
              h('div', { class: 'rdt-detail__title', text: tr('common.error') }),
              h('pre', { class: 'rdt-net-error__pre', text: entry.error })
            ])
          )
        }
        if (entry.kind === 'img') blocks.push(imgPreview(entry))

        return blocks
      }

      const renderHeadersTab = (entry: NetworkEntry): HTMLElement[] => {
        const buildHeaderCard = (
          title: string,
          headersObj: Record<string, string>,
          hint: string,
          tip: string,
          isOpen: boolean,
          onToggle: (next: boolean) => void
        ) => {
          const pairs = Object.entries(headersObj)
          const copyAllText = pairs.map(([k, v]) => `${k}: ${v}`).join('\n')
          const card = h('div', { class: 'rdt-net-card rdt-net-group-card' })
          let currentOpen = isOpen

          const copyBtn = mount(Button, {
            label: '',
            icon: 'copy',
            tone: 'ghost',
            size: 'sm',
            disabled: pairs.length === 0,
            title: tr('network.copyHeaders', { group: title }),
            ariaLabel: tr('network.copyHeaders', { group: title }),
            onClick: () => performCopy(copyBtn.el, copyAllText)
          })
          detailHandles.push(copyBtn)

          const renderCard = () => {
            const chevron = icon(currentOpen ? 'chevron-down' : 'chevron-right', 'sm')
            const toggleBtn = h('button', {
              type: 'button',
              class: 'rdt-net-group__toggle',
              'aria-expanded': String(currentOpen)
            }, [
              chevron,
              h('span', { text: `${title} (${pairs.length})` })
            ]) as HTMLButtonElement
            toggleBtn.addEventListener('click', () => {
              currentOpen = !currentOpen
              onToggle(currentOpen)
              renderCard()
            })

            const bar = h('div', { class: currentOpen ? 'rdt-net-group__bar' : 'rdt-net-group__bar is-collapsed' }, [
              toggleBtn,
              h('div', { class: 'rdt-net-group__aside' }, [
                h('span', { class: 'rdt-detail__hint', text: hint, dataset: { tip } }),
                copyBtn.el
              ])
            ])

            if (!currentOpen) {
              card.replaceChildren(bar)
              return
            }
            const formatHeaderDisplay = (name: string, val: string): string => {
              if (name.toLowerCase() !== 'content-length') return val
              const bytes = Number(val.trim())
              if (!Number.isFinite(bytes) || bytes <= 0) return val
              return `${val} (${formatBytes(bytes)})`
            }
            const body = pairs.length
              ? h('div', { class: 'rdt-net-kv' }, pairs.map(([k, v]) => buildKvRow(k, formatHeaderDisplay(k, v), v)))
              : h('div', { class: 'rdt-net-card--empty', text: tr('common.none') })
            card.replaceChildren(bar, body)
          }

          renderCard()
          return card
        }

        return [
          buildHeaderCard(
            tr('network.responseHeaders'),
            entry.responseHeaders,
            tr('network.corsOnly'),
            tr('network.setCookieNote'),
            resHeadersOpen,
            (next) => { resHeadersOpen = next }
          ),
          buildHeaderCard(
            tr('common.requestHeaders'),
            entry.requestHeaders,
            tr('network.pageVisibleOnly'),
            tr('network.curlNote'),
            reqHeadersOpen,
            (next) => { reqHeadersOpen = next }
          )
        ]
      }

      const renderPayloadTab = (entry: NetworkEntry): HTMLElement[] => {
        const blocks: HTMLElement[] = []
        const queryRows = queryEntries(entry.url) ?? []
        if (queryRows.length) {
          const copyQueryText = queryRows.map(([k, v]) => `${k}=${v}`).join('\n')
          const copyQueryBtn = mount(Button, {
            label: '',
            icon: 'copy',
            tone: 'ghost',
            size: 'sm',
            title: tr('network.copyHeaders', { group: tr('common.params') }),
            ariaLabel: tr('network.copyHeaders', { group: tr('common.params') }),
            onClick: () => performCopy(copyQueryBtn.el, copyQueryText)
          })
          detailHandles.push(copyQueryBtn)
          blocks.push(
            h('div', { class: 'rdt-net-card rdt-net-group-card' }, [
              h('div', { class: 'rdt-net-group__bar' }, [
                h('span', { class: 'rdt-net-group__label', text: `${tr('common.params')} (${queryRows.length})` }),
                h('div', { class: 'rdt-net-group__aside' }, [copyQueryBtn.el])
              ]),
              h('div', { class: 'rdt-net-kv' }, queryRows.map(([k, v]) => buildKvRow(k, v, v)))
            ])
          )
        }
        if (entry.requestBody) {
          blocks.push(buildCodeEditor(tr('common.requestBody'), entry.requestBody))
        }
        if (!blocks.length) {
          blocks.push(h('div', { class: 'rdt-net-card rdt-net-card--empty', text: tr('common.none') }))
        }
        return blocks
      }

      const renderResponseTab = (entry: NetworkEntry): HTMLElement[] => {
        const blocks: HTMLElement[] = []
        if (entry.kind === 'img') blocks.push(imgPreview(entry))
        if (entry.pending) {
          blocks.push(
            h('div', { class: 'rdt-net-card rdt-net-card--empty' }, [
              h('span', { class: 'rdt-spinner' }),
              h('span', { text: ` ${tr('network.inProgress')}` })
            ])
          )
        } else if (entry.responseBody) {
          blocks.push(buildCodeEditor(tr('network.responseBody'), entry.responseBody))
        } else if (entry.kind !== 'img') {
          blocks.push(h('div', { class: 'rdt-net-card rdt-net-card--empty', text: entry.error || tr('common.none') }))
        }
        return blocks
      }

      const renderReplayTab = (entry: NetworkEntry): HTMLElement[] => {
        editingId = entry.id
        const editor = mountReplayEditor({
          entry,
          send: (overrides: ReplayOverrides) => rt.network.replay(entry.id, overrides),
          copy: (text) => ctx.copy(text),
          toast: (text, tone) => ctx.toast(text, tone),
          inlineSend: true,
          onSent: (replayed) => {
            editingId = null
            activeTab = 'overview'
            selectedId = replayed.id
            lastViewedId = replayed.id
            detailSignature = ''
            renderAll()
            ctx.toast(tr('network.replayed'), 'success')
          }
        })
        detailHandles.push(editor)
        return [h('div', { class: 'rdt-net-card' }, [editor.el])]
      }

      const renderDetail = () => {
        const entry = selectedId ? rt.network.entries().find((item) => item.id === selectedId) : undefined
        if (!entry) {
          // 被清空或环形缓冲淘汰：回到列表占满
          if (selectedId) {
            selectedId = null
            editingId = null
            detailSignature = ''
            master.close(false)
          }
          return
        }
        if (!master.isOpen()) master.open()
        if (editingId === entry.id && activeTab === 'replay') return
        const replayable = entry.kind === 'fetch' || entry.kind === 'xhr'
        if (!replayable && activeTab === 'replay') activeTab = 'overview'

        const signature = [
          rt.ui.getLocale(),
          entry.id,
          activeTab,
          String(entry.pending),
          entry.status,
          entry.statusText,
          entry.error ?? '',
          String(entry.duration),
          String(entry.requestBody?.length ?? -1),
          String(entry.responseBody?.length ?? -1),
          String(entry.responseSize),
          JSON.stringify(entry.requestHeaders),
          JSON.stringify(entry.responseHeaders)
        ].join('|')
        if (signature === detailSignature) return
        detailSignature = signature
        disposeDetail()

        const detailEl = master.content
        detailEl.classList.add('rdt-net-detail')
        clear(detailEl)

        const curlBtn = mount(Button, {
          label: tr('network.copyCurl'),
          icon: 'copy',
          tone: 'default',
          size: 'sm',
          title: tr('network.copyCurlTitle'),
          onClick: () => performCopy(curlBtn.el, toCurl(entry))
        })
        detailHandles.push(curlBtn)

        const closeBtn = mount(Button, {
          label: '',
          icon: 'x',
          tone: 'ghost',
          size: 'sm',
          title: tr('network.closeDetail'),
          ariaLabel: tr('network.closeDetail'),
          onClick: () => master.close(true)
        })
        closeBtn.el.dataset.detailClose = 'true'
        detailHandles.push(closeBtn)

        // 顶栏左侧 Method + 截断 Path（悬停给出完整 URL），右侧复制 cURL 与关闭按钮
        master.title.replaceChildren(
          h('span', { class: 'rdt-net-detail__method', text: entry.method, dataset: { method: entry.method } }),
          h('span', {
            class: 'rdt-detail-bar__text rdt-detail__url',
            text: pathOf(entry.url),
            dataset: { tip: fullUrl(entry.url), tipAlways: 'true' }
          }),
          h('div', { class: 'rdt-net-detail__actions' }, [
            ...(replayable ? [curlBtn.el] : []),
            closeBtn.el
          ])
        )

        const totalHeaderCount = Object.keys(entry.responseHeaders).length + Object.keys(entry.requestHeaders).length
        const tabDefs: SegmentedTabItem[] = [
          { key: 'overview', label: tr('network.tabOverview') },
          { key: 'headers', label: tr('network.tabHeaders'), badge: totalHeaderCount },
          { key: 'payload', label: tr('network.tabPayload') },
          { key: 'response', label: tr('network.tabResponse') },
          ...(replayable ? [{ key: 'replay', label: tr('network.tabReplay') }] : [])
        ]

        const segTabs = mount(SegmentedTabs, {
          ariaLabel: tr('network.detail'),
          activeKey: activeTab,
          items: tabDefs,
          onChange: (next) => switchTab(next as DetailTab)
        })
        detailHandles.push(segTabs)

        const tabsBar = h('div', { class: 'rdt-net-tabs-bar' }, [segTabs.el])
        const bodyContent = activeTab === 'overview'
          ? renderOverviewTab(entry)
          : activeTab === 'headers'
            ? renderHeadersTab(entry)
            : activeTab === 'payload'
              ? renderPayloadTab(entry)
              : activeTab === 'response'
                ? renderResponseTab(entry)
                : renderReplayTab(entry)

        const scrollBody = h('div', { class: 'rdt-net-detail__scroll' }, bodyContent)
        detailEl.replaceChildren(tabsBar, scrollBody)
      }

      const renderAll = () => {
        renderDetail()
        renderList()
      }

      let dirty = false
      const isVisible = () => ctx.devtools.isOpen() && rt.ui.activePlugin() === 'network'

      renderAll()

      const offChange = rt.network.subscribeChange(() => {
        if (!isVisible()) {
          dirty = true
          return
        }
        dirty = false
        renderAll()
      })
      ctx.onDispose(offChange)
      // 打开面板时 open 与 plugin:activate 都会触发：只在有积压变化时重画一次
      const refresh = () => {
        if (dirty) {
          dirty = false
          renderAll()
        }
        master.relayout()
      }
      // 语言切换：原地改写工具栏文案并重绘列表与详情，保留筛选、选中与采集状态
      ctx.on('ui:locale', () => {
        searchView.patchProps({ placeholder: tr('network.filterPlaceholder'), ariaLabel: tr('network.filterLabel') })
        captureSwitch.patchProps({ ariaLabel: tr('network.captureLabel') })
        captureSwitch.el.title = tr('network.toggleCapture')
        clearButton.patchProps({ title: tr('network.clear'), ariaLabel: tr('network.clear'), confirm: tr('common.clickAgainToClear') })
        master.setDetailLabel(tr('network.detail'))
        editingId = null
        detailSignature = ''
        renderAll()
      })
      ctx.on('open', () => {
        if (rt.ui.activePlugin() === 'network') refresh()
      })
      ctx.on('plugin:activate', ({ id }: { id: string }) => {
        if (id === 'network') refresh()
      })
      // 行高随档位变化，必须重画
      ctx.on('ui:size', () => {
        dirty = true
        if (isVisible()) refresh()
      })
      ctx.onDispose(() => {
        disposeDetail()
        tips.dispose()
        master.dispose()
        table.dispose()
        filterOverflow.dispose()
        for (const timer of freshTimers) clearTimeout(timer)
        searchView.dispose()
        captureSwitch.dispose()
        clearButton.dispose()
        toolbar.dispose()
      })
    }
  }
}
