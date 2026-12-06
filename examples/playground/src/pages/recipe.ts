import { toCurl, type NetworkEntry } from '@rinova/devtools'
import { ensureOrderInspectorPlugin, getDevtools, getDevtoolsStats, openPanel, subscribeDevtoolsStats } from '../devtools-host'
import { RECIPES } from '../data/recipes'
import { getState, navigate, uiText } from '../state'
import { copyToClipboard, el } from '../utils/ui-helpers'

const TONE_DOT: Record<'ok' | 'err' | 'warn' | 'accent', string> = {
  ok: 'var(--ok)',
  err: 'var(--err)',
  warn: 'var(--warn)',
  accent: 'var(--accent)'
}

const TONE_BADGE: Record<'ok' | 'err' | 'warn' | 'accent', string> = {
  ok: 'var(--ok)',
  err: 'var(--err)',
  warn: 'var(--warn)',
  accent: 'var(--accent-text)'
}

export function renderRecipePage(disposers: Array<() => void>): HTMLElement {
  const s = getState()
  const isEn = s.locale === 'en-US'
  const idx = Math.max(0, RECIPES.findIndex((r) => r.slug === s.route.slug))
  const recipe = RECIPES[idx]
  const dt = getDevtools()

  let filterText = ''
  let selectedId: string | null = null
  let initializedEntries = false
  const seenIds = new Set<string>()
  const feedEl = el('div', { className: 'net-feed' })
  const detailEl = el('div', { className: 'net-detail' })

  const renderDetail = (entry: NetworkEntry | null) => {
    detailEl.innerHTML = ''
    if (!entry) {
      const stats = getDevtoolsStats()
      detailEl.appendChild(
        el('div', { style: 'color:var(--text-muted);line-height:1.8;' }, [
          el('div', {
            style: 'font-family:var(--font-mono);font-size:11px;font-weight:700;color:var(--text);margin-bottom:4px;',
            text: uiText('scTelemetryTitle')
          }),
          el('div', {
            style: 'font-family:var(--font-mono);font-size:11.5px;',
            text: `gateway = "${stats.gateway}" · mockEnabled = ${String(stats.mockEnabled)}`
          }),
          el('div', {
            style: 'font-family:var(--font-mono);font-size:11.5px;',
            text: `requests = ${stats.requests} · errors = ${stats.errors} · logs = ${stats.logs}`
          })
        ])
      )
      return
    }

    const curlBtn = el('button', {
      type: 'button',
      className: 'prop-pill',
      text: 'cURL',
      onClick: async () => {
        if (await copyToClipboard(toCurl(entry))) {
          curlBtn.textContent = uiText('scCopied')
          curlBtn.classList.add('active')
          window.setTimeout(() => {
            curlBtn.textContent = 'cURL'
            curlBtn.classList.remove('active')
          }, 1300)
        }
      }
    })

    const replayBtn = el('button', {
      type: 'button',
      className: 'prop-pill',
      text: uiText('scReplay'),
      onClick: async () => {
        await dt.network.replay(entry.id)
        dt.toast(`${uiText('scReplayedToast')} ${entry.method} ${entry.url}`, 'info')
        renderDock()
      }
    })

    const authHeader = entry.requestHeaders?.authorization || entry.requestHeaders?.Authorization
    detailEl.appendChild(
      el('div', { className: 'net-detail__head' }, [
        el('span', { text: `${entry.method} ${entry.url}` }),
        el('div', { style: 'display:flex;gap:6px;' }, [replayBtn, curlBtn])
      ])
    )
    if (authHeader) {
      detailEl.appendChild(
        el('div', {
          style: 'font-family:var(--font-mono);font-size:11px;color:var(--accent-text);margin-bottom:6px;',
          text: uiText('scAuthMasked')
        })
      )
    }
    const bodyText = entry.responseBody
      ? entry.responseBody.slice(0, 260)
      : `{ "status": ${entry.status}, "duration": "${Math.round(entry.duration)}ms" }`
    detailEl.appendChild(el('pre', { text: bodyText }))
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
    ).slice(0, 20)

    feedEl.innerHTML = ''
    if (!filtered.length) {
      feedEl.appendChild(
        el('div', {
          style: 'padding:28px 18px;font-family:var(--font-mono);font-size:11.5px;color:var(--text-dim);text-align:center;',
          text: uiText('scNoRequests')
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
      feedEl.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: `net-row${isErr ? ' err' : ''}${isAct ? ' active' : ''}${isNew ? ' new-in' : ''}`,
            onClick: () => {
              selectedId = item.id
              renderDock()
            }
          },
          [
            el('span', {
              style: `font-weight:700;color:${isErr ? 'var(--err)' : item.duration > 600 ? 'var(--warn)' : 'var(--ok)'};`,
              text: item.method
            }),
            el('span', {
              style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
              text: item.url
            }),
            el('span', {
              style: `color:${item.duration > 600 ? 'var(--warn)' : 'var(--text-dim)'};text-align:right;`,
              text: `${Math.round(item.duration)}ms`
            }),
            el('span', {
              style: `color:${isErr ? 'var(--err)' : 'var(--ok)'};text-align:right;font-weight:700;`,
              text: String(item.status || '...')
            })
          ]
        )
      )
    }

    const picked = filtered.find((e) => e.id === selectedId) ?? filtered[0]
    renderDetail(picked)
  }

  const filterInput = el('input', {
    type: 'text',
    className: 'net-filter',
    placeholder: uiText('scFilterPlaceholder'),
    'aria-label': uiText('scFilterAriaLabel')
  })
  filterInput.addEventListener('input', () => {
    filterText = filterInput.value
    renderDock()
  })

  const offStats = subscribeDevtoolsStats(() => renderDock())
  disposers.push(offStats)
  renderDock()

  /* --- Left Doc Column --- */
  const recipeTabs = el(
    'div',
    { className: 'recipe-tabs' },
    RECIPES.map((r) =>
      el('button', {
        type: 'button',
        className: r.slug === recipe.slug ? 'recipe-tab active' : 'recipe-tab',
        text: isEn ? r.tabLabelEn : r.tabLabel,
        onClick: () => navigate({ section: 'recipes', slug: r.slug })
      })
    )
  )

  const triggers = recipe.getTriggers(() => renderDock(), isEn)
  const triggerList = el(
    'div',
    { className: 'trigger-list' },
    triggers.map((tr) =>
      el(
        'button',
        {
          type: 'button',
          className: 'trigger-row',
          onClick: () => void tr.run()
        },
        [
          el('span', { className: 'trigger-row__left' }, [
            el('span', { className: 'trigger-row__dot', style: `background:${TONE_DOT[tr.tone]};` }),
            el('span', { text: tr.label })
          ]),
          el('span', {
            className: 'trigger-row__badge',
            style: `color:${TONE_BADGE[tr.tone]};`,
            text: tr.badge
          })
        ]
      )
    )
  )

  let codeOpen = false
  const recipeCode = isEn ? (recipe.codeEn ?? recipe.code) : recipe.code
  const accordion = el('div', { className: 'recipe-accordion' }, [
    el('div', { className: 'recipe-accordion__inner' }, [
      el('pre', { text: recipeCode })
    ])
  ])

  const collapseArrow = el('span', { text: '▸' })
  const collapseBtn = el(
    'button',
    {
      type: 'button',
      className: 'recipe-collapse',
      'aria-expanded': 'false',
      onClick: () => {
        codeOpen = !codeOpen
        collapseBtn.setAttribute('aria-expanded', String(codeOpen))
        collapseArrow.textContent = codeOpen ? '▾' : '▸'
        accordion.classList.toggle('is-open', codeOpen)
      }
    },
    [collapseArrow, el('span', { text: isEn ? recipe.codeToggleLabelEn : recipe.codeToggleLabel })]
  )

  const openPanelCta = el('div', { className: 'recipe-panel-cta' }, [
    el('button', {
      type: 'button',
      className: 'recipe-panel-btn',
      text: isEn ? recipe.openPanelLabelEn : recipe.openPanelLabel,
      onClick: () => {
        if (recipe.targetPlugin === 'order-inspector') ensureOrderInspectorPlugin()
        openPanel(recipe.targetPlugin)
      }
    })
  ])

  const docCol = el('div', { className: 'doc-col' }, [
    el('div', { className: 'eyebrow', text: `${uiText('scEyebrow')} · ${recipe.tabNum}` }),
    recipeTabs,
    el('h1', { className: 'doc-h1', text: isEn ? recipe.titleEn : recipe.title }),
    el('p', { className: 'doc-p', text: isEn ? recipe.descEn : recipe.desc }),
    openPanelCta,
    triggerList,
    collapseBtn,
    accordion,
    el('p', {
      className: 'prop-desc',
      style: 'margin-top:16px;',
      text: isEn ? recipe.observeNoteEn : recipe.observeNote
    }),
    el('div', { className: 'spec-block' }, [
      el('div', { className: 'spec-h2', text: uiText('scTitle') }),
      el('p', { className: 'prop-desc', style: 'margin:0;', text: uiText('scSub') })
    ])
  ])

  /* --- Right Stage Column --- */
  const panelTitle = isEn ? recipe.panelLabelEn : recipe.panelLabel
  const stageCol = el('div', { className: 'stage-col' }, [
    el('div', { className: 'stage-bar' }, [
      el('span', { text: `${uiText('scStagePrefix')} · ${panelTitle.toUpperCase()}` }),
      el('button', {
        type: 'button',
        className: 'sync-link',
        text: uiText('scSyncLabel'),
        title: isEn ? `Open full "${recipe.targetPlugin}" panel` : `打开完整「${recipe.targetPlugin}」面板`,
        onClick: () => openPanel(recipe.targetPlugin)
      })
    ]),
    el('div', { className: 'net-toolbar' }, [
      filterInput,
      el('button', {
        type: 'button',
        className: 'prop-pill',
        text: uiText('scClear'),
        onClick: () => {
          dt.network.clear()
          seenIds.clear()
          selectedId = null
          renderDock()
        }
      })
    ]),
    feedEl,
    detailEl
  ])

  return el('div', { className: 'split-doc' }, [docCol, stageCol])
}
