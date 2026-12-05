import { isFocusInsideDevtools, openPanel } from '../devtools-host'
import { COMPONENTS_CATALOG, COMPONENT_GROUPS } from '../data/components-catalog'
import { GUIDES } from '../data/guides'
import { RECIPES } from '../data/recipes'
import {
  getState,
  navigate,
  THEME_OPTIONS,
  uiText,
  updatePreferences,
  type PlaygroundRoute
} from '../state'
import { el } from '../utils/ui-helpers'

function renderBrandSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  const bg = document.createElementNS(ns, 'rect')
  bg.setAttribute('x', '0')
  bg.setAttribute('y', '1')
  bg.setAttribute('width', '16')
  bg.setAttribute('height', '14')
  bg.setAttribute('rx', '3')
  bg.setAttribute('fill', '#3b82f6')
  const visor = document.createElementNS(ns, 'rect')
  visor.setAttribute('x', '3')
  visor.setAttribute('y', '5')
  visor.setAttribute('width', '10')
  visor.setAttribute('height', '5')
  visor.setAttribute('rx', '1')
  visor.setAttribute('fill', '#edf2f7')
  const e1 = document.createElementNS(ns, 'rect')
  e1.setAttribute('x', '5')
  e1.setAttribute('y', '7')
  e1.setAttribute('width', '2')
  e1.setAttribute('height', '2')
  e1.setAttribute('fill', '#0e1117')
  const e2 = document.createElementNS(ns, 'rect')
  e2.setAttribute('x', '9')
  e2.setAttribute('y', '7')
  e2.setAttribute('width', '2')
  e2.setAttribute('height', '2')
  e2.setAttribute('fill', '#0e1117')
  svg.append(bg, visor, e1, e2)
  return svg
}

interface SearchEntry {
  group: string
  title: string
  badge: string
  keywords: string
  action: () => void
}

function getSearchEntries(): SearchEntry[] {
  const entries: SearchEntry[] = []
  for (const c of COMPONENTS_CATALOG) {
    const grp = COMPONENT_GROUPS.find((g) => g.id === c.group)
    entries.push({
      group: '内置组件',
      title: `${c.name} · ${c.zhName}`,
      badge: grp?.labelZh ?? '',
      keywords: `${c.name} ${c.zhName} ${c.adapterName} ${c.id} ${c.summary}`,
      action: () => navigate({ section: 'components', slug: c.id })
    })
  }
  for (const g of GUIDES) {
    entries.push({
      group: '指南与案例',
      title: `接入指南 · ${g.shortTitle}`,
      badge: `指南 ${g.order}`,
      keywords: `${g.title} ${g.shortTitle} ${g.slug}`,
      action: () => navigate({ section: 'guide', slug: g.slug })
    })
  }
  for (const r of RECIPES) {
    entries.push({
      group: '指南与案例',
      title: `实战案例 · ${r.title}`,
      badge: `案例 ${r.tabNum}`,
      keywords: `${r.title} ${r.tabLabel} ${r.slug}`,
      action: () => navigate({ section: 'recipes', slug: r.slug })
    })
  }
  entries.push({
    group: '快捷动作',
    title: '切换深浅模式（Dark / Light）',
    badge: '外观',
    keywords: 'dark light theme mode 深色 浅色 外观',
    action: () => {
      const s = getState()
      updatePreferences({ mode: s.mode === 'dark' ? 'light' : 'dark' })
    }
  })
  entries.push({
    group: '快捷动作',
    title: '打开实时 DevTools 面板',
    badge: '面板',
    keywords: 'devtools open panel 体验 面板',
    action: () => openPanel()
  })
  return entries
}

let searchModalEl: HTMLElement | null = null
let searchClosingTimer: number | null = null
let drawerEl: HTMLElement | null = null
let appearanceOpen = false
let activeNavbarSync: (() => void) | null = null
let activePopoverRef: { pop: HTMLElement; btn: HTMLElement } | null = null

export function closeAppearancePopover(): void {
  appearanceOpen = false
  if (activePopoverRef) {
    activePopoverRef.pop.classList.remove('is-open')
    activePopoverRef.btn.setAttribute('aria-expanded', 'false')
  }
}

export function syncNavbarInPlace(): void {
  activeNavbarSync?.()
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    if (!appearanceOpen) return
    const target = e.target
    if (target instanceof Element && target.closest('.pg-appearance-wrap')) return
    closeAppearancePopover()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appearanceOpen) closeAppearancePopover()
  })
}

export function closeSearchModal(instant = false): void {
  if (!searchModalEl) return
  const target = searchModalEl
  searchModalEl = null
  if (searchClosingTimer) {
    window.clearTimeout(searchClosingTimer)
    searchClosingTimer = null
  }
  if (instant) {
    target.remove()
    return
  }
  target.classList.add('is-leaving')
  searchClosingTimer = window.setTimeout(() => {
    target.remove()
    searchClosingTimer = null
  }, 140)
}

export function openSearchModal(): void {
  if (searchModalEl) return
  if (searchClosingTimer) {
    window.clearTimeout(searchClosingTimer)
    searchClosingTimer = null
  }
  const all = getSearchEntries()
  let query = ''
  let activeIdx = 0
  let visible: SearchEntry[] = []

  const listEl = el('div', { className: 'pg-search-modal__list' })

  const renderList = () => {
    const q = query.trim().toLowerCase()
    if (q) {
      visible = all.filter((item) => `${item.title} ${item.keywords} ${item.badge}`.toLowerCase().includes(q)).slice(0, 14)
    } else {
      // 默认展示：代表组件 + 指南案例 + 快捷动作（对照方案 B 05 设计稿）
      visible = [
        all.find((x) => x.title.startsWith('Toggle'))!,
        all.find((x) => x.title.startsWith('Switch'))!,
        all.find((x) => x.title.startsWith('接入指南'))!,
        all.find((x) => x.title.startsWith('实战案例'))!,
        ...all.filter((x) => x.group === '快捷动作')
      ].filter(Boolean)
    }
    if (activeIdx >= visible.length) activeIdx = Math.max(0, visible.length - 1)
    listEl.innerHTML = ''
    if (!visible.length) {
      listEl.appendChild(
        el('div', {
          style: 'padding:24px;text-align:center;color:var(--rdt-text-tertiary);font-size:12.5px;',
          text: uiText('noResults')
        })
      )
      return
    }
    let lastGroup = ''
    visible.forEach((item, idx) => {
      if (item.group !== lastGroup) {
        lastGroup = item.group
        listEl.appendChild(el('div', { className: 'pg-search-modal__group', text: item.group }))
      }
      const btn = el(
        'button',
        {
          type: 'button',
          className: 'pg-search-modal__item',
          'aria-selected': String(idx === activeIdx),
          onClick: () => {
            closeSearchModal(true)
            item.action()
          }
        },
        [
          el('span', {
            style: `font-size:12.5px;font-weight:${idx === activeIdx ? '600' : '400'};color:${idx === activeIdx ? 'var(--rdt-text)' : 'var(--rdt-text-secondary)'};`,
            text: item.title
          }),
          el('span', {
            style: `font-size:11px;color:${idx === activeIdx ? 'var(--rdt-accent-text)' : 'var(--rdt-text-tertiary)'};`,
            text: idx === activeIdx ? `${item.badge} ↵` : item.badge
          })
        ]
      )
      listEl.appendChild(btn)
    })
  }

  const input = el('input', {
    type: 'text',
    className: 'pg-search-modal__input',
    placeholder: uiText('searchTitle'),
    'aria-label': uiText('searchPlaceholder')
  })

  input.addEventListener('input', () => {
    query = input.value
    activeIdx = 0
    renderList()
  })

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (visible.length) {
        activeIdx = (activeIdx + 1) % visible.length
        renderList()
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (visible.length) {
        activeIdx = (activeIdx - 1 + visible.length) % visible.length
        renderList()
      }
    } else if (e.key === 'Enter') {
      const picked = visible[activeIdx]
      if (picked) {
        e.preventDefault()
        closeSearchModal(true)
        picked.action()
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      closeSearchModal()
    }
  })

  const modal = el('div', { className: 'pg-search-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': uiText('searchPlaceholder') }, [
    el('div', { className: 'pg-search-modal__input-row' }, [
      el('span', { style: 'color:var(--rdt-accent-text);display:inline-flex;align-items:center;' }, [
        (() => {
          const ic = renderSearchSvg()
          ic.removeAttribute('class')
          ic.setAttribute('width', '14')
          ic.setAttribute('height', '14')
          return ic
        })()
      ]),
      input,
      el('button', {
        type: 'button',
        className: 'pg-kbd-esc',
        text: 'ESC',
        onClick: () => closeSearchModal()
      })
    ]),
    listEl,
    el('div', {
      className: 'pg-search-modal__footer',
      text: '↑↓ 选择 · ↵ 跳转 · 焦点在 DevTools 面板内时 ⌘K 唤起面板命令板'
    })
  ])

  const backdrop = el('div', { className: 'pg-modal-backdrop' }, [modal])
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeSearchModal()
  })

  searchModalEl = backdrop
  ;(document.getElementById('app') ?? document.body).appendChild(backdrop)
  renderList()
  input.focus()
}

export function initGlobalSearchShortcut(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      if (isFocusInsideDevtools()) return
      e.preventDefault()
      if (searchModalEl) closeSearchModal()
      else openSearchModal()
    }
  }
  window.addEventListener('keydown', onKeyDown)
  return () => window.removeEventListener('keydown', onKeyDown)
}

export function closeMobileDrawer(): void {
  drawerEl?.remove()
  drawerEl = null
}

export function restoreMobileDrawerIfOpen(): void {
  if (!drawerEl) return
  drawerEl = null
  openMobileDrawer()
}

function renderSearchSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '12')
  svg.setAttribute('height', '12')
  svg.setAttribute('viewBox', '0 0 14 14')
  svg.setAttribute('class', 'pg-search-btn__icon')
  svg.setAttribute('aria-hidden', 'true')
  const c = document.createElementNS(ns, 'circle')
  c.setAttribute('cx', '6')
  c.setAttribute('cy', '6')
  c.setAttribute('r', '4.2')
  c.setAttribute('fill', 'none')
  c.setAttribute('stroke', 'currentColor')
  c.setAttribute('stroke-width', '1.4')
  const l = document.createElementNS(ns, 'line')
  l.setAttribute('x1', '9.2')
  l.setAttribute('y1', '9.2')
  l.setAttribute('x2', '12.5')
  l.setAttribute('y2', '12.5')
  l.setAttribute('stroke', 'currentColor')
  l.setAttribute('stroke-width', '1.4')
  l.setAttribute('stroke-linecap', 'round')
  svg.append(c, l)
  return svg
}

function renderModeSvg(mode: 'dark' | 'light'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '12')
  svg.setAttribute('height', '12')
  svg.setAttribute('viewBox', '0 0 14 14')
  svg.setAttribute('aria-hidden', 'true')
  if (mode === 'dark') {
    const p = document.createElementNS(ns, 'path')
    p.setAttribute('d', 'M8.5 2.5A4.8 4.8 0 1 0 12.2 9.4 3.8 3.8 0 1 1 8.5 2.5Z')
    p.setAttribute('fill', 'currentColor')
    svg.appendChild(p)
  } else {
    const c = document.createElementNS(ns, 'circle')
    c.setAttribute('cx', '7')
    c.setAttribute('cy', '7')
    c.setAttribute('r', '2.8')
    c.setAttribute('fill', 'none')
    c.setAttribute('stroke', 'currentColor')
    c.setAttribute('stroke-width', '1.4')
    svg.appendChild(c)
    for (const [x1, y1, x2, y2] of [
      [7, 1.4, 7, 2.8],
      [7, 11.2, 7, 12.6],
      [1.4, 7, 2.8, 7],
      [11.2, 7, 12.6, 7],
      [3.0, 3.0, 4.0, 4.0],
      [10.0, 10.0, 11.0, 11.0],
      [11.0, 3.0, 10.0, 4.0],
      [4.0, 10.0, 3.0, 11.0]
    ]) {
      const ray = document.createElementNS(ns, 'line')
      ray.setAttribute('x1', String(x1))
      ray.setAttribute('y1', String(y1))
      ray.setAttribute('x2', String(x2))
      ray.setAttribute('y2', String(y2))
      ray.setAttribute('stroke', 'currentColor')
      ray.setAttribute('stroke-width', '1.3')
      ray.setAttribute('stroke-linecap', 'round')
      svg.appendChild(ray)
    }
  }
  return svg
}

function buildAppearanceRows(s = getState()): HTMLElement[] {
  return [
    el('div', { className: 'pg-appearance-row pg-appearance-row--divided' }, [
      el('span', { text: '主题色' }),
      el(
        'div',
        { className: 'pg-theme-dots', role: 'group', 'aria-label': '主题色' },
        THEME_OPTIONS.map((t) =>
          el(
            'button',
            {
              type: 'button',
              className: 'pg-theme-dot',
              title: s.locale === 'en-US' ? t.labelEn : t.labelZh,
              'aria-label': t.labelZh,
              'aria-pressed': String(s.theme === t.id),
              onClick: () => updatePreferences({ theme: t.id })
            },
            [el('span', { style: `background:${t.color};` })]
          )
        )
      )
    ]),
    el('div', { className: 'pg-appearance-row' }, [
      el('span', { text: '深浅模式' }),
      el('div', { className: 'pg-seg-mini' }, [
        el('button', {
          type: 'button',
          className: 'pg-seg-mini__btn',
          'aria-pressed': String(s.mode === 'dark'),
          text: 'Dark',
          onClick: () => updatePreferences({ mode: 'dark' })
        }),
        el('button', {
          type: 'button',
          className: 'pg-seg-mini__btn',
          'aria-pressed': String(s.mode === 'light'),
          text: 'Light',
          onClick: () => updatePreferences({ mode: 'light' })
        })
      ])
    ]),
    el('div', { className: 'pg-appearance-row' }, [
      el('span', { text: '视图档位' }),
      el(
        'div',
        { className: 'pg-seg-mini' },
        (['sm', 'md', 'lg'] as const).map((sz) =>
          el('button', {
            type: 'button',
            className: 'pg-seg-mini__btn',
            'aria-pressed': String(s.size === sz),
            text: sz.toUpperCase(),
            onClick: () => updatePreferences({ size: sz })
          })
        )
      )
    ])
  ]
}

function buildLanguageRow(s = getState()): HTMLElement {
  return el('div', { className: 'pg-appearance-row' }, [
    el('span', { text: '语言' }),
    el('div', { className: 'pg-seg-mini' }, [
      el('button', {
        type: 'button',
        className: 'pg-seg-mini__btn',
        'aria-pressed': String(s.locale === 'zh-CN'),
        text: '中文',
        onClick: () => updatePreferences({ locale: 'zh-CN' })
      }),
      el('button', {
        type: 'button',
        className: 'pg-seg-mini__btn',
        'aria-pressed': String(s.locale === 'en-US'),
        text: 'EN',
        onClick: () => updatePreferences({ locale: 'en-US' })
      })
    ])
  ])
}

function openMobileDrawer(): void {
  if (drawerEl) {
    closeMobileDrawer()
    return
  }
  const s = getState()
  const panel = el('div', { className: 'pg-drawer-panel', role: 'dialog', 'aria-label': 'Navigation' })

  const navRow = el('div', { style: 'display:grid;grid-template-columns:repeat(2,1fr);gap:6px;' })
  const sections: Array<{ id: PlaygroundRoute['section']; label: string; slug: string }> = [
    { id: 'overview', label: '总览', slug: '' },
    { id: 'guide', label: '指南', slug: 'quickstart' },
    { id: 'recipes', label: '案例', slug: 'env-config' },
    { id: 'components', label: '组件', slug: 'button' }
  ]
  for (const sec of sections) {
    navRow.appendChild(
      el('button', {
        type: 'button',
        className: 'pg-sidebar__item',
        'aria-current': s.route.section === sec.id ? 'page' : 'false',
        text: sec.label,
        onClick: () => {
          closeMobileDrawer()
          navigate({ section: sec.id, slug: sec.slug })
        }
      })
    )
  }
  panel.appendChild(navRow)
  panel.appendChild(
    el(
      'div',
      { style: 'padding:10px 0;border-top:1px solid var(--rdt-border-subtle);border-bottom:1px solid var(--rdt-border-subtle);display:flex;flex-direction:column;gap:10px;' },
      [...buildAppearanceRows(s), buildLanguageRow(s)]
    )
  )

  if (s.route.section === 'guide') {
    panel.appendChild(el('div', { className: 'pg-sidebar__group-title', text: '接入指南' }))
    for (const g of GUIDES) {
      panel.appendChild(
        el('button', {
          type: 'button',
          className: 'pg-sidebar__item',
          'aria-current': s.route.slug === g.slug ? 'page' : 'false',
          text: `${g.order} ${g.shortTitle}`,
          onClick: () => {
            closeMobileDrawer()
            navigate({ section: 'guide', slug: g.slug })
          }
        })
      )
    }
  } else if (s.route.section === 'recipes') {
    panel.appendChild(el('div', { className: 'pg-sidebar__group-title', text: '实战案例' }))
    for (const r of RECIPES) {
      panel.appendChild(
        el('button', {
          type: 'button',
          className: 'pg-sidebar__item',
          'aria-current': s.route.slug === r.slug ? 'page' : 'false',
          text: r.tabLabel,
          onClick: () => {
            closeMobileDrawer()
            navigate({ section: 'recipes', slug: r.slug })
          }
        })
      )
    }
  } else {
    for (const grp of COMPONENT_GROUPS) {
      panel.appendChild(el('div', { className: 'pg-sidebar__group-title', text: `${grp.labelZh} (${grp.count})` }))
      for (const c of COMPONENTS_CATALOG.filter((x) => x.group === grp.id)) {
        panel.appendChild(
          el('button', {
            type: 'button',
            className: 'pg-sidebar__item',
            'aria-current': s.route.section === 'components' && s.route.slug === c.id ? 'page' : 'false',
            text: c.name,
            onClick: () => {
              closeMobileDrawer()
              navigate({ section: 'components', slug: c.id })
            }
          })
        )
      }
    }
  }

  const backdrop = el('div', { className: 'pg-drawer-backdrop' }, [panel])
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeMobileDrawer()
  })
  drawerEl = backdrop
  ;(document.getElementById('app') ?? document.body).appendChild(backdrop)
}

export function renderNavbar(): HTMLElement {
  const appearanceWrap = el('div', { className: 'pg-appearance-wrap' })
  const appearancePop = el('div', {
    className: appearanceOpen ? 'pg-appearance-popover is-open' : 'pg-appearance-popover'
  })
  const appearanceDot = el('span', { className: 'pg-appearance-dot' })
  const appearanceModeSlot = el('span', { style: 'display:inline-flex;align-items:center;' })

  const appearanceBtn = el(
    'button',
    {
      type: 'button',
      className: 'pg-appearance-btn',
      title: '外观设置',
      'aria-label': '外观设置',
      'aria-expanded': String(appearanceOpen),
      onClick: () => {
        appearanceOpen = !appearanceOpen
        appearancePop.classList.toggle('is-open', appearanceOpen)
        appearanceBtn.setAttribute('aria-expanded', String(appearanceOpen))
      }
    },
    [appearanceDot, appearanceModeSlot]
  )

  const langBtn = el('button', {
    type: 'button',
    className: 'pg-lang-btn',
    title: '切换语言 zh-CN / en-US',
    'aria-label': '切换语言',
    onClick: () => updatePreferences({ locale: getState().locale === 'zh-CN' ? 'en-US' : 'zh-CN' })
  })

  const navConfig: Array<{ section: PlaygroundRoute['section']; slug: string; zh: string; en: string }> = [
    { section: 'overview', slug: '', zh: '总览', en: 'Overview' },
    { section: 'guide', slug: 'quickstart', zh: '指南', en: 'Guide' },
    { section: 'recipes', slug: 'env-config', zh: '案例', en: 'Recipes' },
    { section: 'components', slug: 'button', zh: '组件', en: 'Components' }
  ]

  const navBtns = navConfig.map((item) =>
    el('button', {
      type: 'button',
      className: 'pg-nav-tab',
      onClick: () => navigate({ section: item.section, slug: item.slug })
    })
  )

  const panelDesktopBtn = el('button', {
    type: 'button',
    className: 'pg-cta-panel pg-cta-panel--desktop',
    onClick: () => openPanel()
  })

  const syncNavbar = () => {
    const cur = getState()
    const activeTheme = THEME_OPTIONS.find((t) => t.id === cur.theme) ?? THEME_OPTIONS[0]
    appearanceDot.style.background = activeTheme.color
    appearanceModeSlot.replaceChildren(renderModeSvg(cur.mode))
    appearancePop.replaceChildren(...buildAppearanceRows(cur))
    langBtn.textContent = cur.locale === 'en-US' ? 'EN' : '中文'
    navBtns.forEach((btn, i) => {
      const cfg = navConfig[i]
      btn.textContent = cur.locale === 'en-US' ? cfg.en : cfg.zh
      btn.setAttribute('aria-current', cur.route.section === cfg.section ? 'page' : 'false')
    })
    panelDesktopBtn.textContent = uiText('openPanel')
  }

  syncNavbar()
  activeNavbarSync = syncNavbar
  activePopoverRef = { pop: appearancePop, btn: appearanceBtn }
  appearanceWrap.append(appearanceBtn, appearancePop)

  return el('header', { className: 'pg-navbar' }, [
    el('div', { className: 'pg-navbar__inner' }, [
      el('div', { className: 'pg-navbar__left' }, [
        el('button', {
          type: 'button',
          className: 'pg-menu-btn',
          'aria-label': '菜单',
          text: '☰',
          onClick: openMobileDrawer
        }),
        el(
          'a',
          {
            href: '/',
            className: 'pg-brand',
            onClick: (e) => {
              e.preventDefault()
              navigate({ section: 'overview', slug: '' })
            }
          },
          [renderBrandSvg(), el('span', { text: '@rinova/devtools' })]
        ),
        el('nav', { className: 'pg-nav-tabs', 'aria-label': '主导航' }, navBtns)
      ]),
      el('div', { className: 'pg-navbar__right' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'pg-search-btn',
            'aria-label': '搜索文档与组件',
            onClick: openSearchModal
          },
          [renderSearchSvg(), el('span', { text: '⌘K' })]
        ),
        langBtn,
        appearanceWrap,
        panelDesktopBtn,
        el('button', {
          type: 'button',
          className: 'pg-cta-panel pg-cta-panel--mobile',
          'aria-label': uiText('openPanel'),
          text: '●',
          onClick: () => openPanel()
        })
      ])
    ])
  ])
}
