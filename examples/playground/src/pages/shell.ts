import { isFocusInsideDevtools, openPanel } from '../devtools-host'
import {
  COMPONENTS_CATALOG,
  COMPONENT_GROUPS,
  findComponentMeta,
  type ComponentGroupId
} from '../data/components-catalog'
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

function moveBar(container: HTMLElement | null, bar: HTMLElement | null, activeSel: string, instant = false): void {
  if (!container || !bar) return
  const act = container.querySelector<HTMLElement>(activeSel)
  if (!act || act.offsetWidth === 0) return
  if (instant) bar.style.transition = 'none'
  bar.style.width = `${act.offsetWidth}px`
  bar.style.transform = `translateX(${act.offsetLeft}px)`
  if (instant) {
    void bar.offsetWidth
    bar.style.transition = ''
  }
}

interface SearchEntry {
  group: string
  title: string
  badge: string
  keywords: string
  action: () => void
}

function getSearchEntries(): SearchEntry[] {
  const s = getState()
  const isEn = s.locale === 'en-US'
  const entries: SearchEntry[] = []

  for (const c of COMPONENTS_CATALOG) {
    const grp = COMPONENT_GROUPS.find((g) => g.id === c.group)
    entries.push({
      group: isEn ? 'Components' : '内置组件',
      title: isEn ? `${c.name} · ${c.adapterName}` : `${c.name} · ${c.zhName}`,
      badge: (isEn ? grp?.labelEn : grp?.labelZh) ?? '',
      keywords: `${c.name} ${c.zhName} ${c.adapterName} ${c.id} ${c.summary}`,
      action: () => navigate({ section: 'components', slug: c.id })
    })
  }

  for (const g of GUIDES) {
    entries.push({
      group: isEn ? 'Guides & Recipes' : '指南与案例',
      title: isEn ? `Guide ${g.order} · ${g.shortTitle}` : `接入指南 · ${g.shortTitle}`,
      badge: `${isEn ? 'GUIDE' : '指南'} ${g.order}`,
      keywords: `${g.title} ${g.shortTitle} ${g.slug}`,
      action: () => navigate({ section: 'guide', slug: g.slug })
    })
  }

  for (const r of RECIPES) {
    entries.push({
      group: isEn ? 'Guides & Recipes' : '指南与案例',
      title: isEn ? `Showcase · ${r.title}` : `实战案例 · ${r.title}`,
      badge: `${isEn ? 'CASE' : '案例'} ${r.tabNum}`,
      keywords: `${r.title} ${r.tabLabel} ${r.slug}`,
      action: () => navigate({ section: 'recipes', slug: r.slug })
    })
  }

  entries.push({
    group: isEn ? 'Quick Actions' : '快捷动作',
    title: isEn ? 'Switch Language (中文 / English)' : '切换语言（中文 / English）',
    badge: 'I18N',
    keywords: 'lang language i18n 中文 english',
    action: () => updatePreferences({ locale: getState().locale === 'zh-CN' ? 'en-US' : 'zh-CN' })
  })

  entries.push({
    group: isEn ? 'Quick Actions' : '快捷动作',
    title: isEn ? 'Toggle Dark / Light Mode' : '切换深浅模式（Dark / Light）',
    badge: 'MODE',
    keywords: 'dark light theme mode 深色 浅色 外观',
    action: () => updatePreferences({ mode: getState().mode === 'dark' ? 'light' : 'dark' })
  })

  entries.push({
    group: isEn ? 'Quick Actions' : '快捷动作',
    title: isEn ? 'Open Live DevTools Panel' : '打开实时 DevTools 面板',
    badge: 'PANEL',
    keywords: 'devtools open panel 体验 面板',
    action: () => openPanel()
  })

  return entries
}

let cmdBdEl: HTMLElement | null = null
let cmdInputEl: HTMLInputElement | null = null
let cmdListEl: HTMLElement | null = null
let cmdFooterEl: HTMLElement | null = null
let cmdVisible: SearchEntry[] = []
let cmdActiveIdx = 0

function renderCmdList(query: string): void {
  if (!cmdListEl) return
  const all = getSearchEntries()
  const q = query.trim().toLowerCase()

  if (q) {
    cmdVisible = all
      .filter((item) => `${item.title} ${item.keywords} ${item.badge}`.toLowerCase().includes(q))
      .slice(0, 16)
  } else {
    cmdVisible = [
      all.find((x) => x.title.startsWith('Toggle'))!,
      all.find((x) => x.title.startsWith('Table'))!,
      all.find((x) => x.keywords.includes('quickstart'))!,
      all.find((x) => x.keywords.includes('network-diagnostics'))!,
      ...all.filter((x) => x.badge === 'I18N' || x.badge === 'MODE' || x.badge === 'PANEL')
    ].filter(Boolean)
  }

  if (cmdActiveIdx >= cmdVisible.length) cmdActiveIdx = Math.max(0, cmdVisible.length - 1)
  cmdListEl.innerHTML = ''

  if (!cmdVisible.length) {
    cmdListEl.appendChild(el('div', { className: 'cmd-empty', text: uiText('searchEmpty') }))
    return
  }

  let lastGroup = ''
  cmdVisible.forEach((item, idx) => {
    if (item.group !== lastGroup) {
      lastGroup = item.group
      cmdListEl!.appendChild(el('div', { className: 'cmd-group', text: item.group }))
    }
    const isAct = idx === cmdActiveIdx
    cmdListEl!.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: isAct ? 'cmd-it active' : 'cmd-it',
          onClick: () => {
            closeSearchModal()
            item.action()
          }
        },
        [
          el('span', { text: item.title }),
          el('span', {
            className: 'cmd-it__tag',
            style: isAct ? 'color:var(--accent-text);' : undefined,
            text: isAct ? `${item.badge} ↵` : item.badge
          })
        ]
      )
    )
  })
}

function ensureCmdModal(): HTMLElement {
  if (cmdBdEl) return cmdBdEl

  cmdInputEl = el('input', {
    type: 'text',
    className: 'cmd-in',
    placeholder: uiText('searchPlaceholder'),
    'aria-label': uiText('searchPlaceholder')
  })
  cmdListEl = el('div', { className: 'cmd-list' })
  cmdFooterEl = el('div', { className: 'cmd-foot', text: uiText('searchHint') })

  cmdInputEl.addEventListener('input', () => {
    cmdActiveIdx = 0
    renderCmdList(cmdInputEl!.value)
  })

  cmdInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (cmdVisible.length) {
        cmdActiveIdx = (cmdActiveIdx + 1) % cmdVisible.length
        renderCmdList(cmdInputEl!.value)
        cmdListEl?.querySelector<HTMLElement>('.cmd-it.active')?.scrollIntoView({ block: 'nearest' })
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (cmdVisible.length) {
        cmdActiveIdx = (cmdActiveIdx - 1 + cmdVisible.length) % cmdVisible.length
        renderCmdList(cmdInputEl!.value)
        cmdListEl?.querySelector<HTMLElement>('.cmd-it.active')?.scrollIntoView({ block: 'nearest' })
      }
    } else if (e.key === 'Enter') {
      const picked = cmdVisible[cmdActiveIdx]
      if (picked) {
        e.preventDefault()
        closeSearchModal()
        picked.action()
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      closeSearchModal()
    }
  })

  const box = el('div', { className: 'cmd-box', role: 'dialog', 'aria-modal': 'true' }, [
    cmdInputEl,
    cmdListEl,
    cmdFooterEl
  ])

  const backdrop = el('div', { className: 'cmd-bd' }, [box])
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeSearchModal()
  })

  cmdBdEl = backdrop
  ;(document.getElementById('app') ?? document.body).appendChild(backdrop)
  return backdrop
}

export function openSearchModal(): void {
  const bd = ensureCmdModal()
  cmdActiveIdx = 0
  if (cmdInputEl) {
    cmdInputEl.value = ''
    cmdInputEl.placeholder = uiText('searchPlaceholder')
    cmdInputEl.setAttribute('aria-label', uiText('searchPlaceholder'))
  }
  if (cmdFooterEl) cmdFooterEl.textContent = uiText('searchHint')
  renderCmdList('')
  bd.classList.add('open')
  window.setTimeout(() => cmdInputEl?.focus(), 40)
}

export function closeSearchModal(): void {
  cmdBdEl?.classList.remove('open')
}

export function initGlobalSearchShortcut(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      if (isFocusInsideDevtools()) return
      e.preventDefault()
      if (cmdBdEl?.classList.contains('open')) closeSearchModal()
      else openSearchModal()
    } else if (e.key === 'Escape') {
      closeSearchModal()
      closeMatrixDrawer()
    }
  }
  window.addEventListener('keydown', onKeyDown)
  return () => window.removeEventListener('keydown', onKeyDown)
}

/* ================= SWISS SHELL CONTROLLER ================= */

export interface SwissShellHandle {
  topbar: HTMLElement
  compRuler: HTMLElement
  sync(instant?: boolean): void
  dispose(): void
}

let activeMatrixClose: (() => void) | null = null

export function closeMatrixDrawer(): void {
  activeMatrixClose?.()
}

function buildChevronSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '10')
  svg.setAttribute('height', '10')
  svg.setAttribute('viewBox', '0 0 12 12')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', 'M2.5 4.5L6 8L9.5 4.5')
  path.setAttribute('stroke-linecap', 'square')
  svg.appendChild(path)
  return svg
}

export function createSwissShell(): SwissShellHandle {
  /* --- 1. Primary 44px Topbar --- */
  const brandBtn = el(
    'button',
    {
      type: 'button',
      className: 'strip-brand',
      onClick: () => navigate({ section: 'overview', slug: '' })
    },
    [el('span', { className: 'brand-dot' }), el('span', { text: '@rinova/devtools' })]
  )

  const navConfig: ReadonlyArray<{
    section: PlaygroundRoute['section']
    slug: string
    idx: string
    labelKey: 'navOverview' | 'navGuide' | 'navComponents' | 'navRecipes'
  }> = [
    { section: 'overview', slug: '', idx: '01', labelKey: 'navOverview' },
    { section: 'guide', slug: 'quickstart', idx: '02', labelKey: 'navGuide' },
    { section: 'components', slug: 'toggle', idx: '03', labelKey: 'navComponents' },
    { section: 'recipes', slug: 'network-diagnostics', idx: '04', labelKey: 'navRecipes' }
  ]

  const mainNavBar = el('div', { className: 'slide-bar' })
  const mainNavBtns = navConfig.map((item) => {
    const labelSpan = el('span', { text: uiText(item.labelKey) })
    const btn = el(
      'button',
      {
        type: 'button',
        'data-v': item.section,
        onClick: () => navigate({ section: item.section, slug: item.slug })
      },
      [el('span', { className: 'nav-idx', text: item.idx }), labelSpan]
    )
    return { btn, labelSpan, item }
  })

  const mainNav = el('nav', { className: 'strip-nav', 'aria-label': '主导航' }, [
    ...mainNavBtns.map((x) => x.btn),
    mainNavBar
  ])

  const swatchBtns = THEME_OPTIONS.map((t) =>
    el('button', {
      type: 'button',
      className: 'swatch',
      style: `background:${t.color};`,
      title: t.id,
      'aria-label': `Theme ${t.id}`,
      onClick: () => updatePreferences({ theme: t.id })
    })
  )

  const langBtn = el('button', {
    type: 'button',
    className: 'strip-btn',
    onClick: () => updatePreferences({ locale: getState().locale === 'zh-CN' ? 'en-US' : 'zh-CN' })
  })

  const modeBtn = el('button', {
    type: 'button',
    className: 'strip-btn',
    onClick: () => updatePreferences({ mode: getState().mode === 'dark' ? 'light' : 'dark' })
  })

  const cmdBtn = el('button', {
    type: 'button',
    className: 'strip-btn',
    text: '⌘K',
    'aria-label': 'Command Search',
    onClick: () => openSearchModal()
  })

  const githubSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>'
  const githubLink = el('a', {
    className: 'strip-btn strip-btn-github',
    href: 'https://github.com/jove-rina/rinova-devtools',
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': 'GitHub Repository',
    title: 'GitHub · jove-rina/rinova-devtools'
  })
  githubLink.innerHTML = `${githubSvg}<span>GitHub</span>`

  const topbar = el('header', { className: 'top-strip' }, [
    el('div', { className: 'strip-left' }, [brandBtn, mainNav]),
    el('div', { className: 'strip-right' }, [
      el('div', { className: 'strip-cell', role: 'group', 'aria-label': 'Themes' }, swatchBtns),
      langBtn,
      modeBtn,
      cmdBtn,
      githubLink
    ])
  ])

  /* --- 2. Secondary 36px Component Ruler --- */
  const groupTabBar = el('div', { className: 'slide-bar' })
  const groupBtns = COMPONENT_GROUPS.map((grp) => {
    const labelSpan = el('span')
    const countSpan = el('span', { className: 'g-cnt', text: String(grp.count) })
    const btn = el(
      'button',
      {
        type: 'button',
        className: 'g-tab',
        'data-group': grp.id,
        onClick: () => {
          const s = getState()
          const curMeta = findComponentMeta(s.route.slug)
          if (curMeta.group === grp.id) return
          const first = COMPONENTS_CATALOG.find((c) => c.group === grp.id)
          if (first) navigate({ section: 'components', slug: first.id })
        }
      },
      [labelSpan, countSpan]
    )
    return { btn, labelSpan, grp }
  })

  const groupTabs = el('div', { className: 'group-tabs' }, [
    ...groupBtns.map((x) => x.btn),
    groupTabBar
  ])

  const swissStamp = el('div', { className: 'swiss-stamp' })
  const compTrack = el('div', { className: 'comp-track' }, [swissStamp])
  const compTrackWrap = el('div', { className: 'comp-track-wrap' }, [compTrack])

  let matrixOpen = false
  let matrixFilter = ''
  const matrixToggleLabel = el('span', { text: `${uiText('all34')} ${COMPONENTS_CATALOG.length}` })
  const matrixToggleBtn = el(
    'button',
    {
      type: 'button',
      className: 'all-index-btn',
      'aria-expanded': 'false',
      onClick: () => {
        matrixOpen = !matrixOpen
        matrixDrawer.classList.toggle('open', matrixOpen)
        matrixToggleBtn.classList.toggle('open', matrixOpen)
        matrixToggleBtn.setAttribute('aria-expanded', String(matrixOpen))
        if (matrixOpen) {
          window.setTimeout(() => matrixSearchInput.focus(), 80)
        }
      }
    },
    [matrixToggleLabel, buildChevronSvg()]
  )

  const matrixSearchInput = el('input', {
    type: 'text',
    className: 'matrix-search',
    placeholder: uiText('matrixPlaceholder')
  })
  const matrixHintSpan = el('span', { className: 'matrix-hint', text: uiText('escHint') })
  const matrixGrid = el('div', { className: 'matrix-grid' })

  const matrixDrawer = el('div', { className: 'matrix-drawer' }, [
    el('div', { className: 'matrix-inner' }, [
      el('div', { className: 'matrix-top' }, [matrixSearchInput, matrixHintSpan]),
      matrixGrid
    ])
  ])

  const compRuler = el('div', { className: 'comp-nav-shell', hidden: true }, [
    el('div', { className: 'comp-nav-bar' }, [groupTabs, compTrackWrap, matrixToggleBtn]),
    matrixDrawer
  ])

  const closeMatrix = () => {
    if (!matrixOpen) return
    matrixOpen = false
    matrixDrawer.classList.remove('open')
    matrixToggleBtn.classList.remove('open')
    matrixToggleBtn.setAttribute('aria-expanded', 'false')
  }
  activeMatrixClose = closeMatrix

  const onOutsideClick = (e: PointerEvent) => {
    if (!matrixOpen) return
    const target = e.target
    if (target instanceof Node && compRuler.contains(target)) return
    closeMatrix()
  }
  document.addEventListener('pointerdown', onOutsideClick)

  let renderedGroup: ComponentGroupId | null = null

  const moveSwissStamp = (instant = false) => {
    const act = compTrack.querySelector<HTMLElement>('.c-pill.active')
    if (!act || act.offsetWidth === 0) return
    if (instant) swissStamp.style.transition = 'none'
    swissStamp.style.width = `${act.offsetWidth}px`
    swissStamp.style.transform = `translateX(${act.offsetLeft}px)`
    if (instant) {
      void swissStamp.offsetWidth
      swissStamp.style.transition = ''
    }
    act.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }

  const renderCompTrack = (group: ComponentGroupId, activeId: string, instant: boolean) => {
    const groupChanged = renderedGroup !== group
    renderedGroup = group
    const items = COMPONENTS_CATALOG.filter((c) => c.group === group)

    if (groupChanged || compTrack.querySelectorAll('.c-pill').length !== items.length) {
      compTrack.querySelectorAll('.c-pill').forEach((n) => n.remove())
      for (const c of items) {
        compTrack.appendChild(
          el('button', {
            type: 'button',
            className: c.id === activeId ? 'c-pill active' : 'c-pill',
            'data-id': c.id,
            text: c.name,
            onClick: () => {
              if (getState().route.slug !== c.id) {
                navigate({ section: 'components', slug: c.id })
              }
            }
          })
        )
      }
      requestAnimationFrame(() => moveSwissStamp(true))
    } else {
      compTrack.querySelectorAll<HTMLElement>('.c-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-id') === activeId)
      })
      requestAnimationFrame(() => moveSwissStamp(instant))
    }
  }

  const renderMatrixGrid = () => {
    const s = getState()
    const isEn = s.locale === 'en-US'
    const curId = findComponentMeta(s.route.slug).id
    const q = matrixFilter.trim().toLowerCase()

    matrixGrid.replaceChildren(
      ...COMPONENT_GROUPS.map((grp) => {
        const items = COMPONENTS_CATALOG.filter(
          (c) =>
            c.group === grp.id &&
            (!q || `${c.name} ${c.zhName} ${c.adapterName} ${c.id}`.toLowerCase().includes(q))
        )
        return el('div', { className: 'matrix-col' }, [
          el('div', {
            className: 'matrix-col-title',
            text: `${isEn ? grp.labelEn : grp.labelZh} (${grp.count})`
          }),
          el(
            'div',
            { className: 'matrix-links' },
            items.map((c) =>
              el('button', {
                type: 'button',
                className: s.route.section === 'components' && c.id === curId ? 'm-link active' : 'm-link',
                text: c.name,
                title: `${c.name} · ${c.zhName}`,
                onClick: () => {
                  closeMatrix()
                  navigate({ section: 'components', slug: c.id })
                }
              })
            )
          )
        ])
      })
    )
  }

  matrixSearchInput.addEventListener('input', () => {
    matrixFilter = matrixSearchInput.value
    renderMatrixGrid()
  })

  const sync = (instant = false) => {
    const s = getState()
    const isEn = s.locale === 'en-US'

    mainNavBtns.forEach(({ btn, labelSpan, item }) => {
      labelSpan.textContent = uiText(item.labelKey)
      btn.classList.toggle('active', s.route.section === item.section)
    })

    swatchBtns.forEach((btn, i) => {
      const opt = THEME_OPTIONS[i]
      btn.classList.toggle('active', s.theme === opt.id)
      btn.title = isEn ? opt.labelEn : opt.labelZh
    })

    langBtn.textContent = isEn ? '中文' : 'EN'
    modeBtn.textContent = s.mode.toUpperCase()

    const isComponents = s.route.section === 'components'
    compRuler.hidden = !isComponents

    if (isComponents) {
      const curMeta = findComponentMeta(s.route.slug)
      const groupKeys = {
        form: 'grpForm',
        data: 'grpData',
        layout: 'grpLayout',
        overlay: 'grpOverlay'
      } as const
      groupBtns.forEach(({ btn, labelSpan, grp }) => {
        labelSpan.textContent = uiText(groupKeys[grp.id])
        btn.classList.toggle('active', grp.id === curMeta.group)
      })
      matrixToggleLabel.textContent = `${uiText('all34')} ${COMPONENTS_CATALOG.length}`
      matrixSearchInput.placeholder = uiText('matrixPlaceholder')
      matrixHintSpan.textContent = uiText('escHint')

      renderCompTrack(curMeta.group, curMeta.id, instant)
      renderMatrixGrid()
    } else {
      closeMatrix()
    }

    requestAnimationFrame(() => {
      moveBar(mainNav, mainNavBar, 'button.active', instant)
      if (isComponents) {
        moveBar(groupTabs, groupTabBar, '.g-tab.active', instant)
      }
    })
  }

  const onResize = () => sync(true)
  window.addEventListener('resize', onResize)

  sync(true)

  return {
    topbar,
    compRuler,
    sync,
    dispose() {
      document.removeEventListener('pointerdown', onOutsideClick)
      window.removeEventListener('resize', onResize)
      if (activeMatrixClose === closeMatrix) activeMatrixClose = null
    }
  }
}
