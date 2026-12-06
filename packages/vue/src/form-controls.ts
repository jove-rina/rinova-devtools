import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, Teleport, type ComponentObjectPropsOptions, type Slot, type Slots } from 'vue'
import {
  Button, Checkbox, ContextMenu, Input, JsonView, KeyValue, Popover, Radio, SegmentedTabs, Select, Switch, Table, Tabs, Tag, Textarea, Toggle, Tooltip, mount,
  CheckboxGroup, CodeEditor, DatePicker, Dialog, Empty, Field, Grid, GridItem, Mascot, MultiSelect, RadioGroup, ScrollArea, Section, Segmented, SideNav, Splitter, StatusBar, TitleBar, Toolbar, WindowControls,
  type ComponentDef, type ComponentHandle, type SegmentedTabsProps, type TableProps, type TabsProps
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

function classNames(value: unknown): string[] {
  if (!value) return []
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean)
  if (Array.isArray(value)) return value.flatMap(classNames)
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>).filter(([, on]) => on).map(([name]) => name)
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
  } else if (typeof style === 'string' && style.trim()) {
    for (const decl of style.split(';')) {
      const split = decl.indexOf(':')
      if (split < 0) continue
      const prop = decl.slice(0, split).trim()
      const value = decl.slice(split + 1).trim()
      if (!prop || !value) continue
      el.style.setProperty(prop, value)
      keys.push(prop)
    }
  }
  el.dataset.rdtStyle = keys.join(',')
}

function tableRowKey(props: TableProps, row: object, index: number) {
  const key = typeof props.rowKey === 'function' ? props.rowKey(row) : (row as Record<string, unknown>)[props.rowKey ?? 'id']
  return typeof key === 'number' || typeof key === 'string' ? key : index
}


function asNodeList(value: HTMLElement | Node[] | undefined): Node[] | undefined {
  if (!value) return value
  return Array.isArray(value) ? value : [value]
}

function wrap<P extends object, E>(def: ComponentDef<P, E>, keys: Array<keyof P & string>,
  options?: {
    booleans?: ReadonlyArray<BooleanPropKey<P>>
    model?: { prop: keyof P & string; event: 'onInput' | 'onChange' | 'onResize' | 'onSelectionChange' }
    /** 非纯布尔、但允许模板简写（如 `virtual`）的属性声明 */
    propTypes?: Partial<Record<keyof P & string, object>>
    project?: (props: P, target: (name: string) => HTMLElement | undefined, slots: Slots) => P
  }) {
  const project = options?.project
  const model = options?.model
  return defineComponent((props: P & { modelValue?: unknown }, ctx) => {
    const { slots, emit, attrs } = ctx
    const host = ref<HTMLSpanElement>()
    const targets = shallowRef(new Map<string, HTMLElement>())
    let handle: ComponentHandle<P, E> | undefined
    let children = new Map<string, Slot>()
    let next: P

    function withModel(raw: P): P {
      if (!model) return raw
      const merged = { ...raw } as Record<string, unknown>
      if (props.modelValue !== undefined && merged[model.prop] === undefined) merged[model.prop] = props.modelValue
      const user = merged[model.event] as ((value: unknown) => void) | undefined
      merged[model.event] = (value: unknown) => {
        user?.(value)
        emit('update:modelValue', value)
      }
      return merged as P
    }

    function collectCells(source: P) {
      const table = source as TableProps
      if (!Array.isArray(table.rows) || !Array.isArray(table.columns)) return
      for (const column of table.columns) {
        const slot = slots[`cell-${column.key}`]
        if (!slot) continue
        table.rows.forEach((row, index) => {
          const key = `cell:${column.key}:${String(tableRowKey(table, row, index))}`
          children.set(key, () => slot({ value: (row as Record<string, unknown>)[column.key], row, index, column }))
        })
      }
    }

    function sync() {
      if (!handle || !host.value) return
      const existing = targets.value
      if (children.size !== existing.size || [...children.keys()].some((key) => !existing.has(key))) {
        const updated = new Map<string, HTMLElement>()
        for (const key of children.keys()) {
          const target = existing.get(key) ?? host.value.ownerDocument.createElement('span')
          target.className = 'rdt-layout-contents'
          target.style.display = 'contents'
          updated.set(key, target)
        }
        if (project) handle.setProps(withModel(project({ ...props } as P, (key) => updated.get(key), slots)))
        targets.value = updated
      } else handle.setProps(withModel(next))
      applyAppearance(handle.el, attrs.class, attrs.style)
    }

    onMounted(() => {
      if (!host.value) return
      const updated = new Map<string, HTMLElement>()
      for (const key of children.keys()) {
        const target = host.value.ownerDocument.createElement('span')
        target.className = 'rdt-layout-contents'
        target.style.display = 'contents'
        updated.set(key, target)
      }
      const first = project
        ? withModel(project({ ...props } as P, (key) => updated.get(key), slots))
        : withModel(next)
      handle = mount(def, first, host.value)
      applyAppearance(handle.el, attrs.class, attrs.style)
      targets.value = updated
    })
    onUpdated(sync)
    onBeforeUnmount(() => handle?.dispose())

    return () => {
      children = new Map()
      next = project?.({ ...props } as P, (key) => {
        if (slots[key]) children.set(key, slots[key]!)
        return children.has(key) || slots[key] ? targets.value.get(key) : undefined
      }, slots) ?? { ...props } as P
      collectCells(next)
      return h('span', { ref: host, class: 'rdt-layout-contents', style: { display: 'contents' } },
        [...children].flatMap(([key, slot]) => {
          const target = targets.value.get(key)
          return target ? [h(Teleport, { to: target, key }, slot())] : []
        }))
    }
  }, {
    name: `Rdt${def.name}`,
    inheritAttrs: false,
    props: {
      ...declareProps<P>(keys, options?.booleans),
      ...(options?.propTypes ?? {}),
      ...(model ? { modelValue: {} } : {})
    },
    emits: model ? ['update:modelValue'] : []
  })
}

export const RdtButton = wrap(Button, ['label', 'icon', 'tone', 'size', 'disabled', 'loading', 'title', 'ariaLabel', 'confirm', 'onClick'], { booleans: ['disabled', 'loading'] })
export const RdtInput = wrap(Input, ['value', 'defaultValue', 'type', 'placeholder', 'disabled', 'readonly', 'clearable', 'mono', 'prefixIcon', 'size', 'ariaLabel', 'onInput', 'onChange', 'onEnter'], {
  booleans: ['disabled', 'readonly', 'clearable', 'mono'],
  model: { prop: 'value', event: 'onInput' }
})
export const RdtTextarea = wrap(Textarea, ['value', 'defaultValue', 'placeholder', 'disabled', 'readonly', 'mono', 'rows', 'ariaLabel', 'onInput', 'onChange'], {
  booleans: ['disabled', 'readonly', 'mono'],
  model: { prop: 'value', event: 'onInput' }
})
export const RdtTag = wrap(Tag, ['text', 'tone'])
export const RdtSegmented = wrap(Segmented, ['items', 'value', 'defaultValue', 'ariaLabel', 'disabled', 'readonly', 'onChange'], {
  booleans: ['disabled', 'readonly'],
  model: { prop: 'value', event: 'onChange' }
})
export const RdtSwitch = wrap(Switch, ['ariaLabel', 'value', 'defaultValue', 'disabled', 'readonly', 'onChange'], {
  booleans: ['value', 'defaultValue', 'disabled', 'readonly'],
  model: { prop: 'value', event: 'onChange' }
})
export const RdtToggle = wrap(Toggle, ['label', 'icon', 'value', 'defaultValue', 'size', 'disabled', 'readonly', 'loading', 'ariaLabel', 'title', 'onChange'], {
  booleans: ['value', 'defaultValue', 'disabled', 'readonly', 'loading'],
  model: { prop: 'value', event: 'onChange' }
})
const choiceKeys = ['label', 'checked', 'defaultChecked', 'disabled', 'readonly', 'name', 'value', 'onChange'] as const
export const RdtCheckbox = wrap(Checkbox, [...choiceKeys, 'indeterminate'], {
  booleans: ['checked', 'defaultChecked', 'disabled', 'readonly', 'indeterminate'],
  model: { prop: 'checked', event: 'onChange' }
})
export const RdtRadio = wrap(Radio, [...choiceKeys], {
  booleans: ['checked', 'defaultChecked', 'disabled', 'readonly'],
  model: { prop: 'checked', event: 'onChange' }
})
const groupKeys = ['label', 'options', 'name', 'disabled', 'readonly', 'orientation', 'value', 'defaultValue', 'onChange'] as const
export const RdtRadioGroup = wrap(RadioGroup, [...groupKeys], { booleans: ['disabled', 'readonly'], model: { prop: 'value', event: 'onChange' } })
export const RdtCheckboxGroup = wrap(CheckboxGroup, [...groupKeys], { booleans: ['disabled', 'readonly'], model: { prop: 'value', event: 'onChange' } })
const selectKeys = [
  'ariaLabel', 'options', 'value', 'defaultValue', 'placeholder', 'disabled', 'readonly', 'searchable', 'searchPlaceholder',
  'clearable', 'onChange', 'onOpen', 'onClose'
] as const
export const RdtSelect = wrap(Select, [...selectKeys, 'onClear'], {
  booleans: ['disabled', 'readonly', 'searchable', 'clearable'],
  model: { prop: 'value', event: 'onChange' }
})
export const RdtMultiSelect = wrap(MultiSelect, [...selectKeys], {
  booleans: ['disabled', 'readonly', 'searchable', 'clearable'],
  model: { prop: 'value', event: 'onChange' }
})
const overlayKeys = ['label', 'trigger', 'open', 'onOpenChange', 'placement', 'onOpen', 'onClose'] as const
export const RdtTooltip = wrap(Tooltip, [...overlayKeys, 'text', 'delay', 'maxWidth'], {
  booleans: ['open'],
  project: (props, target) => ({ ...props, trigger: target('trigger') ?? props.trigger })
})
export const RdtPopover = wrap(Popover, [...overlayKeys, 'title', 'content', 'ariaLabel', 'maxWidth', 'closeOnOutside'], {
  booleans: ['closeOnOutside', 'open'],
  project: (props, target) => ({
    ...props,
    trigger: target('trigger') ?? props.trigger,
    content: target('default') ?? props.content
  })
})
export const RdtContextMenu = wrap(ContextMenu, [...overlayKeys, 'items', 'onSelect'], {
  booleans: ['open'],
  project: (props, target) => ({ ...props, trigger: target('trigger') ?? target('default') ?? props.trigger })
})
export const RdtTable = wrap(Table, [
  'ariaLabel', 'columns', 'rows', 'rowKey', 'sort', 'defaultSort', 'selectable', 'selectedKeys', 'activeRowKey',
  'dense', 'maxHeight', 'empty', 'hiddenKeys', 'defaultHiddenKeys', 'columnWidths', 'defaultColumnWidths',
  'columnSettings', 'columnSettingsButton', 'filterable', 'filterPlaceholder', 'filter', 'defaultFilter', 'filterPredicate',
  'densityToggle', 'batchActions', 'footer', 'virtual', 'rowClass', 'rowAriaLabel',
  'onSortChange', 'onSelectionChange', 'onRowClick', 'onRowFocus', 'onColumnVisibilityChange', 'onColumnWidthChange',
  'onFilterChange', 'onDenseChange'
], {
  booleans: ['selectable', 'dense', 'columnSettings', 'columnSettingsButton', 'filterable', 'densityToggle'],
  // `<RdtTable virtual>` 简写为 true，也可传 { rowHeight, overscan }
  propTypes: { virtual: { type: [Boolean, Object], default: undefined } },
  project: (props, target, slots) => ({
    ...props,
    columns: props.columns.map((column) => slots[`cell-${column.key}`]
      ? {
          ...column,
          render: (_value: unknown, row: object) =>
            target(`cell:${column.key}:${String(tableRowKey(props, row, props.rows.indexOf(row)))}`) ?? ''
        }
      : column)
  })
})
export const RdtJsonView = wrap(JsonView, ['value', 'depth', 'collapsed', 'onCopy'], { booleans: ['collapsed'] })
export const RdtKeyValue = wrap(KeyValue, ['items', 'columns', 'empty', 'compact', 'onCopy'], { booleans: ['compact'] })
export const RdtTabs = wrap(Tabs, ['items', 'ariaLabel', 'activeKey', 'defaultActiveKey', 'placement', 'onChange'], {
  model: { prop: 'activeKey', event: 'onChange' },
  project: (props: TabsProps, target) => ({ ...props, items: props.items.map((item) => ({
    ...item, content: target(`panel-${item.key}`) ?? item.content
  })) })
})
export const RdtSegmentedTabs = wrap(SegmentedTabs, ['items', 'ariaLabel', 'activeKey', 'defaultActiveKey', 'size', 'onChange'], {
  model: { prop: 'activeKey', event: 'onChange' },
  project: (props: SegmentedTabsProps, target) => ({ ...props, items: props.items.map((item) => ({
    ...item, content: target(`panel-${item.key}`) ?? item.content
  })) })
})
export const RdtToolbar = wrap(Toolbar, ['title', 'content', 'actions'], {
  project: (props, target) => ({ ...props, content: target('default') ?? props.content, actions: target('actions') ?? props.actions })
})
export const RdtSection = wrap(Section, ['title', 'content', 'collapsible', 'defaultOpen', 'actions'], {
  booleans: ['collapsible', 'defaultOpen'],
  project: (props, target) => ({ ...props, content: target('default') ?? props.content, actions: target('actions') ?? props.actions })
})
export const RdtField = wrap(Field, ['label', 'control', 'hint', 'error', 'layout'], {
  project: (props, target) => ({ ...props, control: target('default') ?? props.control })
})
export const RdtScrollArea = wrap(ScrollArea, ['content', 'ariaLabel', 'maxHeight'], {
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtGrid = wrap(Grid, ['columns', 'minColumnWidth', 'rows', 'gap', 'rowGap', 'columnGap', 'align', 'justify', 'dense', 'content'], {
  booleans: ['dense'],
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtGridItem = wrap(GridItem, ['colSpan', 'rowSpan', 'colStart', 'rowStart', 'align', 'justify', 'content'], {
  project: (props, target) => ({ ...props, content: target('default') ?? props.content })
})
export const RdtSplitter = wrap(Splitter, ['first', 'second', 'direction', 'height', 'size', 'defaultSize', 'minSize', 'maxSize', 'ariaLabel', 'onResize'], {
  model: { prop: 'size', event: 'onResize' },
  project: (props, target) => ({ ...props, first: target('default') ?? props.first, second: target('second') ?? props.second })
})
export const RdtStatusBar = wrap(StatusBar, ['status', 'detail'], {
  project: (props, target) => ({ ...props, status: target('default') ?? props.status, detail: target('detail') ?? props.detail })
})
export const RdtEmpty = wrap(Empty, ['text', 'icon', 'action', 'compact'], {
  booleans: ['compact'],
  project: (props, target) => ({ ...props, action: target('default') ?? props.action })
})
export const RdtDialog = wrap(Dialog, [
  'label', 'title', 'content', 'trigger', 'open', 'onOpenChange', 'confirmLabel', 'cancelLabel', 'confirmTone',
  'confirmDisabled', 'hideCancel', 'closeOnBackdrop', 'modal', 'mask', 'onConfirm', 'onClose'
], {
  booleans: ['closeOnBackdrop', 'mask', 'open', 'confirmDisabled', 'hideCancel'],
  project: (props, target) => ({
    ...props,
    trigger: target('trigger') ?? props.trigger,
    content: target('default') ?? props.content
  })
})
export const RdtDatePicker = wrap(DatePicker, [
  'ariaLabel', 'range', 'value', 'defaultValue', 'disabled', 'readonly', 'min', 'max', 'placeholder', 'clearable', 'onChange'
], {
  booleans: ['range', 'disabled', 'readonly', 'clearable'],
  model: { prop: 'value', event: 'onChange' }
})
export const RdtCodeEditor = wrap(CodeEditor, ['code', 'language', 'ariaLabel', 'lineNumbers', 'toolbar', 'searchable', 'editable', 'disabled', 'onChange', 'onCopy'], {
  booleans: ['lineNumbers', 'toolbar', 'searchable', 'editable', 'disabled'],
  model: { prop: 'code', event: 'onChange' }
})
export const RdtTitleBar = wrap(TitleBar, [
  'appName', 'envLabel', 'envLocal', 'pageTitle', 'pageSubtitle', 'actions', 'maximized', 'avatar', 'onDblClick'
], {
  booleans: ['envLocal', 'maximized'],
  project: (props, target) => ({ ...props, actions: target('actions') ?? props.actions })
})
export const RdtWindowControls = wrap(WindowControls, [
  'maximized', 'onToggleMaximize', 'onClose'
], { booleans: ['maximized'] })
export const RdtSideNav = wrap(SideNav, [
  'ariaLabel', 'items', 'footer', 'indicator'
], {
  project: (props, target) => ({
    ...props,
    items: asNodeList(target('default') ?? props.items),
    footer: asNodeList(target('footer') ?? props.footer)
  })
})
export const RdtMascot = wrap(Mascot, [
  'avatar', 'mood', 'reaction', 'size', 'shadow', 'active', 'interactive', 'ariaLabel', 'onClick'
], { booleans: ['shadow', 'active', 'interactive'] })
