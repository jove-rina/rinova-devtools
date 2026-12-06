import type { LogLevel } from '../types'
import type { Runtime } from '../core/runtime'
import { formatTimestamp } from '../utils/format'
import { button, clear, empty, flashCopied, h } from '../ui/dom'
import { mount } from '../ui/component'
import { Button } from '../ui/form-controls'
import { bindFilterOverflow, ToolbarSearch } from '../ui/toolbar-search'
import { JsonView } from '../ui/inspectors'
import { ScrollArea, Toolbar } from '../ui/layout'
import { createListNav } from '../ui/list-nav'
import { tr } from '../i18n/active'

type LevelFilter = 'all' | LogLevel

export function consolePlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'console',
    get title() {
      return rt.t('console.title')
    },
    icon: 'terminal',
    order: 50,
    padding: false,
    badge: () => {
      const errors = rt.logs.entries().filter((entry) => entry.level === 'error').length
      return errors || null
    },
    render(container, ctx) {
      let level: LevelFilter = 'all'
      let query = ''

      const searchView = mount(ToolbarSearch, {
        placeholder: tr('console.search'),
        ariaLabel: tr('console.search'),
        onInput: (value) => {
          query = value.trim().toLowerCase()
          renderList()
        }
      })
      const filterbar = h('div', { class: 'rdt-filterbar' })
      const filterOverflow = bindFilterOverflow(filterbar)
      const listView = mount(ScrollArea, { ariaLabel: tr('console.list') })
      listView.el.classList.add('rdt-loglist')
      // 行本身承担唯一 Tab 停靠点；ScrollArea 不再额外占一站
      listView.el.removeAttribute('tabindex')
      listView.el.setAttribute('role', 'list')
      const listEl = listView.el
      const nav = createListNav({ container: listEl })
      const rowHandles: Array<{ dispose(): void }> = []
      const disposeRows = () => {
        for (const handle of rowHandles.splice(0)) handle.dispose()
      }

      const copyAllBtn = button('', {
        icon: 'copy',
        tone: 'ghost',
        title: tr('console.copyFiltered'),
        onClick: () => {
          flashCopied(copyAllBtn)
          const text = filtered()
            .slice()
            .reverse()
            .map((entry) => `[${formatTimestamp(entry.at)}] ${entry.level.toUpperCase()} ${entry.args}`)
            .join('\n')
          void ctx.copy(text || tr('console.emptyValue'))
        }
      })

      const clearButton = mount(Button, {
        label: '',
        icon: 'trash',
        tone: 'ghost',
        title: tr('console.clear'),
        ariaLabel: tr('console.clear'),
        confirm: tr('common.clickAgainToClear'),
        onClick: () => {
          rt.logs.clear()
          renderAll()
        }
      })

      const toolbar = mount(Toolbar, {
        content: [searchView.el, filterbar],
        actions: [copyAllBtn, clearButton.el]
      })

      // 语言切换：原地改写工具栏文案并重绘列表，保留搜索词与级别筛选
      ctx.on('ui:locale', () => {
        searchView.patchProps({ placeholder: tr('console.search'), ariaLabel: tr('console.search') })
        listView.el.setAttribute('aria-label', tr('console.list'))
        copyAllBtn.title = tr('console.copyFiltered')
        clearButton.patchProps({ title: tr('console.clear'), ariaLabel: tr('console.clear'), confirm: tr('common.clickAgainToClear') })
        renderAll()
      })
      toolbar.el.classList.add('rdt-toolbar')

      const root = h('div', { class: 'rdt-logs' }, [toolbar.el, listEl])
      container.append(root)

      const filtered = () => {
        return rt.logs.entries().filter((entry) => {
          if (level === 'info' && entry.level !== 'info' && entry.level !== 'log') return false
          if (level !== 'all' && level !== 'info' && entry.level !== level) return false
          if (!query) return true
          return entry.args.toLowerCase().includes(query) || entry.level.includes(query)
        })
      }

      const renderFilterbar = () => {
        const entries = rt.logs.entries()
        const items: Array<{ id: LevelFilter; label: string; count: number }> = [
          { id: 'all', label: tr('common.all'), count: entries.length },
          {
            id: 'info',
            label: tr('console.info'),
            count: entries.filter((entry) => entry.level === 'info' || entry.level === 'log').length
          },
          { id: 'warn', label: tr('console.warn'), count: entries.filter((entry) => entry.level === 'warn').length },
          { id: 'error', label: tr('common.error'), count: entries.filter((entry) => entry.level === 'error').length }
        ]
        clear(filterbar)
        for (const item of items) {
          filterbar.appendChild(
            h(
              'button',
              {
                class: `rdt-chip${level === item.id ? ' is-active' : ''}`,
                type: 'button',
                onClick: () => {
                  level = item.id
                  renderList()
                }
              },
              [h('span', { text: item.label }), h('span', { class: 'rdt-count', text: String(item.count) })]
            )
          )
        }
        filterOverflow.sync()
      }

      const renderList = () => {
        const entries = filtered()
        renderFilterbar()

        nav.paint(() => {
          disposeRows()
          clear(listEl)
          if (!entries.length) {
            listEl.appendChild(
              empty(
                rt.logs.entries().length ? tr('console.noMatch') : tr('console.empty'),
                'terminal'
              )
            )
            return
          }

          for (const entry of entries) {
            const key = String(entry.id)
            const timeText = formatTimestamp(entry.at)
            const copyBtn = button('', {
              icon: 'copy',
              tone: 'ghost',
              size: 'sm',
              title: tr('common.copy'),
              ariaLabel: tr('console.copyEntry'),
              onClick: (event) => {
                event.stopPropagation()
                flashCopied(copyBtn)
                void ctx.copy(`[${timeText}] ${entry.level.toUpperCase()} ${entry.args}`)
              }
            })
            copyBtn.classList.add('rdt-logrow__copy')

            const hasMeta = Boolean(entry.source) || entry.payload !== undefined
            const msgText = hasMeta ? (entry.message ?? '') : entry.args
            const headChildren: Array<Node | null> = []
            if (entry.source) headChildren.push(h('span', { class: 'rdt-logrow__source', text: entry.source }))
            if (msgText) headChildren.push(h('span', { class: 'rdt-logrow__msg', text: msgText }))
            if (entry.count > 1) headChildren.push(h('span', { class: 'rdt-logrow__count', text: String(entry.count) }))

            const contentChildren: HTMLElement[] = [h('div', { class: 'rdt-logrow__head' }, headChildren)]
            if (entry.payload !== undefined) {
              const jsonView = mount(JsonView, { value: { payload: entry.payload }, depth: 2 })
              rowHandles.push(jsonView)
              contentChildren.push(h('div', { class: 'rdt-logrow__payload' }, [jsonView.el]))
            }

            const row = h(
              'div',
              {
                class: 'rdt-logrow',
                role: 'listitem',
                tabindex: '-1',
                dataset: { level: entry.level, listKey: key },
                'aria-label': `${entry.level} ${timeText} ${entry.args}${entry.count > 1 ? ` ×${entry.count}` : ''}`
              },
              [
                h('span', { class: 'rdt-logrow__time', text: timeText, title: timeText }),
                h('span', { class: 'rdt-logrow__level' }, [
                  h('span', { class: 'rdt-logrow__dot', 'aria-hidden': 'true' }),
                  h('span', { text: entry.level })
                ]),
                h('div', { class: 'rdt-logrow__content' }, contentChildren),
                copyBtn
              ]
            )
            listEl.appendChild(row)
          }
        })
      }

      const renderAll = () => {
        renderList()
      }

      renderAll()
      ctx.onDispose(rt.logs.subscribeChange(() => renderAll()))
      ctx.onDispose(() => {
        disposeRows()
        nav.dispose()
        filterOverflow.dispose()
        searchView.dispose()
        listView.dispose()
        clearButton.dispose()
        toolbar.dispose()
      })
    }
  }
}
