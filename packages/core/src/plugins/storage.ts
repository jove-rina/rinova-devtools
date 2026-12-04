import type { Runtime } from '../core/runtime'
import { formatBytes, isProbablyJSON, minifyJSON } from '../utils/format'
import { button, clear, empty, flashCopied, h } from '../ui/dom'
import { mount, type ComponentHandle } from '../ui/component'
import { CodeEditor } from '../ui/code-editor'
import { Button, Input, type ButtonProps } from '../ui/form-controls'
import { Field, Toolbar } from '../ui/layout'
import { defineTable, type TableColumn, type TableProps } from '../ui/table'
import { createCellTooltip, createMasterDetail } from './master-detail'
import { persistTableState } from './table-state'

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
  local: '清空 localStorage',
  session: '清空 sessionStorage',
  cookie: '清空可读 Cookie'
}

const EMPTY_TEXT: Record<StoreKind, string> = {
  local: '这个存储空间是空的。',
  session: '这个存储空间是空的。',
  cookie: '当前页面没有可读取的 Cookie（HttpOnly 不可见）。'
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
    title: '存储',
    icon: 'database',
    order: 60,
    subtitle: 'localStorage / sessionStorage / Cookie，可直接编辑',
    render(container, ctx) {
      let kind: StoreKind = 'local'
      let query = ''
      let editing: StoreItem | null = null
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

      const tabsEl = h('div', { class: 'rdt-store-tabs', role: 'tablist', 'aria-label': '存储类型' })
      const searchView = mount(Input, {
        type: 'search',
        placeholder: '按 key 过滤',
        ariaLabel: '过滤存储项',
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

      const addButton = button('新增', {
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
        title: '刷新',
        onClick: () => renderAll()
      })

      const clearProps = (): ButtonProps => ({
        label: '',
        icon: 'trash',
        tone: 'ghost',
        title: CLEAR_LABEL[kind],
        ariaLabel: CLEAR_LABEL[kind],
        confirm: '再次点击确认清空',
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
          title: '复制值',
          ariaLabel: `复制 ${row.key} 的值`,
          onClick: () => {
            flashCopied(copy)
            void ctx.copy(row.value)
          }
        })
        const remove = mount(Button, {
          label: '',
          icon: 'trash',
          tone: 'ghost',
          title: '删除',
          ariaLabel: `删除 ${row.key}`,
          confirm: '再次点击确认删除',
          onClick: () => deleteAndFocus(row.key, kind === 'cookie' ? `已删除 Cookie ${row.key}` : `已删除 ${row.key}`)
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
          key: 'size', title: '大小', width: '72px', align: 'right', sortable: true,
          render: (_value, row) => h('span', { class: 'rdt-store-size', text: formatBytes(row.size) })
        },
        {
          key: 'actions', title: '操作', width: '82px', align: 'center', sortable: false, resizable: false, hideable: false,
          render: (_value, row) => renderActions(row)
        }
      ]

      const persisted = persistTableState(ctx.storage)
      const tableProps = (rows: StoreItem[]): TableProps<StoreItem> => ({
        ariaLabel: `${KIND_NAME[kind]} 列表`,
        columns,
        rows,
        rowKey: 'key',
        dense: true,
        ...persisted,
        // 新增时列表没有高亮行（交互设计 6.4）
        activeRowKey: creating ? undefined : editing ? editing.key : lastViewedKey,
        onRowClick: (_key, row) => openItem(row)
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
        detailLabel: '存储详情',
        onClosed: (focus) => {
          const wasCreating = creating
          if (editing && !creating) lastViewedKey = editing.key
          editing = null
          creating = false
          disposeEditor()
          renderList()
          if (!focus) return
          // 回到原行；原行不存在（被过滤、或刚才是新增）时聚焦列表区域（交互设计 6.4）
          const row = wasCreating || lastViewedKey === null ? null
            : [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')].find((item) => item.dataset.rowKey === lastViewedKey)
          if (row) row.focus({ preventScroll: false })
          else listEl.focus({ preventScroll: true })
        }
      })
      master.el.classList.add('rdt-store__body')
      master.content.classList.add('rdt-store-edit')

      const storeRoot = h('div', { class: 'rdt-net rdt-store' }, [tabsEl, toolbar.el, master.el])
      container.append(storeRoot)
      master.bindEscape(storeRoot)
      listEl.tabIndex = -1
      const tips = createCellTooltip(storeRoot)

      const focusKey = (key: string | null) => {
        const rows = [...table.el.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
        const target = (key === null ? undefined : rows.find((row) => row.dataset.rowKey === key)) ?? rows[0]
        if (target) target.focus({ preventScroll: false })
        else if (kind === 'cookie') searchInput()?.focus()
        else addButton.focus()
      }

      const disposeEditor = () => {
        for (const handle of editorHandles.splice(0)) handle.dispose()
        clear(master.content)
        clear(master.title)
      }

      /** 删除后焦点落在原位置的下一行，没有则上一行 */
      const deleteAndFocus = (key: string, message: string) => {
        const index = visibleKeys.indexOf(key)
        const neighbor = visibleKeys[index + 1] ?? visibleKeys[index - 1] ?? null
        if (removeItem(key)) ctx.toast(message, 'success')
        else ctx.toast(kind === 'cookie' ? `删除失败：Cookie ${key} 设置在其它 path 或 domain 上，当前页面无法删除` : '删除失败', 'error')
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
          ctx.toast(`已清空可读 Cookie（${removed} 个），${failed} 个设置在其它 path 或 domain 上，当前页面无法删除`, 'error')
        } else if (failed) ctx.toast('清空失败', 'error')
        else if (kind === 'cookie') ctx.toast(`已清空可读 Cookie（${removed} 个），HttpOnly Cookie 不可见，未清除`, 'success')
        else ctx.toast(`已清空 ${KIND_NAME[kind]}（${removed} 项）`, 'success')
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
        else if (!rows.length) setEmpty(empty('没有匹配的 key。', 'search'))
        else setEmpty(null)
      }

      const openItem = (item: StoreItem) => {
        editing = item
        creating = false
        lastViewedKey = item.key
        renderEditor()
        table.patchProps({ activeRowKey: item.key })
      }

      const renderEditor = () => {
        if (!editing) {
          if (master.isOpen()) master.close(false)
          return
        }
        disposeEditor()
        const current = editing
        master.title.replaceChildren(
          ...(creating
            ? [h('span', { class: 'rdt-detail-bar__text', text: `新增 ${KIND_NAME[kind]} 项` })]
            : [
                h('span', { class: 'rdt-tag', text: KIND_NAME[kind] }),
                h('span', { class: 'rdt-detail-bar__text rdt-store-edit__key', text: current.key, dataset: { tip: current.key } })
              ])
        )

        const keyView = mount(Input, {
          mono: true,
          placeholder: 'key',
          value: current.key,
          readonly: !creating,
          ariaLabel: 'Key'
        })
        editorHandles.push(keyView)
        const keyInput = keyView.el.querySelector('input') as HTMLInputElement
        let draft = current.value
        const valueView = mount(CodeEditor, {
          code: draft,
          language: isProbablyJSON(draft) ? 'json' : 'text',
          editable: true,
          ariaLabel: 'Value',
          onChange: (value) => {
            draft = value
            valueView.patchProps({ code: value, language: isProbablyJSON(value) ? 'json' : 'text' })
          }
        })
        editorHandles.push(valueView)
        const copyValue = button('', {
          icon: 'copy',
          tone: 'ghost',
          title: '复制值',
          ariaLabel: '复制值',
          onClick: () => {
            flashCopied(copyValue)
            void ctx.copy(draft)
          }
        })
        master.title.append(copyValue)

        const actions = h('div', { class: 'rdt-store-edit__actions' })
        actions.appendChild(h('div', { class: 'rdt-toolbar__spacer' }))

        if (kind !== 'cookie') {
          if (!creating) {
            const remove = mount(Button, {
              label: '删除',
              icon: 'trash',
              tone: 'danger',
              confirm: '确认删除',
              onClick: () => deleteAndFocus(current.key, `已删除 ${current.key}`)
            })
            editorHandles.push(remove)
            actions.appendChild(remove.el)
          }
          actions.appendChild(
            button('保存', {
              icon: 'check',
              tone: 'primary',
              onClick: () => {
                const key = keyInput.value.trim()
                if (!key) {
                  ctx.toast('key 不能为空', 'error')
                  return
                }
                try {
                  webStore(kind).setItem(key, minifyJSON(draft))
                  ctx.toast('已保存', 'success')
                } catch {
                  ctx.toast('写入失败（可能超出配额）', 'error')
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
            label: '删除',
            icon: 'trash',
            tone: 'danger',
            confirm: '确认删除',
            onClick: () => deleteAndFocus(current.key, `已删除 Cookie ${current.key}`)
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
