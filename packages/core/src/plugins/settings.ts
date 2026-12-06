import type { Runtime } from '../core/runtime'
import type { DevtoolsThemeDefinition, DevtoolsThemeMode } from '../types'
import { BUILTIN_THEMES, themeSwatchAccent } from '../themes'
import { button, h } from '../ui/dom'
import { mount } from '../ui/component'
import { Button, Input, Segmented, Switch } from '../ui/form-controls'
import { Empty, Field, ScrollArea } from '../ui/layout'
import { Select } from '../ui/select'
import { createMascot } from '../ui/mascot'
import { AVATAR_ART } from '../ui/mascot-avatars'
import { tr } from '../i18n/active'

interface SettingRowMeta {
  el: HTMLElement
  keywords: string
}

interface SettingGroupMeta {
  root: HTMLElement
  countEl: HTMLElement
  items: SettingRowMeta[]
}

export function settingsPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'settings',
    get title() {
      return rt.t('settings.title')
    },
    icon: 'settings',
    order: 90,
    padding: false,
    render(container, ctx) {
      const handles: Array<{ dispose(): void }> = []
      const track = <T extends { dispose(): void }>(handle: T): T => {
        handles.push(handle)
        return handle
      }
      const disposeRows = () => {
        for (const handle of handles.splice(0)) handle.dispose()
      }

      let searchQuery = ''
      let groups: SettingGroupMeta[] = []

      const emptyState = mount(Empty, {
        text: tr('settings.emptySearch'),
        icon: 'search',
        compact: true
      })
      emptyState.el.hidden = true

      const applyFilter = () => {
        const query = searchQuery.trim().toLowerCase()
        let totalMatched = 0
        for (const group of groups) {
          let matched = 0
          for (const item of group.items) {
            const hit = !query || item.keywords.includes(query)
            item.el.hidden = !hit
            if (hit) matched += 1
          }
          group.root.hidden = matched === 0
          group.countEl.textContent = tr('settings.groupCount', { count: matched })
          totalMatched += matched
        }
        emptyState.el.hidden = totalMatched > 0
      }

      const searchInput = mount(Input, {
        type: 'search',
        size: 'sm',
        prefixIcon: 'search',
        clearable: true,
        placeholder: tr('settings.searchPlaceholder'),
        ariaLabel: tr('settings.searchLabel'),
        onInput: (value) => {
          searchQuery = value
          applyFilter()
        }
      })
      const searchBar = h('div', { class: 'rdt-settings-top' }, [searchInput.el])

      const scroll = mount(ScrollArea, { ariaLabel: tr('settings.title') })
      scroll.el.classList.add('rdt-settings')
      container.append(searchBar, scroll.el)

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

      const setting = (id: string, label: string, desc: string, control: Node, extraKeywords = ''): SettingRowMeta => {
        const field = track(mount(Field, { label, hint: desc, layout: 'horizontal', control }))
        field.el.classList.add('rdt-setting')
        field.el.dataset.setting = id
        return {
          el: field.el,
          keywords: `${id} ${label} ${desc} ${extraKeywords}`.toLowerCase()
        }
      }

      const makeGroup = (id: string, title: string, items: SettingRowMeta[]): SettingGroupMeta => {
        const countEl = h('span', { class: 'rdt-settings-group__count', text: tr('settings.groupCount', { count: items.length }) })
        const head = h('div', { class: 'rdt-settings-group__head' }, [
          h('span', { class: 'rdt-settings-group__title', text: title }),
          countEl
        ])
        const card = h('div', { class: 'rdt-settings-card' }, items.map((item) => item.el))
        const root = h('section', { class: 'rdt-settings-group', dataset: { group: id }, 'aria-label': title }, [head, card])
        return { root, countEl, items }
      }

      const render = () => {
        const restore = focusedItem()
        disposeRows()

        searchInput.patchProps({
          placeholder: tr('settings.searchPlaceholder'),
          ariaLabel: tr('settings.searchLabel')
        })
        emptyState.patchProps({
          text: tr('settings.emptySearch'),
          icon: 'search',
          compact: true
        })

        const size = rt.ui.getSize()
        const theme = rt.ui.getTheme()
        const themeMode = rt.ui.getThemeMode()
        const customThemes = rt.ui.getThemes()
        const hasOrderMemory = Boolean(rt.ui.getPluginOrder()?.length)
        const autoTuck = rt.ui.getAutoTuck()
        const avatar = rt.ui.getAvatar()

        // 语言（外观与主题组第一行）：标签随当前语言切换，选项用母语名；≤ 3 种用 Segmented，否则 Select
        const locales = rt.ui.getLocales()
        const languageLabel = tr('settings.language')
        const languageControl = locales.length <= 3
          ? track(
              mount(Segmented, {
                items: locales.map((def) => ({ value: def.code, label: def.label })),
                value: rt.ui.getLocale(),
                ariaLabel: languageLabel,
                onChange: (value) => rt.ui.setLocale(String(value))
              })
            ).el
          : track(
              mount(Select, {
                options: locales.map((def) => ({ value: def.code, label: def.label })),
                value: rt.ui.getLocale(),
                ariaLabel: languageLabel,
                onChange: (value: unknown) => rt.ui.setLocale(String(value))
              })
            ).el
        const languageItem = setting(
          'locale',
          languageLabel,
          tr('settings.languageHint'),
          languageControl,
          `language locale 语言 中文 english ${locales.map((d) => `${d.code} ${d.label}`).join(' ')}`
        )

        const modeItem = setting(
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
          ).el,
          'appearance mode dark light auto 深色 浅色 跟随系统 外观模式'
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
        const themeItem = setting(
          'theme',
          tr('settings.theme'),
          tr('settings.themeHint'),
          swatchGroup,
          `theme accent palette color 主题色板 ${[...themeDefs.values()].map((t) => `${t.id} ${t.label}`).join(' ')}`
        )

        const sizeItem = setting(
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
          ).el,
          'panel size sm md lg 面板尺寸'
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
        const avatarItem = setting(
          'avatar',
          tr('settings.avatar'),
          tr('settings.avatarHint'),
          avatarGroup,
          `avatar mascot launcher 悬浮球 像素角色 ${Object.values(AVATAR_ART).map((a) => `${a.id} ${a.label}`).join(' ')}`
        )

        const autoTuckItem = setting(
          'autotuck',
          tr('settings.autoTuck'),
          tr('settings.autoTuckHint'),
          track(
            mount(Switch, {
              ariaLabel: tr('settings.autoTuck'),
              value: autoTuck,
              onChange: (next) => rt.ui.setAutoTuck(next)
            })
          ).el,
          'autotuck tuck launcher edge 贴边 自动收起 悬浮球'
        )

        // 面板顺序行：无排序记忆时「恢复默认顺序」禁用（交互设计 1.4）
        const orderItem = setting(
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
          }),
          'panel order reset 面板顺序'
        )

        const positionItem = setting(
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
          }),
          'window position launcher reset 窗口位置 复位'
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
        const dataItem = setting(
          'data',
          tr('settings.data'),
          tr('settings.dataHint'),
          resetButton,
          'local data storage clear reset 本地数据 清除'
        )

        groups = [
          makeGroup('appearance', tr('settings.groupAppearance'), [languageItem, modeItem, themeItem, sizeItem]),
          makeGroup('mascot', tr('settings.groupMascot'), [avatarItem, autoTuckItem]),
          makeGroup('layout', tr('settings.groupLayout'), [orderItem, positionItem, dataItem])
        ]

        const about = h('div', { class: 'rdt-about' }, [
          h('div', { text: `Rinova DevTools v${rt.options.version}` }),
          h('div', { text: tr('settings.namespace', { prefix: rt.options.storagePrefix }) })
        ])

        scroll.setProps({
          ariaLabel: tr('settings.title'),
          content: [...groups.map((g) => g.root), emptyState.el, about]
        })
        applyFilter()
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
        searchInput.dispose()
        emptyState.dispose()
        scroll.dispose()
      })
    }
  }
}
