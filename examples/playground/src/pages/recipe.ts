import { toCurl, type NetworkEntry } from '@rinova/devtools'
import { getDevtools, getDevtoolsStats, openPanel, subscribeDevtoolsStats } from '../devtools-host'
import { RECIPES } from '../data/recipes'
import { getState, navigate } from '../state'
import { attachSlidingIndicator, copyToClipboard, el, renderCodeBlock, triggerCopyFeedback } from '../utils/ui-helpers'

const TONE_DOT: Record<'ok' | 'err' | 'warn' | 'accent', string> = {
  ok: 'var(--rdt-ok)',
  err: 'var(--rdt-error)',
  warn: 'var(--rdt-warn)',
  accent: 'var(--rdt-accent)'
}

const TONE_BADGE: Record<'ok' | 'err' | 'warn' | 'accent', string> = {
  ok: 'var(--rdt-ok)',
  err: 'var(--rdt-error)',
  warn: 'var(--rdt-warn)',
  accent: 'var(--rdt-accent-text)'
}

let prevRecipeTabRect: { left: number; width: number } | null = null

export function renderRecipePage(disposers: Array<() => void>): HTMLElement {
  const s = getState()
  const idx = Math.max(0, RECIPES.findIndex((r) => r.slug === s.route.slug))
  const recipe = RECIPES[idx]
  const dt = getDevtools()

  const head = el('div', { className: 'pg-recipes-head' }, [
    el('h1', { className: 'pg-page-title', style: 'font-size:22px;', text: '实战案例' }),
    el('span', { style: 'font-size:12px;color:var(--rdt-text-tertiary);', text: '左侧操作实时联动右侧 DevTools 面板' })
  ])

  const tabs = el(
    'div',
    { className: 'pg-recipes-tabs', role: 'tablist' },
    RECIPES.map((r) =>
      el('button', {
        type: 'button',
        className: 'pg-recipes-tab',
        'aria-current': r.slug === recipe.slug ? 'page' : 'false',
        text: r.tabLabel,
        onClick: () => {
          const curActive = tabs.querySelector<HTMLElement>("[aria-current='page']")
          prevRecipeTabRect = curActive
            ? { left: curActive.offsetLeft, width: curActive.offsetWidth }
            : null
          navigate({ section: 'recipes', slug: r.slug })
        }
      })
    )
  )
  const initialFrom = prevRecipeTabRect
  prevRecipeTabRect = null
  attachSlidingIndicator(tabs, "[aria-current='page']", -1, initialFrom)

  let filterText = ''
  let selectedId: string | null = null
  let initializedEntries = false
  const seenIds = new Set<string>()
  const rowsHost = el('div', { className: 'pg-docked-panel__rows' })
  const detailHost = el('div', { className: 'pg-docked-detail' })

  const renderDetail = (entry: NetworkEntry | null) => {
    detailHost.innerHTML = ''
    if (!entry) {
      const stats = getDevtoolsStats()
      detailHost.appendChild(
        el('div', { style: 'font-size:12px;color:var(--rdt-text-secondary);line-height:1.8;' }, [
          el('div', { style: 'font-weight:600;color:var(--rdt-text);margin-bottom:4px;', text: '当前现场实时状态' }),
          el('div', { className: 'pg-mono', text: `gateway = "${stats.gateway}" · mockEnabled = ${String(stats.mockEnabled)}` }),
          el('div', { className: 'pg-mono', text: `requests = ${stats.requests} · errors = ${stats.errors} · logs = ${stats.logs}` }),
          el('div', { style: 'margin-top:8px;' }, [
            el('button', {
              type: 'button',
              className: 'pg-inline-pill',
              text: `打开完整「${recipe.targetPlugin}」面板`,
              onClick: () => openPanel(recipe.targetPlugin)
            })
          ])
        ])
      )
      return
    }

    const curlBtn = el('button', {
      type: 'button',
      className: 'pg-inline-pill',
      text: 'cURL',
      onClick: async () => {
        if (await copyToClipboard(toCurl(entry))) {
          triggerCopyFeedback(curlBtn, 'cURL')
        }
      }
    })

    const replayBtn = el('button', {
      type: 'button',
      className: 'pg-inline-pill',
      text: '重放',
      onClick: async () => {
        await dt.network.replay(entry.id)
        dt.toast(`已重放 ${entry.method} ${entry.url}`, 'info')
        renderDock()
      }
    })

    const authHeader = entry.requestHeaders?.authorization || entry.requestHeaders?.Authorization
    detailHost.appendChild(
      el('div', { className: 'pg-docked-detail__head' }, [
        el('span', { text: `请求详情 · ${entry.method} ${entry.url}` }),
        el('div', { style: 'display:flex;gap:6px;' }, [replayBtn, curlBtn])
      ])
    )
    if (authHeader) {
      detailHost.appendChild(
        el('div', {
          className: 'pg-mono',
          style: 'font-size:11px;color:var(--rdt-text-tertiary);margin-bottom:6px;',
          text: 'Authorization: Bearer ***（已脱敏展示）'
        })
      )
    }
    const bodyText = entry.responseBody
      ? entry.responseBody.slice(0, 220)
      : `{ "status": ${entry.status}, "duration": "${Math.round(entry.duration)}ms" }`
    detailHost.appendChild(
      el('pre', {
        style: 'margin:0;font-family:var(--rdt-font-mono);font-size:11px;color:var(--rdt-text-secondary);white-space:pre-wrap;word-break:break-all;',
        text: bodyText
      })
    )
  }

  const renderDock = () => {
    const entries = [...dt.network.entries()].reverse()
    const newlyArrived = new Set<string>()
    for (const e of entries) {
      if (!seenIds.has(e.id)) {
        seenIds.add(e.id)
        if (initializedEntries) newlyArrived.add(e.id)
      }
    }
    initializedEntries = true

    const q = filterText.trim().toLowerCase()
    const filtered = (q
      ? entries.filter((e) => `${e.method} ${e.url} ${e.status}`.toLowerCase().includes(q))
      : entries
    ).slice(0, 5)

    rowsHost.innerHTML = ''
    if (!filtered.length) {
      rowsHost.appendChild(
        el('div', {
          style: 'padding:22px 14px;font-size:12px;color:var(--rdt-text-tertiary);text-align:center;',
          text: '暂无捕获请求 — 点击左侧任意触发按钮即可在此实时查看'
        })
      )
      renderDetail(null)
      return
    }

    if (!selectedId || !filtered.some((e) => e.id === selectedId)) {
      selectedId = filtered[0].id
    }

    for (const item of filtered) {
      const isErr = item.status >= 400
      const isAct = item.id === selectedId
      const isNew = newlyArrived.has(item.id)
      const row = el(
        'button',
        {
          type: 'button',
          className: `pg-docked-row ${isErr ? 'pg-docked-row--err' : ''} ${isAct ? 'pg-docked-row--active' : ''} ${isNew ? 'pg-docked-row--new' : ''}`,
          onClick: () => {
            selectedId = item.id
            renderDock()
          }
        },
        [
          el('span', {
            style: `font-weight:600;color:${isErr ? 'var(--rdt-error)' : item.duration > 600 ? 'var(--rdt-warn)' : 'var(--rdt-ok)'};`,
            text: item.method
          }),
          el('span', {
            style: 'color:var(--rdt-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
            text: item.url
          }),
          el('span', {
            style: `color:${item.duration > 600 ? 'var(--rdt-warn)' : 'var(--rdt-text-tertiary)'};text-align:right;`,
            text: `${Math.round(item.duration)}ms`
          }),
          el('span', {
            style: `color:${isErr ? 'var(--rdt-error)' : 'var(--rdt-ok)'};text-align:right;font-weight:600;`,
            text: String(item.status || '...')
          })
        ]
      )
      rowsHost.appendChild(row)
    }

    const picked = filtered.find((e) => e.id === selectedId) ?? filtered[0]
    renderDetail(picked)
  }

  const filterInput = el('input', {
    type: 'text',
    className: 'pg-docked-panel__filter',
    placeholder: '过滤 URL / 状态码...',
    'aria-label': '过滤捕获请求'
  })
  filterInput.addEventListener('input', () => {
    filterText = filterInput.value
    renderDock()
  })

  const rightPanel = el('section', { className: 'pg-docked-panel', 'aria-label': 'DevTools 实时面板联动' }, [
    el('div', { className: 'pg-docked-panel__title' }, [
      el('span', { text: recipe.panelLabel }),
      el('button', {
        type: 'button',
        className: 'pg-copy-link',
        style: 'color:var(--rdt-ok);font-weight:600;',
        text: '● 实时联动（展开面板）',
        onClick: () => openPanel(recipe.targetPlugin)
      })
    ]),
    el('div', { className: 'pg-docked-panel__toolbar' }, [
      filterInput,
      el('button', {
        type: 'button',
        className: 'pg-inline-pill',
        text: '清空',
        onClick: () => {
          dt.network.clear()
          seenIds.clear()
          selectedId = null
          renderDock()
        }
      })
    ]),
    rowsHost,
    detailHost
  ])

  const offStats = subscribeDevtoolsStats(() => renderDock())
  disposers.push(offStats)
  renderDock()

  const triggers = recipe.getTriggers(() => renderDock())
  const triggerList = el(
    'div',
    { className: 'pg-trigger-list' },
    triggers.map((tr) =>
      el(
        'button',
        {
          type: 'button',
          className: `pg-trigger-row ${tr.tone === 'err' ? 'pg-trigger-row--err' : tr.tone === 'warn' ? 'pg-trigger-row--warn' : ''}`,
          onClick: () => void tr.run()
        },
        [
          el('span', { className: 'pg-trigger-row__left' }, [
            el('span', { className: 'pg-trigger-row__dot', style: `background:${TONE_DOT[tr.tone]};` }),
            el('span', { text: tr.label })
          ]),
          el('span', { className: 'pg-trigger-row__badge', style: `color:${TONE_BADGE[tr.tone]};`, text: tr.badge })
        ]
      )
    )
  )

  let codeOpen = false
  const accordion = el('div', { className: 'pg-accordion' }, [
    el('div', { className: 'pg-accordion__inner' }, [
      el('div', { style: 'padding-top:10px;' }, [renderCodeBlock({ code: recipe.code })])
    ])
  ])

  const collapseBtn = el(
    'button',
    {
      type: 'button',
      className: 'pg-collapse-btn',
      'aria-expanded': 'false',
      onClick: () => {
        codeOpen = !codeOpen
        collapseBtn.setAttribute('aria-expanded', String(codeOpen))
        accordion.classList.toggle('is-open', codeOpen)
      }
    },
    [el('span', { className: 'pg-collapse-arrow', text: '▸' }), el('span', { text: recipe.codeToggleLabel })]
  )

  const leftCol = el('div', {}, [
    el('h2', { style: 'margin:0;font-size:15px;font-weight:600;', text: recipe.title }),
    el('p', { style: 'margin:6px 0 0;font-size:12.5px;color:var(--rdt-text-secondary);', text: recipe.desc }),
    triggerList,
    collapseBtn,
    accordion,
    el('p', { style: 'margin:18px 0 0;font-size:11.5px;color:var(--rdt-text-tertiary);', text: recipe.observeNote })
  ])

  return el('main', { className: 'pg-shell-single' }, [
    head,
    tabs,
    el('div', { className: 'pg-recipes-split' }, [leftCol, rightPanel])
  ])
}
