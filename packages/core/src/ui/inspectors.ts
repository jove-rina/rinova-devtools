import { copyText } from '../core/storage'
import { previewValue } from '../utils/format'
import { defineComponent } from './component'
import { button, flashCopied, h } from './dom'

export interface CopyResult {
  text: string
  ok: boolean
}

export interface KeyValueItem {
  key: string
  value: unknown
  copyable?: boolean
  render?: (value: unknown) => Node | string | number
}

export interface KeyValueProps {
  items: readonly KeyValueItem[]
  columns?: number
  empty?: string
  compact?: boolean
  onCopy?: (result: CopyResult) => void
}

function display(value: unknown, maxLength?: number): string {
  return typeof value === 'string' ? value : previewValue(value, maxLength)
}

export const KeyValue = defineComponent<KeyValueProps, { copy: CopyResult }, HTMLDListElement>({
  name: 'KeyValue',
  create(props, emit) {
    const el = h('dl', { class: 'rdt-key-value' })
    let disposed = false
    const update = (next: KeyValueProps) => {
      props = next
      el.classList.toggle('is-compact', Boolean(props.compact))
      el.style.setProperty('--rdt-kv-cols', String(Math.max(1, Math.min(4, Math.floor(props.columns ?? 1))) || 1))
      if (!props.items.length) {
        el.replaceChildren(h('div', { class: 'rdt-key-value__empty' }, props.empty ?? '暂无数据'))
        return
      }
      el.replaceChildren(...props.items.map((item) => {
        const value = h('dd', null, item.render?.(item.value) ?? display(item.value))
        if (item.copyable) {
          const copy = button('', {
            icon: 'copy',
            tone: 'ghost',
            size: 'sm',
            ariaLabel: `复制 ${item.key}`,
            title: `复制 ${item.key}`
          })
          copy.addEventListener('click', async () => {
            const text = display(item.value, Infinity)
            const ok = await copyText(text)
            if (disposed) return
            if (ok) flashCopied(copy)
            const result = { text, ok }
            props.onCopy?.(result)
            emit('copy', result)
          })
          value.append(copy)
        }
        return h('div', { class: 'rdt-key-value__item' }, [h('dt', { text: item.key }), value])
      }))
    }
    update(props)
    return { el, update, dispose: () => { disposed = true; el.replaceChildren() } }
  }
})

/** JsonView 超大数组按该页大小分片展开 */
export const JSON_VIEW_PAGE_SIZE = 100

export interface JsonViewProps {
  value: unknown
  /** Number of initially expanded levels (default 1). */
  depth?: number
  collapsed?: boolean
  onCopy?: (result: CopyResult) => void
}

function childPath(parent: string, key: string, array: boolean): string {
  if (array) return `${parent}[${key}]`
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`
}

function serializeValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
  if (value instanceof RegExp) return String(value)
  if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`
  if (value instanceof Map) return previewValue([...value.entries()], Infinity)
  if (value instanceof Set) return previewValue([...value], Infinity)
  return previewValue(value, Infinity)
}

function leafTone(value: unknown): { tone: string; text: string } {
  if (value === null || value === undefined) return { tone: 'null', text: String(value) }
  if (typeof value === 'boolean') return { tone: 'boolean', text: String(value) }
  if (typeof value === 'number') return { tone: 'number', text: String(value) }
  if (typeof value === 'bigint') return { tone: 'number', text: `${value}n` }
  if (typeof value === 'string') return { tone: 'string', text: JSON.stringify(value) }
  if (typeof value === 'function') return { tone: 'punct', text: `[Function ${value.name || 'anonymous'}]` }
  if (typeof value === 'symbol') return { tone: 'punct', text: value.toString() }
  if (value instanceof Date) {
    return { tone: 'string', text: JSON.stringify(Number.isNaN(value.getTime()) ? String(value) : value.toISOString()) }
  }
  if (value instanceof RegExp) return { tone: 'string', text: String(value) }
  return { tone: 'punct', text: previewValue(value) }
}

function branchOf(value: object): { label: string; entries: Array<{ key: string; value: unknown; array: boolean }> } | 'unreadable' {
  if (value instanceof Error) {
    return {
      label: `${value.name} {}`,
      entries: [
        { key: 'name', value: value.name, array: false },
        { key: 'message', value: value.message, array: false },
        { key: 'stack', value: value.stack, array: false }
      ]
    }
  }
  if (value instanceof Map) {
    return {
      label: `Map {${value.size}}`,
      entries: [...value.entries()].map(([key, item], index) => ({
        key: typeof key === 'string' || typeof key === 'number' ? String(key) : `#${index}`,
        value: item,
        array: false
      }))
    }
  }
  if (value instanceof Set) {
    return {
      label: `Set [${value.size}]`,
      entries: [...value.values()].map((item, index) => ({ key: String(index), value: item, array: true }))
    }
  }
  let keys: string[]
  try {
    keys = Object.keys(value)
  } catch {
    return 'unreadable'
  }
  const array = Array.isArray(value)
  return {
    label: array ? `[${keys.length}]` : `{${keys.length}}`,
    entries: keys.map((key) => {
      let child: unknown
      try {
        const descriptor = Object.getOwnPropertyDescriptor(value, key)
        child = descriptor?.get ? '[Getter]' : descriptor?.value
      } catch {
        child = '[Unreadable]'
      }
      return { key, value: child, array: array && /^(0|[1-9]\d*)$/.test(key) }
    })
  }
}

export const JsonView = defineComponent<JsonViewProps, { copy: CopyResult }>({
  name: 'JsonView',
  create(props, emit) {
    const el = h('div', { class: 'rdt-json-view' })
    let disposed = false

    const copyActions = (path: string, value: unknown) => {
      const pathBtn = button('', {
        icon: 'copy', tone: 'ghost', size: 'sm',
        title: `复制路径 ${path}`,
        ariaLabel: '复制路径'
      })
      const valueBtn = button('', {
        icon: 'copy', tone: 'ghost', size: 'sm',
        title: '复制值',
        ariaLabel: '复制值'
      })
      const run = async (event: Event, text: string, btn: HTMLButtonElement) => {
        event.preventDefault()
        event.stopPropagation()
        const ok = await copyText(text)
        if (disposed) return
        if (ok) flashCopied(btn)
        const result = { text, ok }
        props.onCopy?.(result)
        emit('copy', result)
      }
      pathBtn.addEventListener('click', (event) => run(event, path, pathBtn))
      valueBtn.addEventListener('click', (event) => run(event, serializeValue(value), valueBtn))
      return h('span', { class: 'rdt-json-view__actions' }, [pathBtn, valueBtn])
    }

    function leaf(label: string, path: string, value: unknown, tone?: string, text?: string): HTMLElement {
      const painted = tone && text ? { tone, text } : leafTone(value)
      return h('div', { class: 'rdt-json-view__leaf' }, [
        h('span', { class: 'rdt-json-view__key', text: label }),
        h('span', { class: 'rdt-json-view__punct', text: ': ' }),
        h('span', { class: `rdt-json-view__${painted.tone}`, text: painted.text }),
        copyActions(path, value)
      ])
    }

    function node(value: unknown, label: string, path: string, level: number, ancestors: readonly object[], state: { known: Set<string>; open: Set<string>; page: Map<string, number> } | null): HTMLElement {
      const object = value !== null && typeof value === 'object'
      if (object && ancestors.includes(value)) return leaf(label, path, value, 'punct', '[Circular]')
      if (!object || value instanceof Date || value instanceof RegExp) return leaf(label, path, value)
      const branch = branchOf(value)
      if (branch === 'unreadable') return leaf(label, path, value, 'punct', '[Unreadable]')
      const entries = branch.entries
      const pathObjects = [...ancestors, value]
      const children = h('div', { class: 'rdt-json-view__children' })
      const defaultOpen = !props.collapsed && level < Math.min(20, props.depth ?? 1)
      const initiallyOpen = state ? (state.known.has(path) ? state.open.has(path) : defaultOpen) : defaultOpen
      const paged = Array.isArray(value) && entries.length > JSON_VIEW_PAGE_SIZE
      let page = state?.page.get(path) ?? 0
      const details = h('details', {
        open: initiallyOpen,
        dataset: { path }
      }, [
        h('summary', null, [
          h('span', { class: 'rdt-json-view__key', text: label }),
          h('span', { class: 'rdt-json-view__punct', text: ` ${branch.label}` }),
          copyActions(path, value)
        ]),
        children
      ])
      function renderPage() {
        if (!details.open || disposed) return
        const pageCount = Math.max(1, Math.ceil(entries.length / JSON_VIEW_PAGE_SIZE))
        page = Math.min(Math.max(0, page), pageCount - 1)
        details.dataset.page = String(page)
        const start = paged ? page * JSON_VIEW_PAGE_SIZE : 0
        const slice = paged ? entries.slice(start, start + JSON_VIEW_PAGE_SIZE) : entries
        children.replaceChildren()
        for (const entry of slice) {
          children.append(node(entry.value, entry.key, childPath(path, entry.key, entry.array), level + 1, pathObjects, state))
        }
        if (paged) {
          const prev = button('上一页', { size: 'sm', disabled: page === 0 })
          const next = button('下一页', { size: 'sm', disabled: page >= pageCount - 1 })
          prev.addEventListener('click', (event) => {
            event.preventDefault()
            event.stopPropagation()
            page -= 1
            renderPage()
          })
          next.addEventListener('click', (event) => {
            event.preventDefault()
            event.stopPropagation()
            page += 1
            renderPage()
          })
          children.append(h('div', { class: 'rdt-json-view__pager' }, [
            h('span', { class: 'rdt-json-view__pager-status', text: `${start + 1}–${start + slice.length} / ${entries.length}` }),
            prev,
            next
          ]))
        }
      }
      details.addEventListener('toggle', renderPage)
      renderPage()
      return details
    }

    function collectState(): { known: Set<string>; open: Set<string>; page: Map<string, number> } | null {
      const nodes = el.querySelectorAll<HTMLDetailsElement>('details[data-path]')
      if (!nodes.length) return null
      const known = new Set<string>()
      const open = new Set<string>()
      const page = new Map<string, number>()
      for (const item of nodes) {
        const path = item.dataset.path
        if (!path) continue
        known.add(path)
        if (item.open) open.add(path)
        if (item.dataset.page !== undefined) page.set(path, Number(item.dataset.page) || 0)
      }
      return { known, open, page }
    }

    function render(preserve: boolean) {
      const state = preserve ? collectState() : null
      el.replaceChildren(node(props.value, '$', '$', 0, [], state))
    }

    render(false)
    return {
      el,
      update(next) {
        const changed = !Object.is(props.value, next.value) || props.depth !== next.depth || props.collapsed !== next.collapsed
        const preserve = changed && Object.is(props.value, next.value) === false
        props = next
        if (changed) render(preserve)
      },
      dispose: () => { disposed = true; el.replaceChildren() }
    }
  }
})
