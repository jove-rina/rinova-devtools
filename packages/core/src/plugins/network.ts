import type { NetworkEntry } from '../types'
import type { Runtime } from '../core/runtime'
import { toCurl } from '../utils/curl'
import { formatBytes, formatClock, formatDuration, isProbablyJSON, prettyJSON } from '../utils/format'
import { button, clear, empty, flashCopied, h } from '../ui/dom'
import { mount } from '../ui/component'
import { Input, Switch } from '../ui/form-controls'
import { ScrollArea, Toolbar } from '../ui/layout'
import { PANEL_SIZE_SPECS } from '../ui/shell'

type Filter = 'all' | 'fetch' | 'xhr' | 'error'

function statusText(entry: NetworkEntry): string {
  if (entry.pending) return '···'
  if (entry.error) return 'ERR'
  return String(entry.status || '—')
}

function statusTone(entry: NetworkEntry): 'ok' | 'error' | 'neutral' {
  if (entry.pending) return 'neutral'
  if (entry.error || !entry.ok) return 'error'
  return 'ok'
}

export function networkPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'network',
    title: '网络',
    icon: 'activity',
    order: 40,
    subtitle: () => {
      const entries = rt.network.entries()
      const failed = entries.filter((entry) => !entry.pending && (entry.error || !entry.ok)).length
      return `${entries.length} 条记录${failed ? ` · ${failed} 个异常` : ''}`
    },
    badge: () => {
      const failed = rt.network.entries().filter((entry) => !entry.pending && (entry.error || !entry.ok)).length
      return failed || null
    },
    render(container, ctx) {
      let filter: Filter = 'all'
      let query = ''
      let selectedId: string | null = null

      const searchView = mount(Input, {
        type: 'search',
        placeholder: '过滤 URL / 方法 / 状态',
        ariaLabel: '过滤请求',
        onInput: (value) => {
          query = value.trim().toLowerCase()
          renderList(true)
        }
      })

      const countEl = h('span', { class: 'rdt-count' })
      const listView = mount(ScrollArea, { ariaLabel: '网络请求列表' })
      listView.el.classList.add('rdt-netlist')
      const listEl = listView.el
      const listIsShown = () => listEl.style.display !== 'none' || listEl.clientHeight > 0
      const spacerEl = h('div', { class: 'rdt-netlist__spacer' })
      const windowEl = h('div', { class: 'rdt-netlist__window' })
      spacerEl.appendChild(windowEl)
      listEl.appendChild(spacerEl)
      const filterbar = h('div', { class: 'rdt-filterbar' })

      /** 虚拟列表行高随视图大小三档自适应（sm: 22px, md: 26px, lg: 28px） */
      const getRowHeight = () => PANEL_SIZE_SPECS[rt.ui.getSize()].rowHeight
      const OVERSCAN = 6
      let visible: NetworkEntry[] = []
      let windowStart = -1
      let detailSignature = ''
      let listScrollTop = 0

      const captureSwitch = mount(Switch, {
        ariaLabel: '网络采集',
        defaultValue: ctx.network.capturing(),
        onChange: (next) => {
          ctx.network.setCapturing(next)
          renderList(true)
        }
      })
      captureSwitch.el.title = '暂停 / 恢复采集'

      const toolbar = mount(Toolbar, {
        content: [searchView.el, countEl, filterbar],
        actions: [
          h('label', { class: 'rdt-selectall' }, [h('span', { text: '采集' }), captureSwitch.el]),
          button('', {
            icon: 'trash',
            title: '清空记录',
            tone: 'ghost',
            onClick: () => {
              ctx.network.clear()
              selectedId = null
              detailSignature = ''
              renderAll(true)
            }
          })
        ]
      })
      toolbar.el.classList.add('rdt-toolbar')

      const detailView = mount(ScrollArea, { ariaLabel: '请求详情' })
      detailView.el.classList.add('rdt-detail')
      const detailEl = detailView.el
      const netRoot = h('div', { class: 'rdt-net' }, [
        toolbar.el,
        h('div', { class: 'rdt-net__body' }, [listEl, detailEl])
      ])
      container.append(netRoot)

      const matches = (entry: NetworkEntry): boolean => {
        if (filter === 'error' && (entry.pending || (!entry.error && entry.ok))) return false
        if (filter === 'fetch' && entry.kind !== 'fetch') return false
        if (filter === 'xhr' && entry.kind !== 'xhr') return false
        if (!query) return true
        return (
          entry.url.toLowerCase().includes(query) ||
          entry.method.toLowerCase().includes(query) ||
          statusText(entry).toLowerCase().includes(query)
        )
      }

      const renderFilterbar = () => {
        const entries = rt.network.entries()
        const items: Array<{ id: Filter; label: string; count: number }> = [
          { id: 'all', label: '全部', count: entries.length },
          {
            id: 'error',
            label: '异常',
            count: entries.filter((entry) => !entry.pending && (entry.error || !entry.ok)).length
          },
          { id: 'fetch', label: 'Fetch', count: entries.filter((entry) => entry.kind === 'fetch').length },
          { id: 'xhr', label: 'XHR', count: entries.filter((entry) => entry.kind === 'xhr').length }
        ]
        clear(filterbar)
        for (const item of items) {
          const chip = h(
            'button',
            {
              class: `rdt-chip${filter === item.id ? ' is-active' : ''}`,
              type: 'button',
              onClick: () => {
                filter = item.id
                renderList(true)
              }
            },
            [h('span', { text: item.label }), h('span', { class: 'rdt-count', text: String(item.count) })]
          )
          filterbar.appendChild(chip)
        }
      }

      const createRow = (entry: NetworkEntry, index: number) => {
        const failed = !entry.pending && (!entry.ok || Boolean(entry.error))
        return h(
          'div',
          {
            class: `rdt-netrow${selectedId === entry.id ? ' is-active' : ''}`,
            role: 'button',
            tabindex: '0',
            dataset: { index: String(index), id: entry.id, failed: String(failed) },
            onClick: () => openDetail(entry.id),
            onKeydown: (event: KeyboardEvent) => {
              if (event.key === 'Enter' || event.key === ' ') openDetail(entry.id)
            }
          },
          [
            h('span', { class: 'rdt-netrow__method', text: entry.method, dataset: { method: entry.method } }),
            h('span', {
              class: 'rdt-netrow__status',
              text: statusText(entry),
              dataset: {
                error: String(failed),
                pending: String(entry.pending)
              }
            }),
            h('span', { class: 'rdt-netrow__url', title: entry.url }, pathLabel(entry.url)),
            h('span', {
              class: 'rdt-netrow__time',
              text: entry.pending ? '…' : formatDuration(entry.duration)
            })
          ]
        )
      }

      /** 只重建可视窗口内的行；滚动时不重算过滤，也不碰详情 */
      const renderWindow = (force: boolean) => {
        const total = visible.length
        if (!total) return
        const rowHeight = getRowHeight()
        const viewport = listEl.clientHeight || 12 * rowHeight
        const windowSize = Math.ceil(viewport / rowHeight) + OVERSCAN * 2
        const maxStart = Math.max(0, total - windowSize)
        const start = Math.min(maxStart, Math.max(0, Math.floor(listEl.scrollTop / rowHeight) - OVERSCAN))
        const end = Math.min(total, start + windowSize)
        if (!force && start === windowStart && windowEl.childElementCount === end - start) return
        windowStart = start
        clear(windowEl)
        for (let index = start; index < end; index++) {
          windowEl.appendChild(createRow(visible[index], index))
        }
        windowEl.style.transform = `translateY(${start * rowHeight}px)`
      }

      let emptyEl: HTMLElement | null = null
      const clearEmpty = () => {
        if (emptyEl) {
          emptyEl.remove()
          emptyEl = null
        }
      }

      const renderList = (resetScroll = false, restoreScroll = false) => {
        const entries = rt.network.entries()
        const rowHeight = getRowHeight()
        if (resetScroll) listScrollTop = 0
        // A capture update can arrive before the browser dispatches the scroll event.
        else if (!restoreScroll && listEl.clientHeight > 0) listScrollTop = listEl.scrollTop
        clearEmpty()
        countEl.textContent = `${entries.filter(matches).length} / ${entries.length}`
        renderFilterbar()

        if (!entries.length) {
          visible = []
          listScrollTop = 0
          windowStart = -1
          clear(windowEl)
          spacerEl.style.height = '0px'
          listEl.scrollTop = 0
          emptyEl = empty('还没有请求记录。触发一次接口调用后，这里会自动出现。', 'activity')
          listEl.appendChild(emptyEl)
          return
        }

        visible = entries.filter(matches)
        windowStart = -1
        clear(windowEl)

        if (!visible.length) {
          spacerEl.style.height = '0px'
          listScrollTop = 0
          listEl.scrollTop = 0
          emptyEl = empty('没有匹配当前条件的请求。', 'search')
          listEl.appendChild(emptyEl)
          return
        }

        spacerEl.style.height = `${visible.length * rowHeight}px`
        if (listIsShown()) {
          listEl.scrollTop = listScrollTop
          listScrollTop = listEl.scrollTop
        }
        renderWindow(true)
      }

      listEl.addEventListener('scroll', () => {
        if (!listIsShown()) return
        listScrollTop = listEl.scrollTop
        renderWindow(false)
      })

      const pathLabel = (url: string): HTMLElement => {
        let parsed: URL
        try {
          parsed = new URL(url, location.href)
        } catch {
          return h('span', { text: url })
        }
        const sameOrigin = parsed.origin === location.origin
        return h('span', {}, [
          sameOrigin ? null : h('em', { text: parsed.host }),
          h('span', { text: `${parsed.pathname}${parsed.search}` })
        ])
      }

      const copyBlock = (title: string, text: string) => {
        const copyBtn = button('', {
          icon: 'copy',
          tone: 'ghost',
          title: `复制${title}`,
          onClick: () => {
            flashCopied(copyBtn)
            void ctx.copy(text)
          }
        })
        return h('div', { class: 'rdt-detail__title' }, [h('span', { text: title }), copyBtn])
      }

      const kv = (data: Record<string, string>) =>
        h(
          'div',
          { class: 'rdt-kv' },
          Object.entries(data).map(([key, value]) => [
            h('span', { class: 'rdt-kv__key', text: key }),
            h('span', { class: 'rdt-kv__value', text: value })
          ])
        )

      const openDetail = (entryId: string) => {
        if (listIsShown()) listScrollTop = listEl.scrollTop
        selectedId = entryId
        for (const row of windowEl.querySelectorAll<HTMLElement>('.rdt-netrow')) {
          row.classList.toggle('is-active', row.dataset.id === entryId)
        }
        renderDetail()
      }

      const renderDetail = () => {
        const entry = rt.network.entries().find((item) => item.id === selectedId)
        const signature = entry
          ? [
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
          : 'none'
        if (signature === detailSignature) return
        detailSignature = signature
        clear(detailEl)
        if (!entry) {
          const hadSelection = selectedId !== null
          selectedId = null
          netRoot.classList.remove('has-detail')
          detailEl.style.display = 'none'
          listEl.style.display = ''
          if (hadSelection) renderList(false, true)
          return
        }
        netRoot.classList.add('has-detail')
        listEl.style.display = 'none'
        detailEl.style.display = ''

        const head = h('div', { class: 'rdt-detail__head' }, [
          button('', {
            icon: 'arrow-left',
            tone: 'ghost',
            title: '返回列表',
            onClick: () => {
              selectedId = null
              detailSignature = ''
              netRoot.classList.remove('has-detail')
              detailEl.style.display = 'none'
              listEl.style.display = ''
              renderList(false, true)
            }
          }),
          h('span', { class: 'rdt-tag', text: entry.method }),
          h('span', { class: 'rdt-detail__url', text: entry.url })
        ])

        const curlBtn = button('复制 cURL', {
          icon: 'copy',
          onClick: () => {
            flashCopied(curlBtn)
            void ctx.copy(toCurl(entry))
          }
        })

        const actions = h('div', { class: 'rdt-detail__head' }, [
          curlBtn,
          button('重放', {
            icon: 'refresh-cw',
            onClick: async () => {
              const replayed = await ctx.network.replay(entry.id)
              if (replayed) {
                selectedId = replayed.id
                renderAll()
                ctx.toast('已重放请求', 'success')
              } else {
                ctx.toast('重放失败', 'error')
              }
            }
          })
        ])

        const meta = h('div', { class: 'rdt-kv' }, [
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

        detailEl.append(head, actions, meta)

        if (entry.error) {
          detailEl.appendChild(
            h('div', { class: 'rdt-detail__section' }, [
              h('div', { class: 'rdt-detail__title', text: '错误' }),
              h('pre', { class: 'rdt-code', text: entry.error })
            ])
          )
        }

        const reqSection = h('div', { class: 'rdt-detail__section' }, [
          h('div', { class: 'rdt-detail__title', text: '请求头' }),
          Object.keys(entry.requestHeaders).length
            ? kv(entry.requestHeaders)
            : h('div', { class: 'rdt-faint rdt-mono', text: '无可见请求头' }),
          h('div', { class: 'rdt-muted', text: '仅显示页面可采集的请求头；cURL 不包含浏览器自动添加且未公开的头。' })
        ])
        if (entry.requestBody) {
          const pretty = isProbablyJSON(entry.requestBody)
          reqSection.appendChild(copyBlock('请求体', entry.requestBody))
          reqSection.appendChild(
            h('pre', { class: 'rdt-code', text: pretty ? prettyJSON(entry.requestBody) : entry.requestBody })
          )
        }
        detailEl.appendChild(reqSection)

        const resSection = h('div', { class: 'rdt-detail__section' }, [
          h('div', { class: 'rdt-detail__title', text: '响应头' }),
          Object.keys(entry.responseHeaders).length
            ? kv(entry.responseHeaders)
            : h('div', { class: 'rdt-faint rdt-mono', text: '无可见响应头' }),
          h('div', { class: 'rdt-muted', text: '跨域响应只显示 CORS 公开的头；Set-Cookie 不对页面脚本公开。' })
        ])
        if (entry.pending) {
          resSection.appendChild(
            h('div', { class: 'rdt-detail__section rdt-muted rdt-mono' }, [
              h('span', { class: 'rdt-spinner' }),
              h('span', { text: ' 请求进行中…' })
            ])
          )
        } else if (entry.responseBody) {
          resSection.appendChild(copyBlock('响应体', entry.responseBody))
          resSection.appendChild(
            h('pre', {
              class: 'rdt-code',
              text: isProbablyJSON(entry.responseBody) ? prettyJSON(entry.responseBody) : entry.responseBody
            })
          )
        }
        detailEl.appendChild(resSection)
      }

      const renderAll = (resetScroll = false) => {
        if (selectedId && rt.ui.getSize() !== 'lg') {
          const entries = rt.network.entries()
          countEl.textContent = `${entries.filter(matches).length} / ${entries.length}`
          renderFilterbar()
          renderDetail()
          return
        }
        renderList(resetScroll)
        renderDetail()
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
      ctx.on('open', () => {
        if (dirty && rt.ui.activePlugin() === 'network') {
          dirty = false
          renderAll()
        }
      })
      ctx.on('plugin:activate', ({ id }: { id: string }) => {
        if (id === 'network') {
          dirty = false
          renderAll()
        }
      })
      ctx.on('ui:size', () => {
        if (isVisible()) renderAll(false)
        else dirty = true
      })
      const onResize = () => renderWindow(true)
      window.addEventListener('resize', onResize)
      ctx.onDispose(() => window.removeEventListener('resize', onResize))
      ctx.onDispose(() => {
        searchView.dispose()
        listView.dispose()
        detailView.dispose()
        captureSwitch.dispose()
        toolbar.dispose()
      })
    }
  }
}
