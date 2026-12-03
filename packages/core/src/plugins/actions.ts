import type { DevtoolsAction } from '../types'
import type { Runtime } from '../core/runtime'
import { button, clear, empty, h, icon } from '../ui/dom'
import { mount } from '../ui/component'
import { ScrollArea } from '../ui/layout'

export function actionsPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'actions',
    title: '快捷操作',
    icon: 'zap',
    order: 20,
    subtitle: () => `${rt.actions.length} 个操作 · 由接入方注册`,
    render(container, ctx) {
      const listView = mount(ScrollArea, { ariaLabel: '快捷操作' })
      listView.el.classList.add('rdt-actions')
      const list = listView.el
      container.appendChild(list)

      const armed = new Set<string>()
      const timers = new Map<string, ReturnType<typeof setTimeout>>()
      const buttonRefs = new Map<string, HTMLButtonElement>()

      const cardRefs = new Map<string, HTMLElement>()

      /** 只改确认按钮，不重建列表：重建会让键盘焦点丢失，第二次 Enter 无法确认 */
      const syncButton = (action: DevtoolsAction) => {
        const btn = buttonRefs.get(action.id)
        const card = cardRefs.get(action.id)
        if (!btn) return
        const isArmed = armed.has(action.id)
        const label = btn.querySelector('.rdt-btn__label')
        if (label) label.textContent = isArmed ? '确认执行？' : '执行'
        btn.dataset.armed = String(isArmed)
        if (card) card.dataset.armed = String(isArmed)
        const danger = isArmed || action.tone === 'danger'
        btn.classList.toggle('rdt-btn--danger', danger)
        btn.classList.toggle('rdt-btn--default', !danger)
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
        try {
          await action.run({
            devtools: ctx.devtools,
            values: ctx.values,
            getValue: (key, fallback) => ctx.getValue(key, fallback),
            setValue: (key, value) => ctx.setValue(key, value),
            open: (pluginId) => ctx.devtools.open(pluginId),
            close: () => ctx.devtools.close(),
            toast: (text, tone) => ctx.toast(text, tone),
            copy: (text) => ctx.copy(text)
          })
        } catch (error) {
          ctx.toast(error instanceof Error ? error.message : String(error), 'error')
          console.error('[rinova-devtools] action failed', error)
        }
      }

      const paint = () => {
        clear(list)
        buttonRefs.clear()
        cardRefs.clear()
        if (!rt.actions.length) {
          list.classList.remove('has-items')
          list.appendChild(h('div', { class: 'rdt-actions' }, [
            empty('还没有注册快捷操作。通过 actions 选项或 devtools.registerAction() 添加。', 'zap')
          ]))
          return
        }
        list.classList.add('has-items')
        for (const action of rt.actions) {
          const isArmed = armed.has(action.id)
          const runButton = button(isArmed ? '确认执行？' : '执行', {
            tone: isArmed ? 'danger' : action.tone === 'danger' ? 'danger' : 'default',
            onClick: (event: MouseEvent) => {
              event.stopPropagation()
              void run(action)
            }
          })
          runButton.dataset.armed = String(isArmed)
          buttonRefs.set(action.id, runButton)
          const card = h(
            'div',
            {
              class: 'rdt-action',
              dataset: { tone: action.tone ?? 'default', action: action.id, armed: String(isArmed) },
              role: 'button',
              tabindex: '0',
              onClick: () => void run(action),
              onKeydown: (event: KeyboardEvent) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  void run(action)
                }
              }
            },
            [
              h('span', { class: 'rdt-action__icon' }, icon(action.icon ?? 'play', 14, 1.9)),
              h('span', { class: 'rdt-action__text' }, [
                h('span', { class: 'rdt-action__label', text: action.label }),
                action.description ? h('span', { class: 'rdt-action__desc', text: action.description }) : null
              ]),
              h('span', { class: 'rdt-action__run' }, [runButton])
            ]
          )
          cardRefs.set(action.id, card)
          list.appendChild(card)
        }
      }

      paint()
      ctx.on('actions:change', () => paint())
      ctx.onDispose(() => {
        timers.forEach((timer) => clearTimeout(timer))
        listView.dispose()
      })
    }
  }
}
