import type { NetworkEntry, ReplayOverrides } from '../types'
import type { Runtime } from '../core/runtime'
import { toCurl } from '../utils/curl'
import { displayPath, formatBytes, formatClock, formatDateTime, formatDuration, fullUrl, isProbablyJSON, prettyJSON, queryEntries } from '../utils/format'
import { button, clear, empty, flashCopied, h, icon } from '../ui/dom'
import { mount } from '../ui/component'
import { Button, Input, Switch } from '../ui/form-controls'
import { CodeEditor } from '../ui/code-editor'
import { Toolbar } from '../ui/layout'
import { Tabs } from '../ui/tabs'
import { PANEL_SIZE_SPECS } from '../ui/shell'
import { defineTable, type TableColumn, type TableProps } from '../ui/table'
import { createCellTooltip, createMasterDetail } from './master-detail'
import { mountReplayEditor } from './replay-edit'
import { persistTableState } from './table-state'

type Filter = 'all' | 'fetchxhr' | 'error' | 'img' | 'socket'

/** 网络列表的一行（按条目内容签名缓存，内容不变时复用同一对象，表格据此复用 DOM 行） */
interface NetRow {
  id: string
  method: string
  status: number
  url: string
  duration: number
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

const NetTable = defineTable<NetRow>()

/** 失败行左侧错误色竖条；稳定引用，避免每次刷新传入新函数 */
const netRowClass = (row: NetRow) => (isFailed(row.entry) ? 'is-failed' : undefined)

const statusRank = (row: NetRow) => (row.entry.pending ? 1e6 : row.entry.error ? 1e6 - 1 : row.status)

/** 交互设计 6.4「网络列表」 */
const COLUMNS: TableColumn<NetRow>[] = [
  { key: 'url', title: '路径', fill: true, minWidth: 120, render: (_value, row) => pathLabel(row.url) },
  {
    key: 'method', title: '方法', width: '72px',
    render: (_value, row) => h('span', { class: 'rdt-net-method', text: row.method, dataset: { method: row.method } })
  },
  {
    key: 'status', title: '状态', width: '72px', sortable: true,
    compare: (a, b) => statusRank(a) - statusRank(b),
    render: (_value, row) => h('span', {
      class: 'rdt-net-status',
      text: statusText(row.entry),
      dataset: { error: String(isFailed(row.entry)), pending: String(row.entry.pending) }
    })
  },
  {
    key: 'duration', title: '耗时', width: '76px', align: 'right', sortable: true,
    compare: (a, b) => (a.entry.pending ? Infinity : a.duration) - (b.entry.pending ? Infinity : b.duration),
    render: (_value, row) => h('span', { class: 'rdt-net-num', text: row.entry.pending ? '…' : formatDuration(row.duration) })
  },
  {
    key: 'size', title: '大小', width: '76px', align: 'right', sortable: true,
    render: (_value, row) => h('span', { class: 'rdt-net-num', text: row.size ? formatBytes(row.size) : '—' })
  },
  { key: 'kind', title: '类型', width: '72px', render: (_value, row) => h('span', { class: 'rdt-net-num', text: row.kind }) },
  {
    key: 'startAt', title: '开始时间', width: '120px', align: 'right', sortable: true,
    render: (_value, row) => h('span', { class: 'rdt-net-num', text: formatDateTime(row.startAt) })
  }
]

export function networkPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'network',
    title: '网络',
    icon: 'activity',
    order: 40,
    subtitle: () => {
      const entries = rt.network.entries()
      const failed = entries.filter(isFailed).length
      return `${entries.length} 条记录${failed ? ` · ${failed} 个异常` : ''}`
    },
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
      /** 处于重放编辑态的条目 id；编辑态不被采集订阅打断 */
      let editingId: string | null = null
      let detailSignature = ''
      /** 详情内挂载的组件（编辑表单等），重建详情前统一销毁 */
      const detailHandles: Array<{ dispose(): void }> = []
      const disposeDetail = () => {
        for (const handle of detailHandles.splice(0)) handle.dispose()
      }
      const rowCache = new Map<string, { row: NetRow; pending: boolean; error: string | undefined; ok: boolean }>()

      const searchView = mount(Input, {
        type: 'search',
        placeholder: '过滤 URL / 方法 / 状态',
        ariaLabel: '过滤请求',
        onInput: (value) => {
          query = value.trim().toLowerCase()
          renderList()
        }
      })

      const countEl = h('span', { class: 'rdt-count' })
      const filterbar = h('div', { class: 'rdt-filterbar' })

      const captureSwitch = mount(Switch, {
        ariaLabel: '网络采集',
        defaultValue: ctx.network.capturing(),
        onChange: (next) => {
          ctx.network.setCapturing(next)
          renderList()
        }
      })
      captureSwitch.el.title = '暂停 / 恢复采集'

      const clearButton = mount(Button, {
        label: '',
        icon: 'trash',
        tone: 'ghost',
        title: '清空记录',
        ariaLabel: '清空记录',
        confirm: '再次点击确认清空',
        onClick: () => {
          ctx.network.clear()
          rowCache.clear()
          lastViewedId = null
          renderAll()
        }
      })

      const toolbar = mount(Toolbar, {
        content: [searchView.el, countEl, filterbar],
        actions: [
          h('label', { class: 'rdt-selectall' }, [h('span', { text: '采集' }), captureSwitch.el]),
          clearButton.el
        ]
      })
      toolbar.el.classList.add('rdt-toolbar')

      const rowHeight = () => PANEL_SIZE_SPECS[rt.ui.getSize()].rowHeight
      const persisted = persistTableState(ctx.storage)
      const tableProps = (rows: NetRow[]): TableProps<NetRow> => ({
        ariaLabel: '网络请求列表',
        columns: COLUMNS,
        rows,
        rowKey: 'id',
        dense: true,
        ...persisted,
        virtual: { rowHeight: rowHeight(), overscan: 6 },
        defaultHiddenKeys: persisted.defaultHiddenKeys ?? ['size', 'kind'],
        activeRowKey: selectedId ?? lastViewedId,
        rowClass: netRowClass,
        onRowClick: (key) => openDetail(String(key))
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
        detailLabel: '请求详情',
        onClosed: (focus) => {
          if (selectedId) lastViewedId = selectedId
          selectedId = null
          editingId = null
          detailSignature = ''
          disposeDetail()
          clear(master.content)
          clear(master.title)
          renderList()
          if (focus) focusRow(lastViewedId)
        },
        // Escape 分层：编辑态中未被输入控件消费的 Escape 先退出编辑态，再按才关详情（交互设计 2.4）
        onEscape: () => {
          if (!editingId) return false
          exitEdit()
          return true
        },
        // 「返回」分层：编辑态中点返回回到当前条目的只读详情，不是列表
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
      master.bindEscape(netRoot)
      // 原行不存在（被过滤）时焦点落在列表区域
      listEl.tabIndex = -1
      const tips = createCellTooltip(netRoot)

      const renderedRow = (id: string) => table.el.querySelector<HTMLElement>(`tbody tr[data-row-key="${CSS.escape(id)}"]`)
      const focusRow = (id: string | null) => {
        let row = id ? renderedRow(id) : null
        if (id && !row) {
          // 虚拟列表里原行可能已滚出窗口：Table 只在 activeRowKey 变化时 reveal，先复位再设回以滚到可见
          table.patchProps({ activeRowKey: null })
          table.patchProps({ activeRowKey: id })
          row = renderedRow(id)
        }
        if (row) row.focus({ preventScroll: true })
        else listEl.focus({ preventScroll: true })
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
          { id: 'all', label: '全部', count: entries.length },
          { id: 'fetchxhr', label: 'Fetch/XHR', count: entries.filter((entry) => entry.kind === 'fetch' || entry.kind === 'xhr').length },
          { id: 'error', label: '异常', count: entries.filter(isFailed).length },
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
      }

      const viewRow = (entry: NetworkEntry): NetRow => {
        const cached = rowCache.get(entry.id)
        // 逐字段比较，避免每次刷新为千条记录拼接签名字符串
        if (
          cached && cached.row.entry === entry && cached.pending === entry.pending && cached.row.status === entry.status &&
          cached.error === entry.error && cached.row.duration === entry.duration && cached.row.size === (entry.responseSize ?? 0) &&
          cached.ok === entry.ok
        ) return cached.row
        const row: NetRow = {
          id: entry.id,
          method: entry.method,
          status: entry.status,
          url: entry.url,
          duration: entry.duration,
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
        const alive = new Set(entries.map((entry) => entry.id))
        for (const id of rowCache.keys()) if (!alive.has(id)) rowCache.delete(id)
        if (lastViewedId && !alive.has(lastViewedId)) lastViewedId = null
        // 捕获顺序：新请求在下
        const rows: NetRow[] = []
        for (let index = entries.length - 1; index >= 0; index--) {
          if (matches(entries[index])) rows.push(viewRow(entries[index]))
        }
        countEl.textContent = `${rows.length} / ${entries.length}`
        renderFilterbar(entries)
        table.setProps(tableProps(rows))
        if (!entries.length) setEmpty(empty('还没有请求记录。触发一次接口调用后，这里会自动出现。', 'activity'))
        else if (!rows.length) setEmpty(empty('没有匹配当前条件的请求。', 'search'))
        else setEmpty(null)
      }

      /**
       * 请求体 / 响应体区块：统一格式化文本展示——JSON pretty-print，其余原文；
       * 标题行只有标题，复制由 CodeEditor 工具栏的「复制代码」完成。
       */
      const bodyView = (title: string, text: string): HTMLElement => {
        const json = isProbablyJSON(text)
        const view = mount(CodeEditor, { code: json ? prettyJSON(text) : text, language: json ? 'json' : 'text', ariaLabel: title })
        detailHandles.push(view)
        return view.el
      }
      const bodyBlock = (title: string, text: string): HTMLElement[] => [
        h('div', { class: 'rdt-detail__title' }, [h('span', { text: title })]),
        bodyView(title, text)
      ]

      /** IMG 详情「预览」区块：直接引用 URL 渲染，失败给文字说明不出现破图（交互设计 2.3） */
      const imgPreview = (entry: NetworkEntry) => {
        const openOriginal = () => window.open(entry.url, '_blank', 'noopener')
        const openBtn = button('', {
          icon: 'external-link',
          tone: 'ghost',
          title: '在新标签打开原图',
          ariaLabel: '在新标签打开原图',
          onClick: openOriginal
        })
        const box = h('div', { class: 'rdt-img-preview' })
        const fail = () => {
          box.replaceChildren(
            h('div', { class: 'rdt-img-preview__fallback' }, [
              icon('eye-off', 'sm'),
              h('span', { text: '图片无法预览（原图已失效或无法访问）' })
            ])
          )
        }
        const img = h('img', { class: 'rdt-img-preview__img', alt: '', role: 'button', 'aria-label': '在新标签打开原图' })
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
        // 先挂监听再写 src，避免命中缓存时丢失 load / error
        img.src = entry.url
        box.append(img)
        return h('div', { class: 'rdt-detail__section' }, [
          h('div', { class: 'rdt-detail__title' }, [h('span', { text: '预览' }), openBtn]),
          box
        ])
      }

      /** 退出重放编辑态：放弃草稿回到当前条目的只读详情（不回列表） */
      const exitEdit = () => {
        editingId = null
        detailSignature = ''
        renderDetail()
      }

      /** 进入重放编辑态：内容区换成按当前请求预填的表单，顶栏标题改为「重放」 */
      const startEdit = (entry: NetworkEntry) => {
        editingId = entry.id
        disposeDetail()
        const editor = mountReplayEditor({
          entry,
          send: (overrides: ReplayOverrides) => rt.network.replay(entry.id, overrides),
          copy: (text) => ctx.copy(text),
          toast: (text, tone) => ctx.toast(text, tone),
          onSent: (replayed) => {
            editingId = null
            selectedId = replayed.id
            lastViewedId = replayed.id
            detailSignature = ''
            renderAll()
            ctx.toast('已重放请求', 'success')
          }
        })
        detailHandles.push(editor)
        master.title.replaceChildren(
          h('span', { class: 'rdt-detail-bar__text', text: '调试' }),
          h('div', { class: 'rdt-toolbar__spacer' }),
          ...editor.titleActions
        )
        clear(master.content)
        master.content.append(editor.el)
      }

      const headTitle = (title: string, hint: string, tip: string) =>
        h('div', { class: 'rdt-detail__title' }, [
          h('span', { text: title }),
          h('span', { class: 'rdt-detail__hint', text: hint, dataset: { tip } })
        ])

      const kv = (data: Record<string, string> | Array<[string, string]>) =>
        h(
          'div',
          { class: 'rdt-kv' },
          (Array.isArray(data) ? data : Object.entries(data)).map(([key, value]) => [
            h('span', { class: 'rdt-kv__key', text: key }),
            h('span', { class: 'rdt-kv__value', text: value })
          ])
        )

      const openDetail = (entryId: string) => {
        // 编辑态中点选其它行：丢弃草稿，直接看新条目的只读详情
        if (editingId && editingId !== entryId) editingId = null
        selectedId = entryId
        lastViewedId = entryId
        table.patchProps({ activeRowKey: entryId })
        renderDetail()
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
        if (editingId === entry.id) return
        const signature = [
          entry.id,
          String(entry.pending),
          entry.status,
          entry.statusText,
          entry.error ?? '',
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
        clear(detailEl)
        const curlBtn = button('cURL', {
          icon: 'copy',
          onClick: () => {
            flashCopied(curlBtn)
            void ctx.copy(toCurl(entry))
          }
        })

        const replayable = entry.kind === 'fetch' || entry.kind === 'xhr'
        // 「重放」进入按当前请求预填的编辑页，改完再发送（原「编辑并重放」并入「重放」）
        const replay = button('调试', {
          icon: 'refresh-cw',
          onClick: () => startEdit(entry)
        })
        // 顶栏与列表同口径只显路径；悬停始终给出完整 URL（交互设计 2.1）
        master.title.replaceChildren(
          h('span', { class: 'rdt-tag', text: entry.method }),
          h('span', {
            class: 'rdt-detail-bar__text rdt-detail__url',
            text: pathOf(entry.url),
            dataset: { tip: fullUrl(entry.url), tipAlways: 'true' }
          }),
          ...(replayable ? [curlBtn, replay] : [])
        )

        // 信息区第一行是完整 URL（可复制），其后才是状态 / 耗时 / 大小 / 类型
        const copyUrl = button('', {
          icon: 'copy',
          tone: 'ghost',
          size: 'sm',
          title: '复制 URL',
          ariaLabel: '复制 URL',
          onClick: () => {
            flashCopied(copyUrl)
            void ctx.copy(fullUrl(entry.url))
          }
        })
        copyUrl.classList.add('rdt-kv__copy')
        const meta = h('div', { class: 'rdt-kv' }, [
          h('span', { class: 'rdt-kv__key', text: 'URL' }),
          h('span', { class: 'rdt-kv__value' }, [h('span', { text: fullUrl(entry.url) }), copyUrl]),
          h('span', { class: 'rdt-kv__key', text: '状态' }),
          h('span', { class: 'rdt-kv__value' }, [
            h('span', {
              class: `rdt-tag rdt-tag--${statusTone(entry)}`,
              text: entry.pending ? 'pending' : `${entry.status} ${entry.statusText}`.trim()
            })
          ]),
          h('span', { class: 'rdt-kv__key', text: '耗时' }),
          h('span', { class: 'rdt-kv__value', text: entry.pending ? '进行中' : formatDuration(entry.duration) }),
          h('span', { class: 'rdt-kv__key', text: '大小' }),
          h('span', { class: 'rdt-kv__value', text: entry.responseSize ? formatBytes(entry.responseSize) : '—' }),
          h('span', { class: 'rdt-kv__key', text: '类型' }),
          h('span', { class: 'rdt-kv__value', text: `${entry.kind} · ${formatClock(entry.startAt)}` })
        ])

        detailEl.append(meta)

        if (entry.error) {
          detailEl.appendChild(
            h('div', { class: 'rdt-detail__section' }, [
              h('div', { class: 'rdt-detail__title', text: '错误' }),
              h('pre', { class: 'rdt-code', text: entry.error })
            ])
          )
        }

        // IMG 详情在信息区之后、请求头之前插入「预览」区块（交互设计 2.3）
        if (entry.kind === 'img') detailEl.appendChild(imgPreview(entry))

        // 请求头独立成段；请求体与参数以 Tab 区分（参数从 URL 解析，保留重复键）
        const headerNames = Object.keys(entry.requestHeaders)
        const queryRows = queryEntries(entry.url) ?? []
        const reqSection = h('div', { class: 'rdt-detail__section' }, [
          headTitle('请求头', '仅页面可见', 'cURL 不含浏览器自动添加的头'),
          headerNames.length ? kv(entry.requestHeaders) : h('div', { class: 'rdt-faint rdt-mono', text: '无' })
        ])
        detailEl.appendChild(reqSection)
        const reqTabs = mount(Tabs, {
          ariaLabel: '请求体与参数',
          defaultActiveKey: 'body',
          items: [
            {
              key: 'body',
              label: '请求体',
              content: entry.requestBody ? bodyView('请求体', entry.requestBody) : h('div', { class: 'rdt-faint rdt-mono', text: '无' })
            },
            {
              key: 'query',
              label: '参数',
              badge: queryRows.length,
              content: queryRows.length ? kv(queryRows) : h('div', { class: 'rdt-faint rdt-mono', text: '无' })
            }
          ]
        })
        detailHandles.push(reqTabs)
        detailEl.appendChild(h('div', { class: 'rdt-detail__section' }, [reqTabs.el]))

        const resSection = h('div', { class: 'rdt-detail__section' }, [
          headTitle('响应头', '仅 CORS 公开', 'Set-Cookie 不对页面公开'),
          Object.keys(entry.responseHeaders).length
            ? kv(entry.responseHeaders)
            : h('div', { class: 'rdt-faint rdt-mono', text: '无' })
        ])
        if (entry.pending) {
          resSection.appendChild(
            h('div', { class: 'rdt-detail__section rdt-muted rdt-mono' }, [
              h('span', { class: 'rdt-spinner' }),
              h('span', { text: ' 请求进行中…' })
            ])
          )
        } else if (entry.responseBody) {
          resSection.append(...bodyBlock('响应体', entry.responseBody))
        }
        detailEl.appendChild(resSection)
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
        searchView.dispose()
        captureSwitch.dispose()
        clearButton.dispose()
        toolbar.dispose()
      })
    }
  }
}
