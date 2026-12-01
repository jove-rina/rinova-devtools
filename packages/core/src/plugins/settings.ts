import type { Runtime } from '../core/runtime'
import { button, h, segmented } from '../ui/dom'

export function settingsPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'settings',
    title: '设置',
    icon: 'settings',
    order: 90,
    subtitle: '视图大小、主题与本地数据',
    render(container, ctx) {
      const body = h('div', { class: 'rdt-settings rdt-scroll' })
      container.appendChild(body)

      const row = (id: string, label: string, desc: string, control: Node) =>
        h('div', { class: 'rdt-setting', dataset: { setting: id } }, [
          h('div', { class: 'rdt-setting__text' }, [
            h('div', { class: 'rdt-setting__label', text: label }),
            h('div', { class: 'rdt-setting__desc', text: desc })
          ]),
          h('div', { class: 'rdt-setting__control' }, control)
        ])

      const switchBtn = (label: string, checked: boolean, onToggle: (next: boolean) => void) =>
        h('button', {
          class: 'rdt-switch',
          type: 'button',
          role: 'switch',
          'aria-checked': String(checked),
          'aria-label': label,
          onClick: () => onToggle(!checked)
        })

      let resetTimer: ReturnType<typeof setTimeout> | undefined

      const focusedItem = () => {
        const root = body.getRootNode()
        const active = (root instanceof ShadowRoot ? root.activeElement : null)
          ?? (root instanceof Document ? root.activeElement : null)
          ?? body.ownerDocument.activeElement
        if (!(active instanceof HTMLElement) || !body.contains(active)) return null
        const item = active.closest<HTMLElement>('.rdt-segmented__item')
        if (!item) return null
        // 只记稳定分组 id：onPick 会在焦点移动前改值，重建后应聚焦新的选中项
        return item.closest<HTMLElement>('.rdt-setting')?.dataset.setting ?? null
      }

      const restoreFocus = (setting: string | null) => {
        if (!setting) return
        body.querySelector(`.rdt-setting[data-setting="${setting}"]`)
          ?.querySelector<HTMLButtonElement>('.rdt-segmented__item[aria-checked="true"]')
          ?.focus()
      }

      const render = () => {
        const restore = focusedItem()
        body.replaceChildren()

        const size = rt.ui.getSize()
        const theme = rt.ui.getTheme()
        const customThemes = rt.ui.getThemes()
        const autoTuck = rt.ui.getAutoTuck()

        body.appendChild(
          row(
            'size',
            '视图大小',
            '小（12px 极简）· 默认（14px 标准）· 大（16px 双栏排障）',
            segmented(
              [
                { value: 'sm', label: '小' },
                { value: 'md', label: '默认' },
                { value: 'lg', label: '大' }
              ],
              size,
              (value) => rt.ui.setSize(value),
              { ariaLabel: '视图大小' }
            )
          )
        )

        body.appendChild(
          row(
            'theme',
            '主题',
            '跟随系统时会实时响应外观变化',
            segmented(
              [
                { value: 'dark', label: '深色', icon: 'moon' },
                { value: 'light', label: '浅色', icon: 'sun' },
                { value: 'auto', label: '跟随系统' }
              ],
              theme === 'dark' || theme === 'light' || theme === 'auto' ? theme : ('dark' as 'dark' | 'light' | 'auto'),
              (value) => rt.ui.setTheme(value),
              { ariaLabel: '主题' }
            )
          )
        )

        if (customThemes.length > 0) {
          const presets = h('div', { class: 'rdt-theme-presets', role: 'group', 'aria-label': '扩展主题预设' })
          for (const item of customThemes) {
            const dot = h('span', { class: 'rdt-theme-swatch__dot' })
            if (item.preview) {
              dot.style.background = `linear-gradient(135deg, ${item.preview[0]} 50%, ${item.preview[1]} 50%)`
            } else {
              dot.style.background = item.tokens['--rdt-accent'] ?? item.tokens.accent ?? 'var(--rdt-accent)'
            }
            const swatch = h(
              'button',
              {
                class: `rdt-theme-swatch${theme === item.id ? ' is-active' : ''}`,
                type: 'button',
                dataset: { themeId: item.id },
                onClick: () => rt.ui.setTheme(item.id)
              },
              [dot, h('span', { text: item.label })]
            )
            presets.appendChild(swatch)
          }
          body.appendChild(presets)
        }

        body.appendChild(
          row(
            'position',
            '面板与悬浮球位置',
            '面板顶栏与悬浮球均可任意拖拽；空闲 4 秒悬浮球轻度贴边',
            h('div', { class: 'rdt-setting__range' }, [
              switchBtn('悬浮球贴边隐匿', autoTuck, (next) => rt.ui.setAutoTuck(next)),
              button('复位位置', {
                icon: 'rotate-ccw',
                onClick: () => {
                  rt.ui.setPanelPos(null)
                  rt.ui.resetLauncher()
                  ctx.toast('面板与悬浮球已复位', 'success')
                }
              })
            ])
          )
        )

        const resetButton = button('清除本工具数据', {
          icon: 'trash',
          tone: 'danger',
          onClick: () => {
            if (resetButton.dataset.armed !== 'true') {
              resetButton.dataset.armed = 'true'
              resetButton.style.setProperty('--rdt-confirm-ms', '3000ms')
              resetButton.querySelector('.rdt-btn__label')!.textContent = '再次点击确认'
              resetTimer = setTimeout(() => {
                resetButton.dataset.armed = 'false'
                const label = resetButton.querySelector('.rdt-btn__label')
                if (label) label.textContent = '清除本工具数据'
              }, 3000)
              return
            }
            rt.ui.resetAll()
            ctx.toast('已清除本地数据并恢复默认', 'success')
          }
        })

        body.appendChild(
          row('data', '本地数据', '清除配置值、界面偏好与插件存储；不影响业务自身的存储', resetButton)
        )

        body.appendChild(
          h('div', { class: 'rdt-about' }, [
            h('div', { text: `Rinova Devtools v${rt.options.version}` }),
            h('div', { text: '框架无关内核 · 任意技术栈通过 DOM 挂载' }),
            h('div', { text: `存储命名空间：${rt.options.storagePrefix}` })
          ])
        )
        restoreFocus(restore)
      }

      render()
      ctx.on('ui:size', () => render())
      ctx.on('ui:theme', () => render())
      ctx.on('ui:themes', () => render())
      ctx.on('ui:autotuck', () => render())
      ctx.onDispose(() => {
        if (resetTimer) clearTimeout(resetTimer)
      })
    }
  }
}
