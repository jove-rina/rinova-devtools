import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, Teleport, type Slot, type Slots } from 'vue'
import {
  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, Select, Switch, Table, Tabs, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Splitter, StatusBar, Toolbar,
  type ComponentDef, type ComponentHandle, type TabsProps
} from '@rinova/devtools'

function wrap<P extends object, E>(def: ComponentDef<P, E>, keys: Array<keyof P & string>,
  project?: (props: P, target: (name: string) => HTMLElement | undefined) => P) {
  return defineComponent((props: P, { slots }: { slots: Slots }) => {
    const host = ref<HTMLSpanElement>()
    const targets = shallowRef(new Map<string, HTMLElement>())
    let handle: ComponentHandle<P, E> | undefined
    let children = new Map<string, Slot>()
    let next: P

    function sync() {
      if (!handle || !host.value) return
      const existing = targets.value
      if (children.size !== existing.size || [...children.keys()].some((key) => !existing.has(key))) {
        const updated = new Map<string, HTMLElement>()
        for (const key of children.keys()) {
          const target = existing.get(key) ?? host.value.ownerDocument.createElement('span')
          target.style.display = 'contents'
          updated.set(key, target)
        }
        if (project) handle.setProps(project({ ...props }, (key) => updated.get(key)))
        targets.value = updated
      } else handle.setProps(next)
    }

    onMounted(() => {
      if (!host.value) return
      handle = mount(def, next, host.value)
      sync()
    })
    onUpdated(sync)
    onBeforeUnmount(() => handle?.dispose())

    return () => {
      children = new Map()
      next = project?.({ ...props }, (key) => {
        if (!slots[key]) return undefined
        children.set(key, slots[key])
        return targets.value.get(key)
      }) ?? { ...props }
      return h('span', { ref: host, style: { display: 'contents' } },
        [...children].flatMap(([key, slot]) => {
          const target = targets.value.get(key)
          return target ? [h(Teleport, { to: target, key }, slot())] : []
        }))
    }
  }, { name: `Rdt${def.name}`, props: keys })
}

export const RdtButton = wrap(Button, ['label', 'icon', 'tone', 'size', 'disabled', 'loading', 'title', 'ariaLabel', 'onClick'])
export const RdtInput = wrap(Input, ['value', 'defaultValue', 'type', 'placeholder', 'disabled', 'readonly', 'ariaLabel', 'onInput', 'onChange', 'onEnter'])
export const RdtSwitch = wrap(Switch, ['ariaLabel', 'value', 'defaultValue', 'disabled', 'onChange'])
const choiceKeys = ['label', 'checked', 'defaultChecked', 'disabled', 'name', 'value', 'onChange'] as const
export const RdtCheckbox = wrap(Checkbox, [...choiceKeys, 'indeterminate'])
export const RdtRadio = wrap(Radio, [...choiceKeys])
const groupKeys = ['label', 'options', 'name', 'disabled', 'orientation', 'value', 'defaultValue', 'onChange'] as const
export const RdtRadioGroup = wrap(RadioGroup, [...groupKeys])
export const RdtCheckboxGroup = wrap(CheckboxGroup, [...groupKeys])
const selectKeys = [
  'ariaLabel', 'options', 'value', 'defaultValue', 'placeholder', 'disabled', 'searchable', 'searchPlaceholder',
  'clearable', 'onChange', 'onOpen', 'onClose'
] as const
export const RdtSelect = wrap(Select, [...selectKeys, 'onClear'])
export const RdtMultiSelect = wrap(MultiSelect, [...selectKeys])
const overlayKeys = ['label', 'placement', 'onOpen', 'onClose'] as const
export const RdtTooltip = wrap(Tooltip, [...overlayKeys, 'text', 'delay', 'maxWidth'])
export const RdtPopover = wrap(Popover, [...overlayKeys, 'content', 'ariaLabel', 'closeOnOutside'],
  (props, target) => ({ ...props, content: target('default') ?? props.content }))
export const RdtContextMenu = wrap(ContextMenu, [...overlayKeys, 'items', 'onSelect'])
export const RdtTable = wrap(Table, [
  'ariaLabel', 'columns', 'rows', 'rowKey', 'sort', 'defaultSort', 'selectable', 'dense', 'maxHeight', 'empty',
  'onSortChange', 'onSelectionChange'
])
export const RdtJsonView = wrap(JsonView, ['value', 'depth', 'collapsed', 'onCopy'])
export const RdtKeyValue = wrap(KeyValue, ['items', 'columns', 'empty', 'onCopy'])
export const RdtTabs = wrap(Tabs, ['items', 'ariaLabel', 'activeKey', 'defaultActiveKey', 'placement', 'onChange'],
  (props: TabsProps, target) => ({ ...props, items: props.items.map((item) => ({
    ...item, content: target(`panel-${item.key}`) ?? item.content
  })) }))
export const RdtToolbar = wrap(Toolbar, ['title', 'content', 'actions'],
  (props, target) => ({ ...props, content: target('default') ?? props.content, actions: target('actions') ?? props.actions }))
export const RdtSection = wrap(Section, ['title', 'content', 'collapsible', 'defaultOpen'],
  (props, target) => ({ ...props, content: target('default') ?? props.content }))
export const RdtField = wrap(Field, ['label', 'control', 'hint', 'error'],
  (props, target) => ({ ...props, control: target('default') ?? props.control }))
export const RdtScrollArea = wrap(ScrollArea, ['content', 'ariaLabel', 'maxHeight'],
  (props, target) => ({ ...props, content: target('default') ?? props.content }))
export const RdtSplitter = wrap(Splitter, ['first', 'second', 'direction', 'height', 'size', 'defaultSize', 'minSize', 'maxSize', 'ariaLabel', 'onResize'],
  (props, target) => ({ ...props, first: target('default') ?? props.first, second: target('second') ?? props.second }))
export const RdtStatusBar = wrap(StatusBar, ['status', 'detail'],
  (props, target) => ({ ...props, status: target('default') ?? props.status, detail: target('detail') ?? props.detail }))
export const RdtEmpty = wrap(Empty, ['text', 'icon', 'action'],
  (props, target) => ({ ...props, action: target('default') ?? props.action }))
export const RdtDialog = wrap(Dialog, ['label', 'title', 'content', 'confirmLabel', 'cancelLabel', 'closeOnBackdrop', 'onClose'],
  (props, target) => ({ ...props, content: target('default') ?? props.content }))
export const RdtDatePicker = wrap(DatePicker, ['ariaLabel', 'range', 'value', 'defaultValue', 'disabled', 'onChange'])
export const RdtCodeEditor = wrap(CodeEditor, ['code', 'language', 'ariaLabel', 'lineNumbers', 'onCopy'])
