import {
  Button, Checkbox, CheckboxGroup, CodeEditor, ContextMenu, DatePicker, Dialog, Empty, Field, Input, JsonView, KeyValue,
  MultiSelect, Popover, Radio, RadioGroup, ScrollArea, Segmented, Select, Splitter, StatusBar, Switch, Table, Tabs, Tag, Textarea, Tooltip,
  mount, section, toolbar, type ComponentDef
} from '@rinova/devtools'
import { columns, dataTabs, filterRequests, galleryCode, galleryMenu, galleryMetadata, galleryOptions, longSource, pagedDemo, requestCount, requestDetail, stackError, statusOptions, viewOptions } from './data'
import { startGallery } from './page'

startGallery('Native', (category, container, ctx) => {
    const cleanup: Array<() => void> = []
    function control<P, E, El extends HTMLElement>(def: ComponentDef<P, E, El>, props: NoInfer<P>) {
      const handle = mount(def, props)
      cleanup.push(() => handle.dispose())
      return handle
    }
    function diagnostics() {
    let query = ''
    let status = 'all'
    const searchProps = {
      type: 'search' as const, ariaLabel: '筛选请求路径', placeholder: '筛选请求路径',
      onInput(value: string) { query = value; updateResults() }
    }
    const search = control(Input, searchProps)
    const statusProps = {
      ariaLabel: '请求状态', options: statusOptions,
      onChange(value: string) { status = value; updateResults() }
    }
    const filter = control(Select, { ...statusProps, value: status })
    const reset = control(Button, {
      label: '重置筛选', onClick() {
        query = ''
        status = 'all'
        search.setProps({ ...searchProps, value: query })
        updateResults()
      }
    })
    const tableProps = { ariaLabel: '诊断请求列表', columns, maxHeight: 108, empty: '没有匹配的请求' }
    let activeKey: string | undefined
    const table = control(Table, { ...tableProps, rows: [], onRowClick(key) { activeKey = String(key); updateResults() } })
    const json = control(JsonView, { value: [] })
    const dialog = control(Dialog, { label: '查看 JSON', title: '筛选结果', content: json.el })
    const footer = control(StatusBar, {})
    const panel = section({ title: '请求诊断' })
    const detail = control(KeyValue, { items: galleryMetadata, compact: true })
    const split = control(Splitter, { first: table.el, second: detail.el, height: 190 })
    const source = control(KeyValue, { items: galleryMetadata, compact: true })
    const tabs = control(Tabs, { items: dataTabs.map((item) => ({ ...item, content: item.key === 'requests' ? split.el : source.el })) })
    panel.append(
      toolbar({ content: search.el, actions: filter.el }),
      toolbar({ content: reset.el, actions: dialog.el }),
      tabs.el,
      footer.el
    )

    function updateResults() {
      const rows = filterRequests(query, status)
      if (!rows.some((row) => row.id === activeKey)) activeKey = rows[0]?.id
      filter.setProps({ ...statusProps, value: status })
      table.patchProps({
        ...tableProps,
        rows,
        activeRowKey: activeKey,
        onRowClick(key) { activeKey = String(key); updateResults() }
      })
      json.patchProps({ value: rows, depth: 2 })
      detail.patchProps({ items: requestDetail(rows.find((row) => row.id === activeKey)) })
      footer.patchProps({ status: requestCount(rows.length) })
    }

    updateResults()
    return panel
    }

    function formControls() {
    const form = section({ title: '表单控件' })
    form.append(
      control(Field, { label: '采集开关', hint: '切换详细日志', control: control(Switch, { ariaLabel: '详细日志', defaultValue: true }).el }).el,
      control(Checkbox, { label: '包含缓存请求', defaultChecked: true }).el,
      control(Radio, { label: '标准模式', name: 'gallery-native-mode', defaultChecked: true }).el,
      control(RadioGroup, { label: '环境（单选）', options: galleryOptions, defaultValue: 'dev' }).el,
      control(CheckboxGroup, { label: '环境（复选）', options: galleryOptions, defaultValue: ['test'] }).el,
      control(MultiSelect, { ariaLabel: '选择多个环境', options: galleryOptions, searchable: true, clearable: true, defaultValue: ['dev'] }).el,
      control(Field, { label: '备注', control: control(Textarea, { ariaLabel: '备注', rows: 3, defaultValue: '示例备注', mono: true }).el }).el,
      control(Input, { clearable: true, prefixIcon: 'search', size: 'sm', placeholder: '可清除筛选', ariaLabel: '可清除筛选', defaultValue: 'demo' }).el,
      control(Tag, { text: '稳定', tone: 'ok' }).el,
      control(Tag, { text: '滞后', tone: 'warn' }).el,
      control(Segmented, { ariaLabel: '视图', items: viewOptions, defaultValue: 'json' }).el,
      control(Input, { ariaLabel: '只读标题', defaultValue: '只读内容', readonly: true }).el,
      control(Input, { ariaLabel: '禁用输入', defaultValue: '不可编辑', disabled: true }).el,
      control(Select, { ariaLabel: '只读状态', options: statusOptions, defaultValue: 'all', readonly: true }).el,
      control(Switch, { ariaLabel: '只读开关', defaultValue: true, readonly: true }).el,
      control(Field, { label: '禁用开关（关）', control: control(Switch, { ariaLabel: '禁用开关（关）', disabled: true }).el }).el,
      control(Field, { label: '禁用开关（开）', control: control(Switch, { ariaLabel: '禁用开关（开）', defaultValue: true, disabled: true }).el }).el,
      control(Textarea, { ariaLabel: '只读备注', defaultValue: '示例备注', readonly: true }).el,
      control(MultiSelect, { ariaLabel: '只读多选', options: galleryOptions, defaultValue: ['dev'], readonly: true }).el,
      control(DatePicker, { ariaLabel: '只读日期', defaultValue: '2020-01-10', readonly: true }).el,
      control(DatePicker, { ariaLabel: '禁用日期', disabled: true }).el,
      control(DatePicker, { ariaLabel: '禁用且只读日期', defaultValue: '2020-01-10', disabled: true, readonly: true }).el,
      control(Checkbox, { label: '只读复选', defaultChecked: true, readonly: true }).el,
      control(Radio, { label: '只读单选', name: 'gallery-native-readonly', defaultChecked: true, readonly: true }).el,
      control(Segmented, { ariaLabel: '只读分段', items: viewOptions, defaultValue: 'json', readonly: true }).el,
      control(Segmented, { ariaLabel: '禁用分段', items: viewOptions, defaultValue: 'json', disabled: true, readonly: true }).el
    )
    return control(ScrollArea, { ariaLabel: '表单组件', content: form, maxHeight: 340 }).el
    }

    function floatingControls() {
    const overlays = section({ title: '浮层与其他' })
    const action = control(StatusBar, { status: '尚未选择操作' })
    const floating = toolbar({ title: '浮层' })
    floating.append(
      control(Tooltip, { label: '查看提示', text: '悬停或聚焦显示提示' }).el,
      control(Popover, { label: '查看属性', content: control(KeyValue, { items: galleryMetadata, compact: true }).el }).el,
      control(ContextMenu, { label: '操作菜单', items: galleryMenu, onSelect: (value) => action.setProps({ status: value }) }).el,
      control(DatePicker, { ariaLabel: '选择日期', defaultValue: '2020-01-10', min: '2020-01-05', max: '2020-01-20' }).el,
      control(DatePicker, { ariaLabel: '选择日期范围', range: true }).el,
      control(Button, { label: '危险操作', confirm: true, onClick: () => action.setProps({ status: '已确认执行' }) }).el
    )
    const jsonScroll = control(ScrollArea, { ariaLabel: '定高 JSON 滚动区', content: control(JsonView, { value: pagedDemo }).el }).el
    jsonScroll.style.height = '420px'
    const jsonSplit = control(Splitter, {
      height: 155,
      first: control(JsonView, { value: pagedDemo }).el,
      second: control(KeyValue, { items: galleryMetadata }).el
    }).el
    jsonSplit.classList.add('gallery-json-split')
    overlays.append(floating, action.el,
      control(JsonView, { value: pagedDemo, depth: 1 }).el,
      control(JsonView, { value: { error: stackError }, depth: 2 }).el,
      control(CodeEditor, { code: galleryCode, language: 'json' }).el,
      control(CodeEditor, { code: longSource, language: 'js', ariaLabel: '长代码' }).el,
      jsonScroll, jsonSplit,
      control(Empty, { text: '没有待处理任务', icon: 'check' }).el,
      control(Empty, { text: '紧凑空状态', icon: 'search', compact: true }).el)

    return control(ScrollArea, { ariaLabel: '浮层组件', content: overlays, maxHeight: 340 }).el
    }

    const panels = { diagnostics, form: formControls, overlays: floatingControls }
    container.append(panels[category]())
    ctx.onDispose(() => { for (const dispose of cleanup.reverse()) dispose() })
})
