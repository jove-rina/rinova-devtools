import { getComponentDemo, type DisposerList } from '../components-demos'
import { COMPONENTS_CATALOG, COMPONENT_GROUPS, findComponentMeta } from '../data/components-catalog'
import { getState, navigate, uiText, type FrameworkTab } from '../state'
import { attachSlidingIndicator, el, renderFrameworkCodeCard } from '../utils/ui-helpers'

let savedCompSidebarScroll = 0
let savedCompFilter = ''

export function renderComponentDocPage(disposers: DisposerList): HTMLElement {
  const s = getState()
  const meta = findComponentMeta(s.route.slug)
  const idx = COMPONENTS_CATALOG.findIndex((c) => c.id === meta.id)

  // Left 210px Borderless Sidebar (filter + 4 groups)
  let filterText = savedCompFilter
  const listContainer = el('div')
  const filterInput = el('input', {
    type: 'search',
    className: 'pg-sidebar__search',
    placeholder: uiText('filterComponents'),
    'aria-label': uiText('filterComponents')
  })
  filterInput.value = filterText

  const renderSidebarList = () => {
    listContainer.innerHTML = ''
    const q = filterText.trim().toLowerCase()
    let shown = 0
    for (const grp of COMPONENT_GROUPS) {
      const items = COMPONENTS_CATALOG.filter(
        (c) =>
          c.group === grp.id &&
          (!q || `${c.name} ${c.zhName} ${c.adapterName} ${c.id}`.toLowerCase().includes(q))
      )
      if (!items.length) continue
      shown += items.length
      listContainer.appendChild(
        el('div', {
          className: 'pg-sidebar__group-title',
          text: `${s.locale === 'en-US' ? grp.labelEn : grp.labelZh} (${items.length})`
        })
      )
      for (const c of items) {
        listContainer.appendChild(
          el('button', {
            type: 'button',
            className: 'pg-sidebar__item',
            'aria-current': c.id === meta.id ? 'page' : 'false',
            text: c.name,
            title: `${c.name} · ${c.zhName}`,
            onClick: () => navigate({ section: 'components', slug: c.id })
          })
        )
      }
    }
    if (!shown) {
      listContainer.appendChild(
        el('div', {
          style: 'padding:18px 8px;text-align:center;color:var(--rdt-text-tertiary);font-size:12px;',
          text: uiText('noResults')
        })
      )
    }
  }

  filterInput.addEventListener('input', () => {
    filterText = filterInput.value
    savedCompFilter = filterText
    renderSidebarList()
  })
  renderSidebarList()

  const sidebar = el('aside', { className: 'pg-sidebar', 'aria-label': '内置组件目录' }, [
    filterInput,
    listContainer
  ])
  sidebar.addEventListener('scroll', () => {
    savedCompSidebarScroll = sidebar.scrollTop
  })
  requestAnimationFrame(() => {
    if (savedCompSidebarScroll > 0) {
      sidebar.scrollTop = savedCompSidebarScroll
    }
  })

  // 1. Component Header (no heavy callout box; boundary inline)
  const leadText = meta.boundaryNote ? `${meta.summary} ${meta.boundaryNote}` : meta.summary
  const headerSection = el('section', {}, [
    el('div', { className: 'pg-comp-title-row' }, [
      el('h1', { className: 'pg-page-title', text: `${meta.name}` }),
      el('span', { className: 'pg-comp-badge', text: meta.adapterName }),
      el('span', { style: 'font-size:12.5px;color:var(--rdt-text-tertiary);', text: meta.zhName })
    ]),
    el('p', { className: 'pg-page-sub', text: leadText })
  ])

  // 2. Unified「预览 | 代码」Stage + Single-Line Bottom Inline State Bar
  const demo = getComponentDemo(meta.id)
  const stage = el('div', { className: 'pg-stage' })
  const controlsHost = el('div', { className: 'pg-lab-controls' }, [
    el('span', { className: 'pg-lab-controls__label', text: '状态控制' })
  ])
  const eventBadge = el('span', { className: 'pg-lab-event', text: '尺寸随全局 SM / MD / LG 联动' })

  let codeMap: Record<FrameworkTab, string> = {
    native: `mount(${meta.name}, { ... })`,
    vue: `<${meta.adapterName} />`,
    react: `<${meta.adapterName} />`
  }

  const previewView = el('div', {}, [
    stage,
    el('div', { className: 'pg-lab-bar' }, [controlsHost, eventBadge])
  ])
  const codeView = el('div', { hidden: true })

  const renderCodeView = () => {
    codeView.innerHTML = ''
    const card = renderFrameworkCodeCard({
      code: codeMap
    })
    card.style.border = '0'
    card.style.borderRadius = '0'
    codeView.appendChild(card)
  }

  demo.mountLive({
    stage,
    inspector: controlsHost,
    eventBadge,
    onCodeUpdate: (next) => {
      codeMap = next
      if (!codeView.hidden) renderCodeView()
    },
    disposers
  })

  let labMode: 'preview' | 'code' = 'preview'
  const labTabList = el('div', { className: 'pg-lab-tabs', role: 'tablist' })
  const tabPreview = el('button', {
    type: 'button',
    className: 'pg-lab-tab',
    'aria-selected': 'true',
    text: '预览',
    onClick: () => {
      if (labMode === 'preview') return
      labMode = 'preview'
      tabPreview.setAttribute('aria-selected', 'true')
      tabCode.setAttribute('aria-selected', 'false')
      previewView.hidden = false
      codeView.hidden = true
      previewView.classList.remove('pg-code-fade')
      void previewView.offsetWidth
      previewView.classList.add('pg-code-fade')
      labSlider.update(false)
    }
  })
  const tabCode = el('button', {
    type: 'button',
    className: 'pg-lab-tab',
    'aria-selected': 'false',
    text: '代码',
    onClick: () => {
      if (labMode === 'code') return
      labMode = 'code'
      tabPreview.setAttribute('aria-selected', 'false')
      tabCode.setAttribute('aria-selected', 'true')
      previewView.hidden = true
      codeView.hidden = false
      renderCodeView()
      codeView.classList.remove('pg-code-fade')
      void codeView.offsetWidth
      codeView.classList.add('pg-code-fade')
      labSlider.update(false)
    }
  })
  labTabList.append(tabPreview, tabCode)
  const labSlider = attachSlidingIndicator(labTabList, "[aria-selected='true']")

  const labSection = el('section', {}, [
    el('div', { className: 'pg-lab-head' }, [labTabList]),
    el('div', { className: 'pg-lab-box' }, [previewView, codeView])
  ])

  // 3. Key State Examples (2-column lightweight cards)
  const statesSection = el('section', {}, [
    el('h2', { className: 'pg-section-heading', text: '关键状态示例' }),
    el('p', {
      className: 'pg-section-sub',
      text: demo.scenarios.map((x) => x.title).join(' · ')
    }),
    el(
      'div',
      { className: 'pg-state-grid' },
      demo.scenarios.map((sc) => {
        const scStage = el('div', { className: 'pg-state-card__stage' })
        sc.render(scStage, disposers)
        return el('div', { className: 'pg-state-card' }, [
          scStage,
          el('div', { className: 'pg-state-card__meta', text: `${sc.title} — ${sc.desc}` })
        ])
      })
    )
  ])

  // 4. Minimal Borderless 3-Column API Table + Keyboard Shortcuts + Prev/Next
  const apiSection = el('section', {}, [
    el('h2', { className: 'pg-section-heading', text: 'API 参数' }),
    el('div', { className: 'pg-api-scroll', style: 'margin-top:10px;' }, [
      el('table', { className: 'pg-api-minimal' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { text: '属性' }),
            el('th', { text: '类型 / 默认值' }),
            el('th', { text: '说明' })
          ])
        ]),
        el(
          'tbody',
          {},
          meta.api.map((row) =>
            el('tr', {}, [
              el('td', { text: row.prop }),
              el('td', { text: `${row.type}${row.defaultVal !== '—' ? ` = ${row.defaultVal}` : ''}` }),
              el('td', { text: row.desc })
            ])
          )
        )
      ])
    ]),
    el('div', { style: 'margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;' }, [
      el('span', { style: 'font-size:11.5px;color:var(--rdt-text-tertiary);', text: '键盘交互：' }),
      ...meta.a11yKeys.map((k) =>
        el('span', {
          style: 'font-family:var(--rdt-font-mono);font-size:10.5px;padding:1px 6px;border-radius:4px;background:var(--rdt-surface);border:1px solid var(--rdt-border-subtle);color:var(--rdt-text-secondary);',
          text: k
        })
      )
    ])
  ])

  const prevComp = idx > 0 ? COMPONENTS_CATALOG[idx - 1] : null
  const nextComp = idx < COMPONENTS_CATALOG.length - 1 ? COMPONENTS_CATALOG[idx + 1] : null
  const pager = el('div', { className: 'pg-pager-clean' }, [
    prevComp
      ? el('button', {
          type: 'button',
          className: 'pg-pager-clean__btn',
          text: `← 上一组件：${prevComp.name}`,
          onClick: () => navigate({ section: 'components', slug: prevComp.id })
        })
      : el('span'),
    nextComp
      ? el('button', {
          type: 'button',
          className: 'pg-pager-clean__btn',
          style: 'color:var(--rdt-text);',
          text: `下一组件：${nextComp.name} →`,
          onClick: () => navigate({ section: 'components', slug: nextComp.id })
        })
      : el('span')
  ])

  const main = el('main', { className: 'pg-main', style: 'max-width:780px;' }, [
    headerSection,
    labSection,
    statesSection,
    apiSection,
    pager
  ])

  return el('div', { className: 'pg-shell-two-col' }, [sidebar, main])
}
