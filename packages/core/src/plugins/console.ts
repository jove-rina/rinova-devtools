import type { LogLevel } from '../types'
import type { Runtime } from '../core/runtime'
import { formatClock } from '../utils/format'
import { button, clear, empty, flashCopied, h } from '../ui/dom'
import { mount } from '../ui/component'
import { Button, Input } from '../ui/form-controls'
import { ScrollArea, Toolbar } from '../ui/layout'
import { createListNav, createQuickSearch } from '../ui/list-nav'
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
    subtitle: () => rt.t('console.subtitle'),
    badge: () => {
      const errors = rt.logs.entries().filter((entry) => entry.level === 'error').length
      return errors || null
    },
    render(container, ctx) {
      let level: LevelFilter = 'all'
      let query = ''

      const searchView = mount(Input, {
        type: 'search',
        placeholder: tr('console.search'),
        ariaLabel: tr('console.search'),
        onInput: (value) => {
          query = value.trim().toLowerCase()
          renderList()
        }
      })
      const filterbar = h('div', { class: 'rdt-filterbar' })
      const listView = mount(ScrollArea, { ariaLabel: tr('console.list') })
      listView.el.classList.add('rdt-loglist')
      // 行本身承担唯一 Tab 停靠点；ScrollArea 不再额外占一站
      listView.el.removeAttribute('tabindex')
      listView.el.setAttribute('role', 'list')
      const listEl = listView.el
      const nav = createListNav({ container: listEl })
      const countEl = h('span', { class: 'rdt-count' })

      const copyAllBtn = button('', {
        icon: 'copy',
        tone: 'ghost',
        title: tr('console.copyFiltered'),
        onClick: () => {
          flashCopied(copyAllBtn)
          const text = filtered()
            .slice()
            .reverse()
            .map((entry) => `[${formatClock(entry.at)}] ${entry.level.toUpperCase()} ${entry.args}`)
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
        content: [searchView.el, countEl, filterbar],
        actions: [copyAllBtn, clearButton.el]
      })

      // 语言切换：原地改写工具栏文案并重绘列表，保留搜索词与级别筛选
      ctx.on('ui:locale', () => {
        searchView.patchProps({ placeholder: tr('console.search'), ariaLabel: tr('console.search') })
        paintSearchHint()
        listView.el.setAttribute('aria-label', tr('console.list'))
        copyAllBtn.title = tr('console.copyFiltered')
        clearButton.patchProps({ title: tr('console.clear'), ariaLabel: tr('console.clear'), confirm: tr('common.clickAgainToClear') })
        renderAll()
      })
      toolbar.el.classList.add('rdt-toolbar')

      const root = h('div', { class: 'rdt-logs' }, [toolbar.el, listEl])
      container.append(root)
      const searchInput = () => searchView.el.querySelector<HTMLInputElement>('input')
      searchInput()?.setAttribute('aria-keyshortcuts', '/')
      const paintSearchHint = () => {
        const input = searchInput()
        if (!input) return
        const hint = tr('command.slashHint', { label: tr('console.search') })
        input.title = hint
        input.setAttribute('aria-description', hint)
      }
      paintSearchHint()
      const quickSearch = createQuickSearch({
        root,
        input: searchInput,
        hasRows: () => nav.keys().length > 0,
        focusFirst: () => {
          const first = nav.keys()[0]
          return first === undefined ? false : nav.focusKey(first)
        },
        focusCurrent: () => nav.focusKey(null)
      })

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
      }

      const renderList = () => {
        const entries = filtered()
        countEl.textContent = `${entries.length} / ${rt.logs.entries().length}`
        renderFilterbar()

        nav.paint(() => {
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
            const row = h(
              'div',
              {
                class: 'rdt-logrow',
                role: 'listitem',
                tabindex: '-1',
                dataset: { level: entry.level, listKey: key },
                'aria-label': `${entry.level} ${formatClock(entry.at)} ${entry.args}${entry.count > 1 ? ` ×${entry.count}` : ''}`,
                title: tr('console.copyEntry'),
                onDblclick: () => {
                  void ctx.copy(`[${formatClock(entry.at)}] ${entry.level.toUpperCase()} ${entry.args}`)
                }
              },
              [
                h('span', { class: 'rdt-logrow__time', text: formatClock(entry.at), title: formatClock(entry.at) }),
                h('span', { class: 'rdt-logrow__level', text: entry.level }),
                h('span', { class: 'rdt-logrow__msg' }, [
                  h('span', { text: entry.args }),
                  entry.count > 1 ? h('span', { class: 'rdt-logrow__count', text: String(entry.count) }) : null
                ])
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
        quickSearch.dispose()
        nav.dispose()
        searchView.dispose()
        listView.dispose()
        clearButton.dispose()
        toolbar.dispose()
      })
    }
  }
}
