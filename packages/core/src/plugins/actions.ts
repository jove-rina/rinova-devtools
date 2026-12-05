import type { DevtoolsAction } from '../types'
import type { Runtime } from '../core/runtime'
import { runDevtoolsAction } from '../core/action-runner'
import { clear, empty, h, icon } from '../ui/dom'
import { mount } from '../ui/component'
import { ScrollArea } from '../ui/layout'
import { createListNav } from '../ui/list-nav'
import { tr } from '../i18n/active'

export function actionsPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'actions',
    get title() {
      return rt.t('actions.title')
    },
    icon: 'zap',
    order: 20,
    subtitle: () => rt.t('actions.subtitle', { count: rt.actions.length }),
    render(container, ctx) {
      const listView = mount(ScrollArea, { ariaLabel: tr('actions.title') })
      listView.el.classList.add('rdt-actions')
      // 卡片 roving tabindex 只占一站；ScrollArea 不再额外占一站
      listView.el.removeAttribute('tabindex')
      const list = listView.el
      container.appendChild(list)
      const nav = createListNav({
        container: list,
        onActivate: (key) => {
          const action = rt.actions.find((item) => item.id === key)
          if (action) void run(action)
        }
      })

      const armed = new Set<string>()
      const timers = new Map<string, ReturnType<typeof setTimeout>>()
      const visualRefs = new Map<string, HTMLElement>()

      const cardRefs = new Map<string, HTMLElement>()

      /** 卡片可读名称：名称 + 说明；armed 时追加确认提示，焦点在卡片上按 Enter 后读屏能听到状态变化 */
      const cardLabel = (action: DevtoolsAction, isArmed: boolean) =>
        `${action.label}${action.description ? ` ${action.description}` : ''}${isArmed ? ` ${tr('common.confirmRun')}` : ''}`

      /** 只改确认态视觉，不重建列表：重建会让键盘焦点丢失，第二次 Enter 无法确认 */
      const syncButton = (action: DevtoolsAction) => {
        const visual = visualRefs.get(action.id)
        const card = cardRefs.get(action.id)
        if (!visual) return
        const isArmed = armed.has(action.id)
        const label = visual.querySelector('.rdt-btn__label')
        if (label) label.textContent = isArmed ? tr('common.confirmRun') : tr('common.run')
        visual.dataset.armed = String(isArmed)
        if (card) {
          card.dataset.armed = String(isArmed)
          card.setAttribute('aria-label', cardLabel(action, isArmed))
        }
        const danger = isArmed || action.tone === 'danger'
        visual.classList.toggle('rdt-btn--danger', danger)
        visual.classList.toggle('rdt-btn--default', !danger)
      }

      const run = async (action: DevtoolsAction) => {
        if (action.confirm && !armed.has(action.id)) {
          armed.add(action.id)
          syncButton(action)
          const timer = setTimeout(() => {
            armed.delete(action.id)
            syncButton(action)
          }, 2600)
          timers.set(action.id, timer)
          return
        }
        const timer = timers.get(action.id)
        if (timer) clearTimeout(timer)
        armed.delete(action.id)
        syncButton(action)
        // 执行上下文与错误反馈走共享助手，与命令面板同一口径（X1 收口）
        await runDevtoolsAction(rt, action)
      }

      const paint = () => {
        nav.paint(() => {
          clear(list)
          visualRefs.clear()
          cardRefs.clear()
          if (!rt.actions.length) {
            list.classList.remove('has-items')
            list.appendChild(h('div', { class: 'rdt-actions' }, [
              empty(tr('actions.empty'), 'zap')
            ]))
            return
          }
          list.classList.add('has-items')
          for (const action of rt.actions) {
            const isArmed = armed.has(action.id)
            // 卡片内「执行」仅作视觉强调与确认状态呈现：不是独立按钮、不占 Tab、不挂点击，
            // 点击落在该区域与点击卡片任意位置一样走卡片同一条确认 / 执行链路（PRD §4.4.2 第 9 条、第 7 节 #59）。
            // 视觉沿用 .rdt-btn 类系（含 data-armed 倒计时收缩条），与 Button 两段式确认态视觉同源。
            const danger = isArmed || action.tone === 'danger'
            const runVisual = h(
              'span',
              {
                class: `rdt-btn rdt-btn--${danger ? 'danger' : 'default'} rdt-action__runvisual`,
                dataset: { armed: String(isArmed) },
                'aria-hidden': 'true'
              },
              [h('span', { class: 'rdt-btn__label', text: isArmed ? tr('common.confirmRun') : tr('common.run') })]
            )
            visualRefs.set(action.id, runVisual)
            const card = h(
              'div',
              {
                class: 'rdt-action',
                dataset: { tone: action.tone ?? 'default', action: action.id, armed: String(isArmed), listKey: action.id },
                role: 'button',
                tabindex: '-1',
                'aria-label': cardLabel(action, isArmed),
                onClick: () => void run(action)
              },
              [
                h('span', { class: 'rdt-action__icon' }, icon(action.icon ?? 'play', 14, 1.9)),
                h('span', { class: 'rdt-action__text' }, [
                  h('span', { class: 'rdt-action__label', text: action.label }),
                  action.description ? h('span', { class: 'rdt-action__desc', text: action.description }) : null
                ]),
                h('span', { class: 'rdt-action__run' }, [runVisual])
              ]
            )
            cardRefs.set(action.id, card)
            list.appendChild(card)
          }
        })
      }

      paint()
      ctx.on('actions:change', () => paint())
      ctx.on('ui:locale', () => paint())
      ctx.onDispose(() => {
        timers.forEach((timer) => clearTimeout(timer))
        nav.dispose()
        listView.dispose()
      })
    }
  }
}
