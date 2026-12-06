export type ComponentGroupId = 'form' | 'data' | 'layout' | 'overlay'

export interface ComponentApiRow {
  prop: string
  type: string
  defaultVal: string
  defaultValEn?: string
  desc: string
  descEn: string
}

export interface ComponentMeta {
  id: string
  name: string
  zhName: string
  adapterName: string
  group: ComponentGroupId
  summary: string
  summaryEn: string
  boundaryNote?: string
  boundaryNoteEn?: string
  a11yKeys: string[]
  a11yKeysEn?: string[]
  api: ComponentApiRow[]
}

export const COMPONENT_GROUPS: ReadonlyArray<{ id: ComponentGroupId; labelZh: string; labelEn: string; count: number }> = [
  { id: 'form', labelZh: '表单控件', labelEn: 'Form Controls', count: 15 },
  { id: 'data', labelZh: '数据展示', labelEn: 'Data Display', count: 7 },
  { id: 'layout', labelZh: '布局', labelEn: 'Layout', count: 9 },
  { id: 'overlay', labelZh: '浮层', labelEn: 'Overlays', count: 4 }
]

export const COMPONENTS_CATALOG: readonly ComponentMeta[] = [
  // ---------- 1. 表单控件 (15) ----------
  {
    id: 'button',
    name: 'Button',
    zhName: '按钮',
    adapterName: 'RdtButton',
    group: 'form',
    summary: '触发一次性即时动作或危险二次确认动作，支持四种语气、两档尺寸、加载态与防跳变叠层占位。',
    summaryEn: 'Triggers immediate one-shot actions or two-step danger confirmations with 4 tones, 2 sizes, loading state, and zero-shift overlay layout.',
    boundaryNote: '一次性动作选 Button；需要保持开/关锁存状态的工具栏控制选 Toggle；表单偏好开关选 Switch。',
    boundaryNoteEn: 'Use Button for one-shot actions; use Toggle for latched toolbar states; use Switch for form preference booleans.',
    a11yKeys: ['Enter', 'Space', 'Esc (取消确认态)'],
    a11yKeysEn: ['Enter', 'Space', 'Esc (Cancel confirm)'],
    api: [
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: '按钮文本；空字符串时自动呈现仅图标方形形态',
        descEn: 'Button label; renders as a square icon-only button when empty'
      },
      {
        prop: 'tone',
        type: "'default' | 'primary' | 'danger' | 'ghost'",
        defaultVal: "'default'",
        desc: '语义语气，primary 专用于主动作',
        descEn: 'Semantic tone; primary is reserved for primary actions'
      },
      {
        prop: 'size',
        type: "'sm' | 'md'",
        defaultVal: "'md'",
        desc: '控件高度档位',
        descEn: 'Control height scale'
      },
      {
        prop: 'confirm',
        type: 'boolean | string',
        defaultVal: 'false',
        desc: '防跳变两段式确认，传字符串可自定义确认文案',
        descEn: 'Zero-shift two-step confirmation; pass a string to customize confirm label'
      },
      {
        prop: 'loading / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '加载等待（自动设置 aria-busy）与禁用状态',
        descEn: 'Loading spinner (sets aria-busy) and disabled state'
      },
      {
        prop: 'onClick',
        type: '(event: MouseEvent) => void',
        defaultVal: '—',
        desc: '点击回调；确认态下第二次点击才触发',
        descEn: 'Click handler; fires on second click when confirm is enabled'
      }
    ]
  },
  {
    id: 'input',
    name: 'Input',
    zhName: '单行输入框',
    adapterName: 'RdtInput',
    group: 'form',
    summary: '内凹槽单行文本/搜索输入控件，支持前置图标、一键清除、等宽字体、双环焦点与只读虚线态。',
    summaryEn: 'Recessed single-line text/search input with prefix icon, clear button, monospace mode, dual-ring focus, and dashed readonly state.',
    a11yKeys: ['Tab', 'Enter (触发 onEnter)'],
    a11yKeysEn: ['Tab', 'Enter (Triggers onEnter)'],
    api: [
      {
        prop: 'value / defaultValue',
        type: 'string',
        defaultVal: "''",
        desc: '受控值或非受控初始值',
        descEn: 'Controlled value or uncontrolled initial value'
      },
      {
        prop: 'type',
        type: "'text' | 'search' | 'password' | 'number' | ...",
        defaultVal: "'text'",
        desc: '原生输入类型',
        descEn: 'Native input type'
      },
      {
        prop: 'prefixIcon / clearable',
        type: 'IconName / boolean',
        defaultVal: '—',
        desc: '左侧语义图标与有值时显示的清除按钮',
        descEn: 'Leading semantic icon and clear button when non-empty'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读态可聚焦选中复制（虚线框），禁用态不可交互',
        descEn: 'Readonly stays focusable and selectable (dashed border); disabled blocks interaction'
      },
      {
        prop: 'onInput / onChange / onEnter',
        type: '(value: string) => void',
        defaultVal: '—',
        desc: '输入、提交变更与回车回调',
        descEn: 'Input, change commit, and Enter key callbacks'
      }
    ]
  },
  {
    id: 'textarea',
    name: 'Textarea',
    zhName: '多行文本框',
    adapterName: 'RdtTextarea',
    group: 'form',
    summary: '支持多行文本、JSON 载荷或脚本片段录入，内置主题化细滚动条与只读虚线识别。',
    summaryEn: 'Multi-line text input for JSON payloads or script snippets with themed thin scrollbars and dashed readonly indicator.',
    a11yKeys: ['Tab', 'Shift+Tab'],
    api: [
      {
        prop: 'value / defaultValue',
        type: 'string',
        defaultVal: "''",
        desc: '受控或初始多行内容',
        descEn: 'Controlled or initial multi-line content'
      },
      {
        prop: 'rows',
        type: 'number',
        defaultVal: '3',
        desc: '初始可见行数',
        descEn: 'Initial visible row count'
      },
      {
        prop: 'mono',
        type: 'boolean',
        defaultVal: 'false',
        desc: '是否启用等宽字体（适合请求体与配置文本）',
        descEn: 'Enable monospace font (ideal for request bodies and configs)'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读保持文本清晰可拖选复制，禁用不可聚焦',
        descEn: 'Readonly keeps text crisp and selectable; disabled removes focusability'
      },
      {
        prop: 'onInput / onChange',
        type: '(value: string) => void',
        defaultVal: '—',
        desc: '内容输入与失焦变更事件',
        descEn: 'Input and blur change callbacks'
      }
    ]
  },
  {
    id: 'tag',
    name: 'Tag',
    zhName: '语义标签',
    adapterName: 'RdtTag',
    group: 'form',
    summary: '微透明柔底与 1px 语义边框构建的紧凑状态徽标，提供五种语义色调。',
    summaryEn: 'Compact status badge with subtle tinted background and 1px semantic border across 5 tones.',
    a11yKeys: ['无交互聚焦（纯展示标记）'],
    a11yKeysEn: ['Non-interactive (Display only)'],
    api: [
      {
        prop: 'text',
        type: 'string',
        defaultVal: '—',
        desc: '标签文本内容',
        descEn: 'Tag text content'
      },
      {
        prop: 'tone',
        type: "'neutral' | 'ok' | 'warn' | 'error' | 'info'",
        defaultVal: "'neutral'",
        desc: '语义色彩级别',
        descEn: 'Semantic color tone'
      }
    ]
  },
  {
    id: 'segmented',
    name: 'Segmented',
    zhName: '分段控制器',
    adapterName: 'RdtSegmented',
    group: 'form',
    summary: '多选一紧凑互斥切换条，带浮起胶囊指示块，常用于工具栏快速筛选（全部 / 失败 / 慢请求）。',
    summaryEn: 'Compact single-choice segmented switch with a raised pill indicator, great for toolbar filters (All / Failed / Slow).',
    boundaryNote: '2~5 个短文本互斥项且需平铺一屏切换选 Segmented；选项较多或空间受限选 Select。',
    boundaryNoteEn: 'Use Segmented for 2–5 short mutually exclusive items visible at once; use Select when options grow or space is tight.',
    a11yKeys: ['← / →', '↑ / ↓', 'Home / End'],
    api: [
      {
        prop: 'items',
        type: 'Array<{ value, label, icon? }>',
        defaultVal: '—',
        desc: '分段选项列表',
        descEn: 'Segment option list'
      },
      {
        prop: 'value / defaultValue',
        type: 'string',
        defaultVal: '首项',
        defaultValEn: 'First item',
        desc: '受控或默认选中值',
        descEn: 'Controlled or default selected value'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读虚线槽锁定切换；disabled 降淡不可点击',
        descEn: 'Readonly locks selection with dashed track; disabled dims and blocks clicks'
      },
      {
        prop: 'onChange',
        type: '(value: string) => void',
        defaultVal: '—',
        desc: '切换选中项时触发',
        descEn: 'Triggered when selected item changes'
      }
    ]
  },
  {
    id: 'switch',
    name: 'Switch',
    zhName: '表单开关',
    adapterName: 'RdtSwitch',
    group: 'form',
    summary: '用于设置项与配置表单的经典滑块布尔开关，清晰区分禁用开/关状态与只读外环。',
    summaryEn: 'Classic boolean slider switch for settings and config forms, with distinct disabled on/off visuals and readonly ring.',
    boundaryNote: '放在设置行或 Field 表单里用 Switch；放在工具栏作为功能键帽用 Toggle。',
    boundaryNoteEn: 'Use Switch inside settings rows or Field forms; use Toggle as a latched keycap in toolbars.',
    a11yKeys: ['Space', 'Enter'],
    api: [
      {
        prop: 'ariaLabel',
        type: 'string',
        defaultVal: '—',
        desc: '必填无障碍名称（Switch 自身不含外部标签文字）',
        descEn: 'Required accessible name (Switch renders without external label text)'
      },
      {
        prop: 'value / defaultValue',
        type: 'boolean',
        defaultVal: 'false',
        desc: '开关状态',
        descEn: 'Switch boolean state'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读保持可读可聚焦但不切换；disabled 降淡',
        descEn: 'Readonly remains crisp and focusable without toggling; disabled dims'
      },
      {
        prop: 'onChange',
        type: '(value: boolean) => void',
        defaultVal: '—',
        desc: '状态切换回调',
        descEn: 'State change callback'
      }
    ]
  },
  {
    id: 'toggle',
    name: 'Toggle',
    zhName: '锁存开关',
    adapterName: 'RdtToggle',
    group: 'form',
    summary: '硬件锁存型二态开关：带文案右侧内嵌微拨动轨，仅图标底部内嵌 LED 状态灯槽。',
    summaryEn: 'Hardware-style latching toggle: inline micro rocker track with label, or bottom LED slot in icon-only mode.',
    boundaryNote: '一次性动作选 Button；工具栏持续性状态（如录制/保留日志/置顶）选 Toggle；设置项开关选 Switch。',
    boundaryNoteEn: 'Use Button for one-shot actions; Toggle for persistent toolbar states (Record / Preserve Log); Switch for settings forms.',
    a11yKeys: ['Space', 'Enter', 'aria-pressed'],
    api: [
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: '可见文案；省略时进入仅图标 LED 灯槽形态',
        descEn: 'Visible text label; omit for icon-only LED slot variant'
      },
      {
        prop: 'icon',
        type: 'IconName',
        defaultVal: '—',
        desc: '内置 lucide 图标名',
        descEn: 'Built-in lucide icon name'
      },
      {
        prop: 'value / defaultValue',
        type: 'boolean',
        defaultVal: 'false',
        desc: '受控或默认锁存开态',
        descEn: 'Controlled or default latched state'
      },
      {
        prop: 'size',
        type: "'sm' | 'md'",
        defaultVal: "'md'",
        desc: '紧凑/标准尺寸档位',
        descEn: 'Compact / standard size variant'
      },
      {
        prop: 'readonly / loading / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读锁定 / 异步旋转不抖动 / 禁用态',
        descEn: 'Readonly lock / stable async spinner / disabled state'
      },
      {
        prop: 'onChange',
        type: '(value: boolean) => void',
        defaultVal: '—',
        desc: '切换开态回调',
        descEn: 'Pressed state change callback'
      }
    ]
  },
  {
    id: 'checkbox',
    name: 'Checkbox',
    zhName: '复选框',
    adapterName: 'RdtCheckbox',
    group: 'form',
    summary: '支持选中、未选与半选（indeterminate）三态，整行标签热区、双环焦点与只读虚线框。',
    summaryEn: 'Tri-state checkbox (checked, unchecked, indeterminate) with full-row hit target, dual-ring focus, and dashed readonly box.',
    a11yKeys: ['Space'],
    api: [
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: '选项说明文字',
        descEn: 'Option label text'
      },
      {
        prop: 'checked / defaultChecked',
        type: 'boolean',
        defaultVal: 'false',
        desc: '受控或默认勾选状态',
        descEn: 'Controlled or default checked state'
      },
      {
        prop: 'indeterminate',
        type: 'boolean',
        defaultVal: 'false',
        desc: '半选状态（用于全选联动）',
        descEn: 'Indeterminate state for select-all coordination'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读锁定；禁用不可改选',
        descEn: 'Readonly lock; disabled blocks changes'
      },
      {
        prop: 'onChange',
        type: '(checked: boolean) => void',
        defaultVal: '—',
        desc: '勾选变化回调',
        descEn: 'Checked state change callback'
      }
    ]
  },
  {
    id: 'radio',
    name: 'Radio',
    zhName: '单选框',
    adapterName: 'RdtRadio',
    group: 'form',
    summary: '圆形互斥单选控件，选中中心点高对比呈现，支持双环焦点与只读虚线圆。',
    summaryEn: 'Circular mutually exclusive radio button with high-contrast center dot, dual-ring focus, and dashed readonly ring.',
    a11yKeys: ['Space', '↑ / ↓ / ← / →'],
    api: [
      {
        prop: 'name',
        type: 'string',
        defaultVal: '—',
        desc: '必填单选分组名',
        descEn: 'Required radio group name'
      },
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: '选项标签文本',
        descEn: 'Option label text'
      },
      {
        prop: 'checked / defaultChecked',
        type: 'boolean',
        defaultVal: 'false',
        desc: '选中状态',
        descEn: 'Selected state'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读与禁用状态',
        descEn: 'Readonly and disabled states'
      },
      {
        prop: 'onChange',
        type: '(checked: boolean) => void',
        defaultVal: '—',
        desc: '被选中时触发',
        descEn: 'Triggered when selected'
      }
    ]
  },
  {
    id: 'checkbox-group',
    name: 'CheckboxGroup',
    zhName: '复选框组',
    adapterName: 'RdtCheckboxGroup',
    group: 'form',
    summary: '基于 fieldset/legend 语义的多选组合容器，支持水平自动换行、垂直排布与组级只读/禁用。',
    summaryEn: 'Semantic fieldset/legend multi-checkbox container with horizontal wrap, vertical stack, and group-level readonly/disabled.',
    a11yKeys: ['Tab', 'Space'],
    api: [
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: 'fieldset 图例标题',
        descEn: 'Fieldset legend title'
      },
      {
        prop: 'options',
        type: 'ChoiceGroupOption[]',
        defaultVal: '—',
        desc: '可选项（支持单项 disabled）',
        descEn: 'Selectable options (supports per-item disabled)'
      },
      {
        prop: 'value / defaultValue',
        type: 'readonly string[]',
        defaultVal: '[]',
        desc: '已选值数组',
        descEn: 'Array of selected values'
      },
      {
        prop: 'orientation',
        type: "'horizontal' | 'vertical'",
        defaultVal: "'vertical'",
        desc: '排列方向',
        descEn: 'Layout direction'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '整组只读或禁用',
        descEn: 'Group-wide readonly or disabled'
      },
      {
        prop: 'onChange',
        type: '(values: string[]) => void',
        defaultVal: '—',
        desc: '选中数组变化回调',
        descEn: 'Selected values change callback'
      }
    ]
  },
  {
    id: 'radio-group',
    name: 'RadioGroup',
    zhName: '单选框组',
    adapterName: 'RdtRadioGroup',
    group: 'form',
    summary: '互斥单选组容器，自动生成唯一组名管理上下左右方向键焦点移动与组级只读态。',
    summaryEn: 'Mutually exclusive radio group container with auto-generated group name, arrow-key navigation, and group-level readonly.',
    a11yKeys: ['↑ / ↓', '← / →', 'Space'],
    api: [
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: '分组标题',
        descEn: 'Group legend title'
      },
      {
        prop: 'options',
        type: 'ChoiceGroupOption[]',
        defaultVal: '—',
        desc: '互斥可选项',
        descEn: 'Mutually exclusive options'
      },
      {
        prop: 'value / defaultValue',
        type: 'string | null',
        defaultVal: 'null',
        desc: '当前选中值',
        descEn: 'Currently selected value'
      },
      {
        prop: 'orientation',
        type: "'horizontal' | 'vertical'",
        defaultVal: "'vertical'",
        desc: '排布方向',
        descEn: 'Layout direction'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读保持原选中项不可清空',
        descEn: 'Readonly keeps current selection locked'
      },
      {
        prop: 'onChange',
        type: '(value: string | null) => void',
        defaultVal: '—',
        desc: '选中值变化回调',
        descEn: 'Selected value change callback'
      }
    ]
  },
  {
    id: 'select',
    name: 'Select',
    zhName: '单选下拉',
    adapterName: 'RdtSelect',
    group: 'form',
    summary: '带弹出浮层的单选选择器，支持选项分组、内置搜索过滤、可清除及只读展开查看提示。',
    summaryEn: 'Single-select dropdown with option groups, built-in search filtering, clearable state, and readonly inspect mode.',
    a11yKeys: ['Enter / ↓ (展开)', '↑ / ↓', 'Esc (收起)'],
    a11yKeysEn: ['Enter / ↓ (Open)', '↑ / ↓', 'Esc (Close)'],
    api: [
      {
        prop: 'ariaLabel',
        type: 'string',
        defaultVal: '—',
        desc: '无障碍名称',
        descEn: 'Accessible label'
      },
      {
        prop: 'options',
        type: 'SelectOption[]',
        defaultVal: '—',
        desc: '选项列表（支持 group 分组与 disabled）',
        descEn: 'Option list (supports group headers and disabled items)'
      },
      {
        prop: 'value / defaultValue',
        type: 'string | null',
        defaultVal: 'null',
        desc: '选中值',
        descEn: 'Selected value'
      },
      {
        prop: 'searchable / clearable',
        type: 'boolean',
        defaultVal: 'false',
        desc: '浮层搜索与一键清除',
        descEn: 'In-menu search filter and clear button'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读允许打开查看选项，浮层顶部显示「只读」标签',
        descEn: 'Readonly allows opening list to inspect options with a Readonly badge'
      },
      {
        prop: 'onChange',
        type: '(value: string | null) => void',
        defaultVal: '—',
        desc: '选择或清除后触发',
        descEn: 'Triggered on selection or clear'
      }
    ]
  },
  {
    id: 'multi-select',
    name: 'MultiSelect',
    zhName: '多选下拉',
    adapterName: 'RdtMultiSelect',
    group: 'form',
    summary: '支持多选计数摘要、连续勾选不关闭浮层、内置搜索与只读展开查看。',
    summaryEn: 'Multi-select dropdown with summary count, continuous check without closing popup, search filter, and readonly inspection.',
    a11yKeys: ['Enter / ↓', '↑ / ↓', 'Space (勾选)', 'Esc'],
    a11yKeysEn: ['Enter / ↓', '↑ / ↓', 'Space (Toggle)', 'Esc'],
    api: [
      {
        prop: 'ariaLabel',
        type: 'string',
        defaultVal: '—',
        desc: '无障碍名称',
        descEn: 'Accessible label'
      },
      {
        prop: 'options',
        type: 'SelectOption[]',
        defaultVal: '—',
        desc: '多选可选项',
        descEn: 'Selectable option items'
      },
      {
        prop: 'value / defaultValue',
        type: 'readonly string[]',
        defaultVal: '[]',
        desc: '当前选中键值数组',
        descEn: 'Array of selected keys'
      },
      {
        prop: 'searchable / clearable',
        type: 'boolean',
        defaultVal: 'false',
        desc: '关键词过滤与一键清空',
        descEn: 'Keyword filter and clear-all action'
      },
      {
        prop: 'readonly / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读态隐藏清除按钮且禁止勾选',
        descEn: 'Readonly hides clear button and prevents toggling'
      },
      {
        prop: 'onChange',
        type: '(value: string[]) => void',
        defaultVal: '—',
        desc: '多选数组变更回调',
        descEn: 'Selected array change callback'
      }
    ]
  },
  {
    id: 'date-picker',
    name: 'DatePicker',
    zhName: '日期选择器',
    adapterName: 'RdtDatePicker',
    group: 'form',
    summary: '支持单日与日期区间选择，悬浮日历支持日/月/年三级切换、上下限禁用与只读查看。',
    summaryEn: 'Single-date and date-range picker with day/month/year calendar views, min/max bounds, and readonly browsing.',
    a11yKeys: ['Enter / ↓ (打开日历)', '← / → / ↑ / ↓', 'Esc'],
    a11yKeysEn: ['Enter / ↓ (Open calendar)', '← / → / ↑ / ↓', 'Esc'],
    api: [
      {
        prop: 'ariaLabel',
        type: 'string',
        defaultVal: '—',
        desc: '无障碍标签',
        descEn: 'Accessible label'
      },
      {
        prop: 'range',
        type: 'boolean',
        defaultVal: 'false',
        desc: '是否启用开始~结束区间模式',
        descEn: 'Enable start–end date range selection'
      },
      {
        prop: 'value / defaultValue',
        type: 'string | [start, end] | null',
        defaultVal: 'null',
        desc: 'YYYY-MM-DD 格式日期或区间元组',
        descEn: 'YYYY-MM-DD date string or range tuple'
      },
      {
        prop: 'min / max',
        type: 'string',
        defaultVal: '—',
        desc: '可选日期边界',
        descEn: 'Selectable min/max date bounds'
      },
      {
        prop: 'readonly / clearable / disabled',
        type: 'boolean',
        defaultVal: 'false',
        desc: '只读态可浏览日历但顶部标「只读」且不可改选',
        descEn: 'Readonly allows browsing calendar with Readonly badge without modifying value'
      },
      {
        prop: 'onChange',
        type: '(value: DatePickerValue) => void',
        defaultVal: '—',
        desc: '日期选定回调',
        descEn: 'Date selection callback'
      }
    ]
  },
  {
    id: 'field',
    name: 'Field',
    zhName: '表单字段容器',
    adapterName: 'RdtField',
    group: 'form',
    summary: '将标签、控件、提示文案与错误校验绑定在一起，自动关联 label for 与 aria-describedby。',
    summaryEn: 'Binds label, control, hint, and validation error with automatic `for` and `aria-describedby` wiring.',
    a11yKeys: ['点击 label 自动聚焦内部首个控件'],
    a11yKeysEn: ['Clicking label focuses first inner control'],
    api: [
      {
        prop: 'label',
        type: 'string',
        defaultVal: '—',
        desc: '字段标题文本',
        descEn: 'Field label text'
      },
      {
        prop: 'control',
        type: 'Node',
        defaultVal: '—',
        desc: '受管表单控件节点',
        descEn: 'Managed form control node'
      },
      {
        prop: 'layout',
        type: "'vertical' | 'horizontal'",
        defaultVal: "'vertical'",
        desc: '标签与控件排布方向',
        descEn: 'Label and control layout orientation'
      },
      {
        prop: 'hint / error',
        type: 'string',
        defaultVal: '—',
        desc: '辅助说明与校验报错红字（有 error 时优先显示 error）',
        descEn: 'Helper hint and error message (error takes precedence over hint)'
      }
    ]
  },

  // ---------- 2. 数据展示 (7) ----------
  {
    id: 'table',
    name: 'Table',
    zhName: '数据表格',
    adapterName: 'RdtTable',
    group: 'data',
    summary: '支持固定表头、排序、列宽拖拽、虚拟滚动、列表键盘导航以及表头右端显性列设置入口。',
    summaryEn: 'Sticky-header data table with sorting, column resize guide, virtual scrolling, keyboard navigation, and visible column settings.',
    a11yKeys: ['↑ / ↓ (行导航)', 'Shift+F10 / 右键 (列设置)', 'Enter / Space (触发排序/激活)'],
    a11yKeysEn: ['↑ / ↓ (Row nav)', 'Shift+F10 / Right-click (Columns)', 'Enter / Space (Sort / Activate)'],
    api: [
      {
        prop: 'columns / rows',
        type: 'TableColumn[] / Row[]',
        defaultVal: '—',
        desc: '列定义（含 width/sortable/align/render）与行数据',
        descEn: 'Column definitions (width/sortable/align/render) and row data'
      },
      {
        prop: 'rowKey',
        type: 'string | ((row) => key)',
        defaultVal: "'id'",
        desc: '行唯一标识',
        descEn: 'Unique row key accessor'
      },
      {
        prop: 'columnSettings',
        type: 'boolean',
        defaultVal: 'true',
        desc: '控制表头右端可见列设置图标、右键与 Shift+F10 入口',
        descEn: 'Controls visible header column settings trigger, context menu, and Shift+F10'
      },
      {
        prop: 'activeRowKey / dense / maxHeight',
        type: 'TableRowKey / boolean / number',
        defaultVal: '—',
        desc: '当前选中行、紧凑模式与纵向滚动限高（主题化细滚动条）',
        descEn: 'Active row key, dense mode, and max vertical height with themed scrollbar'
      },
      {
        prop: 'virtual',
        type: 'boolean | TableVirtualOptions',
        defaultVal: 'false',
        desc: '千行数据虚拟滚动渲染',
        descEn: 'Virtual scrolling for thousands of rows'
      },
      {
        prop: 'onSortChange / onRowClick',
        type: 'callback',
        defaultVal: '—',
        desc: '排序变更与行点击回调',
        descEn: 'Sort change and row click callbacks'
      }
    ]
  },
  {
    id: 'json-view',
    name: 'JsonView',
    zhName: 'JSON 树视图',
    adapterName: 'RdtJsonView',
    group: 'data',
    summary: '语法着色结构树，支持节点展开/折叠、悬停复制值与路径、以及大数组分页定高与固定底部分页条。',
    summaryEn: 'Syntax-highlighted JSON tree with expand/collapse, hover copy value/path, and fixed-height array pagination.',
    a11yKeys: ['← / → (折叠/展开)', '↑ / ↓'],
    a11yKeysEn: ['← / → (Collapse / Expand)', '↑ / ↓'],
    api: [
      {
        prop: 'value',
        type: 'unknown',
        defaultVal: '—',
        desc: '任意 JSON 数据、Error、Date 或大数组',
        descEn: 'Any JSON value, Error, Date, or large array'
      },
      {
        prop: 'depth',
        type: 'number',
        defaultVal: '1',
        desc: '初始自动展开层级深度',
        descEn: 'Initial auto-expanded depth'
      },
      {
        prop: 'collapsed',
        type: 'boolean',
        defaultVal: 'false',
        desc: '是否默认折叠根节点',
        descEn: 'Collapse root node by default'
      },
      {
        prop: 'onCopy',
        type: '(result: CopyResult) => void',
        defaultVal: '—',
        desc: '复制节点值或 JSONPath 后的回调',
        descEn: 'Callback after copying node value or JSONPath'
      }
    ]
  },
  {
    id: 'key-value',
    name: 'KeyValue',
    zhName: '键值对网格',
    adapterName: 'RdtKeyValue',
    group: 'data',
    summary: '固定键宽的双列或多列元数据展示网格，长值单行截断同时保留完整值复制能力。',
    summaryEn: 'Fixed-key metadata grid supporting single or multi-column layout, single-line truncation, and full-value copy.',
    a11yKeys: ['Tab (聚焦行尾复制按钮)'],
    a11yKeysEn: ['Tab (Focus row copy button)'],
    api: [
      {
        prop: 'items',
        type: 'KeyValueItem[]',
        defaultVal: '—',
        desc: '键值对条目，支持 copyable 与自定义 render',
        descEn: 'Key-value entries with optional copyable flag and custom render'
      },
      {
        prop: 'columns',
        type: 'number',
        defaultVal: '1',
        desc: '网格列数（如 1 列或 2 列）',
        descEn: 'Grid column count (e.g. 1 or 2)'
      },
      {
        prop: 'compact',
        type: 'boolean',
        defaultVal: 'false',
        desc: '紧凑间距模式',
        descEn: 'Compact spacing mode'
      },
      {
        prop: 'onCopy',
        type: '(result: CopyResult) => void',
        defaultVal: '—',
        desc: '点击行尾复制图标触发',
        descEn: 'Triggered on row copy icon click'
      }
    ]
  },
  {
    id: 'code-editor',
    name: 'CodeEditor',
    zhName: '代码查看/编辑器',
    adapterName: 'RdtCodeEditor',
    group: 'data',
    summary: '支持行号、语法高亮、内置搜索与上下跳转、编辑态 JSON 格式化与超长文本自动降级预览。',
    summaryEn: 'Code viewer/editor with line numbers, syntax highlighting, in-editor find next/prev, JSON formatting, and large-text fallback.',
    a11yKeys: ['Ctrl/⌘+F (内置检索)', 'Tab'],
    a11yKeysEn: ['Ctrl/⌘+F (Find)', 'Tab'],
    api: [
      {
        prop: 'code',
        type: 'string',
        defaultVal: "''",
        desc: '源码或载荷文本内容',
        descEn: 'Source code or payload text'
      },
      {
        prop: 'language',
        type: "'text' | 'json' | 'js' | 'css' | 'html'",
        defaultVal: "'text'",
        desc: '高亮语言模式',
        descEn: 'Syntax highlighting language'
      },
      {
        prop: 'editable / lineNumbers / toolbar / searchable',
        type: 'boolean',
        defaultVal: 'false / true / true / true',
        desc: '编辑开关与工具栏能力控制',
        descEn: 'Editability and toolbar feature flags'
      },
      {
        prop: 'onChange / onCopy',
        type: 'callback',
        defaultVal: '—',
        desc: '内容编辑与复制回调',
        descEn: 'Content change and copy callbacks'
      }
    ]
  },
  {
    id: 'tabs',
    name: 'Tabs',
    zhName: '标签页',
    adapterName: 'RdtTabs',
    group: 'data',
    summary: '支持顶部横向与左侧纵向双布局，带 2px 强调指示条、数字徽章、禁用项跳过与溢出滚动。',
    summaryEn: 'Horizontal top and vertical left tabs with 2px accent indicator, count badges, disabled-item skipping, and overflow scrolling.',
    a11yKeys: ['← / → (top)', '↑ / ↓ (left)', 'Home / End'],
    api: [
      {
        prop: 'items',
        type: 'TabItem[]',
        defaultVal: '—',
        desc: '标签配置（key / label / icon / badge / disabled / content）',
        descEn: 'Tab definitions (key / label / icon / badge / disabled / content)'
      },
      {
        prop: 'placement',
        type: "'top' | 'left'",
        defaultVal: "'top'",
        desc: '标签栏位置',
        descEn: 'Tab list placement'
      },
      {
        prop: 'activeKey / defaultActiveKey',
        type: 'string',
        defaultVal: '首项',
        defaultValEn: 'First item',
        desc: '激活标签 key',
        descEn: 'Active tab key'
      },
      {
        prop: 'onChange',
        type: '(key: string) => void',
        defaultVal: '—',
        desc: '切换标签回调',
        descEn: 'Tab change callback'
      }
    ]
  },
  {
    id: 'segmented-tabs',
    name: 'SegmentedTabs',
    zhName: '分段页签',
    adapterName: 'RdtSegmentedTabs',
    group: 'data',
    summary: '胶囊轨分段式页签条，严格单行不换行（超出横向滚动），支持数字徽章、禁用项跳过与可选关联内容区。',
    summaryEn: 'Single-row pill-track segmented tabs with horizontal overflow scroll, numeric badges, disabled skipping, and optional content panes.',
    a11yKeys: ['← / →', 'Home / End'],
    api: [
      {
        prop: 'items',
        type: 'SegmentedTabItem[]',
        defaultVal: '—',
        desc: '页签配置（key / label / icon / badge / disabled / content）',
        descEn: 'Tab item definitions (key / label / icon / badge / disabled / content)'
      },
      {
        prop: 'size',
        type: "'sm' | 'md'",
        defaultVal: "'md'",
        desc: '控件尺寸',
        descEn: 'Control size'
      },
      {
        prop: 'activeKey / defaultActiveKey',
        type: 'string',
        defaultVal: '首项',
        defaultValEn: 'First item',
        desc: '受控或非受控激活页签 key',
        descEn: 'Controlled or uncontrolled active tab key'
      },
      {
        prop: 'onChange',
        type: '(key: string) => void',
        defaultVal: '—',
        desc: '页签切换回调',
        descEn: 'Tab change callback'
      }
    ]
  },
  {
    id: 'empty',
    name: 'Empty',
    zhName: '空状态',
    adapterName: 'RdtEmpty',
    group: 'data',
    summary: '无数据或搜索无命中时的克制占位视图，支持标准态与 compact 紧凑态及可选引导按钮。',
    summaryEn: 'Restrained empty placeholder for no-data or zero-match states, supporting compact layout and an optional action button.',
    a11yKeys: ['可包含可聚焦引导 action 按钮'],
    a11yKeysEn: ['Supports focusable action button'],
    api: [
      {
        prop: 'text',
        type: 'string',
        defaultVal: '—',
        desc: '空状态主提示文案',
        descEn: 'Primary empty-state message'
      },
      {
        prop: 'icon',
        type: 'IconName',
        defaultVal: '—',
        desc: '单色矢量占位图标',
        descEn: 'Monochrome vector icon'
      },
      {
        prop: 'compact',
        type: 'boolean',
        defaultVal: 'false',
        desc: '紧凑尺寸（适合嵌入子面板或小卡片）',
        descEn: 'Compact size for sub-panels and small cards'
      },
      {
        prop: 'action',
        type: 'Node',
        defaultVal: '—',
        desc: '底部可选恢复/刷新动作按钮',
        descEn: 'Optional reset or refresh action node'
      }
    ]
  },
  {
    id: 'mascot',
    name: 'Mascot',
    zhName: '像素角色',
    adapterName: 'RdtMascot',
    group: 'data',
    summary: '悬浮球与品牌标同源的 16×16 原生像素角色组件，内置 5 位角色原画、5 态情绪表情、气泡反应与光学地影。',
    summaryEn: '16×16 pixel mascot shared with the launcher and brand mark, featuring 5 avatars, 5 moods, bubble reactions, and optical ground shadow.',
    a11yKeys: ['Enter', 'Space（interactive=true 时作为按钮激活）'],
    a11yKeysEn: ['Enter', 'Space (Activates when interactive=true)'],
    api: [
      {
        prop: 'avatar',
        type: "'bot' | 'faye' | 'prince' | 'princess' | 'cat'",
        defaultVal: "'bot'",
        desc: '内置像素角色原画标识',
        descEn: 'Built-in pixel mascot character ID'
      },
      {
        prop: 'mood',
        type: "'idle' | 'happy' | 'surprised' | 'alert' | 'sleep'",
        defaultVal: "'idle'",
        desc: '持续情绪表情（控制眼形、嘴形与常驻气泡）',
        descEn: 'Persistent mood expression (eyes, mouth, and idle bubble)'
      },
      {
        prop: 'reaction',
        type: "'hop' | 'nod' | 'notice' | 'talk' | 'wave' | 'cheer' | 'shock' | 'enter' | null",
        defaultVal: 'null',
        desc: '触发一次性叠层反应动作（结束后回到当前 mood）',
        descEn: 'One-shot reaction animation that returns to current mood'
      },
      {
        prop: 'shadow / active',
        type: 'boolean',
        defaultVal: 'false',
        desc: '显示脚下椭圆光学地影与激活高亮态',
        descEn: 'Render elliptical ground shadow and active highlight'
      },
      {
        prop: 'interactive / onClick',
        type: 'boolean / (e: MouseEvent) => void',
        defaultVal: 'false',
        desc: '开启键盘/点击交互并播放欢呼反应',
        descEn: 'Enable keyboard/pointer activation with cheer reaction'
      }
    ]
  },

  // ---------- 3. 布局 (9) ----------
  {
    id: 'toolbar',
    name: 'Toolbar',
    zhName: '工具栏',
    adapterName: 'RdtToolbar',
    group: 'layout',
    summary: '严格单行工具条，左区容纳筛选输入与分段控制器，右区右对齐放置动作按钮与锁存开关。',
    summaryEn: 'Strict single-row toolbar with filter inputs/segmented controls on the left and right-aligned buttons/toggles on the right.',
    a11yKeys: ['Tab 遍历工具栏内各控件'],
    a11yKeysEn: ['Tab traverses toolbar controls'],
    api: [
      {
        prop: 'title',
        type: 'string',
        defaultVal: '—',
        desc: '可选左侧标题',
        descEn: 'Optional leading title'
      },
      {
        prop: 'content',
        type: 'Node | Node[] | string',
        defaultVal: '—',
        desc: '左侧主控件插槽（搜索框、分段开关等）',
        descEn: 'Left primary slot (search input, segmented control, etc.)'
      },
      {
        prop: 'actions',
        type: 'Node | Node[] | string',
        defaultVal: '—',
        desc: '右侧操作插槽（按钮、Toggle 等）',
        descEn: 'Right action slot (buttons, toggles, etc.)'
      }
    ]
  },
  {
    id: 'status-bar',
    name: 'StatusBar',
    zhName: '状态栏',
    adapterName: 'RdtStatusBar',
    group: 'layout',
    summary: '面板底部轻薄信息栏，左侧显示状态摘要（如请求数/错误数），右侧显示辅助说明或快捷键入口。',
    summaryEn: 'Slim bottom status bar showing live summary metrics on the left and helper hints or shortcut triggers on the right.',
    a11yKeys: ['右侧可嵌入快捷键入口按钮'],
    a11yKeysEn: ['Supports shortcut trigger button in detail slot'],
    api: [
      {
        prop: 'status',
        type: 'LayoutContent',
        defaultVal: '—',
        desc: '左侧实时状态摘要区域',
        descEn: 'Left live status summary slot'
      },
      {
        prop: 'detail',
        type: 'LayoutContent',
        defaultVal: '—',
        desc: '右侧辅助详情或入口胶囊区域',
        descEn: 'Right detail or shortcut capsule slot'
      }
    ]
  },
  {
    id: 'title-bar',
    name: 'TitleBar',
    zhName: '标题栏',
    adapterName: 'RdtTitleBar',
    group: 'layout',
    summary: '面板顶部合并顶栏，左区放置像素品牌标、应用名与环境微标，中区放置页面标题，右区放置窗口控制。',
    summaryEn: 'Unified panel header with pixel mascot brand mark, app name & env badge on the left, page title centered, and window controls on the right.',
    a11yKeys: ['支持双击切换放大/还原'],
    a11yKeysEn: ['Double-click to toggle maximize / restore'],
    api: [
      {
        prop: 'appName / envLabel',
        type: 'string',
        defaultVal: '—',
        desc: '宿主应用名与环境徽标（如 DEV / REMOTE）',
        descEn: 'Host app name and environment badge (e.g. DEV / REMOTE)'
      },
      {
        prop: 'envLocal',
        type: 'boolean',
        defaultVal: 'true',
        desc: '本地环境与远程环境配色区分',
        descEn: 'Visual distinction between local and remote environments'
      },
      {
        prop: 'pageTitle / pageSubtitle',
        type: 'string',
        defaultVal: '—',
        desc: '居中当前页面标题',
        descEn: 'Centered active page title'
      },
      {
        prop: 'avatar',
        type: "'bot' | 'faye' | 'prince' | 'princess' | 'cat'",
        defaultVal: "'bot'",
        desc: '左上角缩微像素角色',
        descEn: 'Mini pixel mascot in top-left corner'
      },
      {
        prop: 'actions',
        type: 'Node',
        defaultVal: '—',
        desc: '右侧 WindowControls 插槽',
        descEn: 'Right WindowControls slot'
      }
    ]
  },
  {
    id: 'window-controls',
    name: 'WindowControls',
    zhName: '窗口控制钮',
    adapterName: 'RdtWindowControls',
    group: 'layout',
    summary: '精简窗口控制组，保留「放大/还原」与「关闭」两枚图标按钮，关闭悬停转警示红。',
    summaryEn: 'Minimal window control pair with Maximize/Restore and Close icon buttons (Close highlights danger red on hover).',
    a11yKeys: ['Tab', 'Enter / Space'],
    api: [
      {
        prop: 'maximized',
        type: 'boolean',
        defaultVal: 'false',
        desc: '决定显示放大图标还是还原图标',
        descEn: 'Controls whether maximize or restore icon is displayed'
      },
      {
        prop: 'onToggleMaximize',
        type: '() => void',
        defaultVal: '—',
        desc: '点击放大/还原回调',
        descEn: 'Maximize/restore click callback'
      },
      {
        prop: 'onClose',
        type: '() => void',
        defaultVal: '—',
        desc: '点击关闭回调',
        descEn: 'Close click callback'
      }
    ]
  },
  {
    id: 'side-nav',
    name: 'SideNav',
    zhName: '侧栏导航',
    adapterName: 'RdtSideNav',
    group: 'layout',
    summary: '极简 Icon Rail 侧边栏，支持中性 2px 激活竖条、底部固定区（主题/设置）与自定义指示节点。',
    summaryEn: 'Minimal Icon Rail sidebar with 2px neutral active bar, pinned footer actions (Theme/Settings), and optional indicator slot.',
    a11yKeys: ['Tab', '↑ / ↓'],
    api: [
      {
        prop: 'ariaLabel',
        type: 'string',
        defaultVal: '—',
        desc: '导航地标无障碍名称',
        descEn: 'Navigation landmark accessible label'
      },
      {
        prop: 'items',
        type: 'Node[]',
        defaultVal: '[]',
        desc: '主导航图标按钮列表',
        descEn: 'Primary navigation icon buttons'
      },
      {
        prop: 'footer',
        type: 'Node[]',
        defaultVal: '[]',
        desc: '吸底工具按钮（如主题、设置）',
        descEn: 'Pinned footer utility buttons (Theme, Settings)'
      },
      {
        prop: 'indicator',
        type: 'Node',
        defaultVal: '—',
        desc: '可选附加指示器',
        descEn: 'Optional extra indicator node'
      }
    ]
  },
  {
    id: 'section',
    name: 'Section',
    zhName: '卡片分区',
    adapterName: 'RdtSection',
    group: 'layout',
    summary: '--rdt-surface 海拔卡片容器，带 1px 顶部微高光与可选折叠展开交互。',
    summaryEn: 'Elevated `--rdt-surface` card container with 1px top highlight and optional collapsible disclosure.',
    a11yKeys: ['Enter / Space (当 collapsible=true 时折叠切换)'],
    a11yKeysEn: ['Enter / Space (Toggles when collapsible=true)'],
    api: [
      {
        prop: 'title',
        type: 'string',
        defaultVal: '—',
        desc: '区块标题',
        descEn: 'Section heading'
      },
      {
        prop: 'content',
        type: 'LayoutContent',
        defaultVal: '—',
        desc: '卡片内部内容节点',
        descEn: 'Inner card content nodes'
      },
      {
        prop: 'collapsible / defaultOpen',
        type: 'boolean',
        defaultVal: 'false / true',
        desc: '是否可折叠及初始展开态',
        descEn: 'Enable collapsible header and initial open state'
      }
    ]
  },
  {
    id: 'scroll-area',
    name: 'ScrollArea',
    zhName: '滚动容器',
    adapterName: 'RdtScrollArea',
    group: 'layout',
    summary: '接入主题化 6px 细滑块滚动条的通用容器，消除深色模式下刺眼亮白滚动条轨道。',
    summaryEn: 'Scroll container styled with themed 6px thin scrollbars, eliminating bright native tracks in dark mode.',
    a11yKeys: ['↑ / ↓ / PageUp / PageDown'],
    api: [
      {
        prop: 'content',
        type: 'LayoutContent',
        defaultVal: '—',
        desc: '需要滚动的内部节点列表',
        descEn: 'Scrollable inner child nodes'
      },
      {
        prop: 'maxHeight',
        type: 'number',
        defaultVal: '—',
        desc: '最大高度（px），超出时激活主题化细滚动条',
        descEn: 'Max height in px before themed scrollbar activates'
      },
      {
        prop: 'ariaLabel',
        type: 'string',
        defaultVal: '—',
        desc: '滚动区域无障碍描述',
        descEn: 'Scroll region accessible label'
      }
    ]
  },
  {
    id: 'splitter',
    name: 'Splitter',
    zhName: '分栏分割器',
    adapterName: 'RdtSplitter',
    group: 'layout',
    summary: '支持左右与上下双栏可拖拽调宽/调高，11px 隐形热区、中心微握点、双环键盘微调与双击复位。',
    summaryEn: 'Resizable horizontal/vertical split pane with 11px hit target, center grip, keyboard stepping, and double-click reset.',
    a11yKeys: ['← / → (horizontal)', '↑ / ↓ (vertical)', 'Home / End', '双击复位'],
    a11yKeysEn: ['← / → (horizontal)', '↑ / ↓ (vertical)', 'Home / End', 'Double-click to reset'],
    api: [
      {
        prop: 'first / second',
        type: 'Node | string',
        defaultVal: '—',
        desc: '首栏与次栏内容',
        descEn: 'Primary and secondary pane contents'
      },
      {
        prop: 'direction',
        type: "'horizontal' | 'vertical'",
        defaultVal: "'horizontal'",
        desc: '分割方向',
        descEn: 'Split orientation'
      },
      {
        prop: 'size / defaultSize / minSize / maxSize',
        type: 'number',
        defaultVal: '280 / 120 / 600',
        desc: '首栏像素尺寸及拖拽上下限',
        descEn: 'First pane size in px and drag min/max bounds'
      },
      {
        prop: 'height',
        type: 'number',
        defaultVal: '—',
        desc: '固定高度（px）',
        descEn: 'Fixed container height in px'
      },
      {
        prop: 'onResize',
        type: '(size: number) => void',
        defaultVal: '—',
        desc: '拖拽或键盘调节尺寸回调',
        descEn: 'Resize callback on drag or keyboard adjustment'
      }
    ]
  },
  {
    id: 'grid',
    name: 'Grid / GridItem',
    zhName: '响应式网格',
    adapterName: 'RdtGrid',
    group: 'layout',
    summary: '提供定列数与 minColumnWidth 自动响应式列数网格，配合 GridItem 实现跨列（含 colSpan: full）排布。',
    summaryEn: 'Fixed-column or `minColumnWidth` auto-responsive CSS Grid with `GridItem` span support including `colSpan: "full"`.',
    a11yKeys: ['纯布局容器，由内部子控件承载焦点'],
    a11yKeysEn: ['Pure layout container; focus stays on child controls'],
    api: [
      {
        prop: 'columns',
        type: 'number | string',
        defaultVal: '1',
        desc: '固定列数或 CSS 轨道模板',
        descEn: 'Fixed column count or CSS track template'
      },
      {
        prop: 'minColumnWidth',
        type: 'number | string',
        defaultVal: '—',
        desc: '自适应最小列宽（优先于 columns）',
        descEn: 'Auto-fit minimum column width (overrides columns)'
      },
      {
        prop: 'gap / rowGap / columnGap',
        type: "'xs' | 'sm' | 'md' | 'lg' | number",
        defaultVal: "'md'",
        desc: '网格间距 Token 或像素',
        descEn: 'Grid gap token or pixel value'
      },
      {
        prop: 'GridItem.colSpan / rowSpan',
        type: "number | 'full'",
        defaultVal: '—',
        desc: '子项跨列或占满整行',
        descEn: 'Item column/row span or full-width row'
      }
    ]
  },

  // ---------- 4. 浮层 (4) ----------
  {
    id: 'tooltip',
    name: 'Tooltip',
    zhName: '文字提示',
    adapterName: 'RdtTooltip',
    group: 'overlay',
    summary: '基于 createPopup 的轻量悬停/聚焦文字提示，支持四向防溢出定位、延迟/即时收起策略。',
    summaryEn: 'Lightweight hover/focus tooltip built on `createPopup` with 4-way edge collision handling and delayed/immediate dismissal.',
    a11yKeys: ['Focus 触发显示', 'Esc / Blur 收起'],
    a11yKeysEn: ['Focus (Show)', 'Esc / Blur (Dismiss)'],
    api: [
      {
        prop: 'text',
        type: 'string',
        defaultVal: '—',
        desc: '提示文本内容',
        descEn: 'Tooltip text content'
      },
      {
        prop: 'trigger',
        type: 'Node',
        defaultVal: '—',
        desc: '自定义触发元素（未传时渲染默认触发按钮）',
        descEn: 'Custom trigger node (renders a default button if omitted)'
      },
      {
        prop: 'placement',
        type: "'top' | 'bottom' | 'left' | 'right' | 'auto'",
        defaultVal: "'top'",
        desc: '期望弹出方向',
        descEn: 'Preferred popup placement'
      },
      {
        prop: 'dismiss',
        type: "'delayed' | 'immediate'",
        defaultVal: "'delayed'",
        desc: '离开触发器后延迟或立即隐藏',
        descEn: 'Delayed or immediate dismissal on pointer leave'
      }
    ]
  },
  {
    id: 'popover',
    name: 'Popover',
    zhName: '交互气泡浮层',
    adapterName: 'RdtPopover',
    group: 'overlay',
    summary: '点击触发的富内容交互气泡，具备 1px 顶部高光、自动边界翻转、点击外部关闭与 Esc 归还焦点。',
    summaryEn: 'Click-triggered interactive popover with 1px top highlight, auto-flip collision handling, outside click close, and Esc focus return.',
    a11yKeys: ['Enter / Space (打开)', 'Esc (关闭并还焦点)'],
    a11yKeysEn: ['Enter / Space (Open)', 'Esc (Close & restore focus)'],
    api: [
      {
        prop: 'content',
        type: 'string | Node',
        defaultVal: '—',
        desc: '浮层内部可交互节点或文案',
        descEn: 'Interactive node or text content inside the popover'
      },
      {
        prop: 'trigger',
        type: 'Node',
        defaultVal: '—',
        desc: '触发按钮节点',
        descEn: 'Trigger element node'
      },
      {
        prop: 'open / closeOnOutside',
        type: 'boolean',
        defaultVal: 'false / true',
        desc: '受控开关及外部点击关闭策略',
        descEn: 'Controlled open state and outside-click close behavior'
      },
      {
        prop: 'placement',
        type: 'PopupPlacement',
        defaultVal: "'bottom'",
        desc: '弹出方位',
        descEn: 'Popup placement direction'
      }
    ]
  },
  {
    id: 'context-menu',
    name: 'ContextMenu',
    zhName: '上下文菜单',
    adapterName: 'RdtContextMenu',
    group: 'overlay',
    summary: '支持右键点击与 Shift+F10 键盘唤出的菜单浮层，含图标、危险项、分割线与禁用项跳过。',
    summaryEn: 'Context menu triggered by right-click or Shift+F10, supporting icons, danger tone, dividers, and disabled item skipping.',
    a11yKeys: ['右键', 'Shift+F10', '↑ / ↓', 'Enter', 'Esc'],
    a11yKeysEn: ['Right-click', 'Shift+F10', '↑ / ↓', 'Enter', 'Esc'],
    api: [
      {
        prop: 'items',
        type: 'ContextMenuItem[]',
        defaultVal: '—',
        desc: '菜单项或 { divider: true } 分割线',
        descEn: 'Menu items or `{ divider: true }` separators'
      },
      {
        prop: 'trigger',
        type: 'Node',
        defaultVal: '—',
        desc: '绑定右键及键盘菜单的目标区域',
        descEn: 'Target element bound to contextmenu and Shift+F10'
      },
      {
        prop: 'onSelect',
        type: '(value: string) => void',
        defaultVal: '—',
        desc: '选中菜单项时触发',
        descEn: 'Triggered when a menu item is selected'
      }
    ]
  },
  {
    id: 'dialog',
    name: 'Dialog',
    zhName: '模态对话框',
    adapterName: 'RdtDialog',
    group: 'overlay',
    summary: '支持 page / panel 双模态、等宽同高页脚按钮、危险确认语气与焦点陷阱安全关闭。',
    summaryEn: 'Modal dialog supporting page/panel scoping, uniform footer buttons, danger confirm tone, and focus-trapped Esc dismissal.',
    a11yKeys: ['Tab (焦点环锁定内部)', 'Esc (关闭并还原触发焦点)'],
    a11yKeysEn: ['Tab (Focus trap)', 'Esc (Close & restore trigger focus)'],
    api: [
      {
        prop: 'title / content',
        type: 'string / Node | string',
        defaultVal: '—',
        desc: '弹窗标题与可滚动正文',
        descEn: 'Dialog title and scrollable body content'
      },
      {
        prop: 'modal',
        type: "'page' | 'panel'",
        defaultVal: "'page'",
        desc: '全页或局部面板级模态作用域',
        descEn: 'Full-page or panel-scoped modal backdrop'
      },
      {
        prop: 'confirmTone / confirmLabel / cancelLabel',
        type: "'primary' | 'danger' / string",
        defaultVal: "'primary'",
        desc: '页脚主按钮语气与文案',
        descEn: 'Footer primary button tone and labels'
      },
      {
        prop: 'onConfirm / onClose',
        type: 'callback',
        defaultVal: '—',
        desc: '支持异步 Promise 确认（自动 loading）与关闭结果回调',
        descEn: 'Supports async Promise confirmation (auto loading) and close callback'
      }
    ]
  }
]

export function findComponentMeta(id: string): ComponentMeta {
  return COMPONENTS_CATALOG.find((c) => c.id === id) ?? COMPONENTS_CATALOG[0]
}
