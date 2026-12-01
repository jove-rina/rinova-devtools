import { defineComponent } from './component'
import { empty, h, type EmptyOptions, type FieldOptions } from './dom'

type LayoutContent = Node | string
type NoEvents = Record<never, never>

function slot(el: HTMLElement) {
  let current: LayoutContent | undefined
  return (value?: LayoutContent) => {
    if (value === current) return
    current = value
    el.replaceChildren(...(value === undefined ? [] : [value]))
  }
}

export interface ToolbarProps {
  title?: string
  content?: LayoutContent
  actions?: LayoutContent
}

export const Toolbar = defineComponent<ToolbarProps, NoEvents>({
  name: 'Toolbar',
  create(props) {
    const title = h('strong')
    const body = h('div', { class: 'rdt-layout-bar__group' })
    const actions = h('div', { class: 'rdt-layout-bar__group' })
    const el = h('header', { class: 'rdt-layout-bar' }, [h('div', { class: 'rdt-layout-bar__group' }, [title, body]), actions])
    const setBody = slot(body)
    const setActions = slot(actions)
    const update = (next: ToolbarProps) => {
      title.textContent = next.title ?? ''
      title.hidden = !next.title
      setBody(next.content)
      setActions(next.actions)
    }
    update(props)
    return { el, update }
  }
})

export interface StatusBarProps {
  status?: LayoutContent
  detail?: LayoutContent
}

export const StatusBar = defineComponent<StatusBarProps, NoEvents>({
  name: 'StatusBar',
  create(props) {
    const status = h('div', { class: 'rdt-layout-bar__group' })
    const detail = h('div', { class: 'rdt-layout-bar__group' })
    const el = h('footer', { class: 'rdt-layout-bar rdt-layout-bar--status' }, [status, detail])
    const setStatus = slot(status)
    const setDetail = slot(detail)
    const update = (next: StatusBarProps) => {
      setStatus(next.status)
      setDetail(next.detail)
    }
    update(props)
    return { el, update }
  }
})

export interface SectionProps {
  title: string
  content?: LayoutContent
  collapsible?: boolean
  defaultOpen?: boolean
}

export const Section = defineComponent<SectionProps, NoEvents>({
  name: 'Section',
  create(props) {
    const heading = h('h3', { class: 'rdt-layout-section__title' })
    const summary = h('summary', { class: 'rdt-layout-section__title' })
    const body = h('div', { class: 'rdt-layout-section__body' })
    const details = h('details', { open: props.defaultOpen !== false }, summary)
    const el = h('section', { class: 'rdt-layout-section' }, [heading, details])
    const setBody = slot(body)
    const update = (next: SectionProps) => {
      heading.textContent = summary.textContent = next.title
      heading.hidden = Boolean(next.collapsible)
      details.hidden = !next.collapsible
      const parent = next.collapsible ? details : el
      if (body.parentElement !== parent) parent.append(body)
      setBody(next.content)
    }
    update(props)
    return { el, update }
  }
})

export interface ScrollAreaProps {
  content?: LayoutContent
  ariaLabel?: string
  maxHeight?: number
}

export const ScrollArea = defineComponent<ScrollAreaProps, NoEvents>({
  name: 'ScrollArea',
  create(props) {
    const el = h('div', { class: 'rdt-scroll rdt-layout-scroll', tabIndex: 0, role: 'region' })
    const setBody = slot(el)
    const update = (next: ScrollAreaProps) => {
      el.setAttribute('aria-label', next.ariaLabel ?? '滚动内容')
      el.style.maxHeight = next.maxHeight === undefined ? '' : `${Math.max(0, next.maxHeight)}px`
      setBody(next.content)
    }
    update(props)
    return { el, update }
  }
})

export interface FieldProps extends FieldOptions {
  label: string
  control?: Node
}

export const Field = defineComponent<FieldProps, NoEvents>({
  name: 'Field',
  create(props) {
    const label = h('span', { class: 'rdt-field__label' })
    const body = h('span', { class: 'rdt-layout-field__control' })
    const hint = h('span', { class: 'rdt-field__hint' })
    const error = h('span', { class: 'rdt-field__error' })
    const el = h('label', { class: 'rdt-field' }, [label, body, hint, error])
    const setControl = slot(body)
    const update = (next: FieldProps) => {
      label.textContent = next.label
      hint.textContent = next.hint ?? ''
      hint.hidden = !next.hint
      error.textContent = next.error ?? ''
      error.hidden = !next.error
      setControl(next.control)
    }
    update(props)
    return { el, update }
  }
})

export interface EmptyProps extends EmptyOptions {
  text: string
}

export const Empty = defineComponent<EmptyProps, NoEvents>({
  name: 'Empty',
  create(props) {
    const el = empty(props.text, props)
    return {
      el,
      update(next) {
        if (props.text !== next.text || props.icon !== next.icon || props.action !== next.action) {
          el.replaceChildren(...empty(next.text, next).childNodes)
        }
        props = next
      }
    }
  }
})

export const toolbar = (props: ToolbarProps) => Toolbar.create(props, () => {}).el
export const statusBar = (props: StatusBarProps) => StatusBar.create(props, () => {}).el
export const section = (props: SectionProps) => Section.create(props, () => {}).el
export const scrollArea = (props: ScrollAreaProps) => ScrollArea.create(props, () => {}).el

export { slot as createLayoutSlot }
