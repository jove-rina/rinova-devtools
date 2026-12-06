import { getComponentDemo, type DisposerList } from '../components-demos'
import { COMPONENTS_CATALOG, COMPONENT_GROUPS, findComponentMeta } from '../data/components-catalog'
import { getState, navigate, uiText, type FrameworkTab } from '../state'
import { createCodePane } from '../utils/code-pane'
import { el } from '../utils/ui-helpers'

export function renderComponentDocPage(
  disposers: DisposerList,
  componentSettle = false
): HTMLElement {
  const s = getState()
  const isEn = s.locale === 'en-US'
  const meta = findComponentMeta(s.route.slug)
  const grp = COMPONENT_GROUPS.find((g) => g.id === meta.group)
  const idx = COMPONENTS_CATALOG.findIndex((c) => c.id === meta.id)
  const demo = getComponentDemo(meta.id)

  /* --- Right Stage: Live Workbench + Inline Controls + Unified Code Pane --- */
  const stageMount = el('div', { className: 'live-canvas__mount' })
  const stage = el('div', { className: 'live-canvas' }, [stageMount])
  const controlsLeft = el('div', { className: 'stage-ctrl-left' })
  const eventBadge = el('span', {
    className: 'stage-bar__badge',
    text: uiText('stageStateReady')
  })

  const codePane = createCodePane({
    code: {
      native: `mount(${meta.name}, { ... })`,
      vue: `<${meta.adapterName} />`,
      react: `<${meta.adapterName} />`
    },
    filenames: {
      native: `${meta.name}Demo.ts`,
      vue: `${meta.name}Demo.vue`,
      react: `${meta.name}Demo.tsx`
    }
  })

  let demoDisposers: DisposerList = []
  let hasMountedOnce = false

  const disposeLiveDemo = () => {
    for (const fn of demoDisposers) {
      try {
        fn()
      } catch {
        // ignore cleanup errors
      }
    }
    demoDisposers = []
  }

  const mountLiveDemo = (flashOnCode = false) => {
    disposeLiveDemo()
    stageMount.innerHTML = ''
    controlsLeft.replaceChildren()
    eventBadge.textContent = uiText('stageStateReady')

    let firstEmit = true
    demo.mountLive({
      stage: stageMount,
      inspector: controlsLeft,
      eventBadge,
      isEn,
      onCodeUpdate: (next: Record<FrameworkTab, string>) => {
        const shouldFlash = !firstEmit || flashOnCode
        firstEmit = false
        codePane.update({
          code: next,
          flashChanged: shouldFlash
        })
      },
      disposers: demoDisposers
    })
    hasMountedOnce = true
  }

  mountLiveDemo(false)
  disposers.push(() => {
    disposeLiveDemo()
    codePane.dispose()
  })

  const resetBtn = el('button', {
    type: 'button',
    className: 'ctrl-reset',
    text: uiText('ctrlReset'),
    onClick: () => {
      if (!hasMountedOnce) return
      mountLiveDemo(true)
    }
  })

  const stageControls = el('div', { className: 'stage-controls' }, [controlsLeft, resetBtn])

  const stageCol = el('div', { className: 'stage-col' }, [
    el('div', { className: 'stage-bar' }, [
      el('span', { text: uiText('stageLiveWorkbench') }),
      eventBadge
    ]),
    stage,
    stageControls,
    codePane.el
  ])

  /* --- Left Doc: Eyebrow + Heading + API + Boundary + Scenarios + Pager --- */
  const grpLabel = (isEn ? grp?.labelEn : grp?.labelZh) ?? ''
  const eyebrow = el('div', { className: 'eyebrow' }, [
    el('span', { text: `03 / ${grpLabel}` }),
    el('span', { className: 'comp-adapter-tag', text: meta.adapterName })
  ])

  const headingText = isEn ? meta.name : `${meta.name} ${meta.zhName}`

  const apiBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('apiTitle') }),
    el(
      'div',
      { className: 'prop-list' },
      meta.api.map((row) => {
        const defVal = isEn ? (row.defaultValEn ?? row.defaultVal) : row.defaultVal
        return el('div', { className: 'prop-row' }, [
          el('div', { className: 'prop-name', text: row.prop }),
          el('div', {}, [
            el('div', {
              className: 'prop-type',
              text: `${row.type}${defVal !== '—' ? ` · ${uiText('compDefaultPrefix')}: ${defVal}` : ''}`
            }),
            el('div', { className: 'prop-desc', text: isEn ? row.descEn : row.desc })
          ])
        ])
      })
    )
  ])

  const summaryText = isEn ? meta.summaryEn : meta.summary
  const boundaryText = isEn ? (meta.boundaryNoteEn ?? meta.summaryEn) : (meta.boundaryNote ?? meta.summary)
  const keysList = isEn ? (meta.a11yKeysEn ?? meta.a11yKeys) : meta.a11yKeys

  const boundaryBlock = el('div', { className: 'spec-block' }, [
    el('div', { className: 'spec-h2', text: uiText('boundaryTitle') }),
    el('p', { className: 'prop-desc', style: 'margin:0;', text: boundaryText }),
    el('div', { className: 'a11y-row' }, [
      el('span', {
        style: 'font-family:var(--font-mono);font-size:11px;color:var(--text-dim);',
        text: uiText('compKeysLabel')
      }),
      ...keysList.map((k) => el('span', { className: 'a11y-chip', text: k }))
    ])
  ])

  const prevComp = idx > 0 ? COMPONENTS_CATALOG[idx - 1] : null
  const nextComp = idx < COMPONENTS_CATALOG.length - 1 ? COMPONENTS_CATALOG[idx + 1] : null
  const pager = el('div', { className: 'doc-pager' }, [
    prevComp
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          text: `← ${prevComp.name}`,
          onClick: () => navigate({ section: 'components', slug: prevComp.id })
        })
      : el('span'),
    nextComp
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          style: 'color:var(--text);',
          text: `${nextComp.name} →`,
          onClick: () => navigate({ section: 'components', slug: nextComp.id })
        })
      : el('span')
  ])

  const docCol = el('div', { className: componentSettle ? 'doc-col doc-settle' : 'doc-col' }, [
    eyebrow,
    el('h1', { className: 'doc-h1', text: headingText }),
    el('p', { className: 'doc-p', text: summaryText }),
    apiBlock,
    boundaryBlock,
    pager
  ])

  return el('div', { className: 'split-doc' }, [docCol, stageCol])
}
