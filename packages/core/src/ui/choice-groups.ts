import { defineComponent, mount, type ComponentDef, type ComponentHandle } from './component'
import { h } from './dom'
import { Checkbox, Radio, type CheckboxProps } from './form-controls'

export interface ChoiceGroupOption {
  value: string
  label: string
  disabled?: boolean
}

interface ChoiceGroupProps<Value> {
  label: string
  options: readonly ChoiceGroupOption[]
  name?: string
  disabled?: boolean
  readonly?: boolean
  orientation?: 'horizontal' | 'vertical'
  value?: Value
  defaultValue?: Value
  onChange?: (value: Value) => void
}

export type RadioGroupProps = ChoiceGroupProps<string | null>
export type CheckboxGroupProps = ChoiceGroupProps<readonly string[]>

type ItemProps = CheckboxProps & { name: string }

let nextRadioGroupId = 0

function choiceGroup<Value extends string | null | readonly string[]>(name: string, multiple: boolean,
  toValues: (value: Value | undefined) => readonly string[], fromValues: (values: string[]) => Value) {
  return defineComponent<ChoiceGroupProps<Value>, { change: Value }, HTMLFieldSetElement>({
    name,
    create(props, emit) {
      const legend = h('legend', { class: 'rdt-choice-group__label' })
      const content = h('div', { class: 'rdt-choice-group__options' })
      const el = h('fieldset', { class: 'rdt-choice-group' }, [legend, content])
      const autoName = multiple ? '' : `rdt-radio-group-${++nextRadioGroupId}`
      const items = new Map<string, ComponentHandle<ItemProps, { change: boolean }, HTMLLabelElement>>()
      let selected = new Set<string>(toValues(props.value === undefined ? props.defaultValue : props.value))

      const optionProps = (option: ChoiceGroupOption): ItemProps => ({
        label: option.label,
        value: option.value,
        name: props.name || autoName,
        disabled: Boolean(props.disabled || option.disabled),
        readonly: Boolean(props.readonly),
        checked: selected.has(option.value)
      })

      function paintSelection() {
        for (const option of props.options) items.get(option.value)?.setProps(optionProps(option))
      }

      function change(key: string, checked: boolean) {
        const option = props.options.find(({ value }) => value === key)
        if (props.readonly) { paintSelection(); return }
        if (!option || option.disabled || props.disabled || (!multiple && !checked)) return
        const previous = selected.has(key)
        const next = multiple ? new Set(selected) : new Set<string>()
        if (checked) next.add(key)
        else next.delete(key)
        if (props.value === undefined) selected = next
        // Native controls toggle first, so restore the controlled snapshot before notifying.
        paintSelection()
        if (previous === checked) return
        const values = fromValues([...next])
        props.onChange?.(values)
        emit('change', values)
      }

      const update = (next: ChoiceGroupProps<Value>) => {
        props = next
        if (props.value !== undefined) selected = new Set(toValues(props.value))
        legend.textContent = props.label
        el.disabled = Boolean(props.disabled)
        el.classList.toggle('is-readonly', Boolean(props.readonly) && !props.disabled)
        el.setAttribute('aria-readonly', String(Boolean(props.readonly)))
        el.classList.toggle('is-horizontal', props.orientation === 'horizontal')
        const keys = new Set(props.options.map(({ value }) => value))
        for (const [key, item] of items) {
          if (!keys.has(key)) {
            item.dispose()
            items.delete(key)
          }
        }
        let index = 0
        const seen = new Set<string>()
        for (const option of props.options) {
          if (seen.has(option.value)) continue
          seen.add(option.value)
          let item = items.get(option.value)
          if (!item) {
            const initial = optionProps(option)
            item = multiple ? mount(Checkbox, initial) : mount(Radio, initial)
            item.on('change', (checked) => change(option.value, checked))
            items.set(option.value, item)
          }
          if (content.children[index] !== item.el) content.insertBefore(item.el, content.children[index] ?? null)
          index++
        }
        paintSelection()
      }
      update(props)
      return { el, update, dispose: () => {
        for (const item of items.values()) item.dispose()
        items.clear()
      } }
    }
  })
}

export const RadioGroup: ComponentDef<RadioGroupProps, { change: string | null }, HTMLFieldSetElement> =
  choiceGroup<string | null>('RadioGroup', false,
  (value) => value == null ? [] : [value], (values) => values[0] ?? null)
export const CheckboxGroup: ComponentDef<CheckboxGroupProps, { change: readonly string[] }, HTMLFieldSetElement> =
  choiceGroup<readonly string[]>('CheckboxGroup', true,
  (value) => value ?? [], (values) => values)

export function radioGroup({ value, ...props }: RadioGroupProps): HTMLFieldSetElement {
  return RadioGroup.create({ ...props, defaultValue: value === undefined ? props.defaultValue : value }, () => {}).el
}

export function checkboxGroup({ value, ...props }: CheckboxGroupProps): HTMLFieldSetElement {
  return CheckboxGroup.create({ ...props, defaultValue: value ?? props.defaultValue }, () => {}).el
}
