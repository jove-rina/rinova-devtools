import { openPanel } from '../devtools-host'
import { GUIDES, type GuideArticle } from '../data/guides'
import { getState, navigate, uiText, type FrameworkTab } from '../state'
import { createCodePane } from '../utils/code-pane'
import { el } from '../utils/ui-helpers'

function buildGuideCombinedCode(guide: GuideArticle): {
  code: Record<FrameworkTab, string>
  filenames: Record<FrameworkTab, string>
  stepRanges: Record<FrameworkTab, Array<{ start: number; end: number }>>
} {
  const fws: FrameworkTab[] = ['native', 'vue', 'react']
  const code = {} as Record<FrameworkTab, string>
  const filenames = {} as Record<FrameworkTab, string>
  const stepRanges = {} as Record<FrameworkTab, Array<{ start: number; end: number }>>

  for (const fw of fws) {
    const lines: string[] = []
    const ranges: Array<{ start: number; end: number }> = []
    guide.steps.forEach((step, idx) => {
      if (idx > 0) lines.push('')
      const headerLine = `# Step ${String(idx + 1).padStart(2, '0')} · ${step.title}`
      const commentLine = idx === 0 && step.code[fw].startsWith('pnpm ') ? headerLine : `// Step ${String(idx + 1).padStart(2, '0')} · ${step.title}`
      lines.push(commentLine)
      const stepLines = step.code[fw].replace(/\n$/, '').split('\n')
      const start = lines.length + 1
      lines.push(...stepLines)
      const end = lines.length
      ranges.push({ start, end })
    })
    code[fw] = lines.join('\n')
    filenames[fw] = guide.steps[1]?.codeTitle[fw] ?? guide.steps[0]?.codeTitle[fw] ?? (fw === 'vue' ? 'App.vue' : fw === 'react' ? 'App.tsx' : 'main.ts')
    stepRanges[fw] = ranges
  }

  return { code, filenames, stepRanges }
}

function rangeToLines(start: number, end: number): number[] {
  const out: number[] = []
  for (let i = start; i <= end; i++) out.push(i)
  return out
}

export function renderGuidePage(disposers: Array<() => void>): HTMLElement {
  const s = getState()
  const idx = Math.max(0, GUIDES.findIndex((g) => g.slug === s.route.slug))
  const guide = GUIDES[idx]
  let activeStepIdx = 0

  const combined = buildGuideCombinedCode(guide)
  const getStepHighlight = (stepIdx: number): Record<FrameworkTab, number[]> => {
    const fwList: FrameworkTab[] = ['native', 'vue', 'react']
    const map = {} as Record<FrameworkTab, number[]>
    for (const fw of fwList) {
      const r = combined.stepRanges[fw][stepIdx]
      map[fw] = r ? rangeToLines(r.start, r.end) : []
    }
    return map
  }

  const stepBadge = el('span', {
    className: 'stage-bar__badge',
    text: `STEP 01 · ${guide.steps[0]?.title ?? ''}`
  })

  const initialHl = getStepHighlight(0)
  const codePane = createCodePane({
    code: combined.code,
    filenames: combined.filenames,
    highlightLines: initialHl,
    fullHeight: true
  })
  disposers.push(() => codePane.dispose())

  const stepCards: HTMLButtonElement[] = []
  const selectStep = (stepIdx: number) => {
    activeStepIdx = stepIdx
    stepCards.forEach((c, i) => c.classList.toggle('active', i === stepIdx))
    const num = String(stepIdx + 1).padStart(2, '0')
    stepBadge.textContent = `STEP ${num} · ${guide.steps[stepIdx]?.title ?? ''}`
    const hl = getStepHighlight(stepIdx)
    codePane.update({
      highlightLines: hl,
      flashLines: hl,
      scrollToHighlight: true
    })
  }

  guide.steps.forEach((step, i) => {
    const num = String(i + 1).padStart(2, '0')
    const card = el(
      'button',
      {
        type: 'button',
        className: i === activeStepIdx ? 'guide-step active' : 'guide-step',
        onClick: () => selectStep(i)
      },
      [
        el('div', { className: 'spec-h2', style: 'margin-bottom:6px;', text: `Step ${num} · ${step.title}` }),
        el('div', { className: 'prop-desc', text: step.desc })
      ]
    )
    stepCards.push(card)
  })

  const isEn = s.locale === 'en-US'
  const chaptersBar = el(
    'div',
    { className: 'guide-chapters' },
    GUIDES.map((g) =>
      el('button', {
        type: 'button',
        className: g.slug === guide.slug ? 'guide-ch-btn active' : 'guide-ch-btn',
        text: isEn ? g.tabLabelEn : g.tabLabel,
        title: `${g.order} ${g.shortTitle}`,
        onClick: () => navigate({ section: 'guide', slug: g.slug })
      })
    )
  )

  const prevGuide = idx > 0 ? GUIDES[idx - 1] : null
  const nextGuide = idx < GUIDES.length - 1 ? GUIDES[idx + 1] : null
  const pager = el('div', { className: 'doc-pager' }, [
    prevGuide
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          text: `← ${prevGuide.order} ${prevGuide.shortTitle}`,
          onClick: () => navigate({ section: 'guide', slug: prevGuide.slug })
        })
      : el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          text: `← ${uiText('navOverview')}`,
          onClick: () => navigate({ section: 'overview', slug: '' })
        }),
    nextGuide
      ? el('button', {
          type: 'button',
          className: 'doc-pager__btn',
          style: 'color:var(--text);',
          text: `${nextGuide.order} ${nextGuide.shortTitle} →`,
          onClick: () => navigate({ section: 'guide', slug: nextGuide.slug })
        })
      : el('span')
  ])

  const docCol = el('div', { className: 'doc-col' }, [
    el('div', { className: 'eyebrow', text: `${uiText('guideEyebrow')} · ${guide.order}` }),
    chaptersBar,
    el('h1', { className: 'doc-h1', text: guide.title }),
    el('p', { className: 'doc-p', text: guide.summary }),
    ...stepCards,
    el('div', { className: 'guide-verify' }, [
      el('div', { className: 'spec-h2', style: 'margin-bottom:6px;', text: uiText('verifyTitle') }),
      el('div', { text: guide.verifyNote }),
      guide.verifyAction
        ? el('button', {
            type: 'button',
            className: 'guide-verify__btn',
            text: guide.verifyAction.label,
            onClick: () => openPanel(guide.verifyAction?.pluginId)
          })
        : null
    ]),
    pager
  ])

  const stageCol = el('div', { className: 'stage-col' }, [
    el('div', { className: 'stage-bar' }, [
      el('span', { text: 'INTEGRATION CODE' }),
      stepBadge
    ]),
    codePane.el
  ])

  return el('div', { className: 'split-doc' }, [docCol, stageCol])
}
