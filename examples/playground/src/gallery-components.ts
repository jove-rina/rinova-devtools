import {
  Button, Checkbox, CheckboxGroup, CodeEditor, ContextMenu, DatePicker, Dialog, Empty, Field,
  Grid, GridItem, Input, JsonView, KeyValue, MultiSelect, Popover, Radio, RadioGroup, ScrollArea, Section,
  Segmented, Select, SideNav, Splitter, StatusBar, Switch, Table, Tabs, Tag, Textarea,
  TitleBar, Toggle, Toolbar, Tooltip, WindowControls,
  h, icon, mount, tag
} from '@rinova/devtools'
import { componentCard, componentSection, variant } from './gallery-kit'

const demoBox = (text: string, tone = 'var(--rdt-surface-2)') =>
  h('div', {
    style: {
      display: 'grid', placeItems: 'center', height: '100%', minHeight: '60px',
      padding: '10px', background: tone, color: 'var(--rdt-text-tertiary)',
      fontSize: 'var(--rdt-text-xs)'
    },
    text
  })

export function buildFormControls(): HTMLElement {
  return componentSection('form-controls', '表单控件', '输入与操作类组件，全部支持 disabled / readonly 态与键盘操作。', [
    componentCard({
      name: 'Button',
      meta: '内核 Button · 工厂 button() · 适配器 RdtButton',
      desc: '四种语气 × 两种尺寸，支持图标、loading、两段式确认（confirm）。',
      variants: [
        variant('default', mount(Button, { label: '默认' }).el),
        variant('primary', mount(Button, { label: '主按钮', tone: 'primary' }).el),
        variant('danger', mount(Button, { label: '删除', tone: 'danger' }).el),
        variant('ghost', mount(Button, { label: '幽灵按钮', tone: 'ghost' }).el),
        variant('sm', mount(Button, { label: '小号', size: 'sm' }).el),
        variant('icon', mount(Button, { label: '刷新', icon: 'refresh-cw' }).el),
        variant('icon-only', mount(Button, { icon: 'trash', label: '', tone: 'ghost', ariaLabel: '删除' }).el),
        variant('loading', mount(Button, { label: '提交中', loading: true }).el),
        variant('disabled', mount(Button, { label: '不可用', disabled: true }).el),
        variant('confirm（点两次）', mount(Button, { label: '清空', tone: 'danger', confirm: '确认清空？' }).el)
      ],
      code: `import { mount, Button } from '@rinova/devtools'

const btn = mount(Button, {
  label: '清空',
  tone: 'danger',              // default | primary | danger | ghost
  icon: 'trash',               // lucide 图标名，可选
  confirm: '确认清空？',        // 开启两段式确认
  onClick: () => clearAll()
}, container)
// Vue / React: <RdtButton label="清空" tone="danger" confirm="确认清空？" />`
    }),
    componentCard({
      name: 'Input',
      meta: '内核 Input · 工厂 input() · 适配器 RdtInput',
      desc: '支持前缀图标、清除按钮、等宽字体与小号尺寸；search 类型自带图标与清除。',
      variants: [
        variant('text', mount(Input, { placeholder: '输入关键词', ariaLabel: '关键词' }).el),
        variant('search', mount(Input, { type: 'search', placeholder: '搜索', ariaLabel: '搜索' }).el),
        variant('prefixIcon', mount(Input, { prefixIcon: 'globe', placeholder: 'https://', ariaLabel: '地址' }).el),
        variant('mono', mount(Input, { mono: true, defaultValue: 'PM-2411-042', ariaLabel: '单号' }).el),
        variant('password', mount(Input, { type: 'password', defaultValue: 'secret', ariaLabel: '密码' }).el),
        variant('sm', mount(Input, { size: 'sm', placeholder: '小号', ariaLabel: '小号' }).el),
        variant('disabled', mount(Input, { disabled: true, defaultValue: '只读内容', ariaLabel: '禁用' }).el)
      ],
      code: `import { mount, Input } from '@rinova/devtools'

const input = mount(Input, {
  type: 'search',
  placeholder: '搜索',
  clearable: true,
  onInput: (value) => filter(value),
  onEnter: (value) => submit(value)
}, container)`
    }),
    componentCard({
      name: 'Textarea',
      meta: '内核 Textarea · 工厂 textarea() · 适配器 RdtTextarea',
      variants: [
        variant('default', mount(Textarea, { placeholder: '备注…', rows: 3, ariaLabel: '备注' }).el, true),
        variant('mono', mount(Textarea, { mono: true, rows: 3, defaultValue: '{\n  "ok": true\n}', ariaLabel: 'JSON' }).el, true),
        variant('disabled', mount(Textarea, { disabled: true, rows: 3, defaultValue: '不可编辑', ariaLabel: '禁用' }).el, true)
      ],
      code: `import { mount, Textarea } from '@rinova/devtools'

const area = mount(Textarea, {
  placeholder: '备注…',
  rows: 4,
  mono: true,                 // 等宽字体
  onChange: (value) => save(value)
}, container)`
    }),
    componentCard({
      name: 'Tag',
      meta: '内核 Tag · 工厂 tag() · 适配器 RdtTag',
      desc: '五种语义语气，用于状态、环境与分类标记。',
      variants: [
        variant('neutral', mount(Tag, { text: '草稿', tone: 'neutral' }).el),
        variant('ok', mount(Tag, { text: '已成交', tone: 'ok' }).el),
        variant('warn', mount(Tag, { text: '待审核', tone: 'warn' }).el),
        variant('error', mount(Tag, { text: '已失败', tone: 'error' }).el),
        variant('info', mount(Tag, { text: '预览环境', tone: 'info' }).el)
      ],
      code: `import { mount, Tag } from '@rinova/devtools'

mount(Tag, { text: '已成交', tone: 'ok' }, container)
// tone: neutral | ok | warn | error | info`
    }),
    componentCard({
      name: 'Segmented',
      meta: '内核 Segmented · 工厂 segmented() · 适配器 RdtSegmented',
      desc: '单选分段器，支持图标项、禁用与只读；键盘方向键切换。',
      variants: [
        variant('基础', mount(Segmented, {
          items: [{ value: 'list', label: '列表' }, { value: 'grid', label: '网格' }, { value: 'tree', label: '树' }],
          defaultValue: 'grid', ariaLabel: '视图'
        }).el),
        variant('带图标', mount(Segmented, {
          items: [{ value: 'dark', label: '深色', icon: 'moon' }, { value: 'light', label: '浅色', icon: 'sun' }],
          defaultValue: 'dark', ariaLabel: '主题'
        }).el),
        variant('disabled', mount(Segmented, {
          items: [{ value: 'a', label: '选项 A' }, { value: 'b', label: '选项 B' }],
          disabled: true, ariaLabel: '禁用'
        }).el)
      ],
      code: `import { mount, Segmented } from '@rinova/devtools'

mount(Segmented, {
  items: [
    { value: 'dark', label: '深色', icon: 'moon' },
    { value: 'light', label: '浅色', icon: 'sun' }
  ],
  defaultValue: 'dark',
  onChange: (value) => setTheme(value)
}, container)`
    }),
    componentCard({
      name: 'Switch',
      meta: '内核 Switch · 工厂 switchControl() · 适配器 RdtSwitch',
      variants: [
        variant('off', mount(Switch, { ariaLabel: '开关' }).el),
        variant('on', mount(Switch, { ariaLabel: '开关', defaultValue: true }).el),
        variant('readonly', mount(Switch, { ariaLabel: '只读', defaultValue: true, readonly: true }).el),
        variant('disabled', mount(Switch, { ariaLabel: '禁用', defaultValue: true, disabled: true }).el)
      ],
      code: `import { mount, Switch } from '@rinova/devtools'

mount(Switch, {
  ariaLabel: '详细日志',
  defaultValue: true,
  onChange: (on) => setVerbose(on)
}, container)`
    }),
    componentCard({
      name: 'Toggle',
      meta: '内核 Toggle · 工厂 toggle() · 适配器 RdtToggle',
      desc: '按压式切换按钮（aria-pressed），适合「固定面板」「自动刷新」这类即时开关。',
      variants: [
        variant('off', mount(Toggle, { label: '固定面板' }).el),
        variant('on', mount(Toggle, { label: '固定面板', defaultValue: true }).el),
        variant('icon-only', mount(Toggle, { icon: 'pip', ariaLabel: '画中画', defaultValue: true }).el),
        variant('sm', mount(Toggle, { label: '小号', size: 'sm' }).el),
        variant('disabled', mount(Toggle, { label: '不可用', disabled: true }).el)
      ],
      code: `import { mount, Toggle } from '@rinova/devtools'

mount(Toggle, {
  label: '固定面板',
  icon: 'pip',                // 可选
  defaultValue: true,
  onChange: (on) => setPinned(on)
}, container)`
    }),
    componentCard({
      name: 'Checkbox',
      meta: '内核 Checkbox · 工厂 checkbox() · 适配器 RdtCheckbox',
      variants: [
        variant('未选', mount(Checkbox, { label: '记住选择' }).el),
        variant('已选', mount(Checkbox, { label: '记住选择', defaultChecked: true }).el),
        variant('半选', mount(Checkbox, { label: '部分选中', indeterminate: true }).el),
        variant('disabled', mount(Checkbox, { label: '不可改', defaultChecked: true, disabled: true }).el)
      ],
      code: `import { mount, Checkbox } from '@rinova/devtools'

mount(Checkbox, {
  label: '记住选择',
  defaultChecked: true,
  onChange: (checked) => persist(checked)
}, container)`
    }),
    componentCard({
      name: 'Radio',
      meta: '内核 Radio · 工厂 radio() · 适配器 RdtRadio',
      variants: [
        variant('同名单选组', h('div', { style: { display: 'flex', gap: '12px' } }, [
          mount(Radio, { label: '本地', name: 'env-demo', value: 'local', defaultChecked: true }).el,
          mount(Radio, { label: '预览', name: 'env-demo', value: 'preview' }).el,
          mount(Radio, { label: '生产', name: 'env-demo', value: 'prod', disabled: true }).el
        ]))
      ],
      code: `import { mount, Radio } from '@rinova/devtools'

mount(Radio, {
  label: '本地',
  name: 'env',                // 同名互斥
  value: 'local',
  onChange: (checked) => checked && setEnv('local')
}, container)`
    }),
    componentCard({
      name: 'CheckboxGroup',
      meta: '内核 CheckboxGroup · 工厂 checkboxGroup() · 适配器 RdtCheckboxGroup',
      variants: [
        variant('horizontal', mount(CheckboxGroup, {
          label: '日志级别',
          options: [
            { value: 'info', label: 'info' },
            { value: 'warn', label: 'warn' },
            { value: 'error', label: 'error' },
            { value: 'debug', label: 'debug', disabled: true }
          ],
          defaultValue: ['info', 'error']
        }).el),
        variant('vertical', mount(CheckboxGroup, {
          label: '列显示',
          orientation: 'vertical',
          options: [
            { value: 'name', label: '名称' },
            { value: 'method', label: '方法' },
            { value: 'ms', label: '耗时' }
          ],
          defaultValue: ['name', 'ms']
        }).el)
      ],
      code: `import { mount, CheckboxGroup } from '@rinova/devtools'

mount(CheckboxGroup, {
  label: '日志级别',
  options: [
    { value: 'info', label: 'info' },
    { value: 'warn', label: 'warn' },
    { value: 'error', label: 'error' }
  ],
  defaultValue: ['info'],
  onChange: (values) => setLevels(values)
}, container)`
    }),
    componentCard({
      name: 'RadioGroup',
      meta: '内核 RadioGroup · 工厂 radioGroup() · 适配器 RdtRadioGroup',
      variants: [
        variant('horizontal', mount(RadioGroup, {
          label: '停靠位置',
          options: [
            { value: 'left', label: '左侧' },
            { value: 'right', label: '右侧' },
            { value: 'bottom', label: '底部' }
          ],
          defaultValue: 'right'
        }).el)
      ],
      code: `import { mount, RadioGroup } from '@rinova/devtools'

mount(RadioGroup, {
  label: '停靠位置',
  options: [{ value: 'left', label: '左侧' }, { value: 'right', label: '右侧' }],
  defaultValue: 'right',
  onChange: (value) => setDock(value)
}, container)`
    }),
    componentCard({
      name: 'Select',
      meta: '内核 Select · 适配器 RdtSelect',
      desc: '下拉单选：分组、搜索、清除、禁用项；弹层跟随主题。',
      variants: [
        variant('分组 + 禁用项', mount(Select, {
          ariaLabel: '环境',
          placeholder: '选择环境',
          defaultValue: 'local',
          options: [
            { value: 'local', label: '本地', group: '开发' },
            { value: 'preview', label: '预览', group: '开发' },
            { value: 'prod', label: '生产', group: '线上', disabled: true }
          ]
        }).el),
        variant('searchable + clearable', mount(Select, {
          ariaLabel: '负责人',
          searchable: true,
          clearable: true,
          placeholder: '选择负责人',
          options: [
            { value: 'liting', label: '李婷' },
            { value: 'wangrui', label: '王锐' },
            { value: 'chenmo', label: '陈默' }
          ]
        }).el),
        variant('disabled', mount(Select, {
          ariaLabel: '禁用', disabled: true, defaultValue: 'local',
          options: [{ value: 'local', label: '本地' }]
        }).el)
      ],
      code: `import { mount, Select } from '@rinova/devtools'

mount(Select, {
  ariaLabel: '环境',
  placeholder: '选择环境',
  searchable: true,
  clearable: true,
  options: [
    { value: 'local', label: '本地', group: '开发' },
    { value: 'prod', label: '生产', group: '线上', disabled: true }
  ],
  onChange: (value) => setEnv(value)
}, container)`
    }),
    componentCard({
      name: 'MultiSelect',
      meta: '内核 MultiSelect · 适配器 RdtMultiSelect',
      variants: [
        variant('基础', mount(MultiSelect, {
          ariaLabel: '标签',
          placeholder: '选择标签',
          defaultValue: ['urgent'],
          options: [
            { value: 'urgent', label: '紧急' },
            { value: 'vip', label: '大客户' },
            { value: 'renewal', label: '续费' }
          ]
        }).el),
        variant('searchable', mount(MultiSelect, {
          ariaLabel: '成员',
          searchable: true,
          placeholder: '选择成员',
          defaultValue: ['liting', 'wangrui'],
          options: [
            { value: 'liting', label: '李婷' },
            { value: 'wangrui', label: '王锐' },
            { value: 'chenmo', label: '陈默' }
          ]
        }).el)
      ],
      code: `import { mount, MultiSelect } from '@rinova/devtools'

mount(MultiSelect, {
  ariaLabel: '标签',
  defaultValue: ['urgent'],
  options: [{ value: 'urgent', label: '紧急' }, { value: 'vip', label: '大客户' }],
  onChange: (values) => setTags(values)
}, container)`
    }),
    componentCard({
      name: 'DatePicker',
      meta: '内核 DatePicker · 适配器 RdtDatePicker',
      desc: '单日与范围两种模式，支持 min/max、清除与只读。',
      variants: [
        variant('单日', mount(DatePicker, { ariaLabel: '选择日期', defaultValue: '2026-12-03' }).el),
        variant('范围', mount(DatePicker, { ariaLabel: '日期范围', range: true }).el),
        variant('disabled', mount(DatePicker, { ariaLabel: '禁用', disabled: true, defaultValue: '2026-12-03' }).el)
      ],
      code: `import { mount, DatePicker } from '@rinova/devtools'

mount(DatePicker, {
  ariaLabel: '交付日期',
  range: true,                // 单日时省略
  min: '2026-01-01',
  clearable: true,
  onChange: (value) => filterByDate(value)
}, container)`
    }),
    componentCard({
      name: 'Field',
      meta: '内核 Field · 工厂 field() · 适配器 RdtField',
      desc: '标签 + 控件 + 提示 / 错误的组合，自动关联无障碍属性。',
      variants: [
        variant('vertical + hint', mount(Field, {
          label: '接口地址',
          control: mount(Input, { defaultValue: 'http://127.0.0.1:8100', mono: true }).el,
          hint: '留空使用当前域'
        }).el, true),
        variant('horizontal', mount(Field, {
          label: '详细日志',
          layout: 'horizontal',
          control: mount(Switch, { ariaLabel: '详细日志', defaultValue: true }).el,
          hint: '开关值持久化到 localStorage'
        }).el, true),
        variant('error', mount(Field, {
          label: '报价单号',
          control: mount(Input, { defaultValue: 'PM-24', mono: true }).el,
          error: '单号格式应为 PM-YYMM-NNN'
        }).el, true)
      ],
      code: `import { mount, Field, Input } from '@rinova/devtools'

mount(Field, {
  label: '接口地址',
  control: mount(Input, { mono: true }).el,
  hint: '留空使用当前域',       // 或 error: '…' 标红
  layout: 'horizontal'        // label 与控件同行
}, container)`
    })
  ])
}

const requestRows = [
  { name: '/api/quotes', method: 'GET', ms: 65 },
  { name: '/api/quotes/PM-2411-042', method: 'PUT', ms: 142 },
  { name: '/api/login', method: 'POST', ms: 231 },
  { name: '/api/summary', method: 'GET', ms: 12 }
]

export function buildDataDisplay(): HTMLElement {
  return componentSection('data-display', '数据展示', '表格、JSON 树、键值对与代码等数据控件。', [
    componentCard({
      name: 'Table',
      meta: '内核 Table · 适配器 RdtTable',
      desc: '排序、行选、列设置、虚拟滚动与自定义单元格渲染。',
      variants: [
        variant('sortable + selectable + columnSettings', mount(Table, {
          ariaLabel: '请求列表',
          columns: [
            { key: 'name', title: '接口', sortable: true },
            {
              key: 'method', title: '方法', width: '64px',
              render: (v) => tag(String(v), v === 'GET' ? 'info' : v === 'POST' ? 'ok' : v === 'PUT' ? 'warn' : 'error')
            },
            { key: 'ms', title: '耗时 (ms)', sortable: true, align: 'right' }
          ],
          rows: requestRows,
          selectable: true,
          dense: true,
          columnSettings: true,
          maxHeight: 170
        }).el, true),
        variant('empty', mount(Table, {
          ariaLabel: '空表',
          columns: [{ key: 'name', title: '接口' }, { key: 'ms', title: '耗时' }],
          rows: [],
          empty: '暂无网络请求',
          dense: true
        }).el, true)
      ],
      code: `import { mount, Table, tag } from '@rinova/devtools'

mount(Table, {
  columns: [
    { key: 'name', title: '接口', sortable: true },
    { key: 'method', title: '方法', render: (v) => tag(String(v), 'info') },
    { key: 'ms', title: '耗时 (ms)', sortable: true, align: 'right' }
  ],
  rows,
  selectable: true,
  dense: true,
  onSelectionChange: (keys) => console.log(keys)
}, container)`
    }),
    componentCard({
      name: 'JsonView',
      meta: '内核 JsonView · 适配器 RdtJsonView',
      desc: '可折叠 JSON 树，语法着色，悬停节点出现「复制路径值」。',
      variants: [
        variant('depth = 1（默认）', mount(JsonView, {
          value: {
            quote: 'PM-2411-042', amount: 386000, won: false,
            customer: { name: '远洋建设', tags: ['vip', 'renewal'] },
            history: [{ at: '2026-12-01', by: '李婷' }]
          }
        }).el, true),
        variant('collapsed', mount(JsonView, { value: { debug: true, level: 'info' }, collapsed: true }).el)
      ],
      code: `import { mount, JsonView } from '@rinova/devtools'

mount(JsonView, {
  value: responseBody,
  depth: 2,                   // 初始展开层数，默认 1
  onCopy: ({ text, ok }) => console.log(text, ok)
}, container)`
    }),
    componentCard({
      name: 'KeyValue',
      meta: '内核 KeyValue · 适配器 RdtKeyValue',
      desc: '元数据键值列表，copyable 项悬停出复制按钮。',
      variants: [
        variant('单列', mount(KeyValue, {
          items: [
            { key: '环境', value: 'local', copyable: true },
            { key: '接口地址', value: 'http://127.0.0.1:8100', copyable: true },
            { key: '请求数', value: 42 },
            { key: '状态', value: '运行中', render: () => tag('运行中', 'ok') }
          ]
        }).el, true),
        variant('两列 compact', mount(KeyValue, {
          columns: 2, compact: true,
          items: [
            { key: '版本', value: '0.11.0' },
            { key: '主题', value: 'emerald' },
            { key: '密度', value: 'md' },
            { key: '端口', value: 5178, copyable: true }
          ]
        }).el, true)
      ],
      code: `import { mount, KeyValue, tag } from '@rinova/devtools'

mount(KeyValue, {
  items: [
    { key: '环境', value: 'local', copyable: true },
    { key: '状态', value: '运行中', render: () => tag('运行中', 'ok') }
  ],
  columns: 2
}, container)`
    }),
    componentCard({
      name: 'CodeEditor',
      meta: '内核 CodeEditor · 适配器 RdtCodeEditor',
      desc: '只读代码视图：行号、语法高亮（json / js / css / html）、搜索与复制工具栏。',
      variants: [
        variant('json + toolbar + search', mount(CodeEditor, {
          language: 'json',
          toolbar: true,
          searchable: true,
          code: JSON.stringify({ quote: 'PM-2411-042', amount: 386000, lines: [{ sku: 'Q355B', qty: 12 }] }, null, 2)
        }).el, true),
        variant('js', mount(CodeEditor, {
          language: 'js',
          lineNumbers: true,
          code: `// 慢请求示例\nconst res = await fetch('/api/slow')\nconsole.log('cost', res.status)`
        }).el, true)
      ],
      code: `import { mount, CodeEditor } from '@rinova/devtools'

mount(CodeEditor, {
  code: JSON.stringify(payload, null, 2),
  language: 'json',           // text | json | js | css | html
  toolbar: true,
  searchable: true
}, container)`
    }),
    componentCard({
      name: 'Tabs',
      meta: '内核 Tabs · 适配器 RdtTabs',
      desc: '顶部 / 左侧两种排布，支持图标、角标与禁用项。',
      variants: [
        variant('top + badge', mount(Tabs, {
          ariaLabel: '数据面板',
          items: [
            { key: 'req', label: '请求', badge: 4, content: demoBox('请求列表') },
            { key: 'json', label: 'JSON', icon: 'terminal', content: demoBox('JSON 树') },
            { key: 'meta', label: '属性', disabled: true, content: '' }
          ]
        }).el, true),
        variant('placement = left', mount(Tabs, {
          ariaLabel: '侧排标签',
          placement: 'left',
          items: [
            { key: 'a', label: '常规', content: demoBox('常规设置') },
            { key: 'b', label: '高级', content: demoBox('高级设置') }
          ]
        }).el, true)
      ],
      code: `import { mount, Tabs } from '@rinova/devtools'

mount(Tabs, {
  items: [
    { key: 'req', label: '请求', badge: 4, content: table.el },
    { key: 'json', label: 'JSON', content: json.el }
  ],
  onChange: (key) => console.log(key)
}, container)`
    }),
    componentCard({
      name: 'Empty',
      meta: '内核 Empty · 工厂 empty() · 适配器 RdtEmpty',
      variants: [
        variant('default', mount(Empty, { text: '没有匹配的网络请求', icon: 'search' }).el, true),
        variant('compact', mount(Empty, { text: '暂无数据', icon: 'box', compact: true }).el),
        variant('with action', mount(Empty, {
          text: '还没有筛选条件',
          icon: 'filter',
          action: mount(Button, { label: '新建筛选', tone: 'primary', size: 'sm' }).el
        }).el, true)
      ],
      code: `import { mount, Empty, Button } from '@rinova/devtools'

mount(Empty, {
  text: '没有匹配的网络请求',
  icon: 'search',
  action: mount(Button, { label: '清除筛选', tone: 'primary' }).el
}, container)`
    })
  ])
}

export function buildLayout(): HTMLElement {
  const railItem = (name: Parameters<typeof icon>[0], label: string, active = false, badge = false) =>
    h('button', {
      class: `rdt-rail__item${active ? ' is-active' : ''}`,
      type: 'button', role: 'tab', 'aria-selected': String(active), 'aria-label': label
    }, [
      icon(name, 15, 1.85),
      badge ? h('span', { class: 'rdt-rail__badge', text: '3', style: { display: 'grid', placeItems: 'center', fontSize: '9px' } }) : null
    ])
  return componentSection('layout', '布局', '面板骨架与容器：工具栏、状态栏、分区、网格、滚动与拖拽分栏。', [
    componentCard({
      name: 'Toolbar',
      meta: '内核 Toolbar · 工厂 toolbar() · 适配器 RdtToolbar',
      variants: [
        variant('title + actions', mount(Toolbar, {
          title: '网络',
          content: mount(Input, { type: 'search', size: 'sm', placeholder: '过滤请求', ariaLabel: '过滤' }).el,
          actions: [
            mount(Button, { icon: 'eraser', label: '', tone: 'ghost', ariaLabel: '清空' }).el,
            mount(Button, { label: '导出', size: 'sm' }).el
          ]
        }).el, true)
      ],
      code: `import { mount, Toolbar, Input, Button } from '@rinova/devtools'

mount(Toolbar, {
  title: '网络',
  content: mount(Input, { type: 'search', size: 'sm' }).el,
  actions: [mount(Button, { label: '导出', size: 'sm' }).el]
}, container)`
    }),
    componentCard({
      name: 'StatusBar',
      meta: '内核 StatusBar · 工厂 statusBar() · 适配器 RdtStatusBar',
      variants: [
        variant('status + detail', mount(StatusBar, {
          status: [icon('activity', 'sm', 2), ' 4 个请求'],
          detail: '共 450 ms · 12 KB'
        }).el, true)
      ],
      code: `import { mount, StatusBar } from '@rinova/devtools'

mount(StatusBar, {
  status: '4 个请求',
  detail: '共 450 ms · 12 KB'
}, container)`
    }),
    componentCard({
      name: 'TitleBar',
      meta: '内核 TitleBar · 适配器 RdtTitleBar',
      desc: '面板标题栏：应用名、环境徽标、页面标题与窗口按钮槽位。',
      variants: [
        variant('local env', mount(TitleBar, {
          appName: 'PoleMoment',
          envLabel: '本地',
          envLocal: true,
          pageTitle: '报价单 PM-2411-042',
          pageSubtitle: '李婷 · 草稿',
          actions: mount(WindowControls, { maximized: false }).el
        }).el, true),
        variant('remote env + maximized', mount(TitleBar, {
          appName: 'PoleMoment',
          envLabel: '预发',
          envLocal: false,
          maximized: true,
          actions: mount(WindowControls, { maximized: true }).el
        }).el, true)
      ],
      code: `import { mount, TitleBar, WindowControls } from '@rinova/devtools'

mount(TitleBar, {
  appName: 'PoleMoment',
  envLabel: '本地',
  envLocal: true,
  pageTitle: '报价单 PM-2411-042',
  actions: mount(WindowControls, { maximized: false }).el
}, container)`
    }),
    componentCard({
      name: 'WindowControls',
      meta: '内核 WindowControls · 适配器 RdtWindowControls',
      variants: [
        variant('normal', mount(WindowControls, { maximized: false }).el),
        variant('maximized', mount(WindowControls, { maximized: true }).el)
      ],
      code: `import { mount, WindowControls } from '@rinova/devtools'

mount(WindowControls, {
  maximized: false,
  onToggleMaximize: () => toggle(),
  onClose: () => devtools.close()
}, container)`
    }),
    componentCard({
      name: 'SideNav',
      meta: '内核 SideNav · 适配器 RdtSideNav',
      desc: '图标侧栏（rdt-rail）：插件入口、角标与底部固定项。',
      variants: [
        variant('items + badge + footer', h('div', { class: 'gal-rail-demo' },
          mount(SideNav, {
            ariaLabel: '调试工具面板',
            items: [
              railItem('activity', '网络', true),
              railItem('terminal', '日志', false, true),
              railItem('database', '存储'),
              railItem('layers', '插件')
            ],
            footer: [railItem('settings', '设置')]
          }).el))
      ],
      code: `import { mount, SideNav, h, icon } from '@rinova/devtools'

const item = (name, label, active = false) =>
  h('button', {
    class: \`rdt-rail__item\${active ? ' is-active' : ''}\`,
    role: 'tab', 'aria-label': label, 'aria-selected': String(active)
  }, icon(name, 15, 1.85))

mount(SideNav, {
  items: [item('activity', '网络', true), item('database', '存储')],
  footer: [item('settings', '设置')]
}, container)`
    }),
    componentCard({
      name: 'Section',
      meta: '内核 Section · 工厂 section() · 适配器 RdtSection',
      variants: [
        variant('plain', mount(Section, {
          title: '请求详情',
          content: demoBox('内容区')
        }).el, true),
        variant('collapsible', mount(Section, {
          title: '响应头（可折叠）',
          collapsible: true,
          content: demoBox('Headers…')
        }).el, true)
      ],
      code: `import { mount, Section } from '@rinova/devtools'

mount(Section, {
  title: '响应头',
  collapsible: true,
  defaultOpen: false,
  content: headersNode
}, container)`
    }),
    componentCard({
      name: 'ScrollArea',
      meta: '内核 ScrollArea · 工厂 scrollArea() · 适配器 RdtScrollArea',
      variants: [
        variant('maxHeight = 96', mount(ScrollArea, {
          maxHeight: 96,
          ariaLabel: '日志',
          content: Array.from({ length: 12 }, (_, i) =>
            h('div', { style: { padding: '4px 8px', fontSize: 'var(--rdt-text-xs)', color: 'var(--rdt-text-secondary)' }, text: `[12:0${i % 10}] GET /api/quotes/${i} 200 · ${12 + i * 7}ms` }))
        }).el, true)
      ],
      code: `import { mount, ScrollArea } from '@rinova/devtools'

mount(ScrollArea, {
  maxHeight: 240,
  content: listNode
}, container)`
    }),
    componentCard({
      name: 'Splitter',
      meta: '内核 Splitter · 适配器 RdtSplitter',
      desc: '可拖拽分隔条，支持方向键与 min/max 约束。',
      variants: [
        variant('horizontal（可拖）', mount(Splitter, {
          height: 140,
          first: demoBox('列表'),
          second: demoBox('详情'),
          defaultSize: 38,
          minSize: 20,
          maxSize: 80
        }).el, true)
      ],
      code: `import { mount, Splitter } from '@rinova/devtools'

mount(Splitter, {
  first: listEl,
  second: detailEl,
  defaultSize: 40,            // 百分比
  minSize: 20,
  maxSize: 80,
  onResize: (size) => storage.set('layout', size)
}, container)`
    }),
    componentCard({
      name: 'Grid',
      meta: '内核 Grid / GridItem · 工厂 grid() / gridItem() · 适配器 RdtGrid / RdtGridItem',
      desc: '二维网格容器：支持固定列数、自定义轨道、minColumnWidth 响应式自适应列，配合 GridItem 跨列 / 通栏 / 跨行。',
      variants: [
        variant('columns = 3 + colSpan', mount(Grid, {
          columns: 3,
          gap: 'sm',
          content: [
            mount(GridItem, { colSpan: 'full', content: demoBox('通栏 colSpan="full"', 'var(--rdt-accent-soft)') }).el,
            mount(GridItem, { colSpan: 2, content: demoBox('跨 2 列 colSpan=2') }).el,
            demoBox('1 列'),
            demoBox('1 列'),
            demoBox('1 列'),
            demoBox('1 列')
          ]
        }).el, true),
        variant('minColumnWidth = 110（自适应列数）', mount(Grid, {
          minColumnWidth: 110,
          gap: 'sm',
          content: ['请求数 42', '成功率 98%', '平均耗时 64ms', '错误 1'].map((text) => demoBox(text))
        }).el, true)
      ],
      code: `import { mount, Grid, GridItem } from '@rinova/devtools'

mount(Grid, {
  columns: 3,                 // 或 minColumnWidth: 140 自动适配面板宽度
  gap: 'md',                  // 'none' | 'xs' | 'sm' | 'md' | 'lg' | number
  content: [
    mount(GridItem, { colSpan: 'full', content: headerEl }).el,
    mount(GridItem, { colSpan: 2, content: mainEl }).el,
    sideEl
  ]
}, container)`
    })
  ])
}

export function buildOverlays(): HTMLElement {
  return componentSection('overlays', '浮层', '提示、浮层、菜单与对话框；弹层挂载在最近的 .rdt-root 内，跟随主题。', [
    componentCard({
      name: 'Tooltip',
      meta: '内核 Tooltip · 适配器 RdtTooltip',
      variants: [
        variant('bottom（默认）', mount(Tooltip, { label: '悬停查看', text: '复制最近一条请求的 cURL' }).el),
        variant('top', mount(Tooltip, { label: 'placement top', text: '向上弹出', placement: 'top' }).el),
        variant('自定义触发器', mount(Tooltip, {
          trigger: h('span', { style: { color: 'var(--rdt-accent-text)', cursor: 'help', borderBottom: '1px dashed var(--rdt-accent-border)' }, text: '什么是 storagePrefix？' }),
          text: 'localStorage 键的命名空间前缀'
        }).el)
      ],
      code: `import { mount, Tooltip } from '@rinova/devtools'

mount(Tooltip, {
  label: '悬停查看',          // 默认渲染幽灵按钮
  text: '复制最近一条请求的 cURL',
  placement: 'top'            // top | bottom | left | right | auto
}, container)`
    }),
    componentCard({
      name: 'Popover',
      meta: '内核 Popover · 适配器 RdtPopover',
      variants: [
        variant('基础', mount(Popover, {
          label: '打开浮层',
          content: h('div', { style: { padding: '4px 2px', maxWidth: '220px', fontSize: 'var(--rdt-text-xs)' } }, [
            h('strong', { text: '慢请求阈值' }),
            h('p', { style: { color: 'var(--rdt-text-secondary)', margin: '4px 0 0' }, text: '超过 800ms 的请求会标记为慢请求。' })
          ])
        }).el),
        variant('placement right', mount(Popover, {
          label: '右侧浮层',
          placement: 'right',
          content: '支持任意 Node 内容'
        }).el)
      ],
      code: `import { mount, Popover } from '@rinova/devtools'

mount(Popover, {
  label: '打开浮层',
  content: detailNode,        // string 或 Node
  onClose: (reason) => console.log(reason)
}, container)`
    }),
    componentCard({
      name: 'ContextMenu',
      meta: '内核 ContextMenu · 适配器 RdtContextMenu',
      variants: [
        variant('基础（含分隔 / 禁用 / 危险）', mount(ContextMenu, {
          label: '操作菜单',
          items: [
            { value: 'copy', label: '复制 cURL', icon: 'copy' },
            { value: 'replay', label: '重放请求', icon: 'play' },
            { divider: true },
            { value: 'mock', label: 'Mock（演示禁用）', disabled: true },
            { value: 'clear', label: '清空列表', icon: 'trash', danger: true }
          ],
          onSelect: () => {}
        }).el)
      ],
      code: `import { mount, ContextMenu } from '@rinova/devtools'

mount(ContextMenu, {
  label: '操作菜单',
  items: [
    { value: 'copy', label: '复制 cURL', icon: 'copy' },
    { divider: true },
    { value: 'clear', label: '清空列表', icon: 'trash', danger: true }
  ],
  onSelect: (value) => run(value)
}, container)`
    }),
    componentCard({
      name: 'Dialog',
      meta: '内核 Dialog · 适配器 RdtDialog',
      desc: '确认 / 信息对话框；modal=panel 时只遮罩面板区域。',
      variants: [
        variant('确认框', mount(Dialog, {
          label: '打开确认框',
          title: '删除报价单',
          content: '删除后不可恢复，确定继续？',
          onClose: () => {}
        }).el),
        variant('危险确认', mount(Dialog, {
          label: '危险操作',
          title: '清空日志',
          content: '将清空当前采集到的全部日志。',
          confirmTone: 'danger',
          confirmLabel: '清空',
          onClose: () => {}
        }).el),
        variant('hideCancel', mount(Dialog, {
          label: '通知',
          title: '已导出',
          content: 'HAR 文件已保存到下载目录。',
          hideCancel: true,
          confirmLabel: '知道了',
          onClose: () => {}
        }).el)
      ],
      code: `import { mount, Dialog } from '@rinova/devtools'

mount(Dialog, {
  label: '打开确认框',
  title: '删除报价单',
  content: '删除后不可恢复，确定继续？',
  confirmTone: 'danger',
  onClose: (result) => result === 'confirm' && remove()
}, container)`
    })
  ])
}
