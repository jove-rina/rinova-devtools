import { defineComponent } from './component'
import { bindFieldControl, empty, h, type EmptyOptions, type FieldOptions } from './dom'
import { tr } from '../i18n/active'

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
    const divider = h('span', { class: 'rdt-layout-bar__divider', 'aria-hidden': 'true' })
    const body = h('div', { class: 'rdt-layout-bar__group' })
    const actions = h('div', { class: 'rdt-layout-bar__group' })
    const el = h('header', { class: 'rdt-layout-bar' }, [h('div', { class: 'rdt-layout-bar__group' }, [title, divider, body]), actions])
    const setBody = slot(body)
    const setActions = slot(actions)
    const update = (next: ToolbarProps) => {
      title.textContent = next.title ?? ''
      title.hidden = !next.title
      divider.hidden = !next.title || nodesOf(next.content).length === 0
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
  /** 标题栏右侧扩展操作槽 */
  actions?: LayoutContent
}

export const Section = defineComponent<SectionProps, NoEvents>({
  name: 'Section',
  create(props) {
    const headingText = h('span', { class: 'rdt-layout-section__text' })
    const summaryText = h('span', { class: 'rdt-layout-section__text' })
    const chevron = h('span', { class: 'rdt-layout-section__chevron', 'aria-hidden': 'true' })
    const actions = h('div', { class: 'rdt-layout-section__actions' })
    // 操作槽内的点击不触发折叠
    actions.addEventListener('click', (event) => {
      if (actions.parentElement?.tagName === 'SUMMARY') event.preventDefault()
    })
    const heading = h('h3', { class: 'rdt-layout-section__title' }, headingText)
    const summary = h('summary', { class: 'rdt-layout-section__title' }, [chevron, summaryText])
    const body = h('div', { class: 'rdt-layout-section__body' })
    const details = h('details', { open: props.defaultOpen !== false }, summary)
    const el = h('section', { class: 'rdt-layout-section' }, [heading, details])
    const setBody = slot(body)
    const setActions = slot(actions)
    const update = (next: SectionProps) => {
      headingText.textContent = summaryText.textContent = next.title
      heading.hidden = Boolean(next.collapsible)
      details.hidden = !next.collapsible
      const titleHost = next.collapsible ? summary : heading
      if (actions.parentElement !== titleHost) titleHost.append(actions)
      setActions(next.actions)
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
      el.setAttribute('aria-label', next.ariaLabel ?? tr('component.layout.scrollContent'))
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

export type GridGapToken = 'none' | 'xs' | 'sm' | 'md' | 'lg'
export type GridGap = GridGapToken | number | string
export type GridAlign = 'start' | 'center' | 'end' | 'stretch'

const GRID_GAP_MAP: Record<GridGapToken, string> = {
  none: '0px',
  xs: 'var(--rdt-space-2)',
  sm: 'var(--rdt-space-3)',
  md: 'var(--rdt-space-4)',
  lg: 'var(--rdt-space-6)'
}

function resolveGridGap(value?: GridGap): string {
  if (value === undefined) return ''
  if (typeof value === 'number') return `${Math.max(0, value)}px`
  return GRID_GAP_MAP[value as GridGapToken] ?? value
}

function resolveGridTrack(value?: number | string): string {
  if (value === undefined) return ''
  if (typeof value === 'number') return `repeat(${Math.max(1, Math.floor(value))}, minmax(0, 1fr))`
  return value.trim()
}

function resolveSpan(start?: number, span?: number | 'full'): string {
  if (span === 'full') return '1 / -1'
  const s = start !== undefined ? Math.max(1, Math.floor(start)) : undefined
  const n = span !== undefined ? Math.max(1, Math.floor(span)) : undefined
  if (s !== undefined && n !== undefined) return `${s} / span ${n}`
  if (s !== undefined) return String(s)
  if (n !== undefined) return `span ${n}`
  return ''
}

export interface GridProps {
  /** 列数或 CSS grid-template-columns 轨道字符串；未传 minColumnWidth 时默认 1 列 */
  columns?: number | string
  /** 响应式最小列宽（px 数值或 CSS 长度），优先于 columns，随容器宽度自动增减列数 */
  minColumnWidth?: number | string
  /** 行数或 CSS grid-template-rows 轨道字符串 */
  rows?: number | string
  /** 行列统一间距，默认 'md'（--rdt-space-4） */
  gap?: GridGap
  rowGap?: GridGap
  columnGap?: GridGap
  align?: GridAlign
  justify?: GridAlign
  /** 开启 grid-auto-flow: dense，配合跨列/跨行子项自动补空 */
  dense?: boolean
  content?: LayoutContent
}

export const Grid = defineComponent<GridProps, NoEvents>({
  name: 'Grid',
  create(props) {
    const el = h('div', { class: 'rdt-grid' })
    const setBody = slot(el)
    const update = (next: GridProps) => {
      el.classList.toggle('rdt-grid--dense', Boolean(next.dense))
      if (next.minColumnWidth !== undefined) {
        const min = typeof next.minColumnWidth === 'number'
          ? `${Math.max(1, next.minColumnWidth)}px`
          : next.minColumnWidth.trim()
        el.style.gridTemplateColumns = min ? `repeat(auto-fit, minmax(min(100%, ${min}), 1fr))` : ''
      } else {
        el.style.gridTemplateColumns = resolveGridTrack(next.columns ?? 1)
      }
      el.style.gridTemplateRows = resolveGridTrack(next.rows)
      el.style.gap = resolveGridGap(next.gap ?? 'md')
      if (next.rowGap !== undefined) el.style.rowGap = resolveGridGap(next.rowGap)
      if (next.columnGap !== undefined) el.style.columnGap = resolveGridGap(next.columnGap)
      el.style.alignItems = next.align ?? ''
      el.style.justifyItems = next.justify ?? ''
      setBody(next.content)
    }
    update(props)
    return { el, update }
  }
})

export interface GridItemProps {
  /** 跨列数，或 'full' 占满整行 */
  colSpan?: number | 'full'
  /** 跨行数 */
  rowSpan?: number
  colStart?: number
  rowStart?: number
  align?: GridAlign
  justify?: GridAlign
  content?: LayoutContent
}

export const GridItem = defineComponent<GridItemProps, NoEvents>({
  name: 'GridItem',
  create(props) {
    const el = h('div', { class: 'rdt-grid__item' })
    const setBody = slot(el)
    const update = (next: GridItemProps) => {
      el.style.gridColumn = resolveSpan(next.colStart, next.colSpan)
      el.style.gridRow = resolveSpan(next.rowStart, next.rowSpan)
      el.style.alignSelf = next.align ?? ''
      el.style.justifySelf = next.justify ?? ''
      setBody(next.content)
    }
    update(props)
    return { el, update }
  }
})

export const toolbar = (props: ToolbarProps) => Toolbar.create(props, () => {}).el
export const statusBar = (props: StatusBarProps) => StatusBar.create(props, () => {}).el
export const section = (props: SectionProps) => Section.create(props, () => {}).el
export const scrollArea = (props: ScrollAreaProps) => ScrollArea.create(props, () => {}).el
export const grid = (props: GridProps = {}) => Grid.create(props, () => {}).el
export const gridItem = (props: GridItemProps = {}) => GridItem.create(props, () => {}).el

export { slot as createLayoutSlot }
