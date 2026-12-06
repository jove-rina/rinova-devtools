import {
  Mascot,
  mascotOf,
  mount,
  type ComponentHandle,
  type DevtoolsAvatar,
  type MascotProps
} from '@rinova/devtools'
import { getState, navigate, subscribeState, uiText, updatePreferences, type FrameworkTab } from '../state'
import { createCodePane } from '../utils/code-pane'
import { MASCOT_IDS, MASCOT_META } from '../utils/mascots'
import { el } from '../utils/ui-helpers'

function buildOverviewCodes(avatar: DevtoolsAvatar, theme: string, mode: string): {
  code: Record<FrameworkTab, string>
  highlightLines: Partial<Record<FrameworkTab, number[]>>
} {
  return {
    code: {
      native: `import { createDevtools } from '@rinova/devtools'

createDevtools({
  appName: 'Order Console',
  avatar: '${avatar}', // bot | faye | prince | princess | cat
  theme: '${theme}',
  themeMode: '${mode}'
}).mount()`,
      vue: `<script setup lang="ts">
import { RinovaDevtools } from '@rinova/devtools-vue'
</script>

<template>
  <RinovaDevtools :options="{ appName: 'Order Console', avatar: '${avatar}', theme: '${theme}', themeMode: '${mode}' }" />
</template>`,
      react: `import { RinovaDevtools } from '@rinova/devtools-react'

export function App() {
  return (
    <RinovaDevtools appName="Order Console" avatar="${avatar}" theme="${theme}" themeMode="${mode}" />
  )
}`
    },
    highlightLines: {
      native: [5],
      vue: [6],
      react: [5]
    }
  }
}

export function renderOverviewPage(disposers: Array<() => void>, heroStagger = false): HTMLElement {
  const s = getState()
  const isEn = s.locale === 'en-US'

  const heroTitle = el('h1', { className: 'doc-h1 stagger s2', text: uiText('heroTitle') })
  const heroSub = el('p', { className: 'doc-p stagger s2', text: uiText('heroSub') })

  const heroBadge = el('span', { id: 'heroAvatarBadge', className: 'stage-bar__badge' })
  const radarWrap = el('div', { className: 'radar-wrap' })
  const radarRing = el('div', { className: 'radar-ring' })
  const heroMountHost = el('div', { className: 'hero-mascot-slot' })
  radarWrap.append(radarRing, heroMountHost)
  const heroCaption = el('div', { className: 'hero-caption' })

  const triggerTelemetry = () => {
    radarWrap.classList.remove('pulsing')
    void radarWrap.offsetWidth
    radarWrap.classList.add('pulsing')
    mascotOf(heroMascot.el)?.react(MASCOT_META[getState().avatar].reaction)
  }

  const heroMascot = mount(
    Mascot,
    {
      avatar: s.avatar,
      mood: 'idle',
      size: 84,
      shadow: true,
      active: true,
      interactive: true,
      ariaLabel: MASCOT_META[s.avatar].name,
      onClick: () => {
        radarWrap.classList.remove('pulsing')
        void radarWrap.offsetWidth
        radarWrap.classList.add('pulsing')
      }
    },
    heroMountHost
  )
  disposers.push(() => heroMascot.dispose())

  const initialCodes = buildOverviewCodes(s.avatar, s.theme, s.mode)
  const codePane = createCodePane({
    code: initialCodes.code,
    highlightLines: initialCodes.highlightLines
  })
  disposers.push(() => codePane.dispose())

  const paintHeroCaption = (avatar: DevtoolsAvatar, reactOnSwap: boolean) => {
    const m = MASCOT_META[avatar]
    heroMascot.patchProps({ avatar, ariaLabel: m.name })
    if (reactOnSwap) {
      const inst = mascotOf(heroMascot.el)
      if (avatar === 'bot' || avatar === 'faye') inst?.enter()
      else inst?.react(m.reaction)
    }
    heroBadge.textContent = `${uiText('stageAvatarPrefix')}: ${m.name.toUpperCase()} · ${uiText('stageOnlineLabel')}`
    const roleLabel = isEn ? m.roleEn : m.roleZh
    heroCaption.replaceChildren(
      el('strong', { style: 'color:var(--text);', text: m.name }),
      el('span', { text: `· ${roleLabel}` })
    )
  }

  const cardMap = new Map<DevtoolsAvatar, HTMLButtonElement>()
  const cardHandles = new Map<DevtoolsAvatar, ComponentHandle<MascotProps, { click: MouseEvent }, HTMLElement>>()

  const squadGrid = el(
    'div',
    { className: 'mascot-squad' },
    MASCOT_IDS.map((id) => {
      const m = MASCOT_META[id]
      const avatarBox = el('div', { className: 'm-avatar-wrap' })
      const handle = mount(
        Mascot,
        {
          avatar: id,
          mood: 'idle',
          size: 48,
          shadow: true,
          active: id === s.avatar
        },
        avatarBox
      )
      disposers.push(() => handle.dispose())
      cardHandles.set(id, handle)

      const card = el(
        'button',
        {
          type: 'button',
          className: id === s.avatar ? 'mascot-card active' : 'mascot-card',
          onClick: () => {
            const changedAvatar = getState().avatar !== id
            if (changedAvatar) {
              updatePreferences({ avatar: id })
            }
            cardMap.forEach((c, cid) => {
              c.classList.toggle('active', cid === id)
              cardHandles.get(cid)?.patchProps({ active: cid === id })
            })
            mascotOf(handle.el)?.react(m.reaction)
            paintHeroCaption(id, true)
            radarWrap.classList.remove('pulsing')
            void radarWrap.offsetWidth
            radarWrap.classList.add('pulsing')
            if (!changedAvatar) {
              const cur = getState()
              const nextCodes = buildOverviewCodes(id, cur.theme, cur.mode)
              codePane.update({
                code: nextCodes.code,
                highlightLines: nextCodes.highlightLines,
                flashLines: nextCodes.highlightLines
              })
            }
          }
        },
        [
          avatarBox,
          el('div', { className: 'm-name', text: m.name }),
          el('div', { className: 'm-role', text: isEn ? m.roleEn : m.roleZh })
        ]
      )
      cardMap.set(id, card)
      return card
    })
  )

  paintHeroCaption(s.avatar, false)

  const offSub = subscribeState((next, changed) => {
    if (changed.avatar || changed.theme || changed.mode) {
      const nextCodes = buildOverviewCodes(next.avatar, next.theme, next.mode)
      codePane.update({
        code: nextCodes.code,
        highlightLines: nextCodes.highlightLines,
        flashLines: changed.avatar ? nextCodes.highlightLines : undefined
      })
      if (changed.avatar) {
        cardMap.forEach((c, cid) => {
          c.classList.toggle('active', cid === next.avatar)
          cardHandles.get(cid)?.patchProps({ active: cid === next.avatar })
        })
        paintHeroCaption(next.avatar, true)
      }
    }
  })
  disposers.push(offSub)

  const docCol = el('div', { className: 'doc-col' }, [
    el('div', { className: 'eyebrow stagger s1', text: uiText('ovEyebrow') }),
    heroTitle,
    heroSub,
    el('div', { className: 'ov-actions stagger s3' }, [
      el('button', {
        type: 'button',
        className: 'ov-btn ov-btn-pri',
        text: uiText('ctaStart'),
        onClick: () => navigate({ section: 'guide', slug: 'quickstart' })
      }),
      el('button', {
        type: 'button',
        className: 'ov-btn',
        text: uiText('ctaComp'),
        onClick: () => navigate({ section: 'components', slug: 'toggle' })
      }),
      el('button', {
        type: 'button',
        className: 'ov-btn',
        text: uiText('ctaPulse'),
        onClick: () => triggerTelemetry()
      })
    ]),
    el('div', { className: 'spec-block stagger s4', style: 'margin-top:8px;' }, [
      el('div', { className: 'spec-h2', text: uiText('squadTitle') }),
      squadGrid
    ]),
    el('div', { className: 'spec-block stagger s4' }, [
      el('div', { className: 'spec-h2', text: uiText('coreSpecs') }),
      el('div', { className: 'prop-list' }, [
        el('div', { className: 'prop-row' }, [
          el('div', { className: 'prop-name', text: uiText('specAdaptersLabel') }),
          el('div', { className: 'prop-desc', text: 'Native DOM · Vue 3 · React 18+' })
        ]),
        el('div', { className: 'prop-row' }, [
          el('div', { className: 'prop-name', text: uiText('specIsolationLabel') }),
          el('div', { className: 'prop-desc', text: uiText('specIso') })
        ]),
        el('div', { className: 'prop-row' }, [
          el('div', { className: 'prop-name', text: uiText('specComponentsLabel') }),
          el('div', { className: 'prop-desc', text: uiText('specComp') })
        ])
      ])
    ])
  ])

  const stageCol = el('div', { className: 'stage-col' }, [
    el('div', { className: 'stage-bar' }, [
      el('span', { text: uiText('stageMascotTelemetry') }),
      heroBadge
    ]),
    el('div', { className: 'hero-mascot-stage' }, [
      radarWrap,
      heroCaption
    ]),
    codePane.el
  ])

  return el('div', { className: heroStagger ? 'split-doc stagger-on' : 'split-doc' }, [docCol, stageCol])
}
