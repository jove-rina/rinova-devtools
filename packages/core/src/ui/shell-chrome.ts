import { defineComponent, mount } from './component'
import { clear, h, icon } from './dom'
import { Tooltip } from './overlays'

type NoEvents = Record<never, never>

export interface WindowControlsProps {
  collapsed?: boolean
  maximized?: boolean
  onMinimize?(): void
  onExpand?(): void
  onToggleMaximize?(): void
  onClose?(): void
}

export const WindowControls = defineComponent<WindowControlsProps, NoEvents>({
  name: 'WindowControls',
  create(props) {
    const minimize = h('button', { class: 'rdt-iconbtn rdt-window-controls__min', type: 'button' })
    const maximize = h('button', { class: 'rdt-iconbtn rdt-window-controls__max', type: 'button' })
    const close = h('button', {
      class: 'rdt-iconbtn rdt-window-controls__close',
      type: 'button',
      title: '关闭 (Esc)',
      'aria-label': '关闭'
    }, icon('x', 13, 2))
    const el = h('div', { class: 'rdt-header__actions rdt-window-controls' }, [minimize, maximize, close])
    let current = props

    minimize.addEventListener('click', () => {
      if (current.collapsed) current.onExpand?.()
      else current.onMinimize?.()
    })
    maximize.addEventListener('click', () => current.onToggleMaximize?.())
    close.addEventListener('click', () => current.onClose?.())

    const update = (next: WindowControlsProps) => {
      current = next
      clear(minimize)
      if (next.collapsed) {
        minimize.appendChild(icon('chevron-up', 13, 2))
        minimize.title = '展开面板'
        minimize.setAttribute('aria-label', '展开')
        maximize.hidden = true
      } else {
        minimize.appendChild(icon('minus', 13, 2))
        minimize.title = '缩小'
        minimize.setAttribute('aria-label', '缩小')
        maximize.hidden = false
        clear(maximize)
        if (next.maximized) {
          maximize.appendChild(icon('minimize-2', 13, 2))
          maximize.title = '还原'
          maximize.setAttribute('aria-label', '还原')
        } else {
          maximize.appendChild(icon('maximize-2', 13, 2))
          maximize.title = '放大'
          maximize.setAttribute('aria-label', '放大')
        }
      }
    }

    update(props)
    return { el, update }
  }
})

export interface TitleBarProps {
  appName: string
  envLabel: string
  envLocal?: boolean
  pageTitle?: string
  pageSubtitle?: string
  actions?: Node
  collapsed?: boolean
  maximized?: boolean
  onDblClick?: (event: MouseEvent) => void
}

export const TitleBar = defineComponent<TitleBarProps, NoEvents>({
  name: 'TitleBar',
  create(props) {
    const appName = h('span', { class: 'rdt-brand__name' })
    const env = h('span', { class: 'rdt-brand__env' })
    const titleEl = h('h2', { class: 'rdt-content__title' })
    const subtitleEl = h('p', { class: 'rdt-content__subtitle' })
    const actions = h('div', { class: 'rdt-title-bar__actions' })
    const brand = h('div', { class: 'rdt-brand' }, [
      h('span', { class: 'rdt-brand__mark' }, icon('terminal', 11, 2.3)),
      appName,
      env
    ])
    const el = h(
      'header',
      {
        class: 'rdt-panel__header rdt-title-bar',
        title: '按住可任意拖拽位置 · 双击放大/还原'
      },
      [
        brand,
        h('div', { class: 'rdt-header__context' }, [titleEl, subtitleEl]),
        actions
      ]
    )
    let current = props
    el.addEventListener('dblclick', (event) => {
      if ((event.target as Element | null)?.closest('button')) return
      current.onDblClick?.(event)
    })

    const nameTip = mount(Tooltip, { trigger: appName, text: '', delay: 0, placement: 'bottom' })
    const mark = brand.querySelector('.rdt-brand__mark') as HTMLElement | null

    const contextEl = el.querySelector('.rdt-header__context') as HTMLElement | null

    const brandNeededWidth = (envWidth: number) => {
      const gap = parseFloat(getComputedStyle(brand).columnGap || getComputedStyle(brand).gap) || 0
      const markWidth = mark?.offsetWidth ?? 0
      const pieces = (markWidth > 0 ? 1 : 0) + 1 + (envWidth > 0 ? 1 : 0)
      return markWidth + appName.scrollWidth + envWidth + gap * Math.max(0, pieces - 1)
    }

    const brandAvailableWidth = () => {
      const headerStyle = getComputedStyle(el)
      const padX = (parseFloat(headerStyle.paddingLeft) || 0) + (parseFloat(headerStyle.paddingRight) || 0)
      const headerGap = parseFloat(headerStyle.columnGap || headerStyle.gap) || 0
      const showActions = actions.childElementCount > 0 || actions.offsetWidth > 0
      const itemCount = 1 + (contextEl ? 1 : 0) + (showActions ? 1 : 0)
      const gaps = headerGap * Math.max(0, itemCount - 1)
      let contextMin = 0
      if (contextEl) {
        const cs = getComputedStyle(contextEl)
        const chrome =
          (parseFloat(cs.borderLeftWidth) || 0) +
          (parseFloat(cs.paddingLeft) || 0) +
          (parseFloat(cs.borderRightWidth) || 0) +
          (parseFloat(cs.paddingRight) || 0)
        const minCss = parseFloat(cs.minWidth)
        contextMin = chrome + titleEl.scrollWidth
        if (!Number.isNaN(minCss)) contextMin = Math.max(contextMin, minCss)
      }
      const actionsWidth = showActions ? actions.offsetWidth : 0
      return el.clientWidth - padX - actionsWidth - contextMin - gaps
    }

    const syncBrandOverflow = () => {
      if (!el.isConnected) return
      const panel = el.closest('.rdt-panel') as HTMLElement | null
      const scrollHosts = [brand, el, panel].filter((node): node is HTMLElement => Boolean(node))
      const scrolls = scrollHosts.map((node) => ({ node, left: node.scrollLeft, top: node.scrollTop }))
      const cssHidesEnv = !env.hidden && getComputedStyle(env).display === 'none'
      if (!cssHidesEnv) {
        env.hidden = false
        env.hidden = brandNeededWidth(env.offsetWidth) > brandAvailableWidth() + 0.5
      }
      const nameOverflows = appName.scrollWidth > appName.clientWidth + 0.5
      nameTip.setProps({
        trigger: appName,
        text: nameOverflows ? current.appName : '',
        delay: 0,
        placement: 'bottom'
      })
      for (const { node, left, top } of scrolls) {
        if (node.scrollLeft !== left) node.scrollLeft = left
        if (node.scrollTop !== top) node.scrollTop = top
      }
    }

    let overflowRaf = 0
    const scheduleBrandOverflow = () => {
      if (typeof requestAnimationFrame !== 'function') {
        syncBrandOverflow()
        return
      }
      if (overflowRaf) return
      overflowRaf = requestAnimationFrame(() => {
        overflowRaf = 0
        syncBrandOverflow()
      })
    }

    const update = (next: TitleBarProps) => {
      current = next
      appName.textContent = next.appName
      env.textContent = next.envLabel
      env.dataset.local = next.envLocal ? 'true' : 'false'
      titleEl.textContent = next.pageTitle ?? ''
      subtitleEl.textContent = next.pageSubtitle ?? ''
      subtitleEl.style.display = next.pageSubtitle ? '' : 'none'
      el.dataset.collapsed = String(Boolean(next.collapsed))
      el.dataset.maximized = String(Boolean(next.maximized))
      if (next.actions && next.actions !== actions.firstChild) {
        actions.replaceChildren(next.actions)
      } else if (!next.actions) {
        actions.replaceChildren()
      }
      scheduleBrandOverflow()
    }

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleBrandOverflow()) : undefined
    resizeObserver?.observe(el)

    update(props)
    return {
      el,
      update,
      dispose: () => {
        if (overflowRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(overflowRaf)
        overflowRaf = 0
        resizeObserver?.disconnect()
        nameTip.dispose()
      }
    }
  }
})

export interface SideNavProps {
  ariaLabel?: string
  expanded?: boolean
  expandable?: boolean
  items?: Node[]
  footer?: Node[]
  indicator?: Node
  onToggleExpand?: () => void
}

export const SideNav = defineComponent<SideNavProps, NoEvents>({
  name: 'SideNav',
  create(props) {
    const indicatorHost = h('div', { class: 'rdt-rail__indicator-host' })
    const items = h('div', { class: 'rdt-rail__items' })
    const footer = h('div', { class: 'rdt-rail__footer' })
    const toggle = h('button', {
      class: 'rdt-iconbtn rdt-rail__toggle',
      type: 'button'
    })
    const el = h(
      'nav',
      { class: 'rdt-rail', role: 'tablist', 'aria-label': props.ariaLabel ?? '调试工具面板' },
      [indicatorHost, items, h('div', { class: 'rdt-rail__spacer' }), footer, toggle]
    )
    let current = props
    const toggleTip = mount(Tooltip, { trigger: toggle, text: '展开导航', delay: 0, placement: 'right' })
    toggle.addEventListener('click', () => current.onToggleExpand?.())

    const update = (next: SideNavProps) => {
      current = next
      el.classList.toggle('is-expanded', Boolean(next.expanded))
      el.dataset.expanded = String(Boolean(next.expanded))
      if (next.ariaLabel) el.setAttribute('aria-label', next.ariaLabel)
      const expandable = next.expandable !== false
      toggle.hidden = !expandable
      clear(toggle)
      toggle.appendChild(icon(next.expanded ? 'panel-left' : 'panel-right', 13, 2))
      toggle.removeAttribute('title')
      const tipText = next.expanded ? '收起导航' : '展开导航'
      toggle.setAttribute('aria-label', tipText)
      toggleTip.setProps({ trigger: toggle, text: expandable ? tipText : '', delay: 0, placement: 'right' })
      toggle.setAttribute('aria-pressed', String(Boolean(next.expanded)))
      if (next.indicator && next.indicator !== indicatorHost.firstChild) {
        indicatorHost.replaceChildren(next.indicator)
      } else if (!next.indicator) {
        indicatorHost.replaceChildren()
      }
      items.replaceChildren(...(next.items ?? []))
      footer.replaceChildren(...(next.footer ?? []))
    }

    update(props)
    return { el, update, dispose: () => toggleTip.dispose() }
  }
})
