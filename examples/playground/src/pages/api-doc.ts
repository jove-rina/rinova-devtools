import {
  BUILTIN_THEME_IDS,
  formatBytes,
  formatDuration,
  formatMessage,
  prettyJSON,
  toCurl,
  VERSION
} from '@rinova/devtools'
import { API_CATALOG, API_GROUPS, findApiMeta } from '../data/api-catalog'
import {
  DEMO_PLUGIN_ID,
  getDevtools,
  getDevtoolsStats,
  isDemoActionRegistered,
  isDemoPluginRegistered,
  openPanel,
  subscribeDevtoolsStats,
  toggleDemoAction,
  toggleDemoPlugin
} from '../devtools-host'
import { getState, navigate, uiText } from '../state'
import { createCodePane } from '../utils/code-pane'
import { el } from '../utils/ui-helpers'

export function renderApiDocPage(
  disposers: Array<() => void>,
  itemSettle = false
): HTMLElement {
  const s = getState()
  const isEn = s.locale === 'en-US'
  const meta = findApiMeta(s.route.slug)
  const grp = API_GROUPS.find((g) => g.id === meta.group)
  const idx = API_CATALOG.findIndex((a) => a.id === meta.id)
  const dt = getDevtools()

  /* --- Right Stage: Interactive API Sandbox + Presets + CodePane --- */
  const consoleBody = el('div', { className: 'api-console__body' })
  const logs: string[] = []

  const appendLog = (label: string, payload: unknown) => {
    const time = new Date().toTimeString().slice(0, 8)
    const formatted =
      typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2)
    logs.unshift(`[${time}] ${label}\n${formatted}`)
    if (logs.length > 14) logs.length = 14
    consoleBody.replaceChildren(
      ...logs.map((entry) => el('pre', { className: 'api-console__entry', text: entry }))
    )
  }

  const renderEmptyConsole = () => {
    logs.length = 0
    consoleBody.replaceChildren(
      el('div', {
        className: 'api-console__empty',
        text: isEn
          ? 'Click any API call button above to inspect live return values or events.'
          : '点击上方任意 API 调用按钮，查看真实返回值与事件载荷。'
      })
    )
  }
  renderEmptyConsole()

  const consoleBox = el('div', { className: 'api-console' }, [
    el('div', { className: 'api-console__head' }, [
      el('span', { text: uiText('apiConsoleTitle') }),
      el('button', {
        type: 'button',
        className: 'ctrl-reset',
        text: uiText('apiClearOutput'),
        onClick: () => renderEmptyConsole()
      })
    ]),
    consoleBody
  ])

  const btnRow = el('div', { className: 'api-btn-row' })
  const addCallBtn = (label: string, onRun: () => void, active = false) => {
    const b = el('button', {
      type: 'button',
      className: active ? 'prop-pill active' : 'prop-pill',
      text: label,
      onClick: onRun
    })
    btnRow.appendChild(b)
    return b
  }

  if (meta.id === 'create-devtools') {
    addCallBtn('appName / version / mounted', () => {
      appendLog('instance metadata', {
        appName: dt.appName,
        version: dt.version,
        mounted: dt.mounted,
        locale: dt.getLocale(),
        isOpen: dt.isOpen()
      })
    })
    addCallBtn('devtools.listPlugins()', () => {
      appendLog(
        'listPlugins()',
        dt.listPlugins().map((p) => ({ id: p.id, title: p.title, order: p.order }))
      )
    })
    addCallBtn('devtools.getValues()', () => {
      appendLog('getValues()', dt.getValues())
    })
  } else if (meta.id === 'instance-methods') {
    addCallBtn('devtools.toggle()', () => {
      dt.toggle()
      appendLog('toggle() -> isOpen()', { isOpen: dt.isOpen() })
    })
    addCallBtn("devtools.open('network')", () => {
      dt.open('network')
      appendLog("open('network')", { isOpen: dt.isOpen() })
    })
    addCallBtn('devtools.close()', () => {
      dt.close()
      appendLog('close() -> isOpen()', { isOpen: dt.isOpen() })
    })
    addCallBtn("devtools.toast('Hello!')", () => {
      const msg = isEn ? 'Hello from API Sandbox!' : '来自 API 现场调用台的 Toast'
      dt.toast(msg, 'success')
      appendLog('toast()', { text: msg, tone: 'success' })
    })
  } else if (meta.id === 'config-state') {
    addCallBtn('getValues()', () => {
      appendLog('getValues()', dt.getValues())
    })
    addCallBtn("getValue('gateway')", () => {
      appendLog("getValue('gateway', 'dev')", dt.getValue('gateway', 'dev'))
    })
    addCallBtn("setValue('gateway', 'gray')", () => {
      const next = dt.getValue<string>('gateway', 'dev') === 'gray' ? 'dev' : 'gray'
      dt.setValue('gateway', next)
      appendLog(`setValue('gateway', '${next}')`, dt.getValues())
    })
    addCallBtn('resetConfig()', () => {
      dt.resetConfig()
      appendLog('resetConfig() -> getValues()', dt.getValues())
    })
  } else if (meta.id === 'network-api') {
    addCallBtn('fetch /api/orders', () => {
      void fetch('/api/orders').then(() => {
        const list = dt.network.entries()
        const last = list[list.length - 1]
        appendLog('network.entries() (latest)', last ?? { total: 0 })
      })
    })
    addCallBtn('toCurl(latest)', () => {
      const list = dt.network.entries()
      const last = list[list.length - 1]
      if (!last) {
        appendLog('toCurl()', isEn ? 'No entries yet — click fetch first.' : '暂无请求记录，请先点击发起请求。')
        return
      }
      appendLog('toCurl(latest)', toCurl(last))
    })
    addCallBtn('replay(latest)', () => {
      const list = dt.network.entries()
      const last = list[list.length - 1]
      if (!last) {
        appendLog('replay()', isEn ? 'No entries yet.' : '暂无可重放请求。')
        return
      }
      void dt.network.replay(last.id).then((res) => {
        appendLog(`replay('${last.id}')`, res ? { id: res.id, status: res.status, duration: res.duration } : 'undefined')
      })
    })
    addCallBtn('capturing()', () => {
      appendLog('network.capturing()', { capturing: dt.network.capturing(), total: dt.network.entries().length })
    })
  } else if (meta.id === 'plugins-actions') {
    addCallBtn('toggleDemoPlugin()', () => {
      const added = toggleDemoPlugin()
      appendLog(added ? `registerPlugin('${DEMO_PLUGIN_ID}')` : `removePlugin('${DEMO_PLUGIN_ID}')`, {
        registered: isDemoPluginRegistered(),
        plugins: dt.listPlugins().map((p) => p.id)
      })
    })
    addCallBtn('toggleDemoAction()', () => {
      const added = toggleDemoAction()
      appendLog(added ? "registerAction('playground-ping')" : 'disposeAction()', {
        actionRegistered: isDemoActionRegistered()
      })
    })
    addCallBtn('listPlugins()', () => {
      appendLog(
        'listPlugins()',
        dt.listPlugins().map((p) => ({ id: p.id, title: p.title }))
      )
    })
  } else if (meta.id === 'themes-i18n') {
    addCallBtn('listThemes()', () => {
      appendLog(
        'listThemes()',
        dt.listThemes().map((t) => ({ id: t.id, label: t.label, builtin: (BUILTIN_THEME_IDS as readonly string[]).includes(t.id) }))
      )
    })
    addCallBtn('listLocales() / getLocale()', () => {
      appendLog('i18n state', {
        current: dt.getLocale(),
        locales: dt.listLocales()
      })
    })
    addCallBtn("t('network.title')", () => {
      appendLog("t('network.title')", {
        locale: dt.getLocale(),
        networkTitle: dt.t('network.title'),
        requestsLabel: dt.t('shell.statusRequests', { count: dt.network.entries().length }),
        formatted: formatMessage('Hello {name}', { name: 'DevTools' })
      })
    })
  } else if (meta.id === 'events') {
    const offCfg = dt.on('config:change', (payload) => appendLog('event: config:change', payload))
    const offOpen = dt.on('open', (payload) => appendLog('event: open', payload ?? {}))
    const offClose = dt.on('close', () => appendLog('event: close', {}))
    const offPlugins = dt.on('plugins:change', (list) =>
      appendLog(
        'event: plugins:change',
        Array.isArray(list) ? list.map((p: { id?: string }) => p.id) : list
      )
    )
    const offLocale = dt.on('ui:locale', (payload) => appendLog('event: ui:locale', payload))
    disposers.push(offCfg, offOpen, offClose, offPlugins, offLocale)

    addCallBtn("setValue('mockEnabled', !)", () => {
      const cur = dt.getValue<boolean>('mockEnabled', false)
      dt.setValue('mockEnabled', !cur)
    })
    addCallBtn('dt.toggle()', () => dt.toggle())
    addCallBtn('toggleDemoPlugin()', () => toggleDemoPlugin())
  } else if (meta.id === 'vue-adapter' || meta.id === 'react-adapter') {
    addCallBtn('Snapshot values / isOpen / locale', () => {
      appendLog(`${meta.name} store snapshot`, {
        isOpen: dt.isOpen(),
        locale: dt.getLocale(),
        values: dt.getValues()
      })
    })
    addCallBtn("setValue('gateway', ...)", () => {
      const next = dt.getValue<string>('gateway', 'dev') === 'gray' ? 'dev' : 'gray'
      dt.setValue('gateway', next)
      appendLog('setValue() synced snapshot', { gateway: next, values: dt.getValues() })
    })
    addCallBtn("open('config')", () => {
      openPanel('config')
      appendLog("open('config')", { isOpen: dt.isOpen() })
    })
  } else {
    // ui-primitives
    addCallBtn('formatBytes / formatDuration', () => {
      appendLog('Formatters output', {
        'formatBytes(154880)': formatBytes(154880),
        'formatDuration(128.4)': formatDuration(128.4),
        VERSION
      })
    })
    addCallBtn('prettyJSON(stats)', () => {
      appendLog('prettyJSON(stats)', prettyJSON(JSON.stringify(getDevtoolsStats())))
    })
  }

  const sandbox = el('div', { className: 'api-sandbox' }, [btnRow, consoleBox])
  const stage = el('div', { className: 'live-canvas' }, [sandbox])

  const initialPreset = meta.presets[0]
  const codePane = createCodePane({
    code: initialPreset.code,
    filenames: initialPreset.filenames,
    highlightLines: initialPreset.highlightLines
  })
  disposers.push(() => codePane.dispose())

  let activePresetIdx = 0
  let activeStepIdx = 0
  const presetBtns: HTMLButtonElement[] = []
  const stepCards: HTMLButtonElement[] = []

  const syncStepHighlight = (stepIdx: number) => {
    activeStepIdx = stepIdx
    stepCards.forEach((c, i) => c.classList.toggle('active', i === stepIdx))
  }

  const applyPreset = (presetIdx: number, flash: boolean, fromStep = false) => {
    const safeIdx = Math.max(0, Math.min(presetIdx, meta.presets.length - 1))
    activePresetIdx = safeIdx
    presetBtns.forEach((b, i) => b.classList.toggle('active', i === safeIdx))
    if (!fromStep) {
      const currentMapped = meta.steps[activeStepIdx]?.presetIndex ?? 0
      if (currentMapped !== safeIdx) {
        const matchedStep = meta.steps.findIndex((st) => (st.presetIndex ?? 0) === safeIdx)
        if (matchedStep >= 0) syncStepHighlight(matchedStep)
      }
    }
    const p = meta.presets[safeIdx] ?? meta.presets[0]
    codePane.update({
      code: p.code,
      filenames: p.filenames,
      highlightLines: p.highlightLines,
      flashLines: flash ? p.highlightLines : undefined,
      scrollToHighlight: flash
    })
  }

  const controlsLeft = el('div', { className: 'stage-ctrl-left' }, [
    el('span', { className: 'prop-group-label', text: isEn ? 'EXAMPLES' : '调用示例' }),
    ...meta.presets.map((p, i) => {
      const btn = el('button', {
        type: 'button',
        className: i === 0 ? 'prop-pill active' : 'prop-pill',
        text: isEn ? p.labelEn : p.label,
        onClick: () => applyPreset(i, true)
      })
      presetBtns.push(btn)
      return btn
    })
  ])

  const resetBtn = el('button', {
    type: 'button',
    className: 'ctrl-reset',
    text: uiText('ctrlReset'),
    onClick: () => {
      renderEmptyConsole()
      syncStepHighlight(0)
      applyPreset(0, activePresetIdx !== 0, true)
    }
  })

  const stageControls = el('div', { className: 'stage-controls' }, [controlsLeft, resetBtn])

  const statusBadge = el('span', {
    className: 'stage-bar__badge',
    text: `${meta.pkg} · v${VERSION}`
  })

  disposers.push(
    subscribeDevtoolsStats((st) => {
      statusBadge.textContent = `${meta.pkg} · ${st.open ? 'OPEN' : 'CLOSED'} · v${VERSION}`
    })
  )

  const stageCol = el('div', { className: 'stage-col' }, [
    el('div', { className: 'stage-bar' }, [
      el('span', { text: uiText('apiStageTitle') }),
      statusBadge
    ]),
    stage,
    stageControls,
    codePane.el
  ])

  /* --- Left Doc Column: Filterable Members List + Notes + Pager --- */
  const grpLabel = (isEn ? grp?.labelEn : grp?.labelZh) ?? ''
  const eyebrow = el('div', { className: 'eyebrow' }, [
    el('span', { text: `${uiText('apiEyebrow')} · ${grpLabel}` }),
    el('span', { className: 'comp-adapter-tag', text: meta.pkg })
  ])

  const headingText = isEn ? meta.name : `${meta.name} ${meta.zhName}`

  const filterInput = el('input', {
    type: 'text',
    className: 'api-filter-input',
    placeholder: uiText('apiFilterPlaceholder'),
    'aria-label': uiText('apiFilterPlaceholder')
  })
  const filterCount = el('span', {
    className: 'api-filter-count',
    text: `${meta.members.length}/${meta.members.length}`
  })
  const membersListEl = el('div', { className: 'prop-list' })

  const renderMembers = (query: string) => {
    const q = query.trim().toLowerCase()
    const list = q
      ? meta.members.filter((m) =>
          `${m.name} ${m.signature} ${m.desc} ${m.descEn}`.toLowerCase().includes(q)
        )
      : meta.members
    filterCount.textContent = `${list.length}/${meta.members.length}`

    if (!list.length) {
      membersListEl.replaceChildren(
        el('div', { className: 'cmd-empty', text: uiText('apiFilterEmpty') })
      )
      return
    }

    membersListEl.replaceChildren(
      ...list.map((m) =>
        el('div', { className: 'prop-row' }, [
          el('div', { className: 'prop-name', text: m.name }),
          el('div', {}, [
            el('div', {
              className: 'prop-type',
              text: m.defaultOrReturn
                ? `${m.signature} · ${m.defaultOrReturn}`
                : m.signature
            }),
            el('div', { className: 'prop-desc', text: isEn ? m.descEn : m.desc })
          ])
        ])
      )
    )
  }

  renderMembers('')
  filterInput.addEventListener('input', () => renderMembers(filterInput.value))

  const stepsBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('apiStepsTitle') }),
    el(
      'div',
      { className: 'pg-steps' },
      meta.steps.map((st, i) => {
        const num = String(i + 1).padStart(2, '0')
        const card = el(
          'button',
          {
            type: 'button',
            className: i === 0 ? 'guide-step pg-step active' : 'guide-step pg-step',
            onClick: () => {
              syncStepHighlight(i)
              applyPreset(st.presetIndex ?? 0, true, true)
            }
          },
          [
            el('div', {
              className: 'spec-h2',
              style: 'margin-bottom:5px;',
              text: `${uiText('guideStepPrefix')} ${num} · ${isEn ? st.titleEn : st.title}`
            }),
            el('div', { className: 'prop-desc', text: isEn ? st.descEn : st.desc })
          ]
        )
        stepCards.push(card)
        return card
      })
    )
  ])

  const membersBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('apiMembersTitle') }),
    el('div', { className: 'api-filter-wrap' }, [filterInput, filterCount]),
    membersListEl
  ])

  const chips = isEn ? meta.chipsEn : meta.chips
  const notesBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('apiNotesTitle') }),
    el('p', { className: 'prop-desc', style: 'margin:0;', text: isEn ? meta.notesEn : meta.notes }),
    el(
      'div',
      { className: 'a11y-row' },
      chips.map((c) => el('span', { className: 'a11y-chip', text: c }))
    )
  ])

  const prevItem = idx > 0 ? API_CATALOG[idx - 1] : null
  const nextItem = idx < API_CATALOG.length - 1 ? API_CATALOG[idx + 1] : null
  const pager = el('div', { className: 'doc-pager' }, [
    prevItem
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          text: `← ${prevItem.name}`,
          onClick: () => navigate({ section: 'api', slug: prevItem.id })
        })
      : el('span'),
    nextItem
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          style: 'color:var(--text);',
          text: `${nextItem.name} →`,
          onClick: () => navigate({ section: 'api', slug: nextItem.id })
        })
      : el('span')
  ])

  const docCol = el('div', { className: itemSettle ? 'doc-col doc-settle' : 'doc-col' }, [
    eyebrow,
    el('h1', { className: 'doc-h1', text: headingText }),
    el('p', { className: 'doc-p', text: isEn ? meta.summaryEn : meta.summary }),
    stepsBlock,
    membersBlock,
    notesBlock,
    pager
  ])

  return el('div', { className: 'split-doc' }, [docCol, stageCol])
}
