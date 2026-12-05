import { defineComponent, mount } from './component'
import { clear, h, icon } from './dom'
import type { DevtoolsAvatar } from '../types'
import { createMascot } from './mascot'
import { DEFAULT_AVATAR } from './mascot-avatars'
import { Tooltip } from './overlays'
import { tr } from '../i18n/active'

type NoEvents = Record<never, never>

/** 窗口按钮只有放大 / 还原与关闭（交互设计 6.2：缩小与胶囊已移除） */
export interface WindowControlsProps {
  maximized?: boolean
  onToggleMaximize?(): void
  onClose?(): void
}

export const WindowControls = defineComponent<WindowControlsProps, NoEvents>({
  name: 'WindowControls',
  create(props) {
    const maximize = h('button', { class: 'rdt-iconbtn rdt-window-controls__max', type: 'button' })
    const close = h('button', {
      class: 'rdt-iconbtn rdt-window-controls__close',
      type: 'button',
      // 面板没有全局 Escape 关闭（交互设计 6.2），提示不声明快捷键
      title: tr('common.close'),
      'aria-label': tr('common.close')
    }, icon('x', 13, 2))
    const el = h('div', { class: 'rdt-header__actions rdt-window-controls' }, [maximize, close])
    let current = props

    maximize.addEventListener('click', () => current.onToggleMaximize?.())
    close.addEventListener('click', () => current.onClose?.())

    const update = (next: WindowControlsProps) => {
      current = next
      clear(maximize)
      const label = next.maximized ? tr('shell.restore') : tr('shell.maximize')
      maximize.appendChild(icon(next.maximized ? 'minimize-2' : 'maximize-2', 13, 2))
      maximize.title = label
      maximize.setAttribute('aria-label', label)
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
  maximized?: boolean
  /** 品牌标的像素形象，默认 'faye' */
  avatar?: DevtoolsAvatar
  onDblClick?: (event: MouseEvent) => void
}

export const TitleBar = defineComponent<TitleBarProps, NoEvents>({
  name: 'TitleBar',
  create(props) {
    const mascot = createMascot({ avatar: props.avatar })
    const appName = h('span', { class: 'rdt-brand__name' })
    const env = h('span', { class: 'rdt-brand__env' })
    const titleEl = h('h2', { class: 'rdt-content__title' })
    const subtitleEl = h('p', { class: 'rdt-content__subtitle' })
    const actions = h('div', { class: 'rdt-title-bar__actions' })
    const brand = h('div', { class: 'rdt-brand' }, [
      h('span', { class: 'rdt-brand__mark' }, mascot.el),
      appName,
      env
    ])
    const el = h(
      'header',
      {
        class: 'rdt-panel__header rdt-title-bar',
        title: tr('shell.dragHint')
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
      mascot.setAvatar(next.avatar ?? DEFAULT_AVATAR)
      appName.textContent = next.appName
      env.textContent = next.envLabel
      env.dataset.local = next.envLocal ? 'true' : 'false'
      titleEl.textContent = next.pageTitle ?? ''
      subtitleEl.textContent = next.pageSubtitle ?? ''
      subtitleEl.style.display = next.pageSubtitle ? '' : 'none'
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
        mascot.dispose()
        if (overflowRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(overflowRaf)
        overflowRaf = 0
        resizeObserver?.disconnect()
        nameTip.dispose()
      }
    }
  }
})

/** 侧栏只有图标一种形态（交互设计 6.3：展开 / 收起已移除） */
export interface SideNavProps {
  ariaLabel?: string
  items?: Node[]
  footer?: Node[]
  indicator?: Node
}

export const SideNav = defineComponent<SideNavProps, NoEvents>({
  name: 'SideNav',
  create(props) {
    const indicatorHost = h('div', { class: 'rdt-rail__indicator-host' })
    const items = h('div', { class: 'rdt-rail__items' })
    const footer = h('div', { class: 'rdt-rail__footer' })
    const el = h(
      'nav',
      { class: 'rdt-rail', role: 'tablist', 'aria-label': props.ariaLabel ?? tr('shell.panelLabel') },
      [indicatorHost, items, h('div', { class: 'rdt-rail__spacer' }), footer]
    )

    const update = (next: SideNavProps) => {
      if (next.ariaLabel) el.setAttribute('aria-label', next.ariaLabel)
      if (next.indicator && next.indicator !== indicatorHost.firstChild) {
        indicatorHost.replaceChildren(next.indicator)
      } else if (!next.indicator) {
        indicatorHost.replaceChildren()
      }
      items.replaceChildren(...(next.items ?? []))
      footer.replaceChildren(...(next.footer ?? []))
    }

    update(props)
    return { el, update }
  }
})
