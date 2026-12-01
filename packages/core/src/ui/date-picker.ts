import { defineComponent } from './component'
import { button, h, icon } from './dom'
import { createPopup } from './popup'

export type DateRange = readonly [start: string, end: string]
export type DatePickerValue = string | DateRange | null

export interface DatePickerProps {
  ariaLabel: string
  range?: boolean
  value?: DatePickerValue
  defaultValue?: DatePickerValue
  disabled?: boolean
  placeholder?: string
  clearable?: boolean
  onChange?: (value: DatePickerValue) => void
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function today(): Date {
  const local = new Date()
  const utc = new Date(0)
  utc.setUTCFullYear(local.getFullYear(), local.getMonth(), local.getDate())
  return utc
}

function valid(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && iso(date) === value
}

function normalize(value: DatePickerValue | undefined, range?: boolean): DatePickerValue {
  if (!range) return valid(value) ? value : null
  return Array.isArray(value) && valid(value[0]) && valid(value[1])
    ? value[0] <= value[1] ? [value[0], value[1]] : [value[1], value[0]]
    : null
}

let nextId = 0

export const DatePicker = defineComponent<DatePickerProps, { change: DatePickerValue }>({
  name: 'DatePicker',
  create(props, emit) {
    let value = normalize(props.value === undefined ? props.defaultValue : props.value, props.range)
    let pending: string | undefined
    const captionText = h('span', { class: 'rdt-date-trigger__label' })
    const clear = h('span', {
      class: 'rdt-date-clear',
      role: 'button',
      tabIndex: -1,
      'aria-label': '清除日期'
    }, icon('x', 'sm'))
    const trigger = button('', { icon: 'calendar' })
    trigger.classList.add('rdt-date-trigger')
    trigger.classList.remove('rdt-btn--icon-only')
    trigger.replaceChildren(icon('calendar', 'sm'), captionText, clear)
    const id = `rdt-calendar-${++nextId}`
    const calendar = h('div', { id, role: 'dialog', class: 'rdt-calendar' })
    const heading = h('strong', { 'aria-live': 'polite' })
    const days = h('div', { class: 'rdt-calendar__grid' })
    const previous = button('‹', { ariaLabel: '上个月', size: 'sm' })
    const next = button('›', { ariaLabel: '下个月', size: 'sm' })
    calendar.append(h('div', { class: 'rdt-calendar__heading' }, [previous, heading, next]), days)
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.setAttribute('aria-expanded', 'false')
    let month = today()
    const popup = createPopup(trigger, calendar, {
      onClose(reason) {
        pending = undefined
        trigger.setAttribute('aria-expanded', 'false')
        trigger.removeAttribute('aria-controls')
        if (reason === 'escape') trigger.focus()
      }
    })
    function display() {
      return typeof value === 'string' ? value : value ? `${value[0]} – ${value[1]}` : ''
    }
    function caption() {
      const text = display()
      captionText.textContent = text || (props.placeholder ?? props.ariaLabel)
      trigger.title = text || props.placeholder || props.ariaLabel
      trigger.setAttribute('aria-label', text ? `${props.ariaLabel}: ${text}` : props.ariaLabel)
      trigger.classList.toggle('is-empty', !text)
      clear.hidden = !props.clearable || !text || Boolean(props.disabled)
    }
    function commit(result: DatePickerValue, close = true) {
      if (props.value === undefined) value = result
      caption()
      if (close) {
        popup.close()
        trigger.focus()
      }
      props.onChange?.(result)
      emit('change', result)
    }
    function choose(day: string) {
      if (props.range && !pending) {
        pending = day
        render(day)
        return
      }
      const result: DatePickerValue = pending ? (pending <= day ? [pending, day] : [day, pending]) : day
      commit(result)
    }
    function render(focus?: string) {
      const year = month.getUTCFullYear()
      const index = month.getUTCMonth()
      heading.textContent = `${year}年 ${index + 1}月`
      const first = new Date(month)
      first.setUTCDate(1)
      const last = new Date(first)
      last.setUTCMonth(index + 1, 0)
      const tabDate = focus ?? iso(first)
      const start = pending ?? (Array.isArray(value) ? value[0] : typeof value === 'string' ? value : undefined)
      const end = pending ? undefined : Array.isArray(value) ? value[1] : typeof value === 'string' ? value : undefined
      days.replaceChildren(...['日', '一', '二', '三', '四', '五', '六'].map((text) => h('span', { text })))
      for (let i = 0; i < first.getUTCDay(); i++) days.append(h('span', { 'aria-hidden': 'true' }))
      for (let day = 1; day <= last.getUTCDate(); day++) {
        const date = new Date(first)
        date.setUTCDate(day)
        const key = iso(date)
        const isStart = key === start
        const isEnd = Boolean(end) && key === end
        const inRange = Boolean(start && end && start < key && key < end)
        const selected = isStart || isEnd
        const classes = [
          selected ? 'is-selected' : '',
          isStart ? 'is-range-start' : '',
          isEnd ? 'is-range-end' : '',
          inRange ? 'is-in-range' : '',
          pending && key === pending ? 'is-pending' : ''
        ].filter(Boolean).join(' ')
        days.append(h('button', {
          type: 'button', text: String(day), 'aria-label': key, dataset: { date: key }, tabIndex: key === tabDate ? 0 : -1,
          class: classes || undefined,
          'aria-pressed': String(selected),
          onClick: () => choose(key)
        }))
      }
      if (focus) (days.querySelector<HTMLElement>(`[data-date="${focus}"]`) ?? days.querySelector('button'))?.focus()
    }
    const shiftMonth = (delta: number) => { month.setUTCMonth(month.getUTCMonth() + delta, 1); render() }
    previous.onclick = () => shiftMonth(-1)
    next.onclick = () => shiftMonth(1)
    trigger.onclick = (event) => {
      if ((event.target as HTMLElement | null)?.closest('.rdt-date-clear')) return
      if (popup.isOpen()) { popup.close(); return }
      const initial = typeof value === 'string' ? value : value?.[0]
      month = initial ? new Date(`${initial}T00:00:00Z`) : today()
      render()
      if (!popup.open()) return
      trigger.setAttribute('aria-expanded', 'true')
      trigger.setAttribute('aria-controls', id)
      render(initial ?? iso(month))
    }
    clear.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (!props.clearable || props.disabled || !value) return
      pending = undefined
      commit(null, popup.isOpen())
    })
    days.onkeydown = (event) => {
      const key = (event.target as HTMLElement).dataset.date
      const delta = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[event.key]
      if (!key || !delta) return
      event.preventDefault()
      const date = new Date(`${key}T00:00:00Z`)
      date.setUTCDate(date.getUTCDate() + delta)
      month = date
      render(iso(date))
    }
    const update = (nextProps: DatePickerProps) => {
      if (props.range !== nextProps.range) pending = undefined
      props = nextProps
      value = normalize(props.value === undefined ? value : props.value, props.range)
      trigger.disabled = Boolean(props.disabled)
      calendar.setAttribute('aria-label', props.ariaLabel)
      caption()
      if (props.disabled) popup.close()
      else if (popup.isOpen()) render((calendar.getRootNode() as ShadowRoot).activeElement?.getAttribute('data-date') ?? undefined)
    }
    update(props)
    return { el: trigger, update, dispose() {
      popup.dispose()
      trigger.onclick = previous.onclick = next.onclick = days.onkeydown = null
      days.replaceChildren()
    } }
  }
})
