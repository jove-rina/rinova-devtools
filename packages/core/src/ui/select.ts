import { defineComponent } from './component'
import { h, icon } from './dom'
import { createPopup } from './popup'
import { tr } from '../i18n/active'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
  group?: string
}

interface SelectBaseProps {
  ariaLabel: string
  options: readonly SelectOption[]
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  searchable?: boolean
  clearable?: boolean
  searchPlaceholder?: string
  onOpen?: () => void
  onClose?: () => void
}

export interface SelectProps extends SelectBaseProps {
  value?: string | null
  defaultValue?: string | null
  onChange?(value: string | null): void
  onClear?: () => void
}

export interface MultiSelectProps extends SelectBaseProps {
  value?: readonly string[]
  defaultValue?: readonly string[]
  onChange?: (value: string[]) => void
}

let nextId = 0

type SingleEvents = { change: string | null; clear: undefined; open: undefined; close: undefined }
type MultiEvents = { change: string[]; open: undefined; close: undefined }

function createSelect<P extends SelectProps | MultiSelectProps>(
  props: P,
  multiple: boolean,
  notify: (props: P, value: string[]) => void,
  emit: (event: 'open' | 'close', payload: undefined) => void
) {
    const values = (value: P['value']): string[] => typeof value === 'string' ? [value] : [...new Set(value ?? [])]
    let selected = values(props.value === undefined ? props.defaultValue : props.value)
    let active = -1
    let disposing = false
    const id = `rdt-listbox-${++nextId}`
    const label = h('span', { class: 'rdt-select-trigger__label' })
    const trigger = h('button', {
      type: 'button',
      class: 'rdt-select-trigger',
      role: 'combobox',
      'aria-haspopup': 'listbox',
      'aria-expanded': 'false'
    }, [label, icon('chevron-down', 'sm')])
    const list = h('div', { id, class: 'rdt-select-list', role: 'listbox' })
    const search = h('input', {
      type: 'search', class: 'rdt-input rdt-select-search',
      'aria-autocomplete': 'list', 'aria-controls': id
    })
    const clear = h('button', { type: 'button', class: 'rdt-select-clear', text: tr('component.select.clear'), tabIndex: -1 })
    const empty = h('div', { class: 'rdt-select-empty', role: 'status', text: tr('component.select.noMatch') })
    const notice = h('div', { class: 'rdt-readonly-notice', text: tr('common.readonly') })
    const content = h('div', { class: 'rdt-select-popup' }, [notice, search, clear, list, empty])
    let visible: SelectOption[] = []
    let rows: HTMLElement[] = []
    if (multiple) list.setAttribute('aria-multiselectable', 'true')

    const popup = createPopup(trigger, content, {
      matchAnchorWidth: true,
      onClose(reason) {
        active = -1
        trigger.setAttribute('aria-expanded', 'false')
        trigger.removeAttribute('aria-controls')
        trigger.removeAttribute('aria-activedescendant')
        search.removeAttribute('aria-activedescendant')
        search.value = ''
        if (disposing) return
        if (reason === 'escape') trigger.focus()
        props.onClose?.()
        emit('close', undefined)
      }
    })

    function paintLabel() {
      const labels = selected.map((value) => props.options.find((option) => option.value === value)?.label ?? value)
      if (!selected.length) label.textContent = props.placeholder ?? '—'
      else if (!multiple || selected.length === 1) label.textContent = labels.join(', ')
      else label.textContent = tr('component.select.selectedCount', { count: selected.length })
      trigger.title = labels.join('、')
      clear.hidden = !props.clearable || !selected.length || Boolean(props.readonly)
      if (props.clearable) trigger.setAttribute('aria-keyshortcuts', 'Delete')
      else trigger.removeAttribute('aria-keyshortcuts')
    }

    function rowId(index: number) {
      return `${id}-${index}`
    }

    function activate(index: number) {
      rows[active]?.classList.remove('is-active')
      active = index
      const owner = props.searchable ? search : trigger
      search.removeAttribute('aria-activedescendant')
      trigger.removeAttribute('aria-activedescendant')
      const row = rows[index]
      if (!row) return
      row.classList.add('is-active')
      owner.setAttribute('aria-activedescendant', row.id)
      row.scrollIntoView?.({ block: 'nearest' })
    }

    function step(from: number, direction: 1 | -1): number {
      for (let i = from + direction; i >= 0 && i < visible.length; i += direction) {
        if (!visible[i].disabled) return i
      }
      return -1
    }

    function choose(index: number) {
      const option = visible[index]
      if (!option || option.disabled || props.readonly) return
      const already = selected.includes(option.value)
      const next = !multiple ? [option.value]
        : already ? selected.filter((value) => value !== option.value) : [...selected, option.value]
      commit(next, multiple || !already, !multiple)
    }

    function commit(next: string[], changed: boolean, close: boolean) {
      if (props.value === undefined) selected = next
      paintLabel()
      if (close && popup.isOpen()) {
        trigger.focus()
        popup.close()
      }
      if (popup.isOpen()) for (const [index, row] of rows.entries()) {
        row.setAttribute('aria-selected', String(selected.includes(visible[index].value)))
      }
      if (changed && !disposing) notify(props, [...next])
    }

    function groupOptions(options: SelectOption[]): SelectOption[] {
      const order: Array<string | undefined> = []
      const buckets = new Map<string | undefined, SelectOption[]>()
      for (const option of options) {
        const key = option.group
        if (!buckets.has(key)) {
          buckets.set(key, [])
          order.push(key)
        }
        buckets.get(key)!.push(option)
      }
      return order.flatMap((key) => buckets.get(key)!)
    }

    function renderList() {
      const query = props.searchable ? search.value.trim().toLowerCase() : ''
      visible = groupOptions(props.options.filter(({ label, value }) =>
        !query || label.toLowerCase().includes(query) || value.toLowerCase().includes(query)))
      rows = visible.map((option, index) => h('div', {
        id: rowId(index),
        role: 'option',
        class: 'rdt-select-option',
        'aria-selected': String(selected.includes(option.value)),
        'aria-disabled': option.disabled ? 'true' : undefined,
        text: option.label,
        onClick: () => choose(index)
      }))
      list.replaceChildren()
      let group: HTMLElement | undefined
      let groupName: string | undefined
      for (const [index, option] of visible.entries()) {
        if (option.group !== groupName) {
          groupName = option.group
          group = groupName ? h('div', { role: 'group', 'aria-label': groupName }, h('div', {
            class: 'rdt-select-group', 'aria-hidden': 'true', text: groupName
          })) : undefined
          if (group) list.append(group)
        }
        ;(group ?? list).append(rows[index])
      }
      empty.hidden = visible.length > 0
    }

    function open(direction: 1 | -1 = 1) {
      if (trigger.disabled || popup.isOpen()) return
      renderList()
      if (!popup.open()) return
      trigger.setAttribute('aria-expanded', 'true')
      trigger.setAttribute('aria-controls', id)
      const index = visible.findIndex((option) => !option.disabled && selected.includes(option.value))
      if (props.searchable) search.focus()
      activate(index >= 0 ? index : step(direction === 1 ? -1 : visible.length, direction))
      props.onOpen?.()
      emit('open', undefined)
    }

    const click = () => popup.isOpen() ? popup.close() : open()
    const clearSelection = () => {
      if (props.clearable && selected.length && !trigger.disabled && !props.readonly) commit([], true, true)
    }
    const keepFocus = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest('[role="option"], .rdt-select-clear')) event.preventDefault()
    }
    const keydown = (event: KeyboardEvent) => {
      if (trigger.disabled || event.isComposing) return
      if (props.readonly && (event.key === 'Delete' || event.key === 'Backspace' || event.key === 'Enter' || event.key === ' ')) {
        if ((event.key === 'Enter' || event.key === ' ') && !popup.isOpen()) open()
        event.preventDefault()
        return
      }
      const editing = event.currentTarget === search
      if (event.key === 'Tab') {
        if (popup.isOpen()) {
          if (editing) trigger.focus({ preventScroll: true })
          popup.close()
        }
        return
      }
      if (!editing && event.key === 'Delete' && props.clearable && selected.length) {
        event.preventDefault()
        clearSelection()
        return
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        if (!popup.isOpen()) open(direction)
        else {
          const next = step(active < 0 && direction === -1 ? visible.length : active, direction)
          if (next >= 0) activate(next)
        }
      } else if (!editing && popup.isOpen() && (event.key === 'Home' || event.key === 'End')) {
        event.preventDefault()
        activate(event.key === 'Home' ? step(-1, 1) : step(visible.length, -1))
      } else if (event.key === 'Enter' || (!editing && event.key === ' ')) {
        event.preventDefault()
        if (event.repeat) return
        if (popup.isOpen()) choose(active)
        else open()
      }
    }

    const update = (next: P) => {
      const previous = visible[active]?.value
      const wasSearchable = props.searchable === true
      props = next
      if (props.value !== undefined) selected = values(props.value)
      trigger.disabled = Boolean(props.disabled)
      const readonly = Boolean(props.readonly) && !props.disabled
      trigger.classList.toggle('is-readonly', readonly)
      content.classList.toggle('is-readonly', readonly)
      notice.hidden = !readonly
      trigger.setAttribute('aria-readonly', String(Boolean(props.readonly)))
      trigger.setAttribute('aria-label', props.ariaLabel)
      list.setAttribute('aria-label', props.ariaLabel)
      search.hidden = !props.searchable
      search.placeholder = props.searchPlaceholder ?? tr('component.select.search')
      search.setAttribute('aria-label', `${props.ariaLabel}: ${search.placeholder}`)
      paintLabel()
      if (!popup.isOpen()) return
      if (props.disabled) {
        popup.close()
        return
      }
      if (wasSearchable !== Boolean(props.searchable)) {
        if (props.searchable) search.focus()
        else { search.value = ''; trigger.focus() }
      }
      renderList()
      const index = visible.findIndex((option) => !option.disabled && option.value === previous)
      activate(index >= 0 ? index : step(-1, 1))
    }
    trigger.addEventListener('click', click)
    trigger.addEventListener('keydown', keydown)
    search.onkeydown = keydown
    search.oninput = () => { renderList(); activate(step(-1, 1)) }
    clear.onclick = clearSelection
    content.addEventListener('mousedown', keepFocus)
    update(props)
    return {
      el: trigger,
      update,
      dispose() {
        disposing = true
        popup.dispose()
        trigger.removeEventListener('click', click)
        trigger.removeEventListener('keydown', keydown)
        search.onkeydown = search.oninput = clear.onclick = null
        content.removeEventListener('mousedown', keepFocus)
        list.replaceChildren()
      }
    }
}

export const Select = defineComponent<SelectProps, SingleEvents, HTMLButtonElement>({
  name: 'Select',
  create: (props, emit) => createSelect(props, false, (current, [value]) => {
    if (value === undefined) {
      current.onClear?.()
      emit('clear', undefined)
      current.onChange?.(null)
      emit('change', null)
    } else {
      current.onChange?.(value)
      emit('change', value)
    }
  }, emit)
})

export const MultiSelect = defineComponent<MultiSelectProps, MultiEvents, HTMLButtonElement>({
  name: 'MultiSelect',
  create: (props, emit) => createSelect(props, true, (current, value) => {
    current.onChange?.(value)
    emit('change', value)
  }, emit)
})
