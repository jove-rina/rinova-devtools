# 16 内置组件 API 与使用说明

> 状态：对应当前本地 `master`（已含 P2，功能基准 `b2b019a`）。包版本是 `0.10.1`，这些能力尚未随正式版本发布。
> 关联：[12-插件组件体系方案](./12-插件组件体系方案.md) 是设计草案；本文记录已落地的 API 与用法。[13-内置组件审核报告](./13-内置组件审核报告.md) 记录缺陷与优先级。

本文面向在官方面板或自定义插件里使用 `@rinova/devtools` 组件，以及 `@rinova/devtools-vue` / `@rinova/devtools-react` 薄封装的开发者。

## 1. 通用约定

### 1.1 内核挂载

```ts
import { mount, Dialog } from '@rinova/devtools'

const handle = mount(Dialog, { title: '确认', content: '继续？' }, parent)
handle.setProps({ /* 全量快照 */ })
handle.patchProps({ open: true }) // 浅合并，未列出的字段保持不变
handle.on('close', (result) => {})
handle.dispose()
```

`setProps` 仍是全量替换，框架适配层继续用它。插件里需要改个别字段时用 `patchProps`。`Toolbar` / `StatusBar` / `Section` / `ScrollArea` 的 `content`、`actions`、`status`、`detail` 现可传入单个节点、字符串或它们的数组。

### 1.2 自定义触发器与受控开关

`Tooltip`、`Popover`、`ContextMenu`、`Dialog` 都接受：

| 属性 | 说明 |
| --- | --- |
| `trigger` | 自定义触发节点。未传时使用默认按钮，且只有默认按钮才会被写入 `textContent` |
| `open` / `onOpenChange` | 受控开关。传入 `open` 后，用户手势只回调 `onOpenChange`，实际开合等外部把 `open` 设回来 |
| `label` | 默认按钮文案 |
| `placement` | 浮层位置（Dialog 除外） |
| `onOpen` / `onClose` | 打开、关闭通知 |

`ContextMenu` 可挂在已经在文档中的行或区域上：`mount()` 不会把已挂载的触发器挪走，`dispose()` 也不会把它从页面上摘掉。右键时会记住指针位置；若是受控模式，坐标会写入 `pendingPoint`，等 `open: true` 后再在该点打开。

`Dialog` 同样不会把已挂载的自定义触发器搬进 `.rdt-dialog-trigger` 包装节点。从表格行按钮打开 Dialog 时，更稳妥的做法是用受控 `open`，不必把那颗按钮当作 `trigger`。

### 1.3 已知未包含的能力

以下项在先前迭代中明确留下，不是本文的缺口遗漏：

- 没有命令式 `openAt({ x, y })`
- `Table` 没有 `defaultSelectedKeys`
- Vue 未改造成泛型 `wrap()`；`RdtKeyValue` 仍不渲染框架节点
- `DatePicker` 没有区间悬停预览、今日标记、`min` / `max` 或跨年跳转


### 1.4 面板壳与文档流内容

面板用 header / 主区 / 状态栏三行 grid 排布。主区 `overflow: hidden`，插件内容在 `.rdt-plugin-view` 里滚动，不会画到状态栏或底部圆角上。即使自定义插件把长内容直接放进文档流（不用 `ScrollArea` 或 `Splitter` 给定高度），裁切也由这层壳负责。直接放进 `.rdt-plugin-view` 的 `JsonView` 按内容撑开、由插件视图滚动，不会在默认中等尺寸下被压成 0 高；只有放进 `ScrollArea` / `Splitter` 这类确定高度的容器时，才在组件内部滚动。底部缩放把手的层叠高于状态栏，避免被挡住。文档流里的操作按钮保持控件高度，不会被压扁。

## 2. 组件 API

下列属性以内核类型为准，Vue / React 封装透传同名 props。

### 2.1 浮层与 Dialog

**Tooltip**：`text`（必填）、`delay`、`maxWidth`，以及 §1.2 的通用字段。

**Popover**：`content`、`ariaLabel`、`closeOnOutside`，以及通用字段。

**ContextMenu**：`items`（`{ value, label, icon?, danger?, disabled? }` 或 `{ divider: true }`）、`onSelect`，以及通用字段。

**Dialog**：

| 属性 | 说明 |
| --- | --- |
| `title` | 标题（必填） |
| `content` | 正文，节点或字符串 |
| `confirmLabel` / `cancelLabel` | 按钮文案，默认「确定」「取消」 |
| `confirmTone` | `'primary'`（默认）或 `'danger'` |
| `confirmDisabled` | 禁用确认按钮 |
| `hideCancel` | 隐藏取消，只留确认（适合只读查看）。取消按钮带 `hidden`，样式上也会从布局中去掉 |
| `closeOnBackdrop` | 默认点击遮罩关闭；提交中不会取消 |
| `modal` | `'page'`（默认，`showModal()` 锁整页）或 `'panel'`（遮罩只盖住 DevTools 面板，用非模态 `show()`）。两种模式都可用 Escape 取消 |
| `onConfirm` | 可返回 Promise；pending 时确认按钮进入 loading。失败则保持打开，并在正文下方显示错误（优先用 `Error.message`，否则「操作失败，请重试」）。关闭或再次打开会清掉 loading 与错误，可重新提交 |
| `onClose` | 结果为 `'confirm'` 或 `'cancel'` |

### 2.2 Table

| 属性 | 说明 |
| --- | --- |
| `columns` / `rows` | 列与数据。列可带 `width`、`align`、`sortable`、`compare`、`render` |
| `rowKey` | 字段名或 `(row) => key`，默认 `'id'` |
| `sort` / `defaultSort` / `onSortChange` | 受控或非受控排序；可清空为 `null`（三态） |
| `selectable` / `selectedKeys` / `onSelectionChange` | 行选择；表头全选 / 半选 |
| `activeRowKey` / `onRowClick` | 当前行与点击 |
| `dense` / `maxHeight` / `empty` / `ariaLabel` | 外观与空态 |

### 2.3 Select 与 DatePicker

**Select / MultiSelect** 共用：`ariaLabel`、`options`（含 `group`）、`placeholder`、`disabled`、`searchable`、`searchPlaceholder`、`clearable`、`onOpen` / `onClose`。

- 单选 `value` 为 `string | null`。清空会同时触发 `onClear` 与 `onChange(null)`。
- 多选 `value` 为 `string[]`。选中超过 1 项时触发器展示「已选 N 项」。
- 非连续的同名 `group` 会归并到一起。

**DatePicker**：`ariaLabel`（必填）、`range`、`value` / `defaultValue`（单日为 `YYYY-MM-DD`，区间为 `[start, end]`，可空）、`disabled`、`placeholder`、`clearable`、`onChange`。已有日历图标和起止 / 区间高亮。

### 2.4 Field 与表单控件

**Field** 容器是 `<div class="rdt-field">`，不再包一层会误触的 `<label>`。内部用 `<label for>` 关联第一个可聚焦控件；若控件被 Vue / React 的 `display: contents` 节点包裹，id 会落到内部可聚焦元素上，而不会和包裹节点重复。控件稍后挂上时也会重新绑定，因此点击标签可以切换 Switch。

| 属性 | 说明 |
| --- | --- |
| `label` | 标签文本 |
| `control` | 控件节点 |
| `hint` / `error` | 提示或错误；有 `error` 时给控件加上 `aria-invalid`、`aria-describedby`，并高亮边框 |
| `layout` | `'vertical'`（默认）或 `'horizontal'`（复用 `.rdt-field--row`） |

其它表单控件的 props 与类型导出一致：

- **Button**：`tone`、`size`（`'sm' | 'md'`）、`loading`、`icon`。小号高度使用 `var(--rdt-control-h-sm)`。
- **Input**：`clearable`、`mono`、`prefixIcon`、`size`（`'sm' | 'md'`）。`type="search"` 会隐藏浏览器自带的清除按钮，并在未指定 `prefixIcon` 时使用搜索图标；未指定 `clearable` 时同样可清除。组件根节点是 `.rdt-input-wrap`，`class` / `style` 写在包装节点上；工厂函数 `input()` 仍返回内部的 `HTMLInputElement`。
- **Textarea**（`RdtTextarea`）：`value` / `defaultValue`、`placeholder`、`disabled`、`readonly`、`mono`、`rows`、`ariaLabel`、`onInput` / `onChange`。工厂函数 `textarea()`。
- **Tag**（`RdtTag`）：`text`、`tone`（`'neutral' | 'ok' | 'warn' | 'error' | 'info'`）。L1 `tag()` 仍可用。
- **Segmented**（`RdtSegmented`）：受控或非受控的 `items` / `value` / `defaultValue`、`ariaLabel`、`disabled`、`onChange`。L1 `segmented()` 仍可用，但不能就地更新。
- **Switch**、**Checkbox**、**Radio**、**RadioGroup**、**CheckboxGroup**：与类型导出一致。

### 2.5 布局与其它

- **Toolbar**：`title`、`content`、`actions`
- **StatusBar**：`status`、`detail`
- **Section**：`title`、`content`、`collapsible`、`defaultOpen`
- **ScrollArea**：`content`、`ariaLabel`、`maxHeight`
- **Splitter**：`first` / `second`、`direction`、`size` / `defaultSize`、`minSize` / `maxSize`、`onResize`。分割条是 8px 命中区、中间 1px 视觉线和微手柄；双击手柄会回到 `defaultSize`（缺省 50）。React 额外接受旧名 `secondPane`。
- **Tabs**：`items`、`activeKey` / `defaultActiveKey`、`placement`（`'top' | 'left'`）、`onChange`
- **JsonView**：用 `--rdt-syn-*` 区分键和值类型；可展开 `Error` / `Map` / `Set`，`Date` / `RegExp` 作为叶子展示。悬停或聚焦时提供「复制值 / 复制路径」（成功时走 `flashCopied`）。刷新数据时会尽量保留已展开路径。
- **KeyValue**：`compact` 紧凑行；可复制项使用图标按钮和 `flashCopied`，复制完整值而不是截断预览。空状态不再写死「状态」标签。
- **CodeEditor**：高亮使用 `--rdt-syn-*`，可跨行注释，搜索会标记命中词。`toolbar: false` 可隐藏工具栏，`searchable: false` 可只隐藏搜索。复制成功走 `flashCopied`。
- **Empty**：`compact` 紧凑尺寸，会覆盖默认的 `min-height` 与内边距。默认高度是 `auto`，不再使用 `height: 100%`，以免在普通文档流里被撑高；只有作为确定高度容器的直接子项时才会撑满。
- **Table**：可排序表头用预留宽度的箭头指示方向，不再把 `↑` / `↓` 写进标题；表头 `z-index: 1`，末行不再画双边线。在 Splitter 窗格内由表格自己滚动，表头才能钉住。

## 3. Vue 3 使用说明

从 `@rinova/devtools-vue` 引入 `Rdt*` 组件。布尔属性可以写成简写（例如 `<RdtInput disabled />`、`<RdtTable selectable dense />`），未传入的可选布尔不会被默认成 `false`。

`class` 与 `style`（对象或字符串）会写到真实根节点，不会落在 `display: contents` 的宿主上。字符串 `style` 会记录声明，并在下次更新时回滚，不会反复追加。

以下组件支持 `v-model`（同时保留原来的 `value` / `onChange` 等）：

`RdtInput`、`RdtTextarea`、`RdtSegmented`、`RdtSwitch`、`RdtCheckbox`、`RdtRadio`、`RdtRadioGroup`、`RdtCheckboxGroup`、`RdtSelect`、`RdtMultiSelect`、`RdtDatePicker`、`RdtTabs`（绑定 `activeKey`）、`RdtSplitter`（绑定 `size`）。

常用插槽：

| 组件 | 插槽 |
| --- | --- |
| `RdtTooltip` / `RdtPopover` / `RdtContextMenu` / `RdtDialog` | `#trigger`。Popover / Dialog 的默认插槽是内容；ContextMenu 的默认插槽也可作触发器 |
| `RdtTable` | `#cell-{key}`，作用域为 `{ value, row, index, column }` |
| `RdtTabs` | `#panel-{key}` |
| `RdtToolbar` / `RdtStatusBar` | 默认插槽为 `content` / `status`，`#actions` / `#detail` 为另一侧 |
| `RdtField` / `RdtSection` / `RdtScrollArea` / `RdtSplitter` | 默认插槽为控件或 `first`；Splitter 另有 `#second` |

```vue
<RdtInput v-model="name" class="host-input" style="width: 180px" />

<RdtContextMenu :items="items" @select="onSelect">
  <template #trigger>
    <div class="row">{{ name }}</div>
  </template>
</RdtContextMenu>

<RdtTable aria-label="请求" :columns="columns" :rows="rows" :active-row-key="active" @row-click="onRowClick">
  <template #cell-id="{ value }">
    <em>{{ value }}</em>
  </template>
</RdtTable>
```

## 4. React 使用说明

从 `@rinova/devtools-react` 引入 `Rdt*` 组件。`className` 与 `style` 同样写到真实根节点。

- `RdtTooltip` / `RdtContextMenu` 可用 `trigger`，或把默认 `children` 当作触发器。
- `RdtPopover` / `RdtDialog` 的默认 `children` 是内容，自定义触发器请传 `trigger`。
- `RdtToolbar.actions`、`RdtStatusBar.detail` 接受 `ReactNode`。
- `RdtSplitter` 同时接受 `second` 与旧名 `secondPane`。
- `RdtTable` 列的 `render` 可返回 React 节点，并带有泛型签名。

```tsx
<RdtToolbar title="请求" actions={<RdtButton label="刷新" onClick={reload} />} />

<RdtContextMenu items={items} onSelect={onSelect}>
  <div className="row">{name}</div>
</RdtContextMenu>

<RdtDialog title="删除" trigger={<button type="button">删除</button>} confirmTone="danger" onConfirm={remove}>
  确定删除这条记录？
</RdtDialog>
```

## 5. 原生示例

```ts
import { mount, ContextMenu, Dialog } from '@rinova/devtools'

const row = document.querySelector('.row') as HTMLElement
const menu = mount(ContextMenu, {
  trigger: row,
  items: [{ value: 'copy', label: '复制' }, { divider: true }, { value: 'remove', label: '删除', danger: true }],
  onSelect(value) {
    if (value === 'remove') dialog.patchProps({ open: true })
  }
})

const dialog = mount(Dialog, {
  title: '删除',
  content: '确定删除？',
  confirmTone: 'danger',
  open: false,
  onOpenChange(open) {
    dialog.patchProps({ open })
  },
  async onConfirm() {
    await removeRow()
  }
}, parent)
```

完整联动示例见 `examples/playground` 中的 RequestDiagnostics（Vue / React / vanilla）。
