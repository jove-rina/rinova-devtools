import { createElement, Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, Select, Switch, Table, Tabs, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Splitter, StatusBar, Toolbar,
  type ComponentDef, type ComponentHandle, type SplitterProps, type TabsProps
} from '@rinova/devtools'

function wrap<P, E, Extra = object>(def: ComponentDef<P, E>,
  slots?: (props: P & Extra, target: (key: string, children: ReactNode) => HTMLElement | undefined) => P) {
  function Control(props: P & Extra) {
    const host = useRef<HTMLSpanElement>(null)
    const handle = useRef<ComponentHandle<P, E> | null>(null)
    const [targets, setTargets] = useState<ReadonlyMap<string, HTMLElement>>(() => new Map())

    useEffect(() => {
      if (!host.current) return
      const component = mount(def, props, host.current)
      handle.current = component
      return () => {
        handle.current = null
        component.dispose()
      }
    }, [])

    const children = new Map<string, ReactNode>()
    const next = slots?.(props, (key, node) => {
      if (node === undefined) return undefined
      children.set(key, node)
      return targets.get(key)
    }) ?? props

    useEffect(() => {
      if (children.size !== targets.size || [...children.keys()].some((key) => !targets.has(key))) {
        const doc = host.current?.ownerDocument
        if (!doc) return
        const updated = new Map<string, HTMLElement>()
        for (const key of children.keys()) {
          const target = targets.get(key) ?? doc.createElement('span')
          target.style.display = 'contents'
          updated.set(key, target)
        }
        if (slots) handle.current?.setProps(slots(props, (key) => updated.get(key)))
        setTargets(updated)
        return
      }
      handle.current?.setProps(next)
    })

    return createElement(Fragment, null, createElement('span', { ref: host, style: { display: 'contents' } }),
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
export const RdtSwitch = wrap(Switch)
export const RdtCheckbox = wrap(Checkbox)
export const RdtRadio = wrap(Radio)
export const RdtRadioGroup = wrap(RadioGroup)
export const RdtCheckboxGroup = wrap(CheckboxGroup)
export const RdtSelect = wrap(Select)
export const RdtMultiSelect = wrap(MultiSelect)
export const RdtTooltip = wrap(Tooltip)
export const RdtPopover = withChildren(Popover, 'content')
export const RdtContextMenu = wrap(ContextMenu)
export const RdtTable = wrap(Table)
export const RdtJsonView = wrap(JsonView)
export const RdtKeyValue = wrap(KeyValue)
export const RdtTabs = wrap<TabsProps, { change: string }, { panels?: Readonly<Record<string, ReactNode>> }>(Tabs, ({ panels, ...props }, target) => ({
  ...props, items: props.items.map((item) => ({ ...item, content: target(item.key, panels?.[item.key]) ?? item.content }))
}))
export const RdtToolbar = withChildren(Toolbar, 'content')
export const RdtSection = withChildren(Section, 'content')
export const RdtField = withChildren(Field, 'control')
export const RdtScrollArea = withChildren(ScrollArea, 'content')
export const RdtSplitter = wrap<SplitterProps, { resize: number }, { children?: ReactNode; secondPane?: ReactNode }>(
  Splitter, ({ children, secondPane, ...props }, target) => ({
  ...props, first: target('first', children) ?? props.first, second: target('second', secondPane) ?? props.second
}))
export const RdtStatusBar = withChildren(StatusBar, 'status')
export const RdtEmpty = withChildren(Empty, 'action')
export const RdtDialog = withChildren(Dialog, 'content')
export const RdtDatePicker = wrap(DatePicker)
export const RdtCodeEditor = wrap(CodeEditor)
