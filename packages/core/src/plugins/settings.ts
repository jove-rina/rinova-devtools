import type { Runtime } from '../core/runtime'
import type { DevtoolsThemeDefinition, DevtoolsThemeMode } from '../types'
import { BUILTIN_THEMES, themeSwatchAccent } from '../themes'
import { button, h } from '../ui/dom'
import { mount } from '../ui/component'
import { Button, Segmented, Switch } from '../ui/form-controls'
import { Field, ScrollArea } from '../ui/layout'
import { Select } from '../ui/select'
import { createMascot } from '../ui/mascot'
import { AVATAR_ART } from '../ui/mascot-avatars'
import { tr } from '../i18n/active'

/** 语言行标签固定双语，不随当前语言变化（设计规范 §3.1 第 2 条） */
const LANGUAGE_LABEL = '语言 · Language'
const LANGUAGE_LABEL_ARIA = '语言 / Language'

export function settingsPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'settings',
    get title() {
      return rt.t('settings.title')
    },
    icon: 'settings',
    order: 90,
    subtitle: () => rt.t('settings.subtitle'),
    render(container, ctx) {
      const handles: Array<{ dispose(): void }> = []
      const track = <T extends { dispose(): void }>(handle: T): T => {
        handles.push(handle)
        return handle
      }
      const disposeRows = () => {
        for (const handle of handles.splice(0)) handle.dispose()
      }

      const scroll = mount(ScrollArea, { ariaLabel: tr('settings.title') })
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

        // 语言（里程碑 4 设计规范 §3.1）：外观组第一行；标签固定双语，选项用母语名；≤ 3 种用 Segmented，否则 Select
        const locales = rt.ui.getLocales()
        const languageControl = locales.length <= 3
          ? track(
              mount(Segmented, {
                items: locales.map((def) => ({ value: def.code, label: def.label })),
                value: rt.ui.getLocale(),
                ariaLabel: LANGUAGE_LABEL_ARIA,
                onChange: (value) => rt.ui.setLocale(String(value))
              })
            ).el
          : track(
              mount(Select, {
                options: locales.map((def) => ({ value: def.code, label: def.label })),
                value: rt.ui.getLocale(),
                ariaLabel: LANGUAGE_LABEL_ARIA,
                onChange: (value: unknown) => rt.ui.setLocale(String(value))
              })
            ).el
        const languageField = setting('locale', LANGUAGE_LABEL, tr('settings.languageHint'), languageControl)

        const sizeField = setting(
          'size',
          tr('settings.size'),
          tr('settings.sizeHint'),
          track(
            mount(Segmented, {
              items: [
                { value: 'sm', label: tr('settings.sizeSm') },
                { value: 'md', label: tr('settings.sizeMd') },
                { value: 'lg', label: tr('settings.sizeLg') }
              ],
              value: size,
              ariaLabel: tr('settings.size'),
              onChange: (value) => rt.ui.setSize(value as typeof size)
            })
          ).el
        )

        // 主题色板组：内置 5 种 + 已注册自定义主题（同 id 自定义覆盖内置条目），role=radiogroup（交互设计 §3）
        const themeDefs = new Map<string, DevtoolsThemeDefinition>()
        for (const def of BUILTIN_THEMES) themeDefs.set(def.id, def)
        for (const def of customThemes) themeDefs.set(def.id, def)
        const swatchGroup = h('div', { class: 'rdt-theme-presets', role: 'radiogroup', 'aria-label': tr('settings.theme') })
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
        const themeField = setting('theme', tr('settings.theme'), tr('settings.themeHint'), swatchGroup)

        const modeField = setting(
          'theme-mode',
          tr('settings.mode'),
          tr('settings.modeHint'),
          track(
            mount(Segmented, {
              items: [
                { value: 'dark', label: tr('common.dark'), icon: 'moon' },
                { value: 'light', label: tr('common.light'), icon: 'sun' },
                { value: 'auto', label: tr('common.system') }
              ],
              value: themeMode,
              ariaLabel: tr('settings.mode'),
              onChange: (value) => rt.ui.setThemeMode(value as DevtoolsThemeMode)
            })
          ).el
        )

        // 形象：悬浮球与面板品牌标共用，每个选项带一个会呼吸眨眼的小预览，role=radiogroup
        const avatarGroup = h('div', { class: 'rdt-avatar-presets', role: 'radiogroup', 'aria-label': tr('settings.avatar') })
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
        const avatarField = setting('avatar', tr('settings.avatar'), tr('settings.avatarHint'), avatarGroup)

        // 面板顺序行：无排序记忆时「恢复默认顺序」禁用（交互设计 1.4）
        const orderField = setting(
          'plugin-order',
          tr('settings.order'),
          tr('settings.orderHint'),
          button(tr('settings.orderReset'), {
            ariaLabel: tr('settings.orderResetLabel'),
            icon: 'rotate-ccw',
            tone: 'ghost',
            disabled: !hasOrderMemory,
            onClick: () => {
              rt.ui.resetPluginOrder()
              ctx.toast(tr('shell.orderReset'), 'success')
            }
          })
        )

        const rows: Node[] = [languageField, sizeField, themeField, modeField, avatarField, orderField]

        rows.push(
          setting(
            'position',
            tr('settings.position'),
            tr('settings.positionHint'),
            button(tr('settings.positionReset'), {
              ariaLabel: tr('settings.positionResetLabel'),
              icon: 'rotate-ccw',
              onClick: () => {
                rt.ui.setMaximized(false)
                rt.ui.setPanelPos(null)
                rt.ui.resetLauncher()
                ctx.toast(tr('settings.positionDone'), 'success')
              }
            })
          ),
          setting(
            'autotuck',
            tr('settings.autoTuck'),
            tr('settings.autoTuckHint'),
            track(
              mount(Switch, {
                ariaLabel: tr('settings.autoTuck'),
                value: autoTuck,
                onChange: (next) => rt.ui.setAutoTuck(next)
              })
            ).el
          )
        )

        // 两段式确认统一走官方 Button.confirm（倒计时 BUTTON_CONFIRM_MS，Escape 复原）
        const resetButton = track(
          mount(Button, {
            label: tr('settings.clearData'),
            icon: 'trash',
            tone: 'danger',
            confirm: tr('settings.clearConfirm'),
            onClick: () => {
              rt.ui.resetAll()
              ctx.toast(tr('settings.cleared'), 'success')
            }
          })
        ).el

        rows.push(setting('data', tr('settings.data'), tr('settings.dataHint'), resetButton))
        rows.push(
          h('div', { class: 'rdt-about' }, [
            h('div', { text: `Rinova DevTools v${rt.options.version}` }),
            h('div', { text: tr('settings.namespace', { prefix: rt.options.storagePrefix }) })
          ])
        )

        scroll.setProps({ ariaLabel: tr('settings.title'), content: rows })
        restoreFocus(restore)
      }

      render()
      ctx.on('ui:size', () => render())
      ctx.on('ui:theme', () => render())
      ctx.on('ui:theme-mode', () => render())
      ctx.on('ui:themes', () => render())
      // 语言切换：重绘设置页（无输入现场需要保留）
      ctx.on('ui:locale', () => render())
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
