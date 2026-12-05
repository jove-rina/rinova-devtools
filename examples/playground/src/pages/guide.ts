import { openPanel } from '../devtools-host'
import { GUIDES } from '../data/guides'
import { getState, navigate, subscribeState } from '../state'
import { copyToClipboard, el, renderFrameworkCodeCard, triggerCopyFeedback } from '../utils/ui-helpers'

export function renderGuidePage(): HTMLElement {
  const s = getState()
  const idx = Math.max(0, GUIDES.findIndex((g) => g.slug === s.route.slug))
  const guide = GUIDES[idx]

  const sidebar = el('aside', { className: 'pg-sidebar', 'aria-label': '接入指南' }, [
    el('div', { className: 'pg-sidebar__group-title', text: '接入指南' }),
    ...GUIDES.map((g) =>
      el('button', {
        type: 'button',
        className: 'pg-sidebar__item',
        'aria-current': g.slug === guide.slug ? 'page' : 'false',
        text: `${g.order} ${g.shortTitle}`,
        onClick: () => navigate({ section: 'guide', slug: g.slug })
      })
    ),
    el('div', { className: 'pg-sidebar__pkg' }, [
      el('div', { style: 'font-family:var(--rdt-font-sans);font-size:10.5px;font-weight:600;color:var(--rdt-text-tertiary);margin-bottom:4px;', text: '适配器包名' }),
      el('div', { text: '@rinova/devtools' }),
      el('div', { text: '@rinova/devtools-vue' }),
      el('div', { text: '@rinova/devtools-react' })
    ])
  ])

  const stepsWrap = el('div')
  guide.steps.forEach((step, i) => {
    const isCmd = Object.values(step.code).every((c) => !c.includes('\n') && c.startsWith('pnpm '))
    let codeBlock: HTMLElement
    if (isCmd) {
      const cmdSpan = el('span', { text: step.code[s.framework] })
      const copyBtn = el('button', {
        type: 'button',
        className: 'pg-cmd-bar__copy',
        text: '复制',
        onClick: async () => {
          if (await copyToClipboard(step.code[getState().framework])) {
            triggerCopyFeedback(copyBtn, '复制')
          }
        }
      })
      const bar = el('div', { className: 'pg-cmd-bar' }, [
        el('span', {}, [
          el('span', { style: 'color:var(--rdt-text-tertiary);margin-right:10px;', text: '$' }),
          cmdSpan
        ]),
        copyBtn
      ])
      const offCmd = subscribeState((next, changed) => {
        if (!bar.isConnected) {
          offCmd()
          return
        }
        if (changed.framework) {
          cmdSpan.textContent = step.code[next.framework]
        }
      })
      codeBlock = bar
    } else {
      codeBlock = renderFrameworkCodeCard({
        code: step.code,
        highlightLines: step.highlightLines
      })
    }

    stepsWrap.appendChild(
      el('section', { className: 'pg-guide-step' }, [
        el('h2', { className: 'pg-guide-step__title', text: `${i + 1}. ${step.title}` }),
        el('p', { className: 'pg-guide-step__desc', text: step.desc }),
        codeBlock
      ])
    )
  })

  const verifyStep = el('section', { className: 'pg-guide-step' }, [
    el('h2', { className: 'pg-guide-step__title', text: `${guide.steps.length + 1}. 现场验证` }),
    el('p', { className: 'pg-guide-step__desc' }, [
      el('span', { text: `${guide.verifyNote} ` }),
      guide.verifyAction
        ? el('button', {
            type: 'button',
            className: 'pg-inline-link',
            text: guide.verifyAction.label,
            onClick: () => openPanel(guide.verifyAction?.pluginId)
          })
        : null
    ])
  ])

  const prevGuide = idx > 0 ? GUIDES[idx - 1] : null
  const nextGuide = idx < GUIDES.length - 1 ? GUIDES[idx + 1] : null
  const pager = el('div', { className: 'pg-pager-clean' }, [
    prevGuide
      ? el('button', {
          type: 'button',
          className: 'pg-pager-clean__btn',
          text: `← 上一篇：${prevGuide.order} ${prevGuide.shortTitle}`,
          onClick: () => navigate({ section: 'guide', slug: prevGuide.slug })
        })
      : el('button', {
          type: 'button',
          className: 'pg-pager-clean__btn',
          text: '← 返回总览',
          onClick: () => navigate({ section: 'overview', slug: '' })
        }),
    nextGuide
      ? el('button', {
          type: 'button',
          className: 'pg-pager-clean__btn',
          style: 'color:var(--rdt-text);',
          text: `下一篇：${nextGuide.order} ${nextGuide.shortTitle} →`,
          onClick: () => navigate({ section: 'guide', slug: nextGuide.slug })
        })
      : el('span')
  ])

  const main = el('main', { className: 'pg-main', style: 'max-width:780px;' }, [
    el('div', { className: 'pg-crumb', text: `接入指南 / ${guide.order}` }),
    el('h1', { className: 'pg-page-title', text: guide.title }),
    el('p', { className: 'pg-page-sub', text: guide.summary }),
    stepsWrap,
    verifyStep,
    pager
  ])

  return el('div', { className: 'pg-shell-two-col' }, [sidebar, main])
}
