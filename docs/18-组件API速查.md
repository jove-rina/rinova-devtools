# 组件 API 速查

本文是官方内置组件的属性速查，按类别列出常用 props。完整说明、框架用法和示例见 [16-内置组件API与使用说明](./16-内置组件API与使用说明.md)。

两端封装为 `Rdt*`：Vue 组件来自 `@rinova/devtools-vue`，React 组件来自 `@rinova/devtools-react`。内核工厂函数（如 `input()`、`textarea()`、`tag()`、`segmented()`）仍从 `@rinova/devtools` 导出。除非另有说明，`class` / `className` / `style` 写到组件真实根节点。

## 表单

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Button` | `label`、`icon`、`tone`、`size`（`sm` / `md`）、`disabled`、`loading`、`title`、`ariaLabel` | `onClick`。小号高度使用 `--rdt-control-h-sm` |
| `Input` | `value` / `defaultValue`、`type`、`placeholder`、`disabled`、`readonly`、`clearable`、`mono`、`prefixIcon`、`size`、`ariaLabel` | `onInput` / `onChange` / `onEnter`。根节点是 `.rdt-input-wrap`；`input()` 返回内部 input。`type="search"` 默认带搜索图标且可清除，并隐藏 UA 清除按钮 |
| `Textarea` | `value` / `defaultValue`、`placeholder`、`disabled`、`readonly`、`mono`、`rows`、`ariaLabel` | `onInput` / `onChange`。Vue `v-model` 绑定 `value` |
| `Tag` | `text`、`tone`（`neutral` / `ok` / `warn` / `error` / `info`） | L1 `tag()` 不可就地更新，L2 `Tag` 可以 |
| `Segmented` | `items`（`value` / `label` / `icon`）、`value` / `defaultValue`、`ariaLabel`、`disabled` | `onChange`。Vue `v-model` 绑定 `value`。L1 `segmented()` 仍可用 |
| `Switch` | `ariaLabel`、`value` / `defaultValue`、`disabled` | `onChange` |
| `Checkbox` / `Radio` | `label`、`checked` / `defaultChecked`、`disabled`、`name`、`value`；Checkbox 另有 `indeterminate` | `onChange` |
| `CheckboxGroup` / `RadioGroup` | `label`、`options`、`value` / `defaultValue`、`disabled`、`name`、`orientation` | `onChange` |
| `Select` / `MultiSelect` | `options`、`value` / `defaultValue`、`ariaLabel`、`searchable`、`clearable`、`disabled`、`placeholder` | `onChange`；Select 另有 `onClear` |
| `DatePicker` | `value` / `defaultValue`、`range`、`placeholder`、`clearable`、`disabled`、`ariaLabel` | `onChange` |
| `Field` | `label`、`control`、`hint`、`error`、`layout`（`vertical` / `horizontal`） | 默认插槽为控件。点击标签会聚焦或切换关联的可聚焦控件 |

## 数据与展示

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Table` | `columns`、`rows`、`rowKey`、`sort`、`selectable`、`selectedKeys`、`activeRowKey`、`maxHeight`、`empty` | `onSortChange`、`onRowClick`、选择变更。排序箭头预留宽度，不写入标题文本 |
| `JsonView` | `value`、`depth`、`collapsed` | `onCopy`。语法色走 `--rdt-syn-*`；支持 `Error` / `Map` / `Set` / `Date` / `RegExp`；悬停复制值或路径；刷新保留展开路径 |
| `KeyValue` | `items`、`columns`、`empty`、`compact` | `onCopy`。可复制项用图标 + `flashCopied`，复制完整值 |
| `CodeEditor` | `code`、`language`（`text` / `json` / `js` / `css` / `html`）、`lineNumbers`、`toolbar`、`searchable`、`ariaLabel` | `onCopy`。语法色走 `--rdt-syn-*`，可跨行注释，搜索标记命中词 |
| `Tabs` | `items`、`activeKey` / `defaultActiveKey`、`placement`、`ariaLabel` | `onChange` |
| `Empty` | `text`、`icon`、`action`、`compact` | `compact` 为紧凑尺寸 |

## 布局

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Toolbar` | `title`、`content`、`actions` | Vue 默认插槽是 `content`，`#actions` 为另一侧 |
| `StatusBar` | `status`、`detail` | Vue `#detail`；React `detail` 可为 `ReactNode` |
| `Section` | `title`、`content`、`collapsible`、`defaultOpen` | 默认插槽为内容 |
| `ScrollArea` | `content`、`ariaLabel`、`maxHeight` | 默认插槽为内容 |
| `Splitter` | `first` / `second`、`direction`、`height`、`size` / `defaultSize`、`minSize` / `maxSize`、`ariaLabel` | `onResize`。双击手柄回到 `defaultSize`。React 可用 `secondPane` |

## 浮层

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Tooltip` | `text`、`label`、`delay`、`maxWidth`、`trigger`、`open` / `onOpenChange` | Vue / React 可用自定义触发器 |
| `Popover` | `content`、`label`、`ariaLabel`、`closeOnOutside`、`trigger`、`open` / `onOpenChange` | 默认插槽 / React `children` 是内容 |
| `ContextMenu` | `items`、`label`、`trigger`、`open` / `onOpenChange` | `onSelect`。受控打开会使用右键坐标 |
| `Dialog` | `title`、`content`、`label`、`trigger`、`open` / `onOpenChange`、`confirmLabel`、`cancelLabel`、`confirmTone`、`confirmDisabled`、`hideCancel`、`closeOnBackdrop`、`modal`（`page` / `panel`） | `onConfirm`（可异步）、`onClose` |

官方封装一共 29 个组件（在原有 26 个上增加了 `Textarea`、`Tag`、`Segmented`）。
