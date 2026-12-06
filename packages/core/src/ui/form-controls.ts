import { defineComponent } from './component'
import { button, h, icon, paintButton, type ButtonOptions } from './dom'
import type { IconName } from '../types'
import { tr } from '../i18n/active'

/** 两段式确认倒计时，与快捷操作一致 */
export const BUTTON_CONFIRM_MS = 2600
const defaultConfirmLabel = () => tr('common.confirmRun')

export interface ButtonProps extends ButtonOptions {
  label: string
  /** 为 true 时使用默认文案；为字符串时使用自定义确认文案 */
  confirm?: boolean | string
}

export const Button = defineComponent<ButtonProps, { click: MouseEvent }, HTMLButtonElement>({
  name: 'Button',
  create(props, emit) {
    const el = h('button', { type: 'button' })
    let armed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const confirmLabel = () => typeof props.confirm === 'string' && props.confirm.trim()
      ? props.confirm
      : defaultConfirmLabel()
    const disarm = () => {
      armed = false
      if (timer) {
        clearTimeout(timer)
        timer = undefined
      }
    }
    const paint = () => {
      const confirmation = props.confirm ? confirmLabel() : undefined
      const confirming = armed && confirmation !== undefined
      if (confirmation !== undefined && !props.label) {
        // 图标按钮：确认态只换语气、无障碍名称与 Tooltip，图标与尺寸类保持不变，不换成文字
        paintButton(el, '', {
          ...props,
          tone: confirming ? 'danger' : props.tone,
          title: confirming ? confirmation : props.title,
          ariaLabel: confirming ? confirmation : props.ariaLabel
        })
        el.dataset.armed = String(confirming)
        return
      }
      if (confirmation !== undefined && Boolean(props.label)) {
        // S2：CSS Grid 单格叠放原文案与确认文案，非当前项 visibility: hidden 占位锁宽防跳变
        paintButton(el, '', {
          ...props,
          tone: confirming ? 'danger' : props.tone,
          title: confirming ? confirmation : (props.title ?? props.label),
          ariaLabel: confirming ? confirmation : (props.ariaLabel ?? props.label)
        })
        el.classList.remove('rdt-btn--icon-only')
        el.append(
          h('span', { class: 'rdt-btn__confirm-stack' }, [
            h('span', { class: 'rdt-btn__label', dataset: { confirmSlot: confirming ? 'confirm' : 'idle' }, text: confirming ? confirmation : props.label }),
            h('span', { class: 'rdt-btn__label rdt-btn__confirm-spacer', dataset: { confirmSlot: confirming ? 'idle' : 'confirm' }, 'aria-hidden': 'true', text: confirming ? props.label : confirmation })
          ])
        )
        el.dataset.armed = String(confirming)
        return
      }
      paintButton(el, props.label, props)
      el.dataset.armed = 'false'
    }
    const click = (event: MouseEvent) => {
      if (el.disabled) return
      if (props.confirm) {
        if (!armed) {
          event.preventDefault()
          event.stopPropagation()
          armed = true
          paint()
          timer = setTimeout(() => {
            timer = undefined
            armed = false
            paint()
          }, BUTTON_CONFIRM_MS)
          return
        }
        disarm()
        paint()
      }
      props.onClick?.(event)
      emit('click', event)
    }
    el.addEventListener('click', click)
    // 确认态下焦点在按钮上按 Escape：取消确认、立即复原，不执行；并消费该次按键，避免连带关闭外层面板或对话框
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !armed) return
      event.preventDefault()
      event.stopPropagation()
      disarm()
      paint()
    }
    el.addEventListener('keydown', keydown)
    const update = (next: ButtonProps) => {
      const keepArmed = armed && Boolean(next.confirm) && !next.disabled && !next.loading
      props = next
      if (!keepArmed) disarm()
      paint()
    }
    update(props)
    return { el, update, dispose: () => {
      disarm()
      el.removeEventListener('click', click)
      el.removeEventListener('keydown', keydown)
    } }
  }
})

export interface InputProps {
  value?: string
  defaultValue?: string
  type?: 'text' | 'search' | 'password' | 'email' | 'url' | 'tel' | 'number'
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  clearable?: boolean
  mono?: boolean
  prefixIcon?: IconName
  size?: 'sm' | 'md'
  ariaLabel?: string
  onInput?: (value: string) => void
  onChange?: (value: string) => void
  onEnter?: (value: string) => void
}

type InputEvents = { input: string; change: string; enter: string }

function setLabel(el: HTMLElement, name?: string): void {
  if (name) el.setAttribute('aria-label', name)
  else el.removeAttribute('aria-label')
}

export const Input = defineComponent<InputProps, InputEvents, HTMLElement>({
  name: 'Input',
  create(props, emit) {
    const field = h('input', { class: 'rdt-input' })
    const prefix = h('span', { class: 'rdt-input-wrap__prefix', 'aria-hidden': 'true' })
    const clear = button('', { icon: 'x', tone: 'ghost', ariaLabel: tr('common.clear') })
    const el = h('span', { class: 'rdt-input-wrap' }, [prefix, field, clear])
    field.value = props.value ?? props.defaultValue ?? ''
    const assign = (value: string, event: 'input' | 'change') => {
      if (props.value === undefined) {
        field.value = value
        paint()
      }
      if (event === 'input') {
        props.onInput?.(value)
        emit('input', value)
      } else {
        props.onChange?.(value)
        emit('change', value)
      }
    }
    const paint = () => {
      const type = props.type ?? 'text'
      if (field.type !== type) field.type = type
      field.placeholder = props.placeholder ?? ''
      field.disabled = Boolean(props.disabled)
      field.readOnly = Boolean(props.readonly)
      field.classList.toggle('rdt-mono', Boolean(props.mono))
      field.classList.toggle('rdt-input--sm', props.size === 'sm')
      setLabel(field, props.ariaLabel)
      if (props.value !== undefined && field.value !== props.value) field.value = props.value
      const iconName = props.prefixIcon ?? (type === 'search' ? 'search' : undefined)
      prefix.replaceChildren(iconName ? icon(iconName, 'sm', 2) : '')
      prefix.hidden = !iconName
      const showClear = Boolean(props.clearable ?? type === 'search') && Boolean(field.value) && !field.disabled && !field.readOnly
      clear.hidden = !showClear
      paintButton(clear, '', { icon: 'x', tone: 'ghost', size: props.size === 'sm' ? 'sm' : 'md', ariaLabel: tr('common.clear') })
      el.classList.toggle('has-prefix', Boolean(iconName))
      el.classList.toggle('has-clear', showClear)
      el.classList.toggle('has-sm', props.size === 'sm')
    }
    const onInput = () => assign(field.value, 'input')
    const onChange = () => assign(field.value, 'change')
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing) return
      props.onEnter?.(field.value)
      emit('enter', field.value)
    }
    const onClear = (event: MouseEvent) => {
      event.preventDefault()
      if (field.disabled || field.readOnly) return
      assign('', 'input')
      assign('', 'change')
      field.focus()
    }
    field.addEventListener('input', onInput)
    field.addEventListener('change', onChange)
    field.addEventListener('keydown', onKeydown)
    clear.addEventListener('click', onClear)
    const update = (next: InputProps) => {
      props = next
      paint()
    }
    update(props)
    return {
      el,
      update,
      dispose() {
        field.removeEventListener('input', onInput)
        field.removeEventListener('change', onChange)
        field.removeEventListener('keydown', onKeydown)
        clear.removeEventListener('click', onClear)
      }
    }
  }
})

export interface TextareaProps {
  value?: string
  defaultValue?: string
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  mono?: boolean
  rows?: number
  ariaLabel?: string
  onInput?: (value: string) => void
  onChange?: (value: string) => void
}

type TextareaEvents = { input: string; change: string }

export const Textarea = defineComponent<TextareaProps, TextareaEvents, HTMLTextAreaElement>({
  name: 'Textarea',
  create(props, emit) {
    const el = h('textarea', { class: 'rdt-textarea' })
    el.value = props.value ?? props.defaultValue ?? ''
    const update = (next: TextareaProps) => {
      props = next
      el.placeholder = props.placeholder ?? ''
      el.disabled = Boolean(props.disabled)
      el.readOnly = Boolean(props.readonly)
      el.rows = Math.max(2, props.rows ?? 4)
      el.classList.toggle('rdt-mono', Boolean(props.mono))
      setLabel(el, props.ariaLabel)
      if (props.value !== undefined && el.value !== props.value) el.value = props.value
    }
    const onInput = () => {
      props.onInput?.(el.value)
      emit('input', el.value)
    }
    const onChange = () => {
      props.onChange?.(el.value)
      emit('change', el.value)
    }
    el.addEventListener('input', onInput)
    el.addEventListener('change', onChange)
    update(props)
    return {
      el,
      update,
      dispose() {
        el.removeEventListener('input', onInput)
        el.removeEventListener('change', onChange)
      }
    }
  }
})

export interface TagProps {
  text: string
  tone?: 'neutral' | 'ok' | 'warn' | 'error' | 'info'
}

export const Tag = defineComponent<TagProps, Record<string, never>, HTMLSpanElement>({
  name: 'Tag',
  create(props) {
    const el = h('span')
    const update = (next: TagProps) => {
      props = next
      el.className = `rdt-tag rdt-tag--${props.tone ?? 'neutral'}`
      el.textContent = props.text
    }
    update(props)
    return { el, update }
  }
})

export interface SegmentedItem<T extends string = string> {
  value: T
  label: string
  icon?: IconName
}

export interface SegmentedProps<T extends string = string> {
  items: Array<SegmentedItem<T>>
  value?: T
  defaultValue?: T
  ariaLabel?: string
  disabled?: boolean
  readonly?: boolean
  onChange?: (value: T) => void
}

export const Segmented = defineComponent<SegmentedProps, { change: string }>({
  name: 'Segmented',
  create(props, emit) {
    const el = h('div', { class: 'rdt-segmented', role: 'radiogroup' })
    const thumb = h('span', { class: 'rdt-segmented__thumb', 'aria-hidden': 'true' })
    let buttons: HTMLButtonElement[] = []
    let current = props.value ?? props.defaultValue ?? props.items[0]?.value ?? ''
    let thumbReady = false
    const placeThumb = () => {
      const selected = buttons.find((item) => item.classList.contains('is-active')) ?? buttons[0]
      if (!selected) {
        thumb.hidden = true
        return
      }
      const width = selected.offsetWidth
      const height = selected.offsetHeight
      if (!width || !height) return
      thumb.hidden = false
      thumb.style.width = `${width}px`
      thumb.style.height = `${height}px`
      thumb.style.transform = `translate(${selected.offsetLeft}px, ${selected.offsetTop}px)`
      if (!thumbReady) {
        thumbReady = true
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => thumb.classList.add('is-ready'))
        else thumb.classList.add('is-ready')
      }
    }
    const thumbObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => placeThumb()) : null
    const paint = () => {
      const selected = buttons.find((item) => item.dataset.value === current) ?? buttons[0]
      buttons.forEach((item) => {
        const isSelected = item === selected
        item.classList.toggle('is-active', isSelected)
        item.setAttribute('aria-checked', String(isSelected))
        item.tabIndex = props.disabled ? -1 : isSelected ? 0 : -1
        item.disabled = Boolean(props.disabled)
        item.setAttribute('aria-readonly', String(Boolean(props.readonly)))
      })
      placeThumb()
    }
    const activate = (value: string) => {
      if (props.disabled || props.readonly) return
      if (props.value === undefined) {
        current = value
        paint()
      }
      props.onChange?.(value)
      emit('change', value)
    }
    const onKeydown = (event: KeyboardEvent) => {
      const index = buttons.indexOf(event.target as HTMLButtonElement)
      if (index < 0) return
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (index + 1) % buttons.length
          : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (index + buttons.length - 1) % buttons.length : -1
      if (next < 0) return
      event.preventDefault()
      const value = buttons[next].dataset.value
      if (!value) return
      activate(value)
      if (buttons[next].isConnected) buttons[next].focus()
    }
    el.addEventListener('keydown', onKeydown)
    const update = (next: SegmentedProps) => {
      const itemsChanged = props.items !== next.items
        || props.items.length !== next.items.length
        || props.items.some((item, i) => item.value !== next.items[i]?.value || item.label !== next.items[i]?.label || item.icon !== next.items[i]?.icon)
      props = next
      current = props.value ?? current ?? props.defaultValue ?? props.items[0]?.value ?? ''
      if (itemsChanged || buttons.length !== props.items.length) {
        buttons = props.items.map((item) => h(
          'button',
          {
            class: 'rdt-segmented__item',
            type: 'button',
            role: 'radio',
            dataset: { value: item.value },
            onClick: () => activate(item.value)
          },
          [item.icon ? icon(item.icon, 'sm', 2) : null, h('span', { text: item.label })]
        ))
        el.replaceChildren(thumb, ...buttons)
        thumbObserver?.disconnect()
        thumbObserver?.observe(el)
        for (const button of buttons) thumbObserver?.observe(button)
      }
      if (props.ariaLabel) el.setAttribute('aria-label', props.ariaLabel)
      else el.removeAttribute('aria-label')
      el.classList.toggle('is-readonly', Boolean(props.readonly) && !props.disabled)
      el.setAttribute('aria-readonly', String(Boolean(props.readonly)))
      el.setAttribute('aria-disabled', String(Boolean(props.disabled)))
      paint()
    }
    update(props)
    return {
      el,
      update,
      dispose: () => {
        thumbObserver?.disconnect()
        el.removeEventListener('keydown', onKeydown)
      }
    }
  }
})

type BooleanEvent = { change: boolean }

export interface SwitchProps {
  ariaLabel: string
  value?: boolean
  defaultValue?: boolean
  disabled?: boolean
  readonly?: boolean
  onChange?: (value: boolean) => void
}

export const Switch = defineComponent<SwitchProps, BooleanEvent, HTMLButtonElement>({
  name: 'Switch',
  create(props, emit) {
    let checked = props.value ?? props.defaultValue ?? false
    const el = h('button', { type: 'button', role: 'switch', class: 'rdt-switch' })
    const paint = () => el.setAttribute('aria-checked', String(checked))
    const update = (next: SwitchProps) => {
      props = next
      checked = props.value ?? checked
      el.disabled = Boolean(props.disabled)
      el.classList.toggle('is-readonly', Boolean(props.readonly) && !props.disabled)
      el.setAttribute('aria-readonly', String(Boolean(props.readonly)))
      setLabel(el, props.ariaLabel)
      paint()
    }
    const click = () => {
      if (el.disabled || props.readonly) return
      const next = !checked
      if (props.value === undefined) {
        checked = next
        paint()
      }
      props.onChange?.(next)
      emit('change', next)
    }
    el.addEventListener('click', click)
    update(props)
    return { el, update, dispose: () => el.removeEventListener('click', click) }
  }
})

export interface ToggleProps {
  /** 可见文案；仅图标时为空并必须提供 ariaLabel */
  label?: string
  icon?: IconName
  /** 受控开态；不传则内部维护，初始值用 defaultValue */
  value?: boolean
  defaultValue?: boolean
  size?: 'sm' | 'md'
  disabled?: boolean
  readonly?: boolean
  loading?: boolean
  /** 仅图标时必填；有可见文案时默认以文案为无障碍名称 */
  ariaLabel?: string
  title?: string
  onChange?: (value: boolean) => void
}

export const Toggle = defineComponent<ToggleProps, BooleanEvent, HTMLButtonElement>({
  name: 'Toggle',
  create(props, emit) {
    let pressed = props.value ?? props.defaultValue ?? false
    const el = h('button', { type: 'button' })
    const indicator = h('span', { class: 'rdt-toggle__indicator', 'aria-hidden': 'true' })
    let contentKey = ''
    const paint = () => {
      const label = props.label ?? ''
      const blocked = Boolean(props.disabled || props.loading)
      el.className = `rdt-toggle${props.size === 'sm' ? ' rdt-toggle--sm' : ''}${label ? '' : ' rdt-toggle--icon-only'}`
      el.setAttribute('aria-pressed', String(pressed))
      el.setAttribute('aria-label', props.ariaLabel ?? label)
      el.title = props.title ?? props.ariaLabel ?? label
      el.disabled = blocked
      // 与禁用（含 loading）同设时按禁用处理，不画只读虚线
      el.classList.toggle('is-readonly', Boolean(props.readonly) && !blocked)
      el.setAttribute('aria-readonly', String(Boolean(props.readonly)))
      if (props.loading) el.setAttribute('aria-busy', 'true')
      else el.removeAttribute('aria-busy')
      // 仅内容结构变化时重建子节点，避免受控切换 value 时中断状态指示器的形变动效
      const nextKey = `${props.loading ? 1 : 0}|${props.icon ?? ''}|${label}`
      if (nextKey !== contentKey) {
        contentKey = nextKey
        const leading = props.loading
          ? [h('span', { class: 'rdt-spinner', 'aria-hidden': 'true' })]
          : props.icon
            ? [icon(props.icon, 'sm', 2)]
            : []
        if (label) {
          el.replaceChildren(
            h('span', { class: 'rdt-toggle__body' }, [
              ...leading,
              h('span', { class: 'rdt-toggle__label', text: label })
            ]),
            indicator
          )
        } else {
          el.replaceChildren(...leading)
        }
      }
    }
    const click = () => {
      if (el.disabled || props.readonly) return
      const next = !pressed
      if (props.value === undefined) {
        pressed = next
        el.setAttribute('aria-pressed', String(pressed))
      }
      props.onChange?.(next)
      emit('change', next)
    }
    el.addEventListener('click', click)
    const update = (next: ToggleProps) => {
      props = next
      pressed = props.value ?? pressed
      paint()
    }
    update(props)
    return { el, update, dispose: () => el.removeEventListener('click', click) }
  }
})

interface ChoiceProps {
  label: string
  checked?: boolean
  defaultChecked?: boolean
  disabled?: boolean
  readonly?: boolean
  name?: string
  value?: string
  onChange?: (checked: boolean) => void
}

export interface CheckboxProps extends ChoiceProps {
  indeterminate?: boolean
}

export interface RadioProps extends ChoiceProps {
  name: string
}

function choice<P extends CheckboxProps>(type: 'checkbox' | 'radio', name: string) {
  return defineComponent<P, BooleanEvent, HTMLLabelElement>({
    name,
    create(props, emit) {
      const control = h('input', { type, class: 'rdt-choice__control' })
      const box = h('span', { class: 'rdt-choice__box', 'aria-hidden': 'true' })
      const label = h('span')
      const el = h('label', { class: 'rdt-choice' }, [control, box, label])
      control.checked = props.checked ?? props.defaultChecked ?? false
      const update = (next: P) => {
        props = next
        label.textContent = props.label
        control.name = props.name ?? ''
        control.value = props.value ?? 'on'
        control.disabled = Boolean(props.disabled)
        el.classList.toggle('is-readonly', Boolean(props.readonly) && !props.disabled)
        if (props.readonly) control.setAttribute('aria-readonly', 'true')
        else control.removeAttribute('aria-readonly')
        if (props.checked !== undefined) control.checked = props.checked
        if (type === 'checkbox') control.indeterminate = Boolean(props.indeterminate)
      }
      const change = () => {
        if (props.readonly) {
          control.checked = Boolean(props.checked ?? props.defaultChecked ?? false)
          if (type === 'checkbox') control.indeterminate = Boolean(props.indeterminate)
          return
        }
        const checked = control.checked
        props.onChange?.(checked)
        emit('change', checked)
      }
      // 只读：click 阶段就阻止浏览器改勾选，避免同名单选的原选中项被取消；控件保持可聚焦（不用 disabled）。
      const block = (event: Event) => { if (props.readonly) event.preventDefault() }
      control.addEventListener('click', block)
      control.addEventListener('change', change)
      update(props)
      return { el, update, dispose: () => { control.removeEventListener('click', block); control.removeEventListener('change', change) } }
    }
  })
}

export const Checkbox = choice<CheckboxProps>('checkbox', 'Checkbox')
export const Radio = choice<RadioProps>('radio', 'Radio')

export function input(props: InputProps = {}): HTMLInputElement {
  return Input.create(props, () => {}).el.querySelector('input')!
}

export function textarea(props: TextareaProps = {}): HTMLTextAreaElement {
  return Textarea.create(props, () => {}).el
}

export function switchControl({ value, ...props }: SwitchProps): HTMLButtonElement {
  return Switch.create({ ...props, defaultValue: value ?? props.defaultValue }, () => {}).el
}

export function toggle({ value, ...props }: ToggleProps = {}): HTMLButtonElement {
  return Toggle.create({ ...props, defaultValue: value ?? props.defaultValue }, () => {}).el
}

export function checkbox(props: CheckboxProps): HTMLLabelElement {
  return Checkbox.create(props, () => {}).el
}

export function radio(props: RadioProps): HTMLLabelElement {
  return Radio.create(props, () => {}).el
}
