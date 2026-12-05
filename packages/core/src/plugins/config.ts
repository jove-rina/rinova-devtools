import type { ConfigField, SelectField } from '../types'
import type { Runtime } from '../core/runtime'
import { button, flashCopied, h, icon } from '../ui/dom'
import { mount } from '../ui/component'
import { Input, Switch, Tag, Textarea } from '../ui/form-controls'
import { Field, ScrollArea, Section } from '../ui/layout'
import { Select } from '../ui/select'
import { tr } from '../i18n/active'

interface Control {
  sync(): void
}

function activeOf(node: Node): Element | null {
  const root = node.getRootNode()
  if (root instanceof ShadowRoot || root instanceof Document) return root.activeElement
  return node.ownerDocument?.activeElement ?? null
}

function isFocused(el: Element): boolean {
  const active = activeOf(el)
  return Boolean(active && (active === el || el.contains(active)))
}

export function configPlugin(rt: Runtime): import('../types').DevtoolsPlugin {
  return {
    id: 'config',
    get title() {
      return rt.t('config.title')
    },
    icon: 'sliders-horizontal',
    order: 10,
    subtitle: () => rt.t('config.subtitle', { count: rt.config.fields.length }),
    render(container, ctx) {
      const handles: Array<{ dispose(): void }> = []
      const track = <T extends { dispose(): void }>(handle: T): T => {
        handles.push(handle)
        return handle
      }
      const disposeAll = () => {
        for (const handle of handles.splice(0)) handle.dispose()
      }

      const config = h('div', { class: 'rdt-config' })
      const scroll = mount(ScrollArea, { content: [config], ariaLabel: tr('config.title') })
      scroll.el.classList.add('rdt-scroll-body')
      container.appendChild(scroll.el)

      const controls = new Map<string, Control>()
      let savedTimer: ReturnType<typeof setTimeout> | undefined
      const savedHint = h('span', { class: 'rdt-field__saved' })
      const markSaved = () => {
        savedHint.textContent = tr('common.saved')
        savedHint.style.opacity = '1'
        if (savedTimer) clearTimeout(savedTimer)
        savedTimer = setTimeout(() => {
          savedHint.style.opacity = '0'
        }, 1200)
      }

      const renderSelect = (field: SelectField, register: (control: Control) => void): HTMLElement => {
        if (field.allowCustom) {
          const inputView = track(
            mount(Input, {
              mono: true,
              value: String(ctx.getValue(field.key, field.defaultValue ?? '')),
              placeholder: field.placeholder ?? tr('config.placeholder'),
              disabled: field.disabled,
              onInput: (value) => ctx.setValue(field.key, value)
            })
          )

          const menu = h('div', { class: 'rdt-menu' })
          menu.style.display = 'none'
          for (const option of field.options) {
            menu.appendChild(
              h(
                'button',
                {
                  class: 'rdt-menu__item',
                  type: 'button',
                  onClick: () => {
                    inputView.setProps({
                      mono: true,
                      value: option.value,
                      placeholder: field.placeholder ?? tr('config.placeholder'),
                      disabled: field.disabled,
                      onInput: (value) => ctx.setValue(field.key, value)
                    })
                    ctx.setValue(field.key, option.value)
                    menu.style.display = 'none'
                  }
                },
                [
                  h('span', { text: option.label }),
                  option.description ? h('span', { class: 'rdt-menu__desc', text: option.description }) : null
                ]
              )
            )
          }

          const toggle = h(
            'button',
            {
              class: 'rdt-input-addon',
              type: 'button',
              title: tr('config.preset'),
              'aria-label': tr('config.preset'),
              disabled: field.disabled,
              onClick: (event: MouseEvent) => {
                event.stopPropagation()
                menu.style.display = menu.style.display === 'none' ? '' : 'none'
              }
            },
            icon('chevron-down', 13, 2)
          )

          const wrap = h('div', { class: 'rdt-combo' }, [
            h('div', { class: 'rdt-combo__row' }, [inputView.el, toggle]),
            menu
          ])

          const onOutside = (event: PointerEvent) => {
            // 监听挂在 document 上时，Shadow DOM 里的 target 会被重定向到宿主，
            // contains 会把菜单项点击当成外部点击，并在 click 之前关掉菜单。
            const path = typeof event.composedPath === 'function' ? event.composedPath() : []
            const inside = path.includes(wrap) || (event.target instanceof Node && wrap.contains(event.target))
            if (!inside) menu.style.display = 'none'
          }
          const onKeydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') menu.style.display = 'none'
          }
          document.addEventListener('pointerdown', onOutside, true)
          document.addEventListener('keydown', onKeydown, true)
          ctx.onDispose(() => {
            document.removeEventListener('pointerdown', onOutside, true)
            document.removeEventListener('keydown', onKeydown, true)
          })

          register({
            sync: () => {
              if (!isFocused(inputView.el)) {
                inputView.setProps({
                  mono: true,
                  value: String(ctx.getValue(field.key, '')),
                  placeholder: field.placeholder ?? tr('config.placeholder'),
                  disabled: field.disabled,
                  onInput: (value) => ctx.setValue(field.key, value)
                })
              }
            }
          })
          return wrap
        }

        const selectView = track(
          mount(Select, {
            ariaLabel: field.label,
            options: field.options.map((option) => ({
              value: option.value,
              label: option.description ? `${option.label} · ${option.description}` : option.label
            })),
            value: String(ctx.getValue(field.key, field.defaultValue ?? '')),
            disabled: field.disabled,
            onChange: (value) => {
              if (value != null) ctx.setValue(field.key, value)
            }
          })
        )
        register({
          sync: () => {
            selectView.setProps({
              ariaLabel: field.label,
              options: field.options.map((option) => ({
                value: option.value,
                label: option.description ? `${option.label} · ${option.description}` : option.label
              })),
              value: String(ctx.getValue(field.key, '')),
              disabled: field.disabled,
              onChange: (value) => {
                if (value != null) ctx.setValue(field.key, value)
              }
            })
          }
        })
        return selectView.el
      }

      const renderField = (field: ConfigField, register: (control: Control) => void): HTMLElement => {
        let control: Node
        if (field.type === 'switch') {
          const switchView = track(
            mount(Switch, {
              ariaLabel: field.label,
              value: Boolean(ctx.getValue(field.key, field.defaultValue ?? false)),
              disabled: field.disabled,
              onChange: (next) => {
                ctx.setValue(field.key, next)
                markSaved()
              }
            })
          )
          register({
            sync: () => {
              switchView.setProps({
                ariaLabel: field.label,
                value: Boolean(ctx.getValue(field.key, false)),
                disabled: field.disabled,
                onChange: (next) => {
                  ctx.setValue(field.key, next)
                  markSaved()
                }
              })
            }
          })
          control = switchView.el
        } else if (field.type === 'select') {
          control = renderSelect(field, register)
        } else if (field.type === 'textarea') {
          const area = track(
            mount(Textarea, {
              mono: Boolean(field.mono),
              rows: field.rows ?? 4,
              placeholder: field.placeholder ?? '',
              disabled: field.disabled,
              value: String(ctx.getValue(field.key, '')),
              ariaLabel: field.label,
              onInput: (value) => ctx.setValue(field.key, value)
            })
          )
          register({
            sync: () => {
              if (!isFocused(area.el)) {
                area.setProps({
                  mono: Boolean(field.mono),
                  rows: field.rows ?? 4,
                  placeholder: field.placeholder ?? '',
                  disabled: field.disabled,
                  value: String(ctx.getValue(field.key, '')),
                  ariaLabel: field.label,
                  onInput: (value) => ctx.setValue(field.key, value)
                })
              }
            }
          })
          control = area.el
        } else if (field.type === 'number') {
          const inputView = track(
            mount(Input, {
              type: 'number',
              mono: true,
              disabled: field.disabled,
              value: String(ctx.getValue(field.key, field.defaultValue ?? 0)),
              ariaLabel: field.label,
              onChange: (text) => {
                const numeric = Number(text)
                if (Number.isFinite(numeric)) ctx.setValue(field.key, numeric)
              }
            })
          )
          const inner = inputView.el.querySelector('input')!
          if (field.min !== undefined) inner.min = String(field.min)
          if (field.max !== undefined) inner.max = String(field.max)
          if (field.step !== undefined) inner.step = String(field.step)
          register({
            sync: () => {
              if (!isFocused(inputView.el)) {
                inputView.setProps({
                  type: 'number',
                  mono: true,
                  disabled: field.disabled,
                  value: String(ctx.getValue(field.key, '')),
                  ariaLabel: field.label,
                  onChange: (text) => {
                    const numeric = Number(text)
                    if (Number.isFinite(numeric)) ctx.setValue(field.key, numeric)
                  }
                })
                if (field.min !== undefined) inner.min = String(field.min)
                if (field.max !== undefined) inner.max = String(field.max)
                if (field.step !== undefined) inner.step = String(field.step)
              }
            }
          })
          control = inputView.el
        } else {
          const inputView = track(
            mount(Input, {
              mono: Boolean(field.mono),
              placeholder: field.placeholder ?? '',
              disabled: field.disabled,
              readonly: field.copyable,
              value: String(ctx.getValue(field.key, '')),
              ariaLabel: field.label,
              onInput: (value) => {
                if (!field.copyable) ctx.setValue(field.key, value)
              }
            })
          )
          register({
            sync: () => {
              if (!isFocused(inputView.el)) {
                inputView.setProps({
                  mono: Boolean(field.mono),
                  placeholder: field.placeholder ?? '',
                  disabled: field.disabled,
                  readonly: field.copyable,
                  value: String(ctx.getValue(field.key, '')),
                  ariaLabel: field.label,
                  onInput: (value) => {
                    if (!field.copyable) ctx.setValue(field.key, value)
                  }
                })
              }
            }
          })
          if (field.copyable) {
            const copyBtn = button(tr('common.copy'), {
              icon: 'copy',
              onClick: () => {
                flashCopied(copyBtn)
                void ctx.copy(String(ctx.getValue(field.key, '')))
              }
            })
            control = h('div', { class: 'rdt-input-group' }, [inputView.el, copyBtn])
          } else {
            control = inputView.el
          }
        }

        const fieldView = track(
          mount(Field, {
            label: field.label,
            hint: field.description,
            layout: field.type === 'switch' ? 'horizontal' : undefined,
            control
          })
        )
        // 稳定定位锚：命令面板（D1）按字段 key 找到行并聚焦行内控件，值重渲染不影响
        fieldView.el.dataset.configKey = field.key
        if (field.persist === false) {
          const tag = track(mount(Tag, { text: tr('config.pageOnly') }))
          tag.el.classList.add('rdt-field__badge')
          tag.el.title = tr('config.notPersisted')
          fieldView.el.querySelector('.rdt-field__text')?.append(tag.el)
        }
        return fieldView.el
      }

      const build = () => {
        disposeAll()
        controls.clear()
        config.replaceChildren()
        for (const group of rt.config.groups) {
          const fields = rt.config.fieldsOf(group.id)
          if (!fields.length) continue
          const fieldEls = fields.map((field) =>
            renderField(field, (control) => controls.set(field.key, control))
          )
          const sectionView = track(
            mount(Section, {
              title: group.label,
              content: [
                group.description ? h('p', { class: 'rdt-group__desc', text: group.description }) : '',
                ...fieldEls
              ]
            })
          )
          sectionView.el.classList.add('rdt-group')
          sectionView.el.querySelector('.rdt-layout-section__title')?.classList.add('rdt-group__title')
          config.appendChild(sectionView.el)
        }

        const hasSensitive = rt.config.fields.some((field) => field.persist === false)
        const footer = h('div', { class: 'rdt-config__footer' }, [
          button(tr('common.restoreDefault'), {
            ariaLabel: tr('settings.restoreDefaultLabel'),
            icon: 'rotate-ccw',
            onClick: () => {
              rt.config.reset()
              controls.forEach((control) => control.sync())
              ctx.toast(tr('config.restored'), 'success')
            }
          }),
          savedHint,
          h('span', { class: 'rdt-statusbar__spacer' }),
          h('span', { text: hasSensitive ? tr('config.footerSensitive') : tr('config.footerAuto') })
        ])
        config.appendChild(footer)
        scroll.setProps({ content: [config], ariaLabel: tr('config.title') })
      }

      build()

      ctx.onChange(() => {
        controls.forEach((control) => control.sync())
      })
      ctx.on('config:fields', () => build())
      // 语言切换：按当前值重建表单（配置修改即时保存，不丢输入）
      ctx.on('ui:locale', () => build())
      ctx.on('plugin:activate', ({ id }: { id: string }) => {
        if (id === 'config') controls.forEach((control) => control.sync())
      })
      ctx.onDispose(() => {
        if (savedTimer) clearTimeout(savedTimer)
        disposeAll()
        scroll.dispose()
      })
    }
  }
}
