import { defineComponent } from './component'
import { bindFieldControl, empty, h, type EmptyOptions, type FieldOptions } from './dom'

export type LayoutNode = Node | string
export type LayoutContent = LayoutNode | readonly LayoutNode[]
type NoEvents = Record<never, never>

function isArrayContent(value: LayoutContent): value is readonly LayoutNode[] {
  return Array.isArray(value)
}

function nodesOf(value?: LayoutContent): LayoutNode[] {
  if (value == null || value === '') return []
  return isArrayContent(value) ? [...value] : [value]
}

function sameContent(a?: LayoutContent, b?: LayoutContent): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.every((item, index) => item === b[index])
  return false
}

function slot(el: HTMLElement) {
  let current: LayoutContent | undefined
  return (value?: LayoutContent) => {
    if (sameContent(value, current)) return
    current = value
    el.replaceChildren(...nodesOf(value))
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

let fieldSeq = 0

export const Field = defineComponent<FieldProps, NoEvents>({
  name: 'Field',
  create(props) {
    const id = `rdt-field-${++fieldSeq}`
    const hintId = `${id}-hint`
    const errorId = `${id}-error`
    const text = h('div', { class: 'rdt-field__text' })
    const label = h('label', { class: 'rdt-field__label' })
    const body = h('span', { class: 'rdt-layout-field__control' })
    const hint = h('p', { class: 'rdt-field__hint', id: hintId })
    const error = h('div', { class: 'rdt-field__error', id: errorId })
    const el = h('div', { class: 'rdt-field' }, [text, body, hint, error])
    text.append(label)
    const setControl = slot(body)
    let current = props
    const bind = () => {
      const describedBy = current.error ? errorId : current.hint ? hintId : undefined
      const controlId = bindFieldControl(current.control, { id, invalid: Boolean(current.error), describedBy }) ?? id
      label.htmlFor = controlId
    }
    const update = (next: FieldProps) => {
      current = next
      const horizontal = next.layout === 'horizontal'
      el.classList.toggle('rdt-field--row', horizontal)
      el.classList.toggle('is-error', Boolean(next.error))
      label.textContent = next.label
      hint.textContent = next.hint ?? ''
      hint.hidden = !next.hint
      error.textContent = next.error ?? ''
      error.hidden = !next.error
      if (horizontal && hint.parentElement !== text) text.append(hint)
      else if (!horizontal && hint.parentElement !== el) el.insertBefore(hint, error)
      setControl(next.control)
      bind()
    }
    const observer = new MutationObserver(bind)
    observer.observe(body, { childList: true, subtree: true })
    update(props)
    return { el, update, dispose: () => observer.disconnect() }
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
        if (props.text !== next.text || props.icon !== next.icon || props.action !== next.action || props.compact !== next.compact) {
          const painted = empty(next.text, next)
          el.className = painted.className
          el.replaceChildren(...painted.childNodes)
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
