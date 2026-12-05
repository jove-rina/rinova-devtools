import { defineComponent } from './component'
import { h, icon, tag } from './dom'
import type { IconName } from '../types'
import { tr } from '../i18n/active'

export interface TabItem {
  key: string
  label: string
  icon?: IconName
  badge?: string | number
  disabled?: boolean
  content?: Node | string
}

export interface TabsProps {
  items: readonly TabItem[]
  ariaLabel?: string
  activeKey?: string
  defaultActiveKey?: string
  placement?: 'top' | 'left'
  onChange?: (key: string) => void
}

let id = 0

export const Tabs = defineComponent<TabsProps, { change: string }>({
  name: 'Tabs',
  create(props, emit) {
    const el = h('div', { class: 'rdt-tabs' })
    const list = h('div', { class: 'rdt-tabs__list', role: 'tablist' })
    const content = h('div', { class: 'rdt-tabs__content' })
    const entries = new Map<string, { tab: HTMLButtonElement; panel: HTMLElement; content?: Node | string }>()
    let local = props.defaultActiveKey
    let active: string | undefined
    el.append(list, content)
    function select(key: string) {
      if (active === key || !props.items.some((item) => item.key === key && !item.disabled)) return
      if (props.activeKey === undefined) {
        local = key
        sync()
      }
      props.onChange?.(key)
      emit('change', key)
    }
    function sync() {
      const desired = props.activeKey ?? local
      active = props.items.find((item) => item.key === desired && !item.disabled)?.key
        ?? props.items.find((item) => !item.disabled)?.key
      if (props.activeKey === undefined) local = active
      for (const [key, { tab, panel }] of entries) {
        tab.setAttribute('aria-selected', String(key === active))
        tab.tabIndex = key === active ? 0 : -1
        panel.hidden = key !== active
      }
    }
    const update = (next: TabsProps) => {
      props = next
      const vertical = props.placement === 'left'
      el.classList.toggle('is-vertical', vertical)
      list.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal')
      list.setAttribute('aria-label', props.ariaLabel ?? tr('component.tabs.label'))
      const keys = new Set(props.items.map(({ key }) => key))
      for (const [key, entry] of entries) {
        if (keys.has(key)) continue
        entry.tab.remove()
        entry.panel.remove()
        entries.delete(key)
      }
      props.items.forEach((item, index) => {
        let entry = entries.get(item.key)
        if (!entry) {
          const base = `rdt-tabs-${++id}`
          const tab = h('button', {
            id: `${base}-tab`, type: 'button', role: 'tab', 'aria-controls': `${base}-panel`,
            onClick: () => select(item.key)
          })
          const panel = h('div', { id: `${base}-panel`, role: 'tabpanel', 'aria-labelledby': tab.id, tabIndex: 0 })
          entry = { tab, panel }
          entries.set(item.key, entry)
        }
        entry.tab.disabled = Boolean(item.disabled)
        entry.tab.replaceChildren(
          ...(item.icon ? [icon(item.icon, 'sm')] : []), item.label,
          ...(item.badge === undefined ? [] : [tag(String(item.badge))])
        )
        if (entry.content !== item.content) {
          entry.panel.replaceChildren(item.content ?? '')
          entry.content = item.content
        }
        if (list.children[index] !== entry.tab) list.insertBefore(entry.tab, list.children[index] ?? null)
        if (content.children[index] !== entry.panel) content.insertBefore(entry.panel, content.children[index] ?? null)
      })
      sync()
    }
    list.onkeydown = (event) => {
      const enabled = props.items.filter((item) => !item.disabled)
      if (!enabled.length) return
      const index = enabled.findIndex((item) => entries.get(item.key)?.tab === event.target)
      if (index < 0) return
      const vertical = props.placement === 'left'
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1
        : event.key === (vertical ? 'ArrowDown' : 'ArrowRight') ? (index + 1) % enabled.length
          : event.key === (vertical ? 'ArrowUp' : 'ArrowLeft') ? (index + enabled.length - 1) % enabled.length : -1
      if (next < 0) return
      event.preventDefault()
      const key = enabled[next].key
      entries.get(key)?.tab.focus()
      select(key)
    }
    update(props)
    return { el, update, dispose: () => { list.onkeydown = null; entries.clear(); el.replaceChildren() } }
  }
})
