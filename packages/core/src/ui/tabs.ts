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
    const indicator = h('span', { class: 'rdt-tabs__indicator', 'aria-hidden': 'true', hidden: true })
    const content = h('div', { class: 'rdt-tabs__content' })
    const entries = new Map<string, { tab: HTMLButtonElement; panel: HTMLElement; content?: Node | string }>()
    let local = props.defaultActiveKey
    let active: string | undefined
    list.append(indicator)
    el.append(list, content)
    const placeIndicator = () => {
      const tab = active ? entries.get(active)?.tab : undefined
      if (!tab?.isConnected) {
        indicator.hidden = true
        return
      }
      const vertical = el.classList.contains('is-vertical')
      const width = tab.offsetWidth
      const height = tab.offsetHeight
      if (!width && !height) {
        indicator.hidden = true
        return
      }
      indicator.hidden = false
      if (vertical) {
        indicator.style.width = '2px'
        indicator.style.height = `${height}px`
        indicator.style.transform = `translateY(${tab.offsetTop}px)`
      } else {
        indicator.style.width = `${width}px`
        indicator.style.height = '2px'
        indicator.style.transform = `translateX(${tab.offsetLeft}px)`
      }
    }
    const indicatorObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => placeIndicator()) : null
    indicatorObserver?.observe(list)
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
      placeIndicator()
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(placeIndicator)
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
        list.append(indicator)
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
    return {
      el,
      update,
      dispose: () => {
        indicatorObserver?.disconnect()
        list.onkeydown = null
        entries.clear()
        el.replaceChildren()
      }
    }
  }
})

export interface SegmentedTabItem {
  key: string
  label: string
  icon?: IconName
  badge?: string | number
  disabled?: boolean
  content?: Node | string
}

export interface SegmentedTabsProps {
  items: readonly SegmentedTabItem[]
  ariaLabel?: string
  activeKey?: string
  defaultActiveKey?: string
  size?: 'sm' | 'md'
  onChange?: (key: string) => void
}

/** 分段式页签条：单行不换行（超出横向滚动），支持角标计数、键盘方向键及可选关联面板 */
export const SegmentedTabs = defineComponent<SegmentedTabsProps, { change: string }>({
  name: 'SegmentedTabs',
  create(props, emit) {
    const el = h('div', { class: 'rdt-segmented-tabs' })
    const list = h('div', { class: 'rdt-segmented-tabs__list', role: 'tablist', 'aria-orientation': 'horizontal' })
    const content = h('div', { class: 'rdt-segmented-tabs__content' })
    const entries = new Map<string, { tab: HTMLButtonElement; panel: HTMLElement; content?: Node | string }>()
    let local = props.defaultActiveKey
    let active: string | undefined
    el.append(list)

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
        const selected = key === active
        tab.classList.toggle('is-active', selected)
        tab.setAttribute('aria-selected', String(selected))
        tab.tabIndex = selected ? 0 : -1
        panel.hidden = !selected
      }
    }

    const update = (next: SegmentedTabsProps) => {
      props = next
      el.classList.toggle('is-sm', props.size === 'sm')
      list.setAttribute('aria-label', props.ariaLabel ?? tr('component.tabs.label'))
      const keys = new Set(props.items.map(({ key }) => key))
      for (const [key, entry] of entries) {
        if (keys.has(key)) continue
        entry.tab.remove()
        entry.panel.remove()
        entries.delete(key)
      }
      const hasPanels = props.items.some((item) => item.content !== undefined)
      if (hasPanels) {
        if (!content.isConnected) el.append(content)
      } else {
        content.remove()
      }

      props.items.forEach((item, index) => {
        let entry = entries.get(item.key)
        if (!entry) {
          const base = `rdt-seg-tabs-${++id}`
          const tab = h('button', {
            id: `${base}-tab`,
            type: 'button',
            class: 'rdt-segmented-tabs__tab',
            role: 'tab',
            dataset: { tab: item.key },
            onClick: () => select(item.key)
          })
          const panel = h('div', { id: `${base}-panel`, role: 'tabpanel', 'aria-labelledby': tab.id, tabIndex: 0 })
          entry = { tab, panel }
          entries.set(item.key, entry)
        }
        entry.tab.disabled = Boolean(item.disabled)
        if (item.content !== undefined) entry.tab.setAttribute('aria-controls', entry.panel.id)
        else entry.tab.removeAttribute('aria-controls')

        const children: Array<Node | string> = []
        if (item.icon) children.push(icon(item.icon, 'sm'))
        children.push(h('span', { text: item.label }))
        if (item.badge !== undefined) children.push(h('span', { class: 'rdt-segmented-tabs__badge', text: String(item.badge) }))
        entry.tab.replaceChildren(...children)

        if (entry.content !== item.content) {
          entry.panel.replaceChildren(item.content ?? '')
          entry.content = item.content
        }
        if (list.children[index] !== entry.tab) list.insertBefore(entry.tab, list.children[index] ?? null)
        if (hasPanels && content.children[index] !== entry.panel) content.insertBefore(entry.panel, content.children[index] ?? null)
      })
      sync()
    }

    list.onkeydown = (event) => {
      const enabled = props.items.filter((item) => !item.disabled)
      if (!enabled.length) return
      const index = enabled.findIndex((item) => entries.get(item.key)?.tab === event.target)
      if (index < 0) return
      const next = event.key === 'Home' ? 0
        : event.key === 'End' ? enabled.length - 1
          : event.key === 'ArrowRight' ? (index + 1) % enabled.length
            : event.key === 'ArrowLeft' ? (index + enabled.length - 1) % enabled.length : -1
      if (next < 0) return
      event.preventDefault()
      const key = enabled[next].key
      entries.get(key)?.tab.focus()
      select(key)
    }

    update(props)
    return {
      el,
      update,
      dispose: () => {
        list.onkeydown = null
        entries.clear()
        el.replaceChildren()
      }
    }
  }
})
