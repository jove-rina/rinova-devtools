import type { Runtime } from '../core/runtime'
import type { DevtoolsThemeDefinition, DevtoolsThemeMode } from '../types'
import { BUILTIN_THEMES, themeSwatchAccent } from '../themes'
import { button, h } from '../ui/dom'
import { mount } from '../ui/component'
import { Button, Segmented, Switch } from '../ui/form-controls'
import { Field, ScrollArea } from '../ui/layout'
import { createMascot } from '../ui/mascot'
import { AVATAR_ART } from '../ui/mascot-avatars'

export function settingsPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'settings',
    title: '设置',
    icon: 'settings',
    order: 90,
    subtitle: '视图大小、主题与本地数据',
    render(container, ctx) {
      const handles: Array<{ dispose(): void }> = []
      const track = <T extends { dispose(): void }>(handle: T): T => {
        handles.push(handle)
        return handle
      }
      const disposeRows = () => {
        for (const handle of handles.splice(0)) handle.dispose()
      }

      const scroll = mount(ScrollArea, { ariaLabel: '设置' })
      scroll.el.classList.add('rdt-settings')
      container.appendChild(scroll.el)

      const focusedItem = () => {
        const root = scroll.el.getRootNode()
        const active =
          (root instanceof ShadowRoot ? root.activeElement : null)
          ?? (root instanceof Document ? root.activeElement : null)
          ?? scroll.el.ownerDocument.activeElement
        if (!(active instanceof HTMLElement) || !scroll.el.contains(active)) return null
        const item = active.closest<HTMLElement>('.rdt-segmented__item')
        if (!item) return null
        // 只记稳定分组 id：onPick 会在焦点移动前改值，重建后应聚焦新的选中项
        return item.closest<HTMLElement>('.rdt-setting')?.dataset.setting ?? null
      }

      const restoreFocus = (setting: string | null) => {
        if (!setting) return
        scroll.el
          .querySelector(`.rdt-setting[data-setting="${setting}"]`)
          ?.querySelector<HTMLButtonElement>('.rdt-segmented__item[aria-checked="true"]')
          ?.focus()
      }

      const setting = (id: string, label: string, desc: string, control: Node) => {
        const field = track(mount(Field, { label, hint: desc, layout: 'horizontal', control }))
        field.el.classList.add('rdt-setting')
        field.el.dataset.setting = id
        return field.el
      }

      const render = () => {
        const restore = focusedItem()
        disposeRows()

        const size = rt.ui.getSize()
        const theme = rt.ui.getTheme()
        const themeMode = rt.ui.getThemeMode()
        const customThemes = rt.ui.getThemes()
        const hasOrderMemory = Boolean(rt.ui.getPluginOrder()?.length)
        const autoTuck = rt.ui.getAutoTuck()
        const avatar = rt.ui.getAvatar()

        const sizeField = setting(
          'size',
          '视图大小',
          '小 12px · 中 14px · 大 16px',
          track(
            mount(Segmented, {
              items: [
                { value: 'sm', label: '小' },
                { value: 'md', label: '中' },
                { value: 'lg', label: '大' }
              ],
              value: size,
              ariaLabel: '视图大小',
              onChange: (value) => rt.ui.setSize(value as typeof size)
            })
          ).el
        )

        // 主题色板组：内置 5 种 + 已注册自定义主题（同 id 自定义覆盖内置条目），role=radiogroup（交互设计 §3）
        const themeDefs = new Map<string, DevtoolsThemeDefinition>()
        for (const def of BUILTIN_THEMES) themeDefs.set(def.id, def)
        for (const def of customThemes) themeDefs.set(def.id, def)
        const swatchGroup = h('div', { class: 'rdt-theme-presets', role: 'radiogroup', 'aria-label': '主题' })
        for (const item of themeDefs.values()) {
          const dot = h('span', { class: 'rdt-theme-swatch__dot' })
          dot.style.background = item.preview
            ? `linear-gradient(135deg, ${item.preview[0]} 50%, ${item.preview[1]} 50%)`
            : themeSwatchAccent(item)
          const active = theme === item.id
          swatchGroup.appendChild(
            h(
              'button',
              {
                class: `rdt-theme-swatch${active ? ' is-active' : ''}`,
                type: 'button',
                role: 'radio',
                'aria-checked': String(active),
                dataset: { themeId: item.id },
                onClick: () => rt.ui.setTheme(item.id)
              },
              [dot, h('span', { text: item.label })]
            )
          )
        }
        const themeField = setting('theme', '主题', '内置 5 种与自定义主题，每种含深浅两套色板', swatchGroup)

        const modeField = setting(
          'theme-mode',
          '深浅模式',
          '对当前主题生效；跟随系统随外观实时切换',
          track(
            mount(Segmented, {
              items: [
                { value: 'dark', label: '深色', icon: 'moon' },
                { value: 'light', label: '浅色', icon: 'sun' },
                { value: 'auto', label: '跟随系统' }
              ],
              value: themeMode,
              ariaLabel: '深浅模式',
              onChange: (value) => rt.ui.setThemeMode(value as DevtoolsThemeMode)
            })
          ).el
        )

        // 形象：悬浮球与面板品牌标共用，每个选项带一个会呼吸眨眼的小预览，role=radiogroup
        const avatarGroup = h('div', { class: 'rdt-avatar-presets', role: 'radiogroup', 'aria-label': '形象' })
        for (const art of Object.values(AVATAR_ART)) {
          const active = avatar === art.id
          const preview = createMascot({ avatar: art.id })
          avatarGroup.appendChild(
            h(
              'button',
              {
                class: `rdt-avatar-option${active ? ' is-active' : ''}`,
                type: 'button',
                role: 'radio',
                'aria-checked': String(active),
                dataset: { avatar: art.id },
                onClick: () => rt.ui.setAvatar(art.id)
              },
              [h('span', { class: 'rdt-avatar-option__preview' }, preview.el), h('span', { text: art.label })]
            )
          )
          handles.push(preview)
        }
        const avatarField = setting('avatar', '形象', '悬浮球与面板左上角的像素角色', avatarGroup)

        // 面板顺序行：无排序记忆时「恢复默认顺序」禁用（交互设计 1.4）
        const orderField = setting(
          'plugin-order',
          '面板顺序',
          '侧栏图标可拖拽或用 Ctrl/⌘ + ↑↓ 排序；恢复后回到代码配置顺序',
          button('恢复默认顺序', {
            icon: 'rotate-ccw',
            tone: 'ghost',
            disabled: !hasOrderMemory,
            onClick: () => {
              rt.ui.resetPluginOrder()
              ctx.toast('已恢复默认顺序', 'success')
            }
          })
        )

        const rows: Node[] = [sizeField, themeField, modeField, avatarField, orderField]

        rows.push(
          setting(
            'position',
            '面板与悬浮球位置',
            '面板顶栏与悬浮球均可任意拖拽；复位后回到出厂默认角',
            button('复位位置', {
              icon: 'rotate-ccw',
              onClick: () => {
                rt.ui.setMaximized(false)
                rt.ui.setPanelPos(null)
                rt.ui.resetLauncher()
                ctx.toast('面板与悬浮球已复位', 'success')
              }
            })
          ),
          setting(
            'autotuck',
            '悬浮球贴边隐匿',
            '空闲 4 秒后悬浮球向吸附边轻度半隐',
            track(
              mount(Switch, {
                ariaLabel: '悬浮球贴边隐匿',
                value: autoTuck,
                onChange: (next) => rt.ui.setAutoTuck(next)
              })
            ).el
          )
        )

        // 两段式确认统一走官方 Button.confirm（倒计时 BUTTON_CONFIRM_MS，Escape 复原）
        const resetButton = track(
          mount(Button, {
            label: '清除本工具数据',
            icon: 'trash',
            tone: 'danger',
            confirm: '确认清除？',
            onClick: () => {
              rt.ui.resetAll()
              ctx.toast('已清除本地数据并恢复默认', 'success')
            }
          })
        ).el

        rows.push(setting('data', '本地数据', '清除配置值、界面偏好与插件存储；不影响业务自身的存储', resetButton))
        rows.push(
          h('div', { class: 'rdt-about' }, [
            h('div', { text: `Rinova DevTools v${rt.options.version}` }),
            h('div', { text: `存储命名空间：${rt.options.storagePrefix}` })
          ])
        )

        scroll.setProps({ ariaLabel: '设置', content: rows })
        restoreFocus(restore)
      }

      render()
      ctx.on('ui:size', () => render())
      ctx.on('ui:theme', () => render())
      ctx.on('ui:theme-mode', () => render())
      ctx.on('ui:themes', () => render())
      ctx.on('ui:plugin-order', () => render())
      ctx.on('ui:autotuck', () => render())
      ctx.on('ui:avatar', () => render())
      ctx.onDispose(() => {
        disposeRows()
        scroll.dispose()
      })
    }
  }
}
