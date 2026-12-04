import {
  Button, Checkbox, CheckboxGroup, CodeEditor, ContextMenu, DatePicker, Dialog, Empty, Field, Grid, GridItem, Input,
  JsonView, KeyValue, MultiSelect, Popover, Radio, RadioGroup, ScrollArea, Section, Segmented, Select,
  SideNav, Splitter, StatusBar, Switch, Table, Tabs, Tag, Textarea, TitleBar, Toggle, Toolbar, Tooltip,
  WindowControls, createDevtools, definePlugin, h, mount,
  type ComponentDef, type DevtoolsPlugin, type PluginContext
} from '@rinova/devtools'
import { columns, filterRequests, galleryCode, galleryMenu, galleryMetadata, galleryOptions, pagedDemo } from './request-diagnostics/data'

function gallery(ctx: PluginContext) {
  function control<P, E, El extends HTMLElement>(def: ComponentDef<P, E, El>, props: NoInfer<P>) {
    const handle = mount(def, props)
    ctx.onDispose(() => handle.dispose())
    return handle
  }
  const page = h('div', { style: { padding: '12px', display: 'grid', gap: '12px' } })
  function demo(title: string, description: string, ...content: Node[]) {
    const body = h('div', { style: { display: 'grid', gap: '8px', minWidth: '0' } }, [
      h('p', { text: description, style: { margin: '0', color: 'var(--rdt-dim)' } }), ...content
    ])
    page.append(control(Section, { title, content: body }).el)
  }
  return { control, demo, page }
}

type Gallery = ReturnType<typeof gallery>
const groups: Array<{ id: string; title: string; icon: DevtoolsPlugin['icon']; render(g: Gallery, ctx: PluginContext): void }> = [
  {
    id: 'form', title: '表单控件', icon: 'settings',
    render({ control, demo }, ctx) {
      demo('Button', '普通、禁用、加载和二次确认；确认只更新演示提示，不删除数据。',
        control(Button, { label: '点击操作', onClick: () => ctx.toast('按钮已点击', 'success') }).el,
        control(Button, { label: '禁用按钮', disabled: true }).el,
        control(Button, { label: '加载中', loading: true }).el,
        control(Button, { label: '删除演示项', confirm: true, onClick: () => ctx.toast('已确认演示操作') }).el)
      demo('Input / Field', '字段标签、说明、错误提示，以及普通、只读、禁用输入。',
        control(Field, { label: '搜索', hint: '输入后可清除', control: control(Input, { type: 'search', placeholder: '搜索组件', clearable: true }).el }).el,
        control(Field, { label: '校验示例', error: '请输入环境名称', control: control(Input, { placeholder: '环境名称' }).el }).el,
        control(Input, { ariaLabel: '只读输入', defaultValue: '只读内容', readonly: true }).el,
        control(Input, { ariaLabel: '禁用输入', defaultValue: '禁用内容', disabled: true }).el)
      demo('Textarea', '多行文本输入。', control(Textarea, { ariaLabel: '演示备注', rows: 3, defaultValue: '可以编辑这段备注' }).el)
      demo('Tag', '用语义色表达状态。', ...(['neutral', 'info', 'ok', 'warn', 'error'] as const).map((tone) => control(Tag, { text: tone, tone }).el))
      demo('Segmented', '切换单个选项。', control(Segmented, { ariaLabel: '展示模式', items: [{ value: 'list', label: '列表' }, { value: 'tree', label: '树形' }], defaultValue: 'list' }).el)
      demo('Switch / Checkbox / Radio', '开关、独立勾选与单选。',
        control(Field, { label: '采集日志', control: control(Switch, { ariaLabel: '采集日志', defaultValue: true }).el }).el,
        control(Checkbox, { label: '包含缓存', defaultChecked: true }).el,
        control(Radio, { label: '标准模式', name: 'component-demo-mode', defaultChecked: true }).el,
        control(Radio, { label: '详细模式', name: 'component-demo-mode' }).el)
      demo('Toggle', '按钮式开关：按下保持在开 / 关，适合工具栏与面板内的模式切换。',
        control(Toggle, { label: '保持日志', icon: 'terminal', defaultValue: true }).el,
        control(Toggle, { label: '只显示异常', icon: 'filter', size: 'sm' }).el,
        control(Toggle, { icon: 'eye', ariaLabel: '锁定滚动', title: '锁定滚动' }).el,
        control(Toggle, { label: '禁用（开）', disabled: true, defaultValue: true }).el,
        control(Toggle, { label: '只读', readonly: true }).el)
      demo('CheckboxGroup / RadioGroup', '成组选择，生产选项禁用。',
        control(CheckboxGroup, { label: '环境多选', options: galleryOptions, defaultValue: ['dev'] }).el,
        control(RadioGroup, { label: '环境单选', options: galleryOptions, defaultValue: 'test' }).el)
      demo('Select / MultiSelect', '支持搜索、清除和多选。',
        control(Select, { ariaLabel: '选择环境', options: galleryOptions, searchable: true, clearable: true, defaultValue: 'dev' }).el,
        control(MultiSelect, { ariaLabel: '选择多个环境', options: galleryOptions, searchable: true, clearable: true, defaultValue: ['dev', 'test'] }).el)
      demo('DatePicker', '分别展示单日与日期区间，可点击年月标题快选。',
        control(DatePicker, { ariaLabel: '选择单日', defaultValue: '2026-12-03' }).el,
        control(DatePicker, { ariaLabel: '选择日期区间', range: true }).el)
    }
  },
  {
    id: 'data', title: '数据展示', icon: 'layers',
    render({ control, demo }) {
      demo('Table', '支持排序、选择与拖拽列宽；表头右键或 Shift+F10 配置列显隐。',
        control(Table, { ariaLabel: '演示请求列表', columns, rows: filterRequests('', 'all'), selectable: true, maxHeight: 200 }).el)
      demo('JsonView', '支持展开、复制值与路径，以及大数组分页。',
        control(JsonView, { value: { name: '组件 Demo', enabled: true, createdAt: new Date('2026-12-03T00:00:00Z'), items: pagedDemo }, depth: 2 }).el)
      demo('KeyValue', '键值信息与复制操作。', control(KeyValue, { items: galleryMetadata }).el)
      demo('CodeEditor', '只读代码高亮、搜索与复制。', control(CodeEditor, { language: 'json', code: galleryCode }).el)
      demo('Tabs', '切换内容页签。', control(Tabs, { ariaLabel: '演示页签', items: [
        { key: 'summary', label: '概览', content: '这里是概览内容' },
        { key: 'detail', label: '详情', content: '这里是详情内容' }
      ] }).el)
      demo('Empty', '无内容时给出明确反馈。', control(Empty, { text: '暂无匹配结果', icon: 'search' }).el)
    }
  },
  {
    id: 'layout', title: '布局与壳层', icon: 'terminal',
    render({ control, demo }, ctx) {
      demo('Toolbar / StatusBar', '工具栏与状态栏共同组织内容及操作。',
        control(Toolbar, { title: '演示工具栏', actions: control(Button, { label: '刷新', onClick: () => ctx.toast('演示内容已刷新') }).el }).el,
        control(StatusBar, { status: '准备就绪', detail: '3 条记录' }).el)
      demo('Section', '可折叠的内容分区。', control(Section, { title: '点击折叠或展开', collapsible: true, content: '分区内的内容' }).el)
      demo('ScrollArea', '独立滚动区域，可通过键盘聚焦滚动。', control(ScrollArea, {
        ariaLabel: '演示滚动区域', maxHeight: 100,
        content: Array.from({ length: 15 }, (_, i) => h('p', { text: `滚动内容 ${i + 1}` }))
      }).el)
      demo('Splitter', '拖动或使用方向键调整比例，双击复位。', control(Splitter, {
        height: 150, minSize: 25, maxSize: 75,
        first: h('p', { text: '列表区域' }), second: h('p', { text: '详情区域' })
      }).el)
      const gridCell = (text: string, accent = false) => h('div', {
        text,
        style: {
          padding: '8px', borderRadius: 'var(--rdt-radius-sm)',
          background: accent ? 'var(--rdt-accent-soft)' : 'var(--rdt-surface-2)',
          border: `1px solid ${accent ? 'var(--rdt-accent-border)' : 'var(--rdt-border)'}`,
          fontSize: 'var(--rdt-text-xs)', textAlign: 'center'
        }
      })
      demo('Grid / GridItem', '支持固定列数、minColumnWidth 响应式自适应，以及跨列与通栏。',
        control(Grid, {
          columns: 3,
          gap: 'sm',
          content: [
            control(GridItem, { colSpan: 'full', content: gridCell('通栏 colSpan="full"', true) }).el,
            control(GridItem, { colSpan: 2, content: gridCell('跨 2 列') }).el,
            gridCell('1 列')
          ]
        }).el,
        control(Grid, {
          minColumnWidth: 96,
          gap: 'sm',
          content: ['指标 A', '指标 B', '指标 C'].map((text) => gridCell(text))
        }).el)
      let maximized = false
      const controls = control(WindowControls, {
        onToggleMaximize: () => { maximized = !maximized; controls.patchProps({ maximized }); ctx.toast(maximized ? '演示：放大状态' : '演示：还原状态') },
        onClose: () => ctx.toast('演示：关闭事件，不关闭当前 Demo')
      })
      demo('TitleBar / WindowControls', '独立壳层预览：按钮仅切换演示状态，不影响外层面板。', control(TitleBar, {
        appName: '组件 Demo', envLabel: 'LOCAL', envLocal: true, pageTitle: '壳层预览', actions: controls.el
      }).el)
      const navContent = h('p', { text: '当前：概览' })
      const navItems = ['概览', '详情'].map((label, index) => {
        const item = control(Button, { label: '', icon: index ? 'settings' : 'layers', ariaLabel: label,
          onClick: () => { navContent.textContent = `当前：${label}` }
        })
        return control(Tooltip, { trigger: item.el, text: label, delay: 0 }).el
      })
      const nav = control(SideNav, { ariaLabel: '演示侧栏', items: navItems })
      const preview = h('div', { style: { display: 'flex', height: '140px', position: 'relative', overflow: 'hidden' } }, [nav.el, navContent])
      demo('SideNav', '图标侧栏配合即时 Tooltip；点击切换预览内容。', preview)
    }
  },
  {
    id: 'overlays', title: '浮层交互', icon: 'sparkles',
    render({ control, demo }, ctx) {
      demo('Tooltip', '悬停或键盘聚焦查看提示。', control(Tooltip, { label: '查看提示', text: '这是官方 Tooltip 的说明文字' }).el)
      demo('Popover', '点击打开非模态内容浮层。', control(Popover, { label: '查看属性', content: control(KeyValue, { items: galleryMetadata }).el }).el)
      demo('ContextMenu', '操作菜单含分隔线与禁用项。', control(ContextMenu, { label: '打开操作菜单', items: galleryMenu, onSelect: (value) => ctx.toast(`已选择：${value}`) }).el)
      demo('Dialog', '页面级、面板级及无遮罩对话框；可拖动标题，确认或取消后显示结果。',
        ...(['page', 'panel'] as const).map((modal) => control(Dialog, {
          label: modal === 'page' ? '打开页面级对话框' : '打开面板级对话框', title: '演示对话框', modal,
          content: '拖动标题可移动对话框。此操作只用于演示。',
          onClose: (result) => ctx.toast(`对话框结果：${result}`)
        }).el),
        control(Dialog, { label: '打开无遮罩对话框', title: '无遮罩演示', mask: false, content: '无遮罩仍遵循对话框焦点约束。' }).el)
    }
  }
]

const devtools = createDevtools({
  appName: '全部内置组件 Demo', size: 'lg', storagePrefix: 'all-components-demo', builtinPlugins: false,
  plugins: groups.map((group, order) => definePlugin({
    id: `demo-${group.id}`, title: group.title, icon: group.icon, order,
    render(container, ctx) {
      const g = gallery(ctx)
      group.render(g, ctx)
      const scroll = g.control(ScrollArea, { ariaLabel: group.title, content: g.page })
      scroll.el.style.height = '100%'
      container.append(scroll.el)
    }
  }))
})
devtools.mount()
devtools.open('demo-form')
document.getElementById('open')!.addEventListener('click', () => devtools.open())
import.meta.hot?.dispose(() => devtools.destroy())
