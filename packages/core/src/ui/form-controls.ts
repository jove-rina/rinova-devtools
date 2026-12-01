import { defineComponent } from './component'
import { h, paintButton, type ButtonOptions } from './dom'

export interface ButtonProps extends ButtonOptions {
  label: string
}

export const Button = defineComponent<ButtonProps, { click: MouseEvent }, HTMLButtonElement>({
  name: 'Button',
  create(props, emit) {
    const el = h('button', { type: 'button' })
    const click = (event: MouseEvent) => {
      props.onClick?.(event)
      emit('click', event)
    }
    el.addEventListener('click', click)
    const update = (next: ButtonProps) => {
      props = next
      paintButton(el, props.label, props)
    }
    update(props)
    return { el, update, dispose: () => el.removeEventListener('click', click) }
  }
})

export interface InputProps {
  value?: string
  defaultValue?: string
  type?: 'text' | 'search' | 'password' | 'email' | 'url' | 'tel' | 'number'
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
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

export const Input = defineComponent<InputProps, InputEvents, HTMLInputElement>({
  name: 'Input',
  create(props, emit) {
    const el = h('input', { class: 'rdt-input' })
    el.value = props.value ?? props.defaultValue ?? ''
    const update = (next: InputProps) => {
      props = next
      if (el.type !== (props.type ?? 'text')) el.type = props.type ?? 'text'
      el.placeholder = props.placeholder ?? ''
      el.disabled = Boolean(props.disabled)
      el.readOnly = Boolean(props.readonly)
      setLabel(el, props.ariaLabel)
      if (props.value !== undefined && el.value !== props.value) el.value = props.value
    }
    const onInput = () => {
      const { value } = el
      props.onInput?.(value)
      emit('input', value)
    }
    const onChange = () => {
      const { value } = el
      props.onChange?.(value)
      emit('change', value)
    }
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing) return
      const { value } = el
      props.onEnter?.(value)
      emit('enter', value)
    }
    el.addEventListener('input', onInput)
    el.addEventListener('change', onChange)
    el.addEventListener('keydown', onKeydown)
    update(props)
    return {
      el,
      update,
      dispose() {
        el.removeEventListener('input', onInput)
        el.removeEventListener('change', onChange)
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
      setLabel(el, props.ariaLabel)
      paint()
    }
    const click = () => {
      if (el.disabled) return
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

interface ChoiceProps {
  label: string
  checked?: boolean
  defaultChecked?: boolean
  disabled?: boolean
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
      const label = h('span')
      const el = h('label', { class: 'rdt-choice' }, [control, label])
      control.checked = props.checked ?? props.defaultChecked ?? false
      const update = (next: P) => {
        props = next
        label.textContent = props.label
        control.name = props.name ?? ''
        control.value = props.value ?? 'on'
        control.disabled = Boolean(props.disabled)
        if (props.checked !== undefined) control.checked = props.checked
        if (type === 'checkbox') control.indeterminate = Boolean(props.indeterminate)
      }
      const change = () => {
        const checked = control.checked
        props.onChange?.(checked)
        emit('change', checked)
      }
      control.addEventListener('change', change)
      update(props)
      return { el, update, dispose: () => control.removeEventListener('change', change) }
    }
  })
}

export const Checkbox = choice<CheckboxProps>('checkbox', 'Checkbox')
export const Radio = choice<RadioProps>('radio', 'Radio')

export function input(props: InputProps = {}): HTMLInputElement {
  return Input.create(props, () => {}).el
}

export function switchControl({ value, ...props }: SwitchProps): HTMLButtonElement {
  return Switch.create({ ...props, defaultValue: value ?? props.defaultValue }, () => {}).el
}

export function checkbox(props: CheckboxProps): HTMLLabelElement {
  return Checkbox.create(props, () => {}).el
}

export function radio(props: RadioProps): HTMLLabelElement {
  return Radio.create(props, () => {}).el
}
