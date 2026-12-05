import { defineComponent } from './component'
import { button, h, icon } from './dom'
import { createPopup } from './popup'
import { tr } from '../i18n/active'

export type DateRange = readonly [start: string, end: string]
export type DatePickerValue = string | DateRange | null
type CalendarLevel = 'day' | 'month' | 'year'

export interface DatePickerProps {
  ariaLabel: string
  range?: boolean
  value?: DatePickerValue
  defaultValue?: DatePickerValue
  disabled?: boolean
  readonly?: boolean
  min?: string
  max?: string
  placeholder?: string
  clearable?: boolean
  onChange?: (value: DatePickerValue) => void
}

const monthLabel = (index: number) => tr('component.datePicker.month', { month: index + 1 })
const YEAR_SPAN = 12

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

function yearStart(year: number): number {
  return Math.floor(year / YEAR_SPAN) * YEAR_SPAN
}

function monthStart(year: number, month: number): string {
  return iso(new Date(Date.UTC(year, month, 1)))
}

function monthEnd(year: number, month: number): string {
  return iso(new Date(Date.UTC(year, month + 1, 0)))
}

function yearBounds(year: number): readonly [string, string] {
  return [monthStart(year, 0), monthEnd(year, 11)]
}

function blocked(key: string, min?: string, max?: string): boolean {
  return Boolean((min && valid(min) && key < min) || (max && valid(max) && key > max))
}

function monthBlocked(year: number, month: number, min?: string, max?: string): boolean {
  return blocked(monthEnd(year, month), min, undefined) || blocked(monthStart(year, month), undefined, max)
}

function yearBlocked(year: number, min?: string, max?: string): boolean {
  const [start, end] = yearBounds(year)
  return blocked(end, min, undefined) || blocked(start, undefined, max)
}

let nextId = 0

export const DatePicker = defineComponent<DatePickerProps, { change: DatePickerValue }>({
  name: 'DatePicker',
  create(props, emit) {
    let value = normalize(props.value === undefined ? props.defaultValue : props.value, props.range)
    let pending: string | undefined
    let level: CalendarLevel = 'day'
    const captionText = h('span', { class: 'rdt-date-trigger__label' })
    const clear = h('span', {
      class: 'rdt-date-clear',
      role: 'button',
      tabIndex: -1,
      'aria-label': tr('component.datePicker.clear')
    }, icon('x', 'sm'))
    const trigger = button('', { icon: 'calendar' })
    trigger.classList.add('rdt-date-trigger')
    trigger.classList.remove('rdt-btn--icon-only')
    trigger.replaceChildren(icon('calendar', 'sm'), captionText, clear)
    const id = `rdt-calendar-${++nextId}`
    const calendar = h('div', { id, role: 'dialog', class: 'rdt-calendar' })
    const heading = button('')
    heading.className = 'rdt-calendar__title'
    heading.setAttribute('aria-live', 'polite')
    const days = h('div', { class: 'rdt-calendar__grid', dataset: { level: 'day' } })
    const previous = button('‹', { ariaLabel: tr('component.datePicker.prevMonth'), size: 'sm' })
    const next = button('›', { ariaLabel: tr('component.datePicker.nextMonth'), size: 'sm' })
    const notice = h('div', { class: 'rdt-readonly-notice', text: tr('common.readonly') })
    calendar.append(notice, h('div', { class: 'rdt-calendar__heading' }, [previous, heading, next]), days)
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.setAttribute('aria-expanded', 'false')
    let month = today()
    const popup = createPopup(trigger, calendar, {
      onClose(reason) {
        pending = undefined
        level = 'day'
        trigger.setAttribute('aria-expanded', 'false')
        trigger.removeAttribute('aria-controls')
        if (reason === 'escape') trigger.focus()
      }
    })
    const locked = () => Boolean(props.disabled || props.readonly)
    function emptyLabel() {
      return props.placeholder ?? (props.range ? tr('component.datePicker.rangePlaceholder') : tr('component.datePicker.placeholder'))
    }
    function display() {
      return typeof value === 'string' ? value : value ? `${value[0]} – ${value[1]}` : ''
    }
    function caption() {
      const text = display()
      captionText.textContent = text || emptyLabel()
      trigger.title = text || props.placeholder || props.ariaLabel
      trigger.setAttribute('aria-label', text ? `${props.ariaLabel}: ${text}` : props.ariaLabel)
      trigger.classList.toggle('is-empty', !text)
      const readonly = Boolean(props.readonly) && !props.disabled
      trigger.classList.toggle('is-readonly', readonly)
      calendar.classList.toggle('is-readonly', readonly)
      notice.hidden = !readonly
      trigger.setAttribute('aria-readonly', String(Boolean(props.readonly)))
      clear.hidden = !props.clearable || !text || locked()
    }
    function commit(result: DatePickerValue, close = true) {
      if (locked()) return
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
      if (locked() || blocked(day, props.min, props.max)) return
      if (props.range && !pending) {
        pending = day
        render(day)
        return
      }
      const result: DatePickerValue = pending ? (pending <= day ? [pending, day] : [day, pending]) : day
      commit(result)
    }
    function paintChrome() {
      const year = month.getUTCFullYear()
      const index = month.getUTCMonth()
      const start = yearStart(year)
      days.dataset.level = level
      days.classList.toggle('is-months', level === 'month')
      days.classList.toggle('is-years', level === 'year')
      if (level === 'day') {
        heading.textContent = tr('component.datePicker.monthTitle', { year, month: index + 1 })
        heading.setAttribute('aria-label', tr('component.datePicker.monthTitleLabel', { year, month: index + 1 }))
        previous.setAttribute('aria-label', tr('component.datePicker.prevMonth'))
        next.setAttribute('aria-label', tr('component.datePicker.nextMonth'))
      } else if (level === 'month') {
        heading.textContent = tr('component.datePicker.yearTitle', { year })
        heading.setAttribute('aria-label', tr('component.datePicker.yearTitleLabel', { year }))
        previous.setAttribute('aria-label', tr('component.datePicker.prevYear'))
        next.setAttribute('aria-label', tr('component.datePicker.nextYear'))
      } else {
        heading.textContent = `${start} – ${start + YEAR_SPAN - 1}`
        heading.setAttribute('aria-label', tr('component.datePicker.decadeTitle', { start, end: start + YEAR_SPAN - 1 }))
        previous.setAttribute('aria-label', tr('component.datePicker.prevDecade'))
        next.setAttribute('aria-label', tr('component.datePicker.nextDecade'))
      }
      heading.disabled = level === 'year'
    }
    function renderDays(focus?: string) {
      const year = month.getUTCFullYear()
      const index = month.getUTCMonth()
      const first = new Date(Date.UTC(year, index, 1))
      const last = new Date(Date.UTC(year, index + 1, 0))
      const tabDate = focus ?? iso(first)
      const start = pending ?? (Array.isArray(value) ? value[0] : typeof value === 'string' ? value : undefined)
      const end = pending ? undefined : Array.isArray(value) ? value[1] : typeof value === 'string' ? value : undefined
      days.replaceChildren(...[tr('component.datePicker.weekday0'), tr('component.datePicker.weekday1'), tr('component.datePicker.weekday2'), tr('component.datePicker.weekday3'), tr('component.datePicker.weekday4'), tr('component.datePicker.weekday5'), tr('component.datePicker.weekday6')].map((text) => h('span', { text })))
      for (let i = 0; i < first.getUTCDay(); i++) days.append(h('span', { 'aria-hidden': 'true' }))
      for (let day = 1; day <= last.getUTCDate(); day++) {
        const date = new Date(Date.UTC(year, index, day))
        const key = iso(date)
        const isStart = key === start
        const isEnd = Boolean(end) && key === end
        const inRange = Boolean(start && end && start < key && key < end)
        const selected = isStart || isEnd
        const unavailable = blocked(key, props.min, props.max)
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
          disabled: unavailable,
          'aria-pressed': String(selected),
          onClick: () => choose(key)
        }))
      }
      if (focus) (days.querySelector<HTMLElement>(`[data-date="${focus}"]`) ?? days.querySelector('button:not([disabled])'))?.focus()
    }
    function renderMonths() {
      const year = month.getUTCFullYear()
      const current = month.getUTCMonth()
      const selectedMonth = typeof value === 'string' ? value : value?.[0]
      days.replaceChildren(...Array.from({ length: 12 }, (_, index) => monthLabel(index)).map((label, index) => {
        const unavailable = monthBlocked(year, index, props.min, props.max)
        const key = `${year}-${String(index + 1).padStart(2, '0')}`
        const selected = selectedMonth?.startsWith(key)
        return h('button', {
          type: 'button',
          text: label,
          dataset: { month: String(index) },
          'aria-label': tr('component.datePicker.yearMonth', { year, month: index + 1 }),
          'aria-pressed': String(Boolean(selected)),
          class: [index === current ? 'is-current' : '', selected ? 'is-selected' : ''].filter(Boolean).join(' ') || undefined,
          disabled: unavailable,
          tabIndex: index === current ? 0 : -1,
          onClick: () => {
            if (unavailable) return
            month = new Date(Date.UTC(year, index, 1))
            level = 'day'
            render()
          }
        })
      }))
      days.querySelector<HTMLElement>('button.is-current:not([disabled]), button:not([disabled])')?.focus()
    }
    function renderYears() {
      const start = yearStart(month.getUTCFullYear())
      const selectedYear = typeof value === 'string' ? value : value?.[0]
      days.replaceChildren(...Array.from({ length: YEAR_SPAN }, (_, offset) => {
        const year = start + offset
        const unavailable = yearBlocked(year, props.min, props.max)
        const selected = selectedYear?.startsWith(`${year}-`)
        const current = year === month.getUTCFullYear()
        return h('button', {
          type: 'button',
          text: String(year),
          dataset: { year: String(year) },
          'aria-label': tr('component.datePicker.yearTitle', { year }),
          'aria-pressed': String(Boolean(selected)),
          class: [current ? 'is-current' : '', selected ? 'is-selected' : ''].filter(Boolean).join(' ') || undefined,
          disabled: unavailable,
          tabIndex: current ? 0 : -1,
          onClick: () => {
            if (unavailable) return
            month = new Date(Date.UTC(year, month.getUTCMonth(), 1))
            level = 'month'
            render()
          }
        })
      }))
      days.querySelector<HTMLElement>('button.is-current:not([disabled]), button:not([disabled])')?.focus()
    }
    function render(focus?: string) {
      paintChrome()
      if (level === 'month') renderMonths()
      else if (level === 'year') renderYears()
      else renderDays(focus)
    }
    const shift = (delta: number) => {
      if (level === 'day') month.setUTCMonth(month.getUTCMonth() + delta, 1)
      else if (level === 'month') month.setUTCFullYear(month.getUTCFullYear() + delta, month.getUTCMonth(), 1)
      else month.setUTCFullYear(month.getUTCFullYear() + delta * YEAR_SPAN, month.getUTCMonth(), 1)
      render()
    }
    previous.onclick = () => shift(-1)
    next.onclick = () => shift(1)
    heading.onclick = () => {
      if (level === 'day') level = 'month'
      else if (level === 'month') level = 'year'
      else return
      render()
    }
    trigger.onclick = (event) => {
      if ((event.target as HTMLElement | null)?.closest('.rdt-date-clear')) return
      if (props.disabled) return
      if (popup.isOpen()) { popup.close(); return }
      const initial = typeof value === 'string' ? value : value?.[0]
      month = initial ? new Date(`${initial}T00:00:00Z`) : today()
      level = 'day'
      pending = undefined
      render()
      if (!popup.open()) return
      trigger.setAttribute('aria-expanded', 'true')
      trigger.setAttribute('aria-controls', id)
      render(initial ?? iso(month))
    }
    clear.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (!props.clearable || locked() || !value) return
      pending = undefined
      commit(null, popup.isOpen())
    })
    days.onkeydown = (event) => {
      if (level !== 'day') return
      const key = (event.target as HTMLElement).dataset.date
      const delta = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[event.key]
      if (!key || !delta) return
      event.preventDefault()
      const date = new Date(`${key}T00:00:00Z`)
      date.setUTCDate(date.getUTCDate() + delta)
      // 越过 min / max 时目标按钮是 disabled，focus() 会静默失败；此时保持当前焦点不动。
      if (blocked(iso(date), props.min, props.max)) return
      month = date
      level = 'day'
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
      else if (popup.isOpen()) {
        const active = (calendar.getRootNode() as ShadowRoot).activeElement as HTMLElement | null
        render(active?.getAttribute('data-date') ?? undefined)
      }
    }
    update(props)
    return { el: trigger, update, dispose() {
      popup.dispose()
      trigger.onclick = previous.onclick = next.onclick = heading.onclick = days.onkeydown = null
      days.replaceChildren()
    } }
  }
})
