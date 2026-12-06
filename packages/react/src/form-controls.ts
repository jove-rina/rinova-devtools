import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, SegmentedTabs, Select, Switch, Table, Tabs, Tag, Textarea, Toggle, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, Grid, GridItem, Mascot, MultiSelect, RadioGroup, ScrollArea, Section, Segmented, SideNav, Splitter, StatusBar, TitleBar, Toolbar, WindowControls,
  type ComponentDef, type ComponentHandle, type ContextMenuProps, type DialogProps, type DialogResult,
  type PopupCloseReason, type PopoverProps, type SegmentedTabsProps, type SplitterProps, type StatusBarProps, type TableColumn,
  type TableProps, type TableRowKey, type TableSort, type SectionProps, type TabsProps, type ToolbarProps, type TooltipProps
} from '@rinova/devtools'

type Appearance = { className?: string; class?: string; style?: CSSProperties }

function classNames(value: unknown): string[] {
  if (!value) return []
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean)
  return []
}

function applyAppearance(el: HTMLElement | undefined, className: unknown, style: unknown) {
  if (!el) return
  const prev = el.dataset.rdtClass?.split(/\s+/).filter(Boolean) ?? []
  for (const name of prev) el.classList.remove(name)
  const next = classNames(className)
  for (const name of next) el.classList.add(name)
  el.dataset.rdtClass = next.join(' ')
  const prevStyle = el.dataset.rdtStyle?.split(',').filter(Boolean) ?? []
  for (const key of prevStyle) {
    if (key) el.style.removeProperty(key.startsWith('--') ? key : key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`))
  }
  const keys: string[] = []
  if (style && typeof style === 'object' && !Array.isArray(style)) {
    Object.assign(el.style, style)
    keys.push(...Object.keys(style as object))
  }
  el.dataset.rdtStyle = keys.join(',')
}

function tableRowKey(props: Pick<TableProps, 'rowKey'>, row: object, index: number): TableRowKey {
  const key = typeof props.rowKey === 'function' ? props.rowKey(row) : (row as Record<string, unknown>)[props.rowKey ?? 'id']
  return typeof key === 'number' || typeof key === 'string' ? key : index
}

type ControlProps<P, Extra> = keyof Extra extends never
  ? P & Appearance
  : Omit<P, keyof Extra> & Extra & Appearance

function wrap<P, E, Extra = {}>(def: ComponentDef<P, E>,
  slots?: (props: P & Extra, target: (key: string, children: ReactNode) => HTMLElement | undefined) => P) {
  function Control(props: ControlProps<P, Extra>) {
    const host = useRef<HTMLSpanElement>(null)
    const handle = useRef<ComponentHandle<P, E> | null>(null)
    const [targets, setTargets] = useState<ReadonlyMap<string, HTMLElement>>(() => new Map())
    const { className, class: classAttr, style, ...rest } = props as P & Extra & Appearance

    useEffect(() => {
      if (!host.current) return
      const component = mount(def, next, host.current)
      handle.current = component
      return () => {
        handle.current = null
        component.dispose()
      }
    }, [])

    const children = new Map<string, ReactNode>()
    const next = slots?.(rest as P & Extra, (key, node) => {
      if (node === undefined || node === null || node === false) return undefined
      children.set(key, node)
      return targets.get(key)
    }) ?? rest as P

    useEffect(() => {
      if (children.size !== targets.size || [...children.keys()].some((key) => !targets.has(key))) {
        const doc = host.current?.ownerDocument
        if (!doc) return
        const updated = new Map<string, HTMLElement>()
        for (const key of children.keys()) {
          const target = targets.get(key) ?? doc.createElement('span')
          target.className = 'rdt-layout-contents'
          target.style.display = 'contents'
          updated.set(key, target)
        }
        if (slots) handle.current?.setProps(slots(rest as P & Extra, (key) => updated.get(key)))
        setTargets(updated)
      } else {
        handle.current?.setProps(next)
      }
      applyAppearance(handle.current?.el, className ?? classAttr, style)
    })

    return createElement(Fragment, null, createElement('span', { ref: host, className: 'rdt-layout-contents', style: { display: 'contents' } }),
      ...[...children].flatMap(([key, node]) => {
        const target = targets.get(key)
        return target ? [createPortal(node, target, key)] : []
      }))
  }
  Control.displayName = `Rdt${def.name}`
  return Control
}

function withChildren<P extends object, E, K extends keyof P>(def: ComponentDef<P, E>, key: K) {
  return wrap<P, E, { children?: ReactNode }>(def, (props, target) =>
    ({ ...props, [key]: target(String(key), props.children) ?? props[key] }))
}

export const RdtButton = wrap(Button)
export const RdtInput = wrap(Input)
export const RdtTextarea = wrap(Textarea)
export const RdtTag = wrap(Tag)
export const RdtSegmented = wrap(Segmented)
export const RdtSwitch = wrap(Switch)
export const RdtToggle = wrap(Toggle)
export const RdtCheckbox = wrap(Checkbox)
export const RdtRadio = wrap(Radio)
export const RdtRadioGroup = wrap(RadioGroup)
export const RdtCheckboxGroup = wrap(CheckboxGroup)
export const RdtSelect = wrap(Select)
export const RdtMultiSelect = wrap(MultiSelect)
type OverlayEvents = { open: undefined; close: PopupCloseReason }

export const RdtTooltip = wrap<TooltipProps, OverlayEvents, { children?: ReactNode; trigger?: ReactNode }>(
  Tooltip,
  ({ children, trigger, ...props }, target) => ({ ...props, trigger: target('trigger', trigger ?? children) ?? (trigger as never) })
)
export const RdtPopover = wrap<PopoverProps, OverlayEvents, { children?: ReactNode; trigger?: ReactNode; content?: ReactNode }>(
  Popover,
  ({ children, trigger, content, ...props }, target) => ({
    ...props,
    trigger: target('trigger', trigger) ?? (trigger as never),
    content: target('content', children ?? content) ?? (content as never)
  })
)
export const RdtContextMenu = wrap<ContextMenuProps, OverlayEvents & { select: string }, { children?: ReactNode; trigger?: ReactNode }>(
  ContextMenu,
  ({ children, trigger, ...props }, target) => ({ ...props, trigger: target('trigger', trigger ?? children) ?? (trigger as never) })
)

type RdtTableColumn<Row extends object = object> = Omit<TableColumn<Row>, 'render'> & {
  render?: (value: unknown, row: Row) => ReactNode | Node | string | number
}

function isDomNode(value: unknown): value is Node | string | number {
  return typeof value === 'string' || typeof value === 'number' || (typeof Node !== 'undefined' && value instanceof Node)
}

export const RdtTable = wrap<TableProps, { sort: TableSort | null; selection: TableRowKey[]; rowClick: { key: TableRowKey; row: object }; columnVisibility: string[]; columnWidth: Record<string, number>; filter: string; denseChange: boolean }, { columns: ReadonlyArray<RdtTableColumn> }>(Table, (props, target) => ({
  ...props,
  columns: props.columns.map((column) => {
    const render = column.render as RdtTableColumn['render']
    if (!render) return column
    for (const [index, row] of props.rows.entries()) {
      const result = render((row as Record<string, unknown>)[column.key], row)
      if (!isDomNode(result) && result != null && result !== false) {
        target(`cell:${column.key}:${String(tableRowKey(props, row, index))}`, result as ReactNode)
      }
    }
    return {
      ...column,
      render: (value: unknown, row: object) => {
        const result = render(value, row)
        if (isDomNode(result) || result == null || result === false) return (result ?? '') as Node | string | number
        return target(`cell:${column.key}:${String(tableRowKey(props, row, props.rows.indexOf(row)))}`, result as ReactNode) ?? ''
      }
    }
  })
})) as <Row extends object>(
  props: Omit<TableProps<Row>, 'columns'> & Appearance & { columns: ReadonlyArray<RdtTableColumn<Row>> }
) => ReactElement | null

export const RdtJsonView = wrap(JsonView)
export const RdtKeyValue = wrap(KeyValue)
export const RdtTabs = wrap<TabsProps, { change: string }, { panels?: Readonly<Record<string, ReactNode>> }>(Tabs, ({ panels, ...props }, target) => ({
  ...props, items: props.items.map((item) => ({ ...item, content: target(item.key, panels?.[item.key]) ?? item.content }))
}))
export const RdtSegmentedTabs = wrap<SegmentedTabsProps, { change: string }, { panels?: Readonly<Record<string, ReactNode>> }>(SegmentedTabs, ({ panels, ...props }, target) => ({
  ...props, items: props.items.map((item) => ({ ...item, content: target(item.key, panels?.[item.key]) ?? item.content }))
}))
export const RdtToolbar = wrap<ToolbarProps, Record<never, never>, { children?: ReactNode; actions?: ReactNode }>(
  Toolbar,
  ({ children, actions, ...props }, target) => ({
    ...props,
    content: target('content', children) ?? props.content,
    actions: target('actions', actions) ?? actions
  })
)
export const RdtSection = wrap<SectionProps, Record<never, never>, { children?: ReactNode; actions?: ReactNode }>(
  Section,
  ({ children, actions, ...props }, target) => ({
    ...props,
    content: target('content', children) ?? props.content,
    actions: target('actions', actions) ?? actions
  })
)
export const RdtField = withChildren(Field, 'control')
export const RdtScrollArea = withChildren(ScrollArea, 'content')
export const RdtGrid = withChildren(Grid, 'content')
export const RdtGridItem = withChildren(GridItem, 'content')
export const RdtSplitter = wrap<SplitterProps, { resize: number }, { children?: ReactNode; second?: ReactNode; secondPane?: ReactNode }>(
  Splitter, ({ children, second, secondPane, ...props }, target) => ({
    ...props,
    first: target('first', children) ?? props.first,
    second: target('second', second ?? secondPane)
  })
)
export const RdtStatusBar = wrap<StatusBarProps, Record<never, never>, { children?: ReactNode; detail?: ReactNode }>(
  StatusBar,
  ({ children, detail, ...props }, target) => ({
    ...props,
    status: target('status', children) ?? props.status,
    detail: target('detail', detail) ?? detail
  })
)
export const RdtEmpty = withChildren(Empty, 'action')
export const RdtDialog = wrap<DialogProps, { close: DialogResult }, { children?: ReactNode; trigger?: ReactNode; content?: ReactNode }>(
  Dialog,
  ({ children, trigger, content, ...props }, target) => ({
    ...props,
    trigger: target('trigger', trigger) ?? (trigger as never),
    content: target('content', children ?? content) ?? (content as never)
  })
)
export const RdtDatePicker = wrap(DatePicker)
export const RdtCodeEditor = wrap(CodeEditor)
export const RdtTitleBar = wrap(TitleBar)
export const RdtWindowControls = wrap(WindowControls)
export const RdtSideNav = wrap(SideNav)
export const RdtMascot = wrap(Mascot)
