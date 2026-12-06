import {
  DEMO_PLUGIN_ID,
  ensureOrderInspectorPlugin,
  getDevtools,
  getDevtoolsStats,
  isDemoActionRegistered,
  isDemoPluginRegistered,
  openPanel,
  subscribeDevtoolsStats,
  toggleDemoAction,
  toggleDemoPlugin
} from '../devtools-host'
import { findPluginMeta, PLUGIN_GROUPS, PLUGINS_CATALOG } from '../data/plugins-catalog'
import { getState, navigate, uiText, updatePreferences, type FrameworkTab } from '../state'
import { createCodePane } from '../utils/code-pane'
import { MASCOT_IDS } from '../utils/mascots'
import { el } from '../utils/ui-helpers'

function kvCell(label: string, val: string, toneClass?: string): HTMLElement {
  return el('div', { className: 'pg-kv-cell' }, [
    el('div', { className: 'pg-kv-label', text: label }),
    el('div', { className: toneClass ? `pg-kv-val ${toneClass}` : 'pg-kv-val', text: val })
  ])
}

export function renderPluginsPage(
  disposers: Array<() => void>,
  itemSettle = false
): HTMLElement {
  const s = getState()
  const isEn = s.locale === 'en-US'
  const meta = findPluginMeta(s.route.slug)
  const grp = PLUGIN_GROUPS.find((g) => g.id === meta.group)
  const idx = PLUGINS_CATALOG.findIndex((p) => p.id === meta.id)
  const dt = getDevtools()

  /* --- Right Stage: Live Plugin Workbench + Presets + CodePane --- */
  const stageMount = el('div', { className: 'live-canvas__mount' })
  const stage = el('div', { className: 'live-canvas' }, [stageMount])
  const eventBadge = el('span', { className: 'stage-bar__badge' })

  const initialPreset = meta.presets[0]
  const codePane = createCodePane({
    code: initialPreset.code,
    filenames: initialPreset.filenames,
    highlightLines: initialPreset.highlightLines
  })
  disposers.push(() => codePane.dispose())

  let demoLogsSent = 0

  const renderWorkbench = () => {
    const curState = getState()
    const stats = getDevtoolsStats()
    const card = el('div', { className: 'pg-live-card' })

    if (meta.id === 'config') {
      eventBadge.textContent = `gateway=${stats.gateway} · mock=${String(stats.mockEnabled)}`
      const grid = el('div', { className: 'pg-kv-grid' }, [
        kvCell('gateway', stats.gateway, 'is-accent'),
        kvCell('mockEnabled', String(stats.mockEnabled), stats.mockEnabled ? 'is-ok' : undefined),
        kvCell('timeoutMs', `${stats.timeoutMs}ms`),
        kvCell('persist:false', 'debugToken')
      ])
      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Cycle gateway' : '切换网关',
          onClick: () => {
            const order = ['dev', 'gray', 'prod-mirror']
            const next = order[(order.indexOf(stats.gateway) + 1) % order.length]
            dt.setValue('gateway', next)
          }
        }),
        el('button', {
          type: 'button',
          className: stats.mockEnabled ? 'prop-pill active' : 'prop-pill',
          text: isEn ? 'Toggle mockEnabled' : '切换 Mock 开关',
          onClick: () => dt.setValue('mockEnabled', !stats.mockEnabled)
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Reset Config' : '恢复默认',
          onClick: () => dt.resetConfig()
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill active',
          text: isEn ? 'Open Config ↗' : '打开配置面板 ↗',
          onClick: () => openPanel('config')
        })
      ])
      card.append(grid, row)
    } else if (meta.id === 'actions') {
      const reg = isDemoActionRegistered()
      eventBadge.textContent = reg
        ? isEn
          ? '4 ACTIONS (1 DYNAMIC)'
          : '4 个动作（含 1 个动态）'
        : isEn
          ? '3 STATIC ACTIONS'
          : '3 个静态动作'
      const grid = el('div', { className: 'pg-kv-grid' }, [
        kvCell(isEn ? 'Static Actions' : '静态动作', '3'),
        kvCell(isEn ? 'Dynamic Action' : '动态动作', reg ? 'playground-ping ✓' : isEn ? 'Not registered' : '未注册', reg ? 'is-ok' : undefined),
        kvCell(isEn ? 'Confirm Timeout' : '确认倒计时', '2600ms'),
        kvCell(isEn ? 'Command Palette' : '命令面板联动', '⌘K')
      ])
      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: reg ? 'prop-pill active' : 'prop-pill',
          text: reg
            ? isEn
              ? 'Unregister Dynamic Action'
              : '注销动态动作'
            : isEn
              ? 'Register Dynamic Action'
              : '动态注册快捷动作',
          onClick: () => {
            toggleDemoAction()
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill active',
          text: isEn ? 'Open Actions ↗' : '打开快捷操作 ↗',
          onClick: () => openPanel('actions')
        })
      ])
      card.append(grid, row)
    } else if (meta.id === 'network') {
      const capturing = dt.network.capturing()
      const entries = dt.network.entries()
      const errCount = entries.filter((e) => !e.ok).length
      eventBadge.textContent = `${entries.length} reqs · ${errCount} err · ${capturing ? 'CAPTURING' : 'PAUSED'}`
      const grid = el('div', { className: 'pg-kv-grid' }, [
        kvCell(isEn ? 'Captured' : '已捕获条目', String(entries.length), 'is-accent'),
        kvCell(isEn ? 'Errors' : '异常请求', String(errCount), errCount > 0 ? 'is-err' : undefined),
        kvCell(isEn ? 'Capturing' : '采集状态', capturing ? 'ON' : 'PAUSED', capturing ? 'is-ok' : 'is-warn'),
        kvCell(isEn ? 'Buffer Cap' : '环形上限', '200 / 200KB')
      ])
      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: 'GET /api/orders (200)',
          onClick: () => {
            void fetch('/api/orders').then(() => renderWorkbench())
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: 'POST /checkout (500)',
          onClick: () => {
            void fetch('/api/orders/checkout', { method: 'POST', body: '{}' }).then(() => renderWorkbench())
          }
        }),
        el('button', {
          type: 'button',
          className: capturing ? 'prop-pill active' : 'prop-pill',
          text: capturing ? (isEn ? 'Pause Capture' : '暂停采集') : isEn ? 'Resume Capture' : '恢复采集',
          onClick: () => {
            dt.network.setCapturing(!capturing)
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Clear' : '清空',
          onClick: () => {
            dt.network.clear()
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill active',
          text: isEn ? 'Open Network ↗' : '打开网络面板 ↗',
          onClick: () => openPanel('network')
        })
      ])
      card.append(grid, row)
    } else if (meta.id === 'console') {
      eventBadge.textContent = `${demoLogsSent} ${isEn ? 'SENT · IN-MEMORY' : '条已发送 · 仅内存'}`
      const grid = el('div', { className: 'pg-kv-grid' }, [
        kvCell(isEn ? 'Demo Logs Sent' : '本次演示已发送', String(demoLogsSent), 'is-accent'),
        kvCell(isEn ? 'Dedup Window' : '重复折叠窗口', '1200ms'),
        kvCell(isEn ? 'Buffer Cap' : '环形上限', '300'),
        kvCell(isEn ? 'Source Tag' : '来源识别', '[Playground]')
      ])
      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: 'console.info',
          onClick: () => {
            demoLogsSent += 1
            console.info('[Playground]', 'Order snapshot synced', { gateway: stats.gateway })
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: 'console.warn',
          onClick: () => {
            demoLogsSent += 1
            console.warn('[Playground]', 'Slow API threshold > 100ms')
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: 'console.error',
          onClick: () => {
            demoLogsSent += 1
            console.error('[Playground]', 'Simulated order error', new Error('DEMO_ERR'))
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill active',
          text: isEn ? 'Open Console ↗' : '打开日志面板 ↗',
          onClick: () => openPanel('console')
        })
      ])
      card.append(grid, row)
    } else if (meta.id === 'storage') {
      let localCount = 0
      let sessionCount = 0
      let hasDemoKey = false
      try {
        localCount = localStorage.length
        sessionCount = sessionStorage.length
        hasDemoKey = localStorage.getItem('rinova_demo_key') !== null
      } catch {
        // ignore storage restrictions
      }
      eventBadge.textContent = `Local ${localCount} · Session ${sessionCount}`
      const grid = el('div', { className: 'pg-kv-grid' }, [
        kvCell('localStorage', String(localCount), 'is-accent'),
        kvCell('sessionStorage', String(sessionCount)),
        kvCell('rinova_demo_key', hasDemoKey ? 'SET ✓' : 'UNSET', hasDemoKey ? 'is-ok' : undefined),
        kvCell('Namespace', 'rinova-devtools:*')
      ])
      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: hasDemoKey
            ? isEn
              ? 'Update rinova_demo_key'
              : '更新演示 Key'
            : isEn
              ? 'Write rinova_demo_key'
              : '写入演示 Key',
          onClick: () => {
            try {
              localStorage.setItem(
                'rinova_demo_key',
                JSON.stringify({ gateway: stats.gateway, updatedAt: new Date().toISOString() })
              )
            } catch {
              // ignore
            }
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Remove Demo Key' : '删除演示 Key',
          onClick: () => {
            try {
              localStorage.removeItem('rinova_demo_key')
            } catch {
              // ignore
            }
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill active',
          text: isEn ? 'Open Storage ↗' : '打开存储面板 ↗',
          onClick: () => openPanel('storage')
        })
      ])
      card.append(grid, row)
    } else if (meta.id === 'settings') {
      eventBadge.textContent = `${curState.theme} · ${curState.mode} · ${curState.avatar}`
      const grid = el('div', { className: 'pg-kv-grid' }, [
        kvCell('theme', curState.theme, 'is-accent'),
        kvCell('themeMode', curState.mode),
        kvCell('avatar', curState.avatar),
        kvCell('locale / size', `${curState.locale} · ${curState.size}`)
      ])
      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Cycle Avatar' : '切换像素形象',
          onClick: () => {
            const next = MASCOT_IDS[(MASCOT_IDS.indexOf(curState.avatar) + 1) % MASCOT_IDS.length]
            updatePreferences({ avatar: next })
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Toggle Dark/Light' : '切换深浅模式',
          onClick: () => {
            updatePreferences({ mode: curState.mode === 'dark' ? 'light' : 'dark' })
            renderWorkbench()
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill active',
          text: isEn ? 'Open Settings ↗' : '打开设置面板 ↗',
          onClick: () => openPanel('settings')
        })
      ])
      card.append(grid, row)
    } else {
      // Custom plugin pages: live list of registered plugins + dynamic toggle
      const plugins = dt.listPlugins()
      const demoOn = isDemoPluginRegistered()
      eventBadge.textContent = `${plugins.length} ${isEn ? 'REGISTERED' : '已注册插件'}`

      const chips = el(
        'div',
        { className: 'pg-plugin-chips' },
        plugins.map((p) => {
          const isCustom = p.id === 'order-inspector' || p.id === DEMO_PLUGIN_ID
          return el(
            'button',
            {
              type: 'button',
              className: isCustom ? 'pg-plugin-chip pg-plugin-chip--custom' : 'pg-plugin-chip',
              title: isEn ? `Open "${p.id}" panel` : `打开「${p.id}」面板`,
              onClick: () => openPanel(p.id)
            },
            [
              el('span', { text: p.title }),
              el('span', { className: 'pg-plugin-chip__id', text: p.id })
            ]
          )
        })
      )

      const row = el('div', { className: 'api-btn-row' }, [
        el('button', {
          type: 'button',
          className: demoOn ? 'prop-pill active' : 'prop-pill',
          text: demoOn
            ? isEn
              ? 'Remove "Probe Lab" Plugin'
              : '移除动态插件「探针实验」'
            : isEn
              ? 'Register "Probe Lab" Plugin'
              : '动态注册「探针实验」插件',
          onClick: () => {
            toggleDemoPlugin()
            renderWorkbench()
          }
        }),
        demoOn
          ? el('button', {
              type: 'button',
              className: 'prop-pill active',
              text: isEn ? 'Open "Probe Lab" ↗' : '打开「探针实验」↗',
              onClick: () => openPanel(DEMO_PLUGIN_ID)
            })
          : null,
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: isEn ? 'Open "Order Inspector" ↗' : '打开「订单诊断」↗',
          onClick: () => {
            ensureOrderInspectorPlugin()
            openPanel('order-inspector')
          }
        }),
        el('button', {
          type: 'button',
          className: 'prop-pill',
          text: 'ctx.toast()',
          onClick: () => dt.toast(isEn ? 'Toast from PluginContext!' : '来自自定义插件上下文的 Toast', 'info')
        })
      ])
      card.append(chips, row)
    }

    stageMount.replaceChildren(card)
  }

  renderWorkbench()
  disposers.push(subscribeDevtoolsStats(() => renderWorkbench()))

  /* --- Preset Switcher Bar & Step Sync --- */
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
    el('span', { className: 'prop-group-label', text: isEn ? 'PRESETS' : '代码示例' }),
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
      syncStepHighlight(0)
      applyPreset(0, activePresetIdx !== 0, true)
    }
  })

  const stageControls = el('div', { className: 'stage-controls' }, [controlsLeft, resetBtn])

  const stageCol = el('div', { className: 'stage-col' }, [
    el('div', { className: 'stage-bar' }, [
      el('span', { text: uiText('pluginStageTitle') }),
      eventBadge
    ]),
    stage,
    stageControls,
    codePane.el
  ])

  /* --- Left Doc Column --- */
  const grpLabel = (isEn ? grp?.labelEn : grp?.labelZh) ?? ''
  const eyebrow = el('div', { className: 'eyebrow' }, [
    el('span', { text: `${uiText('pluginsEyebrow')} · ${grpLabel}` }),
    el('span', { className: 'comp-adapter-tag', text: meta.tag })
  ])

  const headingText = isEn ? meta.name : `${meta.name} ${meta.zhName}`

  const actionBar = el('div', { className: 'pg-action-bar' })
  if (meta.builtinId) {
    actionBar.appendChild(
      el('button', {
        type: 'button',
        className: 'recipe-panel-btn',
        text: isEn ? `Open "${meta.name}" Panel →` : `打开「${meta.zhName}」面板 →`,
        onClick: () => openPanel(meta.builtinId)
      })
    )
  } else {
    const syncCustomButtons = () => {
      const reg = isDemoPluginRegistered()
      toggleBtn.textContent = reg
        ? isEn
          ? 'Remove Dynamic "Probe Lab"'
          : '移除动态插件「探针实验」'
        : isEn
          ? 'Register Dynamic "Probe Lab"'
          : '动态注册演示插件「探针实验」'
      toggleBtn.className = reg ? 'ov-btn ov-btn-pri' : 'ov-btn'
    }
    const openSampleBtn = el('button', {
      type: 'button',
      className: 'recipe-panel-btn',
      text: isEn ? 'Open "Order Inspector" Sample →' : '打开示例插件「订单诊断」→',
      onClick: () => {
        ensureOrderInspectorPlugin()
        openPanel('order-inspector')
      }
    })
    const toggleBtn = el('button', {
      type: 'button',
      className: 'ov-btn',
      onClick: () => {
        const added = toggleDemoPlugin()
        syncCustomButtons()
        renderWorkbench()
        if (added) openPanel(DEMO_PLUGIN_ID)
      }
    })
    syncCustomButtons()
    disposers.push(subscribeDevtoolsStats(() => syncCustomButtons()))
    actionBar.append(openSampleBtn, toggleBtn)
  }

  const stepsTitle =
    meta.group === 'builtin'
      ? uiText('pluginStepsTitleBuiltin')
      : uiText('pluginStepsTitleCustom')

  const stepsList = el(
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

  const stepsBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: stepsTitle }),
    stepsList
  ])

  const specsBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('pluginSpecTitle') }),
    el(
      'div',
      { className: 'prop-list' },
      meta.specs.map((row) =>
        el('div', { className: 'prop-row' }, [
          el('div', { className: 'prop-name', text: row.name }),
          el('div', {}, [
            el('div', { className: 'prop-type', text: row.type }),
            el('div', { className: 'prop-desc', text: isEn ? row.descEn : row.desc })
          ])
        ])
      )
    )
  ])

  const chips = isEn ? meta.chipsEn : meta.chips
  const boundaryBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('pluginBoundaryTitle') }),
    el('p', { className: 'prop-desc', style: 'margin:0;', text: isEn ? meta.boundaryEn : meta.boundary }),
    el(
      'div',
      { className: 'a11y-row' },
      chips.map((c) => el('span', { className: 'a11y-chip', text: c }))
    )
  ])

  const prevItem = idx > 0 ? PLUGINS_CATALOG[idx - 1] : null
  const nextItem = idx < PLUGINS_CATALOG.length - 1 ? PLUGINS_CATALOG[idx + 1] : null
  const pager = el('div', { className: 'doc-pager' }, [
    prevItem
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          text: `← ${prevItem.name}`,
          onClick: () => navigate({ section: 'plugins', slug: prevItem.id })
        })
      : el('span'),
    nextItem
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          style: 'color:var(--text);',
          text: `${nextItem.name} →`,
          onClick: () => navigate({ section: 'plugins', slug: nextItem.id })
        })
      : el('span')
  ])

  const docCol = el('div', { className: itemSettle ? 'doc-col doc-settle' : 'doc-col' }, [
    eyebrow,
    el('h1', { className: 'doc-h1', text: headingText }),
    el('p', { className: 'doc-p', text: isEn ? meta.summaryEn : meta.summary }),
    actionBar,
    stepsBlock,
    specsBlock,
    boundaryBlock,
    pager
  ])

  return el('div', { className: 'split-doc' }, [docCol, stageCol])
}
