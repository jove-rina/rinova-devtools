import type { Runtime } from '../core/runtime'
import { formatBytes, isProbablyJSON, minifyJSON } from '../utils/format'
import { button, clear, empty, flashCopied, h } from '../ui/dom'
import { mount, type ComponentHandle } from '../ui/component'
import { CodeEditor } from '../ui/code-editor'
import { Button, Input, type ButtonProps } from '../ui/form-controls'
import { ToolbarSearch } from '../ui/toolbar-search'
import { Field, Toolbar } from '../ui/layout'
import { defineTable, tableNav, type TableColumn, type TableProps } from '../ui/table'
import { createCellTooltip, createMasterDetail } from './master-detail'
import { persistTableState } from './table-state'
import { tr } from '../i18n/active'

type StoreKind = 'local' | 'session' | 'cookie'

interface StoreItem {
  key: string
  value: string
  size: number
}

const KIND_NAME: Record<StoreKind, string> = {
  local: 'localStorage',
  session: 'sessionStorage',
  cookie: 'Cookie'
}

const CLEAR_LABEL: Record<StoreKind, string> = {
  get local() {
    return tr('storage.clearLocal')
  },
  get session() {
    return tr('storage.clearSession')
  },
  get cookie() {
    return tr('storage.clearCookie')
  }
}

const EMPTY_TEXT: Record<StoreKind, string> = {
  get local() {
    return tr('storage.empty')
  },
  get session() {
    return tr('storage.empty')
  },
  get cookie() {
    return tr('storage.noCookie')
  }
}

function byteSize(value: string): number {
  return new Blob([value]).size
}

function readStore(kind: StoreKind): StoreItem[] {
  try {
    if (kind === 'cookie') {
      return document.cookie
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const index = part.indexOf('=')
          const key = index < 0 ? part : part.slice(0, index)
          const value = index < 0 ? '' : part.slice(index + 1)
          let name = key
          try {
            name = decodeURIComponent(key)
          } catch {
            // 保留原样
          }
          return { key: name, value, size: byteSize(value) }
        })
    }
    const store = kind === 'local' ? window.localStorage : window.sessionStorage
    const items: StoreItem[] = []
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)
      if (key === null) continue
      const value = store.getItem(key) ?? ''
      items.push({ key, value, size: byteSize(value) })
    }
    return items.sort((a, b) => a.key.localeCompare(b.key))
  } catch {
    return []
  }
}

function webStore(kind: StoreKind): Storage {
  return kind === 'local' ? window.localStorage : window.sessionStorage
}

/**
 * 按现行删除 Cookie 的 path 规则删除一个 Cookie，并核实结果：
 * 设在其它 path / domain 上的 Cookie 当前页面删不掉，返回 false 由调用方如实提示
 */
function deleteCookie(name: string): boolean {
  const encoded = encodeURIComponent(name)
  document.cookie = `${encoded}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
  document.cookie = `${encoded}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${location.pathname}`
  return !readStore('cookie').some((item) => item.key === name)
}

const StoreTable = defineTable<StoreItem>()

export function storagePlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'storage',
    get title() {
      return rt.t('storage.title')
    },
    icon: 'database',
    order: 60,
    padding: false,
    render(container, ctx) {
      let kind: StoreKind = 'local'
      let query = ''
      let editing: StoreItem | null = null
      let activeDraft: { key: string; value: string } | null = null
      let creating = false
      /** 关闭详情后仍高亮的「刚看过的行」 */
      let lastViewedKey: string | null = null
      let items: StoreItem[] = []
      let visibleKeys: string[] = []
      const rowHandles = new Map<string, Array<{ dispose(): void }>>()
      const editorHandles: Array<{ dispose(): void }> = []
      const namespace = `${rt.options.storagePrefix}:`
      /** 只看用户键：本工具命名空间数据不显示、不计数、不参与清空与空态判断 */
      const readUser = (target: StoreKind): StoreItem[] =>
        readStore(target).filter((item) => target === 'cookie' || !item.key.startsWith(namespace))

      const tabsEl = h('div', { class: 'rdt-store-tabs', role: 'tablist', 'aria-label': tr('storage.kind') })
      const searchView = mount(ToolbarSearch, {
        placeholder: tr('storage.filterPlaceholder'),
        ariaLabel: tr('storage.filterLabel'),
        onInput: (value) => {
          query = value.trim().toLowerCase()
          renderList()
        }
      })
      const searchInput = () => searchView.el.querySelector<HTMLInputElement>('input')

      const tabs: Array<{ id: StoreKind; label: string }> = [
        { id: 'local', label: 'Local' },
        { id: 'session', label: 'Session' },
        { id: 'cookie', label: 'Cookie' }
      ]

      const addButton = button(tr('storage.add'), {
        icon: 'plus',
        onClick: () => {
          creating = true
          editing = { key: '', value: '', size: 0 }
          renderEditor()
          renderList()
        }
      })
      const refreshButton = button('', {
        icon: 'refresh-cw',
        tone: 'ghost',
        title: tr('storage.refresh'),
        onClick: () => renderAll()
      })

      const clearProps = (): ButtonProps => ({
        label: '',
        icon: 'trash',
        tone: 'ghost',
        title: CLEAR_LABEL[kind],
        ariaLabel: CLEAR_LABEL[kind],
        confirm: tr('common.clickAgainToClear'),
        disabled: readUser(kind).length === 0,
        onClick: () => clearCurrent()
      })
      const clearButton: ComponentHandle<ButtonProps, { click: MouseEvent }, HTMLButtonElement> = mount(Button, clearProps())
      // paintButton 每次重绘会重写 className，标记用 data 属性
      clearButton.el.dataset.storeAction = 'clear'

      const toolbar = mount(Toolbar, {
        content: [searchView.el],
        actions: [addButton, refreshButton, clearButton.el]
      })
      toolbar.el.classList.add('rdt-toolbar')

      const disposeRow = (key: string) => {
        for (const handle of rowHandles.get(key) ?? []) handle.dispose()
        rowHandles.delete(key)
      }

      const removeItem = (key: string): boolean => {
        try {
          if (kind === 'cookie') return deleteCookie(key)
          webStore(kind).removeItem(key)
          return true
        } catch {
          return false
        }
      }

      const renderActions = (row: StoreItem): HTMLElement => {
        disposeRow(row.key)
        const copy = button('', {
          icon: 'copy',
          tone: 'ghost',
          title: tr('common.copyValue'),
          ariaLabel: tr('storage.copyKeyValue', { key: row.key }),
          onClick: () => {
            flashCopied(copy)
            void ctx.copy(row.value)
          }
        })
        const remove = mount(Button, {
          label: '',
          icon: 'trash',
          tone: 'ghost',
          title: tr('common.delete'),
          ariaLabel: tr('storage.deleteKey', { key: row.key }),
          confirm: tr('storage.clickAgainToDelete'),
          onClick: () => deleteAndFocus(row.key, kind === 'cookie' ? tr('storage.deletedCookie', { key: row.key }) : tr('storage.deleted', { key: row.key }))
        })
        rowHandles.set(row.key, [remove])
        return h('span', { class: 'rdt-store-actions' }, [copy, remove.el])
      }

      const columns: TableColumn<StoreItem>[] = [
        {
          key: 'key', title: 'Key', width: '120px', sortable: true,
          render: (_value, row) => h('span', { class: 'rdt-store-key', text: row.key, dataset: { tip: row.key } })
        },
        {
          key: 'value', title: 'Value', fill: true, minWidth: 100,
          render: (_value, row) => h('span', { class: 'rdt-store-value', text: row.value || '—', dataset: { tip: row.value } })
        },
        {
          key: 'size', get title() { return tr('common.size') }, width: '72px', align: 'right', sortable: true,
          render: (_value, row) => h('span', { class: 'rdt-store-size', text: formatBytes(row.size) })
        },
        {
          key: 'actions', get title() { return tr('storage.actions') }, width: '82px', align: 'center', sortable: false, resizable: false, hideable: false,
          render: (_value, row) => renderActions(row)
        }
      ]

      const persisted = persistTableState(ctx.storage)
      const tableProps = (rows: StoreItem[]): TableProps<StoreItem> => ({
        ariaLabel: tr('storage.list', { kind: KIND_NAME[kind] }),
        columns,
        rows,
        rowKey: 'key',
        dense: true,
        columnSettingsButton: false,
        ...persisted,
        // 当前行底色只表示详情正在展示该行；新增与详情关闭后都不保留高亮
        activeRowKey: creating || !editing ? null : editing.key,
        // 读屏行名：键 + 存储类型 + 值摘要
        rowAriaLabel: (row) => `${row.key} ${KIND_NAME[kind]} ${row.value || '—'}`,
        onRowClick: (_key, row) => openItem(row),
        onRowFocus: (_key, row) => {
          // 编辑器详情跟随键盘焦点行；新增草稿不属于任何行，不被方向键悄悄丢弃
          if (master.isOpen() && editing && !creating && editing.key !== row.key) openItem(row)
        }
      })
      const table = mount(StoreTable, tableProps([]))
      table.el.classList.add('rdt-list', 'rdt-store-table')
      const listEl = h('div', { class: 'rdt-store__list' }, table.el)
      let emptyEl: HTMLElement | null = null
      const scroller = () => table.el.querySelector<HTMLElement>('.rdt-table__scroller')

      const master = createMasterDetail({
        rt,
        plugin: 'storage',
        list: listEl,
        scroller,
        detailLabel: tr('storage.detail'),
        showBack: false,
        onClosed: (focus) => {
          const wasCreating = creating
          if (editing && !creating) lastViewedKey = editing.key
          editing = null
          creating = false
          disposeEditor()
          renderList()
          if (!focus) return
          // 新增详情没有对应行，关闭后仍回列表区域；普通详情回原行，原行被过滤时回 roving 校正后的相邻行
          if (wasCreating) {
            listEl.focus({ preventScroll: true })
            return
          }
          const control = tableNav.get(table.el)
          if (lastViewedKey && control?.focusKey(lastViewedKey)) return
          if (control?.focusKey(null)) return
          listEl.focus({ preventScroll: true })
        }
      })
      master.el.classList.add('rdt-store__body')
      master.content.classList.add('rdt-store-edit')

      const storeRoot = h('div', { class: 'rdt-net rdt-store' }, [tabsEl, toolbar.el, master.el])
      container.append(storeRoot)
      const nav = () => tableNav.get(table.el)
      master.bindEscape(storeRoot)
      listEl.tabIndex = -1
      const tips = createCellTooltip(storeRoot)

      const focusKey = (key: string | null) => {
        const control = nav()
        if (key && control?.focusKey(key)) return
        // 原 key 不存在时 roving 已按相邻行校正；没有任何行才退回工具栏控件
        if (control?.focusKey(null)) return
        if (kind === 'cookie') searchInput()?.focus()
        else addButton.focus()
      }

      const disposeEditor = () => {
        activeDraft = null
        for (const handle of editorHandles.splice(0)) handle.dispose()
        clear(master.content)
        clear(master.title)
      }

      /** 删除后焦点落在原位置的下一行，没有则上一行 */
      const deleteAndFocus = (key: string, message: string) => {
        const index = visibleKeys.indexOf(key)
        const neighbor = visibleKeys[index + 1] ?? visibleKeys[index - 1] ?? null
        if (removeItem(key)) ctx.toast(message, 'success')
        else ctx.toast(kind === 'cookie' ? tr('storage.cookieDeleteFailed', { key }) : tr('storage.deleteFailed'), 'error')
        if (lastViewedKey === key) lastViewedKey = null
        const wasEditing = editing && !creating && editing.key === key
        if (wasEditing) {
          editing = null
          creating = false
          master.close(false)
        }
        renderAll()
        focusKey(neighbor)
      }

      const clearCurrent = () => {
        // readUser 已排除本工具自己的命名空间数据
        const before = readUser(kind)
        let removed = 0
        let failed = 0
        for (const item of before) {
          if (removeItem(item.key)) removed += 1
          else failed += 1
        }
        if (failed && kind === 'cookie') {
          ctx.toast(tr('storage.cookiePartialCleared', { removed, failed }), 'error')
        } else if (failed) ctx.toast(tr('storage.clearFailed'), 'error')
        else if (kind === 'cookie') ctx.toast(tr('storage.cookieCleared', { removed }), 'success')
        else ctx.toast(tr('storage.cleared', { kind: KIND_NAME[kind], removed }), 'success')
        lastViewedKey = null
        if (master.isOpen()) {
          editing = null
          creating = false
          master.close(false)
        }
        renderAll()
        if (kind === 'cookie') searchInput()?.focus()
        else addButton.focus()
      }

      const renderTabs = () => {
        clear(tabsEl)
        for (const tab of tabs) {
          const count = readUser(tab.id).length
          tabsEl.appendChild(
            h(
              'button',
              {
                class: `rdt-store-tab${kind === tab.id ? ' is-active' : ''}`,
                type: 'button',
                role: 'tab',
                'aria-selected': String(kind === tab.id),
                dataset: { kind: tab.id },
                onClick: () => {
                  if (kind === tab.id) return
                  kind = tab.id
                  editing = null
                  creating = false
                  lastViewedKey = null
                  if (master.isOpen()) master.close(false)
                  // 切换页签：清空按钮的确认态一并复原（先去掉 confirm 使其解除确认，再按新页签恢复）
                  clearButton.patchProps({ confirm: undefined })
                  clearButton.patchProps(clearProps())
                  renderAll()
                }
              },
              [h('span', { text: tab.label }), h('span', { class: 'rdt-store-tab__count', text: String(count) })]
            )
          )
        }
      }

      const setEmpty = (node: HTMLElement | null) => {
        emptyEl?.remove()
        emptyEl = node
        table.el.hidden = Boolean(node)
        if (node) listEl.append(node)
      }

      const renderList = () => {
        items = readUser(kind)
        const rows = items.filter((item) => (query ? item.key.toLowerCase().includes(query) : true))
        const keys = new Set(rows.map((row) => row.key))
        for (const key of [...rowHandles.keys()]) if (!keys.has(key)) disposeRow(key)
        if (lastViewedKey && !items.some((item) => item.key === lastViewedKey)) lastViewedKey = null
        table.setProps(tableProps(rows))
        visibleKeys = [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')].map((row) => row.dataset.rowKey ?? '')
        clearButton.patchProps({ disabled: items.length === 0, title: CLEAR_LABEL[kind], ariaLabel: CLEAR_LABEL[kind] })
        addButton.style.display = kind === 'cookie' ? 'none' : ''
        // 存储为空时（含有搜索词）显示空存储文案
        if (!items.length) setEmpty(empty(EMPTY_TEXT[kind], 'database'))
        else if (!rows.length) setEmpty(empty(tr('storage.noMatch'), 'search'))
        else setEmpty(null)
      }

      const openItem = (item: StoreItem) => {
        editing = item
        creating = false
        lastViewedKey = item.key
        renderEditor()
        table.patchProps({ activeRowKey: item.key })
        // 列表首次并入 Splitter 时 DOM 移动会让行焦点丢失；分栏按当前行恢复，窄屏交给「返回」
        if (master.isOpen() && master.isSplit()) tableNav.get(table.el)?.focusKey(item.key)
        else if (master.isOpen()) master.focusBack()
      }

      const renderEditor = () => {
        if (!editing) {
          if (master.isOpen()) master.close(false)
          return
        }
        disposeEditor()
        const current = editing
        master.title.replaceChildren(
          creating
            ? h('span', { class: 'rdt-detail-bar__text', text: tr('storage.add') })
            : h('span', { class: 'rdt-detail-bar__text rdt-store-edit__key', text: current.key, dataset: { tip: current.key } })
        )

        const keyView = mount(Input, {
          mono: true,
          placeholder: 'key',
          value: current.key,
          readonly: !creating,
          ariaLabel: 'Key',
          onInput: (val) => {
            if (activeDraft) activeDraft.key = val
          }
        })
        editorHandles.push(keyView)
        const keyInput = keyView.el.querySelector('input') as HTMLInputElement
        let draft = current.value
        activeDraft = { key: current.key, value: draft }
        const valueView = mount(CodeEditor, {
          code: draft,
          language: isProbablyJSON(draft) ? 'json' : 'text',
          editable: true,
          ariaLabel: 'Value',
          onChange: (value) => {
            draft = value
            if (activeDraft) activeDraft.value = value
            valueView.patchProps({ code: value, language: isProbablyJSON(value) ? 'json' : 'text' })
          }
        })
        editorHandles.push(valueView)
        const copyValue = button('', {
          icon: 'copy',
          tone: 'ghost',
          size: 'sm',
          title: tr('common.copyValue'),
          ariaLabel: tr('common.copyValue'),
          onClick: () => {
            flashCopied(copyValue)
            void ctx.copy(draft)
          }
        })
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
        editorHandles.push(closeBtn)
        master.title.append(
          h('div', { class: 'rdt-store-edit__title-actions' }, [copyValue, closeBtn.el])
        )

        const actions = h('div', { class: 'rdt-store-edit__actions' })
        actions.appendChild(h('div', { class: 'rdt-toolbar__spacer' }))

        if (kind !== 'cookie') {
          if (!creating) {
            const remove = mount(Button, {
              label: tr('common.delete'),
              icon: 'trash',
              tone: 'danger',
              confirm: tr('storage.confirmDelete'),
              onClick: () => deleteAndFocus(current.key, tr('storage.deleted', { key: current.key }))
            })
            editorHandles.push(remove)
            actions.appendChild(remove.el)
          }
          actions.appendChild(
            button(tr('common.save'), {
              icon: 'check',
              tone: 'primary',
              onClick: () => {
                const key = keyInput.value.trim()
                if (!key) {
                  ctx.toast(tr('storage.keyRequired'), 'error')
                  return
                }
                try {
                  webStore(kind).setItem(key, minifyJSON(draft))
                  ctx.toast(tr('common.saved'), 'success')
                } catch {
                  ctx.toast(tr('storage.writeFailed'), 'error')
                  return
                }
                lastViewedKey = key
                editing = null
                creating = false
                master.close(false)
                renderAll()
                focusKey(key)
              }
            })
          )
        } else {
          const remove = mount(Button, {
            label: tr('common.delete'),
            icon: 'trash',
            tone: 'danger',
            confirm: tr('storage.confirmDelete'),
            onClick: () => deleteAndFocus(current.key, tr('storage.deletedCookie', { key: current.key }))
          })
          editorHandles.push(remove)
          actions.appendChild(remove.el)
        }

        // Value 为可编辑 CodeEditor，保存时 JSON 压缩后写回当前草稿（非 JSON 原样写回）
        const keyField = mount(Field, { label: 'Key', control: keyView.el })
        const valueField = mount(Field, { label: 'Value', control: valueView.el })
        editorHandles.push(keyField, valueField)
        master.content.append(keyField.el, valueField.el, actions)
        master.open()
      }

      const renderAll = () => {
        renderTabs()
        renderList()
      }

      renderAll()
      ctx.on('plugin:activate', ({ id }: { id: string }) => {
        if (id !== 'storage') return
        // 其它面板/业务代码可能刚写过存储，切回时重新读一遍
        if (!editing) renderAll()
        master.relayout()
      })
      // 语言切换：原地改写工具栏、列表表头与已打开的详情文案（保留正在编辑的草稿）
      ctx.on('ui:locale', () => {
        tabsEl.setAttribute('aria-label', tr('storage.kind'))
        searchView.patchProps({ placeholder: tr('storage.filterPlaceholder'), ariaLabel: tr('storage.filterLabel') })
        addButton.querySelector('.rdt-btn__label')?.replaceChildren(tr('storage.add'))
        refreshButton.title = tr('storage.refresh')
        clearButton.patchProps(clearProps())
        master.setDetailLabel(tr('storage.detail'))
        if (editing && activeDraft) {
          editing = { ...editing, key: activeDraft.key, value: activeDraft.value, size: byteSize(activeDraft.value) }
        }
        renderAll()
        if (editing) renderEditor()
      })
      ctx.on('ui:size', () => master.relayout())
      ctx.onDispose(() => {
        disposeEditor()
        for (const key of [...rowHandles.keys()]) disposeRow(key)
        tips.dispose()
        master.dispose()
        table.dispose()
        searchView.dispose()
        clearButton.dispose()
        toolbar.dispose()
      })
    }
  }
}
