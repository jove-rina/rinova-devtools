import { copyText } from '../core/storage'
import { previewValue } from '../utils/format'
import { defineComponent } from './component'
import { button, h } from './dom'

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
  onCopy?: (result: CopyResult) => void
}

function display(value: unknown): string {
  return typeof value === 'string' ? value : previewValue(value)
}

export const KeyValue = defineComponent<KeyValueProps, { copy: CopyResult }, HTMLDListElement>({
  name: 'KeyValue',
  create(props, emit) {
    const el = h('dl', { class: 'rdt-key-value' })
    let disposed = false
    const update = (next: KeyValueProps) => {
      props = next
      el.style.setProperty('--rdt-kv-cols', String(Math.max(1, Math.min(4, Math.floor(props.columns ?? 1))) || 1))
      el.replaceChildren(...(props.items.length ? props.items.map((item) => {
        const value = h('dd', null, item.render?.(item.value) ?? display(item.value))
        if (item.copyable) value.append(button('复制', {
          tone: 'ghost',
          size: 'sm',
          ariaLabel: `复制 ${item.key}`,
          onClick: async () => {
            const text = display(item.value)
            const ok = await copyText(text)
            if (disposed) return
            const result = { text, ok }
            props.onCopy?.(result)
            emit('copy', result)
          }
        }))
        return h('div', { class: 'rdt-key-value__item' }, [h('dt', { text: item.key }), value])
      }) : [h('div', { class: 'rdt-key-value__item' }, [
        h('dt', { text: '状态' }), h('dd', { text: props.empty ?? '暂无数据' })
      ])]))
    }
    update(props)
    return { el, update, dispose: () => { disposed = true; el.replaceChildren() } }
  }
})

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

export const JsonView = defineComponent<JsonViewProps, { copy: CopyResult }>({
  name: 'JsonView',
  create(props, emit) {
    const el = h('div', { class: 'rdt-json-view' })
    let disposed = false

    const copyPath = (path: string) => button('', {
      icon: 'copy', tone: 'ghost', size: 'sm',
      title: `复制路径 ${path}`,
      onClick: async (event) => {
        event.preventDefault()
        const ok = await copyText(path)
        if (disposed) return
        const result = { text: path, ok }
        props.onCopy?.(result)
        emit('copy', result)
      }
    })

    function node(value: unknown, label: string, path: string, level: number, ancestors: readonly object[]): HTMLElement {
      const object = value !== null && typeof value === 'object'
      const circular = object && ancestors.includes(value)
      if (!object || circular) {
        return h('div', { class: 'rdt-json-view__leaf' }, [
          h('span', { text: `${label}: ${circular ? '[Circular]' : previewValue(value)}` }),
          copyPath(path)
        ])
      }
      let keys: string[]
      try {
        keys = Object.keys(value)
      } catch {
        return h('div', { text: `${label}: [Unreadable]` })
      }
      const array = Array.isArray(value)
      const branch = value
      const pathObjects = [...ancestors, branch]
      const children = h('div', { class: 'rdt-json-view__children' })
      const details = h('details', { open: !props.collapsed && level < Math.min(20, props.depth ?? 1) }, [
        h('summary', null, [h('span', { text: `${label} ${array ? `[${keys.length}]` : `{${keys.length}}`}` }), copyPath(path)]),
        children
      ])
      let populated = false
      function populate() {
        if (populated || !details.open || disposed) return
        populated = true
        for (const key of keys) {
          let child: unknown
          try {
            const descriptor = Object.getOwnPropertyDescriptor(branch, key)
            child = descriptor?.get ? '[Getter]' : descriptor?.value
          } catch {
            child = '[Unreadable]'
          }
          children.append(node(child, key, childPath(path, key, array && /^(0|[1-9]\d*)$/.test(key)), level + 1, pathObjects))
        }
      }
      details.addEventListener('toggle', populate)
      populate()
      return details
    }
    function render() {
      el.replaceChildren(node(props.value, '$', '$', 0, []))
    }
    render()
    return {
      el,
      update(next) {
        const changed = !Object.is(props.value, next.value) || props.depth !== next.depth || props.collapsed !== next.collapsed
        props = next
        if (changed) render()
      },
      dispose: () => { disposed = true; el.replaceChildren() }
    }
  }
})
