import { copyText } from '../core/storage'
import { previewValue } from '../utils/format'
import { defineComponent } from './component'
import { button, COPY_FEEDBACK_MS, flashCopied, h } from './dom'
import { tr } from '../i18n/active'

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
        el.replaceChildren(h('div', { class: 'rdt-key-value__empty' }, props.empty ?? tr('common.empty')))
        return
      }
      el.replaceChildren(...props.items.map((item) => {
        const value = h('dd', null, item.render?.(item.value) ?? display(item.value))
        if (item.copyable) {
          const copy = button('', {
            icon: 'copy',
            tone: 'ghost',
            size: 'sm',
            ariaLabel: tr('component.inspector.copyKey', { key: item.key }),
            title: tr('component.inspector.copyKey', { key: item.key })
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

function branchOf(value: object): { tag?: string; punct: string; entries: Array<{ key: string; value: unknown; array: boolean }> } | 'unreadable' {
  if (value instanceof Error) {
    return {
      tag: value.name || 'Error',
      punct: '{}',
      entries: [
        { key: 'name', value: value.name, array: false },
        { key: 'message', value: value.message, array: false },
        { key: 'stack', value: value.stack, array: false }
      ]
    }
  }
  if (value instanceof Map) {
    return {
      tag: 'Map',
      punct: `{${value.size}}`,
      entries: [...value.entries()].map(([key, item], index) => ({
        key: typeof key === 'string' || typeof key === 'number' ? String(key) : `#${index}`,
        value: item,
        array: false
      }))
    }
  }
  if (value instanceof Set) {
    return {
      tag: 'Set',
      punct: `[${value.size}]`,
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
    punct: array ? `[${keys.length}]` : `{${keys.length}}`,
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

function typeTag(name: string): HTMLElement {
  return h('span', { class: 'rdt-json-view__tag', dataset: { type: name.toLowerCase() }, text: name })
}

function formatDate(value: Date): string {
  if (Number.isNaN(value.getTime())) return 'Invalid Date'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())} UTC`
}

function isLongText(value: unknown): value is string {
  return typeof value === 'string' && (value.includes('\n') || value.length > 96)
}

export const JsonView = defineComponent<JsonViewProps, { copy: CopyResult }>({
  name: 'JsonView',
  create(props, emit) {
    const el = h('div', { class: 'rdt-json-view' })
    const tree = h('div', { class: 'rdt-json-view__tree' })
    const footer = h('div', { class: 'rdt-json-view__footer', hidden: true })
    const status = h('span', { class: 'rdt-sr-only', role: 'status', 'aria-live': 'polite' })
    el.append(tree, footer, status)
    let disposed = false
    let announcementTimer: ReturnType<typeof setTimeout> | undefined
    const expandedTexts = new Set<string>()
    const turnPage = new Map<string, (next: number) => void>()

    const announce = (message: string) => {
      clearTimeout(announcementTimer)
      status.textContent = ''
      // Give the live region a separate update before repeating the same text.
      announcementTimer = setTimeout(() => {
        status.textContent = message
        announcementTimer = setTimeout(() => { status.textContent = '' }, COPY_FEEDBACK_MS)
      }, 50)
    }

    const copyActions = (path: string, value: unknown) => {
      const successLabel = tr('common.copied')
      const failureLabel = tr('common.copyFailed')
      const makeCopyButton = (label: string, title: string) => {
        const btn = button(label, { tone: 'ghost', size: 'sm', title, ariaLabel: label })
        btn.replaceChildren(h('span', { class: 'rdt-json-view__copy-labels' }, [
          h('span', { class: 'rdt-btn__label', text: label, dataset: { copyLabel: '' } }),
          h('span', { class: 'rdt-btn__label', text: successLabel, dataset: { copyLabel: successLabel }, 'aria-hidden': 'true' }),
          h('span', { class: 'rdt-btn__label', text: failureLabel, dataset: { copyLabel: failureLabel }, 'aria-hidden': 'true' })
        ]))
        return btn
      }
      const valueBtn = makeCopyButton(tr('common.copyValue'), tr('common.copyValue'))
      const pathBtn = makeCopyButton(tr('component.inspector.copyPath'), tr('component.inspector.copyPathLabel', { path }))
      const run = async (event: Event, text: string, btn: HTMLButtonElement, successMessage: string) => {
        event.preventDefault()
        event.stopPropagation()
        const ok = await copyText(text)
        if (disposed) return
        flashCopied(btn, { label: ok ? successLabel : failureLabel, ok })
        announce(ok ? successMessage : failureLabel)
        const result = { text, ok }
        props.onCopy?.(result)
        emit('copy', result)
      }
      valueBtn.addEventListener('click', (event) => run(event, serializeValue(value), valueBtn, tr('component.inspector.copiedValue')))
      pathBtn.addEventListener('click', (event) => run(event, path, pathBtn, tr('component.inspector.copiedPath')))
      return h('span', { class: 'rdt-json-view__actions' }, [valueBtn, pathBtn])
    }

    function leaf(label: string, path: string, value: unknown, tone?: string, text?: string): HTMLElement {
      const row = h('div', { class: 'rdt-json-view__leaf' }, [
        h('span', { class: 'rdt-json-view__key', text: label }),
        h('span', { class: 'rdt-json-view__punct', text: ': ' })
      ])
      if (value instanceof Date) {
        row.append(typeTag('Date'), h('span', { class: 'rdt-json-view__date', text: formatDate(value) }), copyActions(path, value))
        return row
      }
      if (isLongText(value)) {
        const folded = !expandedTexts.has(path)
        const body = h('span', {
          class: `rdt-json-view__string rdt-json-view__text${folded ? ' is-folded' : ''}`,
          text: value
        })
        const toggle = button(folded ? tr('common.expand') : tr('common.collapse'), { tone: 'ghost', size: 'sm', ariaLabel: folded ? tr('component.inspector.expandText') : tr('component.inspector.collapseText') })
        toggle.addEventListener('click', (event) => {
          event.preventDefault()
          event.stopPropagation()
          if (expandedTexts.has(path)) expandedTexts.delete(path)
          else expandedTexts.add(path)
          const open = expandedTexts.has(path)
          body.classList.toggle('is-folded', !open)
          toggle.textContent = open ? tr('common.collapse') : tr('common.expand')
          toggle.setAttribute('aria-label', open ? tr('component.inspector.collapseText') : tr('component.inspector.expandText'))
        })
        row.append(body, toggle, copyActions(path, value))
        return row
      }
      const painted = tone && text ? { tone, text } : leafTone(value)
      row.append(h('span', { class: `rdt-json-view__${painted.tone}`, text: painted.text }), copyActions(path, value))
      return row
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
      turnPage.set(path, (next) => {
        page = next
        renderPage()
      })
      const summaryKids: Node[] = [h('span', { class: 'rdt-json-view__key', text: label })]
      if (branch.tag) summaryKids.push(typeTag(branch.tag))
      summaryKids.push(h('span', { class: 'rdt-json-view__punct', text: ` ${branch.punct}` }), copyActions(path, value))
      const details = h('details', {
        open: initiallyOpen,
        dataset: paged ? { path, paged: 'true' } : { path }
      }, [
        h('summary', null, summaryKids),
        children
      ])
      function renderPage() {
        if (!details.open || disposed) return
        const pageCount = Math.max(1, Math.ceil(entries.length / JSON_VIEW_PAGE_SIZE))
        page = Math.min(Math.max(0, page), pageCount - 1)
        details.dataset.page = String(page)
        details.dataset.pageCount = String(pageCount)
        details.dataset.total = String(entries.length)
        const start = paged ? page * JSON_VIEW_PAGE_SIZE : 0
        const slice = paged ? entries.slice(start, start + JSON_VIEW_PAGE_SIZE) : entries
        details.dataset.start = String(start + 1)
        details.dataset.end = String(start + slice.length)
        children.replaceChildren()
        for (const entry of slice) {
          children.append(node(entry.value, entry.key, childPath(path, entry.key, entry.array), level + 1, pathObjects, state))
        }
        refreshFooter()
      }
      details.addEventListener('toggle', () => {
        renderPage()
        refreshFooter()
      })
      renderPage()
      return details
    }

    function paintPager(status: string, page: number, pageCount: number, onPage: (next: number) => void): HTMLElement {
      const prev = button(tr('common.prevPage'), { size: 'sm', disabled: page === 0 })
      const next = button(tr('common.nextPage'), { size: 'sm', disabled: page >= pageCount - 1 })
      prev.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        onPage(page - 1)
      })
      next.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        onPage(page + 1)
      })
      return h('div', { class: 'rdt-json-view__pager' }, [
        h('span', { class: 'rdt-json-view__pager-status', text: status }),
        prev,
        next
      ])
    }

    function refreshFooter() {
      const openPaged = [...tree.querySelectorAll<HTMLDetailsElement>('details[data-paged="true"][open]')]
      const active = openPaged[0]
      if (!active) {
        footer.hidden = true
        footer.replaceChildren()
        el.classList.remove('is-paged')
        return
      }
      const page = Number(active.dataset.page) || 0
      const pageCount = Math.max(1, Number(active.dataset.pageCount) || 1)
      const start = active.dataset.start ?? '1'
      const end = active.dataset.end ?? start
      const total = active.dataset.total ?? end
      el.classList.add('is-paged')
      footer.hidden = false
      footer.replaceChildren(paintPager(`${start}–${end} / ${total}`, page, pageCount, (nextPage) => {
        const path = active.dataset.path
        if (path) {
          turnPage.get(path)?.(nextPage)
          tree.scrollTop = 0
        }
      }))
    }

    function collectState(): { known: Set<string>; open: Set<string>; page: Map<string, number> } | null {
      const nodes = tree.querySelectorAll<HTMLDetailsElement>('details[data-path]')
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
      tree.replaceChildren(node(props.value, '$', '$', 0, [], state))
      refreshFooter()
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
      dispose: () => {
        disposed = true
        clearTimeout(announcementTimer)
        status.textContent = ''
        tree.replaceChildren()
        footer.replaceChildren()
      }
    }
  }
})
