import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, Teleport, type ComponentObjectPropsOptions, type Slot, type Slots } from 'vue'
import {
  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, Select, Switch, Table, Tabs, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, MultiSelect, RadioGroup, ScrollArea, Section, Splitter, StatusBar, Toolbar,
  type ComponentDef, type ComponentHandle, type TabsProps
} from '@rinova/devtools'

/** 仅允许值为 boolean（含可选 `boolean | undefined`）的字段；string / number / 联合类型会被排除。 */
type BooleanPropKey<P> = {
  [K in keyof P]-?: [Exclude<P[K], undefined>] extends [boolean] ? K & string : never
}[keyof P]

/** 可选布尔 props 必须 default: undefined，避免 Vue Boolean 默认 false 把「未传入」变成 false。 */
function declareProps<P extends object>(
  keys: Array<keyof P & string>,
  booleans: ReadonlyArray<BooleanPropKey<P>> = []
): ComponentObjectPropsOptions<P> {
  const names = new Set<string>(booleans)
  return Object.fromEntries(keys.map((key) => [
    key,
    names.has(key) ? { type: Boolean, default: undefined } : {}
  ])) as ComponentObjectPropsOptions<P>
}

function wrap<P extends object, E>(def: ComponentDef<P, E>, keys: Array<keyof P & string>,
  options?: {
    booleans?: ReadonlyArray<BooleanPropKey<P>>
    project?: (props: P, target: (name: string) => HTMLElement | undefined) => P
  }) {
  const project = options?.project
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
  }, { name: `Rdt${def.name}`, props: declareProps<P>(keys, options?.booleans) })
}

export const RdtButton = wrap(Button, ['label', 'icon', 'tone', 'size', 'disabled', 'loading', 'title', 'ariaLabel', 'onClick'], { booleans: ['disabled', 'loading'] })
export const RdtInput = wrap(Input, ['value', 'defaultValue', 'type', 'placeholder', 'disabled', 'readonly', 'ariaLabel', 'onInput', 'onChange', 'onEnter'], { booleans: ['disabled', 'readonly'] })
export const RdtSwitch = wrap(Switch, ['ariaLabel', 'value', 'defaultValue', 'disabled', 'onChange'], { booleans: ['value', 'defaultValue', 'disabled'] })
const choiceKeys = ['label', 'checked', 'defaultChecked', 'disabled', 'name', 'value', 'onChange'] as const
export const RdtCheckbox = wrap(Checkbox, [...choiceKeys, 'indeterminate'], { booleans: ['checked', 'defaultChecked', 'disabled', 'indeterminate'] })
export const RdtRadio = wrap(Radio, [...choiceKeys], { booleans: ['checked', 'defaultChecked', 'disabled'] })
const groupKeys = ['label', 'options', 'name', 'disabled', 'orientation', 'value', 'defaultValue', 'onChange'] as const
export const RdtRadioGroup = wrap(RadioGroup, [...groupKeys], { booleans: ['disabled'] })
export const RdtCheckboxGroup = wrap(CheckboxGroup, [...groupKeys], { booleans: ['disabled'] })
const selectKeys = [
  'ariaLabel', 'options', 'value', 'defaultValue', 'placeholder', 'disabled', 'searchable', 'searchPlaceholder',
  'clearable', 'onChange', 'onOpen', 'onClose'
] as const
export const RdtSelect = wrap(Select, [...selectKeys, 'onClear'], { booleans: ['disabled', 'searchable', 'clearable'] })
export const RdtMultiSelect = wrap(MultiSelect, [...selectKeys], { booleans: ['disabled', 'searchable', 'clearable'] })
const overlayKeys = ['label', 'placement', 'onOpen', 'onClose'] as const
export const RdtTooltip = wrap(Tooltip, [...overlayKeys, 'text', 'delay', 'maxWidth'])
export const RdtPopover = wrap(Popover, [...overlayKeys, 'content', 'ariaLabel', 'closeOnOutside'], {
  booleans: ['closeOnOutside'],
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtContextMenu = wrap(ContextMenu, [...overlayKeys, 'items', 'onSelect'])
export const RdtTable = wrap(Table, [
  'ariaLabel', 'columns', 'rows', 'rowKey', 'sort', 'defaultSort', 'selectable', 'dense', 'maxHeight', 'empty',
  'onSortChange', 'onSelectionChange'
], { booleans: ['selectable', 'dense'] })
export const RdtJsonView = wrap(JsonView, ['value', 'depth', 'collapsed', 'onCopy'], { booleans: ['collapsed'] })
export const RdtKeyValue = wrap(KeyValue, ['items', 'columns', 'empty', 'onCopy'])
export const RdtTabs = wrap(Tabs, ['items', 'ariaLabel', 'activeKey', 'defaultActiveKey', 'placement', 'onChange'], {
  project: (props: TabsProps, target) => ({ ...props, items: props.items.map((item) => ({
    ...item, content: target(`panel-${item.key}`) ?? item.content
  })) })
})
export const RdtToolbar = wrap(Toolbar, ['title', 'content', 'actions'], {
  project: (props, target) => ({ ...props, content: target('default') ?? props.content, actions: target('actions') ?? props.actions })
})
export const RdtSection = wrap(Section, ['title', 'content', 'collapsible', 'defaultOpen'], {
  booleans: ['collapsible', 'defaultOpen'],
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtField = wrap(Field, ['label', 'control', 'hint', 'error'], {
  project: (props, target) => ({ ...props, control: target('default') ?? props.control })
})
export const RdtScrollArea = wrap(ScrollArea, ['content', 'ariaLabel', 'maxHeight'], {
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtSplitter = wrap(Splitter, ['first', 'second', 'direction', 'height', 'size', 'defaultSize', 'minSize', 'maxSize', 'ariaLabel', 'onResize'], {
  project: (props, target) => ({ ...props, first: target('default') ?? props.first, second: target('second') ?? props.second })
})
export const RdtStatusBar = wrap(StatusBar, ['status', 'detail'], {
  project: (props, target) => ({ ...props, status: target('default') ?? props.status, detail: target('detail') ?? props.detail })
})
export const RdtEmpty = wrap(Empty, ['text', 'icon', 'action'], {
  project: (props, target) => ({ ...props, action: target('default') ?? props.action })
})
export const RdtDialog = wrap(Dialog, ['label', 'title', 'content', 'confirmLabel', 'cancelLabel', 'closeOnBackdrop', 'onClose'], {
  booleans: ['closeOnBackdrop'],
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtDatePicker = wrap(DatePicker, ['ariaLabel', 'range', 'value', 'defaultValue', 'disabled', 'onChange'], { booleans: ['range', 'disabled'] })
export const RdtCodeEditor = wrap(CodeEditor, ['code', 'language', 'ariaLabel', 'lineNumbers', 'onCopy'], { booleans: ['lineNumbers'] })
