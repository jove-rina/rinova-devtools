<!-- 现行 API 与使用说明，由开发维护。对外接口变更须与代码、changelog 同一提交更新。由原 16、18、03、04、05、06 迁入。 -->

# API 与使用说明

> 状态：现行 API 与使用说明基线（包版本 1.0.1，对应当前仓库实现与 36 个官方内置组件）。
> 关联：[架构设计](./架构设计.md) 记录选型与方案；[PRD](./PRD.md) 记录现行产品需求与交互口径。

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

`setProps` 仍是全量替换，框架适配层继续用它。插件里需要改个别字段时用 `patchProps`。`Toolbar` / `StatusBar` / `Section` / `ScrollArea` / `Grid` / `GridItem` 的 `content`、`actions`、`status`、`detail` 现可传入单个节点、字符串或它们的数组。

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
- `DatePicker` 没有区间悬停预览、今日标记（`min` / `max` 与年 / 月快选已提供）
- 配置字段没有 `type: 'toggle'`（布尔字段用 `switch`；`Toggle` 是按钮式开关组件，不是字段类型）


### 1.4 面板壳与文档流内容

面板用 header / 主区 / 状态栏三行 grid 排布。主区 `overflow: hidden`，插件内容在 `.rdt-plugin-view` 里滚动，不会画到状态栏或底部圆角上。`.rdt-plugin-view` 默认带四周统一内边距（`var(--rdt-panel-pad-y) var(--rdt-panel-pad-x)`，随面板 `size` 档位自适应）；若自定义插件包含全宽贴边的 `Toolbar`、`Table` 或 `Splitter`，可在 `definePlugin({ padding: false, ... })` 中显式关闭默认留白。即使自定义插件把长内容直接放进文档流（不用 `ScrollArea` 或 `Splitter` 给定高度），裁切也由这层壳负责。直接放进 `.rdt-plugin-view` 的 `JsonView` 按内容撑开、由插件视图滚动，不会在默认中等尺寸下被压成 0 高；出现分页时改为「上树下分页」，在自身默认高度内就能看到分页条，仍不会被压成 0 高。只有放进 `ScrollArea` / `Splitter` 这类确定高度的容器时，才在组件内部滚动。底部缩放把手的层叠高于状态栏，避免被挡住。文档流里的操作按钮保持控件高度，不会被压扁。

## 2. 组件 API

下列属性以内核类型为准，Vue / React 封装透传同名 props。

### 2.1 浮层与 Dialog

**Tooltip**：`text`（必填）、`delay`、`maxWidth`，以及 §1.2 的通用字段。

**Popover**：`title`、`content`、`ariaLabel`、`closeOnOutside`，以及通用字段。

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
| 页脚按钮 | 取消与确定同高（`--rdt-control-h`）同宽：宽度取较宽文案，夹在 `--rdt-dialog-action-min-w` 与 `--rdt-dialog-action-max-w` 之间（sm / md / lg 为 72–112 / 84–128 / 96–144px）。加载时文案隐藏但保留占位、转圈居中，按钮带 `aria-busy="true"`，宽度不变。文案单行，超出以省略号截断，完整文字见 `title`。异步确认进行中取消呈禁用态；`confirmTone: 'danger'` 为实色红底 |
| `closeOnBackdrop` | 默认点击遮罩关闭；提交中不会取消。无遮罩时点击背景不能关闭 |
| `mask` | 是否显示遮罩，默认 `true`，与 `modal`、`closeOnBackdrop` 独立。页面级无遮罩时不渲染遮罩，也不能点背景关闭 |
| `modal` | `'page'`（默认，锚在页面上，不用 `showModal()`，遮罩会为面板标题栏留出点击区域，窗口操作仍可用）或 `'panel'`（遮罩只盖住标题栏以下的内容区，用非模态 `show()`）。两种模式都可用 Escape 取消 |
| `onConfirm` | 可返回 Promise；pending 时确认按钮进入 loading。失败则保持打开，并在正文下方显示错误（优先用 `Error.message`，否则「操作失败，请重试」）。关闭或再次打开会清掉 loading 与错误，可重新提交 |
| `onClose` | 结果为 `'confirm'` 或 `'cancel'` |

`createPopup` 与 Dialog 的锚点跟踪改为由 `scroll`（capture）、窗口 `resize`、`visualViewport`、`ResizeObserver` 和 `rdt-panel-move`（导出常量 `PANEL_MOVE_EVENT`）驱动，并用一次性 rAF 合并同一帧内的事件，不再常驻每帧空转。面板在拖拽定位、放大或还原、以及关闭时都会派发该事件，以便浮层重新定位。面板级 Dialog 只在面板关闭（去掉 `.is-open` 或卸载）时关闭；锚点矩形暂时为空时保持打开。页面级 Dialog 不会随面板关闭而关闭。页面级遮罩挖空只紧紧包住真实、可点的标题栏；面板关闭后去掉挖空，恢复完整遮罩。Dialog 有合理最小宽度，短文案时不会收成窄条。可按住对话框自己的标题栏（`.rdt-dialog__titlebar`）拖动；面板级拖拽夹在面板内并随面板移动，页面级夹在视口内。面板标题栏不是对话框的遮罩：打开时仍可拖顶栏、点放大 / 还原 / 关闭，这些操作只改变面板，不会先把对话框关掉。非 Shadow DOM 场景下，浮层会挂到打开的 `dialog.rdt-dialog[open]`、最近的 `.rdt-root`、ShadowRoot，或回退到带官方样式的页面浮层宿主（`#rdt-page-overlays` 的 ShadowRoot 内 `.rdt-root`），不再把未套样式的浮层直接挂到 `document.body`。浮层可设 `closeOnAnchorPress`，点击锚点（触发器）区域也按外侧点击关闭，表格列设置弹层用它。也导出 `watchLayout()`，供同样的布局监听。

### 2.2 Table

| 属性 | 说明 |
| --- | --- |
| `columns` / `rows` | 列与数据。列可带 `width`、`minWidth`、`fill`、`resizable`、`hideable`、`align`、`sortable`（默认 `true`，传 `false` 关闭该列排序）、`compare`、`render` |
| 列 `fill` | 填充列：各列宽之和小于容器时吃掉剩余宽度（不低于 `minWidth`）；用户拖过该列，或 `columnWidths` 给了该列宽度后，按该宽度不再填充 |
| 列 `resizable: false` / `hideable: false` | 不渲染该列的列宽把柄 / 列设置里该项禁用且列始终显示（`hiddenKeys` 里的该键被忽略） |
| `virtual` | `true` 或 `{ rowHeight, overscan }`（默认 32px、6 行）。固定行高，只渲染可视行 ± 缓冲行，滚动时只换窗、复用窗口内已有行；数据追加不重建已渲染行。需要确定高度（`maxHeight` 或父容器高度）。`activeRowKey` 变到窗口外时自动滚到可见 |
| `rowClass` | `(row, key) => string \| undefined`，行级附加类（如失败行竖条）。每次绘制行时重新应用，换函数引用不会重建行 |
| 列 `align` | `'left' \| 'center' \| 'right'`。单元格以 `data-align` 属性 + 样式表对齐，不写内联 `text-align`（`left` 不写属性） |
| `rowKey` | 字段名或 `(row) => key`，默认 `'id'` |
| `sort` / `defaultSort` / `onSortChange` | 受控或非受控排序；可清空为 `null`（三态） |
| `selectable` / `selectedKeys` / `onSelectionChange` | 行选择；表头全选 / 半选 |
| `activeRowKey` / `onRowClick` | 当前行与点击。可点行（有 `onRowClick` 或受控 `activeRowKey`）带 `tabindex="0"`，Enter / Space 同样触发；单元格内的按钮、输入框等交互控件点击或按键不触发行点击 |
| `onRowFocus` | `(key, row) => void`，键盘在数据行之间移动焦点后触发；点击、程序性聚焦与 Tab 进入不触发。可点行的数据行是 roving tabindex 单列一站：`↑`/`↓` 逐行、`Home`/`End` 到首尾、`PageUp`/`PageDown` 按一屏移动；到首尾停住不循环，排序后按视觉顺序移动，虚拟滚动按全量顺序移动并滚入可见；行被删除或过滤掉时焦点移到相邻行，焦点不在列表内时数据刷新不抢焦点 |
| `rowAriaLabel` | `(row, key) => string \| undefined`，行级可读名称（如「方法 + 状态 + 路径」），写在行元素的 `aria-label` 上 |
| `dense` / `maxHeight` / `empty` / `ariaLabel` | 外观与空态；标准行高 `34px`，`dense` 高密态 `28px`，吸顶表头 `32px`，支持表头 `1px` 列分割线与拖拽实时像素标尺气泡（`+10px, -24px`） |
| `filterable` / `filter` / `defaultFilter` / `filterPlaceholder` / `filterPredicate` / `onFilterChange` | 可选集成工具条过滤输入框与受控/非受控关键词过滤 |
| `densityToggle` / `onDenseChange` | 可选工具条右侧「标准 34px / 高密 28px」密度分段切换开关 |
| `batchActions` | 可选多选批量操作胶囊按钮数组 `{ key, label, tone?, onClick(keys, rows) }`（`selectable` 且有选中项时显示） |
| `footer` | 可选底部摘要栏文本或 `{ left?, right? }`（支持基于 `TableFooterContext` 的函数动态返回） |
| `renderDurationBar(ms, maxMs, label?)` | 导出毫秒耗时条渲染辅助函数（`48×5px` 进度条，按最大值归一化且最小 `6%`，`>150ms` 警示红、`>100ms` 琥珀、`≤100ms` 强调色） |
| `columnSettings` / `columnSettingsButton` | 默认均开启。表头最右端常驻 `22×20px` 低干扰可见列设置按钮（传 `columnSettingsButton={false}` 可仅隐藏右上角图标按钮，仍保留右键与 Shift+F10 打开列设置；内置网络/存储面板默认隐藏该按钮），与右键任一数据列表头及表头单元格 Shift+F10 / 菜单键三入口并存，至少保留一列。表头行是一个 Tab 停靠点（roving tabindex），所有数据列表头单元格可聚焦，左 / 右方向键移动，Home / End 到首尾，移到当前不可见的列时横向滚入可见；`selectable` 时全选列也并入同一停靠点（复选框本身不进 Tab 序列，在该单元格上按 Space / Enter 切换全选），右键选择列不拦截、保留浏览器默认菜单；可排序列上 Enter / Space 切换排序。表头单元格带 `aria-description="右键或 Shift+F10 打开列设置"`。Escape 关闭并把焦点还给打开它的触发位置。`columnSettings={false}` 会关闭全部入口，右键恢复浏览器默认行为 |
| `hiddenKeys` / `defaultHiddenKeys` / `onColumnVisibilityChange` | 受控或非受控的隐藏列，事件为 `columnVisibility` |
| `columnWidths` / `defaultColumnWidths` / `onColumnWidthChange` | 受控或非受控的列宽（像素），事件为 `columnWidth`。列边界常驻一条 1px 细线把柄（`--rdt-table-grip`），悬停所在表头单元格时加深一档（`--rdt-table-grip-hover`），悬停把柄或拖动中加粗为 2px 并变强调色（`--rdt-table-grip-active`）；热区 11px，把柄不可聚焦、不进 Tab 顺序，不提供键盘调列宽。最小宽度默认 64px，列给了更小的 `width` 或显式 `minWidth` 时以列自身为下限；标题 / 路径 / `title` / `path` / `url` / `name` 等关键列默认至少 160px |

### 2.3 Select 与 DatePicker

**Select / MultiSelect** 共用：`ariaLabel`、`options`（含 `group`）、`placeholder`、`disabled`、`readonly`、`searchable`、`searchPlaceholder`、`clearable`、`onOpen` / `onClose`。只读时可打开列表查看，但不能改选或清除。

- 单选 `value` 为 `string | null`。清空会同时触发 `onClear` 与 `onChange(null)`。
- 多选 `value` 为 `string[]`。选中超过 1 项时触发器展示「已选 N 项」。
- 非连续的同名 `group` 会归并到一起。

**DatePicker**：`ariaLabel`（必填）、`range`（不传则为单日：点选即关闭）、`value` / `defaultValue`（单日为 `YYYY-MM-DD`，区间为 `[start, end]`，可空）、`min` / `max`、`disabled`、`readonly`、`placeholder`（缺省时单日为「选择日期」，区间为「开始日期 – 结束日期」）、`clearable`、`onChange`。已有日历图标和起止 / 区间高亮。点击月标题可切到月列表，再点年份切到年列表；上 / 下一个按当前层级移动；选定年或月后回到日网格。`min` / `max` 之外的日、月、年不可选；方向键走到边界后再越界时焦点保持在当前日期。只读时可打开查看，但不能改选或清除。触发器禁用时透明度为 0.55，同时设置 `disabled` 和 `readonly` 时也使用此禁用外观。

### 2.4 Field 与表单控件

**Field** 容器是 `<div class="rdt-field">`，不再包一层会误触的 `<label>`。内部用 `<label for>` 关联第一个可聚焦控件；若控件被 Vue / React 的 `display: contents` 节点包裹，id 会落到内部可聚焦元素上，而不会和包裹节点重复。控件稍后挂上时也会重新绑定，因此点击标签可以切换 Switch。

| 属性 | 说明 |
| --- | --- |
| `label` | 标签文本 |
| `control` | 控件节点 |
| `hint` / `error` | 提示或错误；有 `error` 时给控件加上 `aria-invalid`、`aria-describedby`，并高亮边框 |
| `layout` | `'vertical'`（默认）或 `'horizontal'`（复用 `.rdt-field--row`） |

其它表单控件的 props 与类型导出一致：

- **Button**：`tone`、`size`（`'sm' | 'md'`）、`loading`、`icon`、`confirm`（`true` 或自定义文案）。`confirm` 开启两段式确认：第一次点击进入待确认（默认文案「确认执行？」，`data-armed`，倒计时 `BUTTON_CONFIRM_MS` 为 2600ms），第二次才触发 `onClick`。按钮宽度随当前可见文案自适应：进入确认态换成确认文案后按新文案定宽，复原后回到原文案宽度，不为较宽者预留。图标按钮（`label` 为空）确认态保持图标与原尺寸，只切换语气、无障碍名称与 `title`（改为确认文案），不换成文字。确认态下焦点在按钮上按 Escape 会取消确认、立即复原，不执行，且该次按键不冒泡到外层。该能力只在官方 `Button` 上，不在底层 `button()` 工厂。小号高度使用 `var(--rdt-control-h-sm)`。按钮没有 `readonly`。
- **Input**：`clearable`、`mono`、`prefixIcon`、`size`（`'sm' | 'md'`）。`type="search"` 会隐藏浏览器自带的清除按钮，并在未指定 `prefixIcon` 时使用搜索图标；未指定 `clearable` 时同样可清除。组件根节点是 `.rdt-input-wrap`，`class` / `style` 写在包装节点上；工厂函数 `input()` 仍返回内部的 `HTMLInputElement`。
- **Textarea**（`RdtTextarea`）：`value` / `defaultValue`、`placeholder`、`disabled`、`readonly`、`mono`、`rows`、`ariaLabel`、`onInput` / `onChange`。工厂函数 `textarea()`。
- **Tag**（`RdtTag`）：`text`、`tone`（`'neutral' | 'ok' | 'warn' | 'error' | 'info'`）。L1 `tag()` 仍可用。
- **Segmented**（`RdtSegmented`）：受控或非受控的 `items` / `value` / `defaultValue`、`ariaLabel`、`disabled`、`readonly`、`onChange`。L1 `segmented()` 仍可用，但不能就地更新。
- **Toggle**（`RdtToggle`）：按钮式开关，按下一次在开 / 关之间切换并保持状态（`aria-pressed`），适合工具栏与面板内的模式切换；与 `Switch`（设置型布尔）、`Segmented`（互斥多选一）、`Button`（一次性动作）职责不同。props：`label`、`icon`、`value` / `defaultValue`（受控 / 非受控开态）、`size`（`'sm' | 'md'`）、`disabled`、`readonly`、`loading`、`ariaLabel`、`title`、`onChange`。仅图标时 `ariaLabel` 必填；有可见文案时以文案为无障碍名称。`disabled` / `readonly` 口径同其它表单控件（禁用降透明度、只读虚线、同设按禁用）。工厂函数 `toggle()`，Vue 支持 `v-model`（绑定 `value`）。不提供 `type: 'toggle'` 配置字段。
- **Switch**、**Checkbox**、**Radio**、**RadioGroup**、**CheckboxGroup**：与类型导出一致，均支持 `disabled` / `readonly`。禁用会降低透明度，禁用的 Segmented 整组透明度为 0.55。禁用的 Switch 整体透明度为 0.55。关闭时描边和滑块分别使用 `--rdt-switch-border-disabled`、`--rdt-switch-thumb-disabled`。浅色基准均为 `#64748b`，深色基准分别沿用 `--rdt-border-strong`、`--rdt-switch-thumb`。自定义主题按对应基准回落。支持只读的控件以虚线标识，文字色和透明度保持不变。选择和日期浮层顶部显示「只读」，可打开查看但无法改值或清除。只读单选点击其他项时原选中项保持选中。同时设置两种状态时显示禁用态。

### 2.5 布局与其它

- **Toolbar**：`title`、`content`、`actions`
- **StatusBar**：`status`、`detail`
- **Section**：`title`、`content`、`collapsible`、`defaultOpen`
- **ScrollArea**：`content`、`ariaLabel`、`maxHeight`
- **Splitter**：`first` / `second`、`direction`、`size` / `defaultSize`、`minSize` / `maxSize`、`onResize`。分割条是 8px 命中区、中间 1px 视觉线和微手柄；双击手柄会回到 `defaultSize`（缺省 50）。React 额外接受旧名 `secondPane`。
- **Grid** / **GridItem**（`RdtGrid` / `RdtGridItem`）：基于 CSS Grid 的二维网格布局容器。`Grid` 支持 `columns`（正整数等分 `repeat(n, minmax(0, 1fr))` 或自定义轨道字符串，默认 `1`）、`minColumnWidth`（px 数值或 CSS 长度，按 `repeat(auto-fit, minmax(min(100%, w), 1fr))` 随容器宽度自适应列数，优先于 `columns`）、`rows`、`gap`（`'none' | 'xs' | 'sm' | 'md' | 'lg' | number | string`，默认 `'md'` 即 `--rdt-space-4`）、`rowGap`、`columnGap`、`align`、`justify`、`dense`、`content`。`GridItem` 支持 `colSpan`（正整数或 `'full'` 整行通栏）、`rowSpan`、`colStart`、`rowStart`、`align`、`justify`、`content`。工厂函数 `grid()`、`gridItem()`。
- **Tabs**：`items`、`activeKey` / `defaultActiveKey`、`placement`（`'top' | 'left'`）、`onChange`
- **JsonView**：用 `--rdt-syn-*` 区分键和值类型；可展开 `Error` / `Map` / `Set`，并用与键名分开的弱徽章标记类型。`Date` 展示类型标记和可读的 `YYYY-MM-DD HH:mm:ss UTC`，不是带引号的 ISO 字符串。悬停或聚焦时显示「复制值」和「复制路径」。成功显示「已复制」，失败显示「复制失败」，均在 1200ms 后还原。期间再次点击会重新复制并重启该按钮的计时。反馈期间保持该行复制按钮可见，按钮宽度和无障碍名称保持不变。每个 JsonView 通过一个实时状态区播报「已复制值」「已复制路径」或「复制失败」。`onCopy` 继续接收 `{ text, ok }`。刷新数据时会尽量保留已展开路径和当前页。数组长度超过 `JSON_VIEW_PAGE_SIZE`（100）时采用「上树下分页」，分页条始终贴底，分页态默认高 `20rem`，独占确定高度的分栏窗格或滚动区时填满容器。翻页后树区从顶部显示，普通对象不分页。含换行或超过 96 字的长文本默认折叠为 3 行，提供「展开 / 收起」。
- **KeyValue**：`compact` 紧凑行；可复制项使用图标按钮和 `flashCopied`，复制完整值而不是截断预览。空状态不再写死「状态」标签。
- **CodeEditor**：高亮使用 `--rdt-syn-*`，可跨行注释，搜索会标记命中词。工具栏搜索使用官方中号 `Input`，搜索框与按钮齐高（`--rdt-control-h`）。`toolbar: false` 可隐藏工具栏，`searchable: false` 可只隐藏搜索。`editable` 时工具栏另有「格式化」按钮，合法 JSON 整段格式化，非 JSON 时禁用。复制成功走 `flashCopied`。行数超过 `CODE_EDITOR_HIGHLIGHT_MAX_LINES`（500）或字符数超过 `CODE_EDITOR_HIGHLIGHT_MAX_CHARS`（50 000）时不再做语法高亮，只保留纯文本与行号，根节点带 `is-plain`，工具栏不再给出额外说明。只读且内容超过 `CODE_EDITOR_PREVIEW_CHARS`（20 000 字符）时只展示前面一段，末尾以 `… [truncated N chars]` 标出被截断的字符数，「复制代码」仍复制全文；编辑态（`editable`）始终是全文。降级后只渲染可视区附近的行（滚动时按需替换），搜索只作用于展示的内容（即预览）。单段文本最多标记 1000 处命中，超长行分段渲染。空间不足时提示整体换行，极窄时可在句内折行。默认只读；`editable: true` 时代码区可直接编辑，每次输入回传 `onChange(code)`。降级后仍可阅读、搜索和复制；隐藏工具栏时说明一并隐藏。
- **Empty**：`compact` 紧凑尺寸，会覆盖默认的 `min-height` 与内边距。默认高度是 `auto`，不再使用 `height: 100%`，以免在普通文档流里被撑高；只有作为确定高度容器的直接子项时才会撑满。
- **TitleBar**：`appName`、`envLabel`、`envLocal`、`pageTitle`、`pageSubtitle`、`actions`、`maximized`、`avatar`、`onDblClick`。`avatar` 为品牌标的像素形象（`DevtoolsAvatar`，默认 `'bot'`）。左侧是像素角色品牌标、应用名和环境标签，中间是当前页名。默认宽度下优先保证页名完整；空间不足时先收或截摘要，仍不够再截页名，并用官方 Tooltip 立刻出示全名。空间足够时完整显示环境微标；只在确实放不下品牌标、完整微标和应用名时才完整收起微标（不留残画占位），把位置让给应用名；仍不够再截应用名，并用官方 Tooltip 出示全名。判断依据是标题栏里品牌区实际可获得的空间，而不是已经收缩后的品牌宽度。右侧只放窗口操作。双击标题栏只切换放大 / 还原。
- **WindowControls**：`maximized` 以及 `onToggleMaximize` / `onClose`。只有两枚按钮：「放大 / 还原」「关闭」，没有缩小。放大为原位放大：锚定角像素不动，向另外两边长到 8px 安全边距；停在默认角时锚定 `defaultCorner`，拖离后按面板中心所在象限选最近视口角；只增不减，锚点越界先夹回，最小 280×220，长大区域遇到悬浮球止于其外 8px，视口变化按同一锚点重算。还原回到放大前的位置与尺寸。放大态下拖动标题栏会先还原，再开始拖动（面板保持按下点在面板内的相对位置）；放大态下拖动缩放手柄则以放大后的矩形为起点，按下未移动不改变任何状态，首次有效移动（超过 3px）即退出放大态并保持拖出的尺寸与位置，放大前记录作废，之后再放大 / 还原回到拖出的尺寸；缩放上限为放大后的范围。缩放时被拖动的边（角手柄为相邻两边，并把角标换成强调色）显示 2px 强调色高亮线与外发光，首次有效移动才出现，松手淡出，`prefers-reduced-motion: reduce` 下只保留静态高亮。单击或双击标题栏仍只切换放大 / 还原。悬浮球单击只开关面板。
- **SideNav**：`items`、`footer`、`indicator`、`ariaLabel`。选中态为左缘 2px 中性竖条（主文字色）、图标主文字色、无底色；悬停只有中性浅底；无渐变、彩色阴影与按下缩放。主题 Token：`--rdt-nav-indicator`、`--rdt-nav-icon`、`--rdt-nav-icon-hover`、`--rdt-nav-icon-selected`、`--rdt-nav-bg-hover`、`--rdt-nav-bg-selected`、`--rdt-nav-radius`；`--rdt-rail-indicator` 保留一个版本作为 `--rdt-nav-indicator` 的别名，已弃用，自定义主题请改用新 Token。侧栏只有图标一种形态，没有展开 / 收起与名称标签；页签和主题入口都立即显示官方 Tooltip（`delay` 为 0），不用原生 `title`，可访问名称是 `aria-label`。同一时间只保留一条 Tooltip，指针离开当前项会立刻收起上一条。
- **Table**：可排序表头用预留宽度的箭头指示方向，不再把 `↑` / `↓` 写进标题；表头 `z-index: 1`，末行不再画双边线。横向滚动发生在 `.rdt-table__scroller`，表头与列宽对齐。默认开启列设置（右键表头或 Shift+F10，无可见按钮），并可拖拽列宽；标题列默认不截断。大量行请开启 `virtual`。在 Splitter 窗格内由表格自己滚动，表头才能钉住。

## 3. Vue 3 使用说明

从 `@rinova/devtools-vue` 引入 `Rdt*` 组件。布尔属性可以写成简写（例如 `<RdtInput disabled />`、`<RdtTable selectable dense />`），未传入的可选布尔不会被默认成 `false`。

`class` 与 `style`（对象或字符串）会写到真实根节点，不会落在 `display: contents` 的宿主上。字符串 `style` 会记录声明，并在下次更新时回滚，不会反复追加。

以下组件支持 `v-model`（同时保留原来的 `value` / `onChange` 等）：

`RdtInput`、`RdtTextarea`、`RdtSegmented`、`RdtSwitch`、`RdtToggle`、`RdtCheckbox`、`RdtRadio`、`RdtRadioGroup`、`RdtCheckboxGroup`、`RdtSelect`、`RdtMultiSelect`、`RdtDatePicker`、`RdtTabs` / `RdtSegmentedTabs`（绑定 `activeKey`）、`RdtSplitter`（绑定 `size`）。

常用插槽：

| 组件 | 插槽 |
| --- | --- |
| `RdtTooltip` / `RdtPopover` / `RdtContextMenu` / `RdtDialog` | `#trigger`。Popover / Dialog 的默认插槽是内容；ContextMenu 的默认插槽也可作触发器 |
| `RdtTable` | `#cell-{key}`，作用域为 `{ value, row, index, column }` |
| `RdtTabs` / `RdtSegmentedTabs` | `#panel-{key}` |
| `RdtToolbar` / `RdtStatusBar` | 默认插槽为 `content` / `status`，`#actions` / `#detail` 为另一侧 |
| `RdtField` / `RdtSection` / `RdtScrollArea` / `RdtGrid` / `RdtGridItem` / `RdtSplitter` | 默认插槽为控件、内容或 `first`；Splitter 另有 `#second` |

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

---

## 组件 API 速查
本文是官方内置组件的属性速查，按类别列出常用 props。完整说明见本文上文，框架用法和示例见下文「框架接入」。

两端封装为 `Rdt*`：Vue 组件来自 `@rinova/devtools-vue`，React 组件来自 `@rinova/devtools-react`。内核工厂函数（如 `input()`、`textarea()`、`tag()`、`segmented()`）仍从 `@rinova/devtools` 导出。除非另有说明，`class` / `className` / `style` 写到组件真实根节点。

### 表单

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Button` | `label`、`icon`、`tone`、`size`（`sm` / `md`）、`disabled`、`loading`、`confirm`、`title`、`ariaLabel` | `onClick`。`confirm` 为两段式确认（默认「确认执行？」，倒计时 `BUTTON_CONFIRM_MS`）。小号高度使用 `--rdt-control-h-sm` |
| `Input` | `value` / `defaultValue`、`type`、`placeholder`、`disabled`、`readonly`、`clearable`、`mono`、`prefixIcon`、`size`、`ariaLabel` | `onInput` / `onChange` / `onEnter`。根节点是 `.rdt-input-wrap`；`input()` 返回内部 input。`type="search"` 默认带搜索图标且可清除，并隐藏 UA 清除按钮 |
| `Textarea` | `value` / `defaultValue`、`placeholder`、`disabled`、`readonly`、`mono`、`rows`、`ariaLabel` | `onInput` / `onChange`。Vue `v-model` 绑定 `value` |
| `Tag` | `text`、`tone`（`neutral` / `ok` / `warn` / `error` / `info`） | L1 `tag()` 不可就地更新，L2 `Tag` 可以 |
| `Segmented` | `items`（`value` / `label` / `icon`）、`value` / `defaultValue`、`ariaLabel`、`disabled`、`readonly` | `onChange`。Vue `v-model` 绑定 `value`。L1 `segmented()` 仍可用 |
| `Switch` | `ariaLabel`、`value` / `defaultValue`、`disabled`、`readonly` | `onChange` |
| `Toggle` | `label`、`icon`、`value` / `defaultValue`、`size`（`sm` / `md`）、`disabled`、`readonly`、`loading`、`ariaLabel`、`title` | `onChange`。按钮式开关，`aria-pressed` 暴露状态；仅图标时 `ariaLabel` 必填。L1 `toggle()` 返回内部 button |
| `Checkbox` / `Radio` | `label`、`checked` / `defaultChecked`、`disabled`、`readonly`、`name`、`value`；Checkbox 另有 `indeterminate` | `onChange` |
| `CheckboxGroup` / `RadioGroup` | `label`、`options`、`value` / `defaultValue`、`disabled`、`readonly`、`name`、`orientation` | `onChange` |
| `Select` / `MultiSelect` | `options`、`value` / `defaultValue`、`ariaLabel`、`searchable`、`clearable`、`disabled`、`readonly`、`placeholder` | `onChange`；Select 另有 `onClear`。只读可打开查看，不可改选或清除 |
| `DatePicker` | `value` / `defaultValue`、`range`、`min` / `max`、`placeholder`、`clearable`、`disabled`、`readonly`、`ariaLabel` | `onChange`。默认单日点选即关闭；支持年 / 月快选 |
| `Field` | `label`、`control`、`hint`、`error`、`layout`（`vertical` / `horizontal`） | 默认插槽为控件。点击标签会聚焦或切换关联的可聚焦控件 |

### 数据与展示

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Table` | `columns`（列 `fill` / `minWidth` / `resizable` / `hideable`）、`rows`、`rowKey`、`sort`、`selectable`、`selectedKeys`、`activeRowKey`、`dense`、`maxHeight`、`empty`、`columnSettings`、`hiddenKeys`、`columnWidths`、`filterable`、`densityToggle`、`batchActions`、`footer`、`virtual`、`rowClass` | `onSortChange`、`onRowClick`（含行上 Enter / Space）、`onSelectionChange`、`onColumnVisibilityChange`、`onColumnWidthChange`、`onFilterChange`、`onDenseChange`。列设置支持表头可见按钮 / 右键 / Shift+F10；拖拽列宽显示实时像素标尺；另导出 `renderDurationBar` |
| `JsonView` | `value`、`depth`、`collapsed` | `onCopy`。语法色走 `--rdt-syn-*`；`Error` / `Map` / `Set` 用弱徽章，`Date` 为可读 UTC 时间；「复制值」与「复制路径」可区分；数组超过 `JSON_VIEW_PAGE_SIZE`（100）项时上树下分页，默认高度首屏可见；长文本默认折叠 |
| `KeyValue` | `items`、`columns`、`empty`、`compact` | `onCopy`。可复制项用图标 + `flashCopied`，复制完整值 |
| `CodeEditor` | `code`、`language`（`text` / `json` / `js` / `css` / `html`）、`lineNumbers`、`toolbar`、`searchable`、`editable`、`ariaLabel` | `onChange(code)`（`editable` 时每次输入触发）、`onCopy`。Vue 下 `RdtCodeEditor` 的 `editable` 可配合 `v-model` 绑定 `code`。工具栏控件齐高。超过 `CODE_EDITOR_HIGHLIGHT_MAX_LINES`（500）行或 `CODE_EDITOR_HIGHLIGHT_MAX_CHARS`（50 000）字符时降级为纯文本并按可视区渲染；只读且超过 `CODE_EDITOR_PREVIEW_CHARS`（20 000）字符时只展示截断预览，复制仍为全文 |
| `Tabs` | `items`、`activeKey` / `defaultActiveKey`、`placement`、`ariaLabel` | `onChange` |
| `SegmentedTabs` | `items`、`activeKey` / `defaultActiveKey`、`size`、`ariaLabel` | `onChange`。胶囊轨分段式页签条，严格单行不换行（超出横向滚动），支持角标与可选关联面板；Vue / React 为 `RdtSegmentedTabs` |
| `Empty` | `text`、`icon`、`action`、`compact` | `compact` 为紧凑尺寸 |
| `Mascot` | `avatar`、`mood`（`idle` / `happy` / `surprised` / `alert` / `sleep`）、`reaction`（`hop` / `nod` / `notice` / `talk` / `wave` / `cheer` / `shock` / `enter`）、`size`、`shadow`、`active`、`interactive`、`ariaLabel` | `onClick`。复用 16×16 像素角色与光学地影；Vue / React 为 `RdtMascot` |

### 布局

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Toolbar` | `title`、`content`、`actions` | Vue 默认插槽是 `content`，`#actions` 为另一侧 |
| `StatusBar` | `status`、`detail` | Vue `#detail`；React `detail` 可为 `ReactNode` |
| `Section` | `title`、`content`、`collapsible`、`defaultOpen` | 默认插槽为内容 |
| `ScrollArea` | `content`、`ariaLabel`、`maxHeight` | 默认插槽为内容 |
| `Splitter` | `first` / `second`、`direction`、`height`、`size` / `defaultSize`、`minSize` / `maxSize`、`ariaLabel` | `onResize`。双击手柄回到 `defaultSize`。React 可用 `secondPane` |
| `TitleBar` | `appName`、`envLabel`、`pageTitle`、`pageSubtitle`、`actions`、`maximized` | 双击只切换放大 / 还原。Vue / React 为 `RdtTitleBar` |
| `WindowControls` | `maximized` | `onToggleMaximize` / `onClose`。Vue / React 为 `RdtWindowControls` |
| `SideNav` | `items`、`footer`、`indicator`、`ariaLabel` | 只有图标，名称用 `aria-label` 和官方 Tooltip。Vue / React 为 `RdtSideNav` |

### 浮层

| 组件 | 常用属性 | 事件 / 说明 |
| --- | --- | --- |
| `Tooltip` | `text`、`label`、`delay`、`maxWidth`、`trigger`、`open` / `onOpenChange` | Vue / React 可用自定义触发器 |
| `Popover` | `title`、`content`、`label`、`ariaLabel`、`closeOnOutside`、`trigger`、`open` / `onOpenChange` | 默认插槽 / React `children` 是内容 |
| `ContextMenu` | `items`、`label`、`trigger`、`open` / `onOpenChange` | `onSelect`。受控打开会使用右键坐标 |
| `Dialog` | `title`、`content`、`label`、`trigger`、`open` / `onOpenChange`、`confirmLabel`、`cancelLabel`、`confirmTone`、`confirmDisabled`、`hideCancel`、`closeOnBackdrop`、`mask`、`modal`（`page` / `panel`） | `onConfirm`（可异步）、`onClose`。可拖自己的标题栏 |

官方封装一共 36 个组件（含 `Button` / `Input` / `Textarea` / `Tag` / `Segmented` / `Switch` / `Toggle` / `Checkbox` / `Radio` / `CheckboxGroup` / `RadioGroup` / `Select` / `MultiSelect` / `DatePicker` / `Field` / `Table` / `JsonView` / `KeyValue` / `CodeEditor` / `Tabs` / `SegmentedTabs` / `Empty` / `Mascot` / `Toolbar` / `StatusBar` / `TitleBar` / `WindowControls` / `SideNav` / `Section` / `ScrollArea` / `Splitter` / `Grid` / `Tooltip` / `Popover` / `ContextMenu` / `Dialog`）。


---

## 配置与状态

配置面板不是"表单"，而是**接入方用 schema 描述的一组运行时常量**。它解决的是：本地 / 测试 / 灰度 / Mock 之间切换时，不想改 `.env` 再重启。

### 1. 字段 schema

```ts
interface DevtoolsOptions {
  groups?: ConfigGroup[]   // 分组顺序与说明
  config?: ConfigField[]   // 字段定义
  values?: ValueMap        // 代码侧初始值（低于本地保存值）
}
```

#### 字段类型

| type | 必要属性 | 产出类型 | 说明 |
| --- | --- | --- | --- |
| `select` | `options` | `string` | 固定下拉；`allowCustom: true` 时渲染为可自由输入的组合框，右侧按钮展开预设 |
| `text` | — | `string` | `copyable: true` 时只读并提供复制按钮；`mono` 使用等宽字体 |
| `textarea` | — | `string` | 多行文本，适合长 token / JSON |
| `number` | — | `number` | `min / max / step` |
| `switch` | — | `boolean` | 行式布局，描述在左、开关在右 |

公共属性：`key`、`label`、`group`、`description`、`disabled`、`defaultValue`、`persist`。

`persist: false` 表示该字段不写入 localStorage：值只存在当前页面内存里，刷新后回到 `defaultValue`。token、密钥、临时验证码这类敏感值应使用它，避免落盘后被同域脚本或 DevTools 存储面板读到。

```ts
createDevtools({
  groups: [
    { id: 'iface', label: '接口', description: '网关与灰度' },
    { id: 'debug', label: '调试开关' }
  ],
  config: [
    {
      key: 'gateway',
      type: 'select',
      label: '网关',
      group: 'iface',
      allowCustom: true,
      options: [
        { label: '本地', value: 'http://localhost:8081', description: 'vite' },
        { label: '测试', value: 'https://test.example.com' }
      ],
      defaultValue: 'http://localhost:8081'
    },
    {
      key: 'token',
      type: 'text',
      label: 'TOKEN',
      group: 'iface',
      copyable: true,
      mono: true
    },
    { key: 'abDebug', type: 'switch', label: 'AB 调试', group: 'debug' }
  ]
})
```

### 2. 取值优先级

```text
localStorage 已保存值（persist !== false）  >  options.values / defaultValue  >  类型零值
```

- 用户改过一次之后，代码里再改默认值不会覆盖他的本地值；设置面板的"恢复默认"或 `resetConfig()` 可清除。
- 新增字段时优先读取本地历史值（即使该字段是在挂载后通过 `registerConfigField` 动态注册的）。
- 删除字段后，其历史值会在下次持久化时被丢弃。
- `persist: false` 的字段永远不读 localStorage；即使旧版本曾把值写进去，启动时也会被清理掉。
- `persist: false` 字段在配置面板里带「仅本页」标记。

### 3. 业务侧读取

```ts
// 非响应式（事件回调、请求拦截器）
const gateway = devtools.getValue('gateway', '')
```

Vue：

```ts
const { values } = useDevtools()
console.log(values.value.gateway)
```

React：

```tsx
const { values } = useDevtools()
console.log(values.gateway)
```

Svelte 等其它框架：监听 `config:change` 后写入自己的 store（见 05）。

### 4. 写入与事件

```ts
devtools.setValue('gateway', 'https://gray.example.com') // source = program
devtools.setValues({ abDebug: true, ueDebug: false })
devtools.on('config:change', ({ values, changed, source }) => {
  if (changed === 'gateway') rebuildHttpClient(values.gateway)
})
```

`source` 用于区分：

- `user`：用户在配置面板修改
- `program`：代码 `setValue/setValues`
- `reset`：恢复默认

事件同步派发；持久化在派发前完成，监听器里读 `getValues()` 一定拿到新值。

### 5. 持久化键

| 键 | 内容 |
| --- | --- |
| `<prefix>:values` | 持久化字段的配置值（JSON，`persist:false` 的键不会出现） |
| `<prefix>:ui` | 主题 id（`theme`）、深浅模式（`themeMode`）、面板顺序记忆（`pluginOrder`）、视图大小（`size`）、面板尺寸与坐标（`panelDimensions`、`panelPos`）、放大态（`maximized`）、上次面板（`activePlugin`）、悬浮球坐标与贴边隐匿（`launcher`、`autoTuck`）、像素形象（`avatar`）、网络 / 存储分栏比例（`splitNetwork`、`splitStorage`） |
| `<prefix>:command-recent` | 命令面板「最近使用」记录（条目种类 + id，去重，按最近一次使用倒序）。同 prefix 持久、跨 prefix 隔离；「清除本工具数据」一并清除 |
| `<prefix>:plugin:<id>:<key>` | 插件私有状态 |

阶段 C 起 `ui` 新增 `locale`：用户在设置里选的语言代码。未选过时按 `options.locale` 生效；「清除本工具数据」会一并清除，恢复为 `options.locale`。

界面偏好的优先级同样是"本地保存值 > options 默认值"。`ui` 里的 `themeMode` / `pluginOrder` 缺省（未保存）时按 `options.themeMode` / `options.pluginOrder` 生效。面板不再支持全局快捷键：接入端应删除 `options.shortcut`，旧的本地快捷键设置会被忽略。

`prefix` 默认 `rinova-devtools`。**不同项目共用同域时务必改 prefix**，否则会串配置。

### 6. 网络 / 日志的保留策略

- 网络：内存环形缓冲，默认 200 条，`network.maxEntries` 可调；单条响应体上限 200KB，超出截断并标注。
- 日志：内存环形缓冲，默认 300 条，`maxLogEntries` 可调；同一级别、同一内容在 1.2 秒内重复会合并计数。
- 两者都不落盘，刷新即清空；这是刻意设计，避免把 token、响应体写进 localStorage。

### 7. 运行时开关

```ts
createDevtools({
  enabled: import.meta.env.DEV,
  captureNetwork: true,
  captureConsole: true
})
```

- `enabled: false` 时 `mount()` 直接返回，不插入 DOM、不补丁全局函数；`getValues()` 等纯状态 API 仍可用。
- `enabled` 支持函数，每次 `mount()` / `open()` 时求值，可用于"当前用户是管理员才显示"。
- 关闭网络采集用 `captureNetwork: false` 或运行时 `devtools.network.setCapturing(false)`。

### 8. 主题

主题是「主题 id × 深浅模式」两个正交选项：

- `theme`：主题 id，内置 `'default' | 'emerald' | 'violet' | 'amber' | 'slate'`（`DevtoolsBuiltinThemeId`；导出 `BUILTIN_THEMES` / `BUILTIN_THEME_IDS`）或 `themes` / `registerTheme()` 注册的自定义主题 id，出厂 `'default'`。**兼容旧值**：`'dark' | 'light' | 'auto'` 仍接受，解释为默认主题 + 对应深浅模式。
- `themeMode`：`'dark' | 'light' | 'auto'`（`DevtoolsThemeMode`），出厂 `'auto'`；`auto` 跟随 `prefers-color-scheme` 并监听变化实时切换。

自定义主题 `DevtoolsThemeDefinition` 声明 `{ id, label, preview?, dark?, light? }`：`dark` / `light` 各是一份增量 token 表（键名可带或不带 `--rdt-` 前缀），未声明的 token 回落到 `default` 主题同侧的一套，两者至少声明其一。旧格式 `{ base, tokens }` 仍兼容但已标记 deprecated：视为只提供 `base` 一侧的一套，深浅切到另一侧时按 `default` 主题该侧渲染（主题保持选中）。`'dark' | 'light' | 'auto'` 保留为模式值，不能注册成主题 id；`setTheme` / `rt.ui.setTheme` 传入这三个值等同于 `setThemeMode`，不改已选主题。运行时增删主题用 `registerTheme()`（同 id 覆盖内置条目）/ `listThemes()`。

用户可在设置面板选主题（色板组，含已注册自定义主题）与深浅模式（深色 / 浅色 / 跟随系统），侧栏太阳 / 月亮按钮只切深浅（跟随系统时点击变为显式的相反档）。选择持久化为 `ui.theme` 与 `ui.themeMode`；本地旧值自动迁移——`ui.theme` 为 `'dark' | 'light' | 'auto'` 时迁移为默认主题 + 对应模式，旧自定义主题 id 按其 `base` 定模式。变更派发 `ui:theme` / `ui:theme-mode` / `ui:themes` 事件。

Table、JsonView、CodeEditor 等组件内滚动条与 ScrollArea 共用主题 Token（`--rdt-scrollbar-*`），原生控件也按主题声明 `color-scheme`。颜色全部收敛在 `packages/core/src/styles/tokens.less` 的 CSS 变量里；业务不需要、也不应该覆盖内部 class。需要品牌化时优先换 `--rdt-accent`。


### 9. 语言（I18N）

> 里程碑 4 起提供。架构见 [架构设计.md](./架构设计.md)「国际化（I18N）架构方案」。内置可覆盖键以 `packages/core/src/i18n/zh-CN.ts` 为准，清单见 [docs/logs/developer/2026-12-04-M4内置文案键清单.md](./logs/developer/2026-12-04-M4内置文案键清单.md)。

- **设置入口**：设置「外观与主题」组第一行是语言行，标签随当前语言显示（`settings.language`：「语言」/ `Language`），选项显示各语言的显示名（`label`）；可选语言不超过 3 种用分段按钮，更多时用下拉选择。切换即生效，读屏播报新语言名，面板根节点 `lang` 跟随当前语言。
- **原地刷新**：切换语言不重建插件、不关面板、不改当前页；内置插件在 `ui:locale` 时自行刷新文字，筛选、选中与编辑中的输入保留。自定义插件需要跟随语言时，在 `render` 里用 `ctx.t()` 取文案，并在 `ctx.on('ui:locale', ...)` 里刷新自己的文字。
- **事件**：`ui:locale` 载荷为 `{ locale: string }`（当前生效语言）。
- **Vue / React**：`useDevtools()` 额外返回 `locale`（Vue 为 `ShallowRef<string>`，React 为 `string`，切换后更新）、`setLocale(code)`、`t(key, params?)`。

面板自身的界面文字可在内置的 `zh-CN`（简体中文）与 `en-US`（English）之间切换，消费端可按键覆盖、新增键与新增语言。网络、日志、存储等用户数据原样展示；日期与数字格式本期不随语言变化；消费端自己传入的 `label`、`title`、插件标题等字符串由消费端自行本地化，面板不翻译。

| 选项 | 类型 | 出厂值 | 说明 |
| --- | --- | --- | --- |
| `locale` | `string` | `'zh-CN'` | 默认语言。用户在设置里选过语言后以用户选择为准，修改此项不覆盖用户选择 |
| `fallbackLocale` | `string` | `'en-US'` | 回退语言，当前语言缺键时使用 |
| `locales` | `{ code: string; label: string }[]` | `[]` | 新增语言；`label` 为语言列表里的显示名，新增语言必须提供 |
| `messages` | `Record<locale, Record<key, string>>` | `{}` | 按语言、按键提供文案；键在内置清单内即覆盖，不在即新增 |

查找顺序：消费端覆盖 · 当前语言 → 内置 · 当前语言 → 消费端覆盖 · 回退语言 → 内置 · 回退语言 → 键名本身。**空字符串视为未提供**，继续向下一层查找，最终回退到 `en-US`。语言代码按完整标签精确匹配，`en` 与 `en-US` 是两种语言；未注册的语言代码不报错，按默认语言显示。

实例方法（与 `registerTheme` / `listThemes` 对称）：

| 方法 | 说明 |
| --- | --- |
| `setLocale(code)` | 切换语言，即时生效并写入 `ui.locale`；面板保持打开，当前页、筛选、数据与正在输入的内容不变，已展示的对话框、Tooltip、Toast、悬浮球提示随之刷新 |
| `getLocale()` | 当前语言代码 |
| `listLocales()` | 可选语言列表（内置 + 已注册），每项含 `code` 与 `label` |
| `registerLocale({ code, label }, messages?)` | 运行时新增语言 |
| `registerMessages(code, messages)` | 运行时为某语言覆盖或新增键；同一键后注册者生效 |
| `t(key, params?)` | 按上面的查找顺序取文案；`{name}` 形式的占位符按 `params` 替换，缺参时保留原文 |

事件：切换语言派发 `ui:locale`，载荷为新语言代码。插件上下文提供同一个 `t`，插件需要刷新自身文字时用现有的 `on('ui:locale', …)` 订阅。Vue / React 的 `useDevtools()` 增加只读的当前语言与切换方法，`createVueDevtools` 与 React Provider 直接透传上述选项。语言入口在「设置」中。

---

## 插件开发

插件是内核唯一的一等扩展点：**一个 id、一个标题、一个渲染函数**。内置面板与业务插件使用完全相同的 API。

### 1. 最小示例（原生 DOM）

```ts
import { definePlugin, h } from '@rinova/devtools'

const orderPlugin = definePlugin({
  id: 'orders',
  title: '订单',
  icon: 'layers',      // lucide 图标名，见 IconName
  order: 20,           // 侧栏排序，数字小的靠前
  subtitle: '最近 20 条订单',
  badge: () => 3,      // 侧栏角标，返回 null 隐藏

  render(container, ctx) {
    const list = h('div', { style: { padding: '12px' } })
    container.appendChild(list)

    const load = async () => {
      const rows = await fetch('/api/orders').then((r) => r.json())
      list.replaceChildren(
        ...rows.map((row) => h('div', { class: 'rdt-store-row', text: row.id }))
      )
    }

    void load()
    ctx.onDispose(() => list.remove())
  }
})
```

注册：

```ts
createDevtools({ plugins: [orderPlugin] })
// 或运行时
devtools.registerPlugin(orderPlugin)
```

### 2. DevtoolsPlugin

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 唯一；与内置面板同 id 时覆盖内置 |
| `title` | `string` | 侧栏 tooltip 与内容区标题 |
| `icon` | `IconName` | 仅支持按需引入的 lucide 图标表，未知值回退为圆点 |
| `order` | `number` | 默认 100；排序优先级：侧栏排序记忆（`ui.pluginOrder`）> `options.pluginOrder` > `builtinPlugins` 书写顺序 / `order` + `title`；`settings` 固定吸底不参排 |
| `subtitle` | `string \| () => string` | 标题下说明；函数会在面板激活与数据变化时重新求值 |
| `badge` | `() => number \| string \| null` | 侧栏角标 |
| `enabled` | `boolean \| () => boolean` | 注册时求值；为 false 的插件不进入侧栏（内置面板同样适用） |
| `render` | `(container, ctx) => void` | 首次注册时调用一次，之后容器常驻 |
| `refresh` | `() => void` | 预留，供壳层主动刷新 |

**生命周期**：`render` 在 `registerPlugin` 时立即执行；切换面板只控制容器显隐。需要清理的资源（定时器、订阅、子应用）用 `ctx.onDispose` 注册。移除插件或 `destroy()` 时统一执行。

### 3. PluginContext

| 成员 | 说明 |
| --- | --- |
| `container` | 插件独占容器（绝对定位、占满内容区） |
| `root` | ShadowRoot，可用于挂自定义浮层 |
| `isActive()` | 当前插件已选中，且面板打开、未折叠时返回 `true` |
| `onActivate(fn)` | 内容从隐藏变为显示后调用，返回取消函数；订阅时不立即执行，卸载时自动清理 |
| `addStyle(cssText)` | 注入共享 ShadowRoot，复用 `styleNonce`；返回移除函数，卸载时自动清理 |
| `app` | `{ name, version }` |
| `values` / `getValue(key, fallback)` | 当前配置快照 |
| `setValue(key, value)` | 以 `program` 身份写入配置 |
| `onChange(handler)` | 监听配置变化，返回取消函数（自动登记 dispose） |
| `on(event, handler)` | 监听任意内核事件 |
| `emit(event, payload)` | 自定义事件，其他插件/宿主可订阅 |
| `storage.get/set/remove` | 以插件 id 为命名空间的持久化 |
| `network.entries/clear/replay/capturing/setCapturing` | 网络采集；`replay(id, overrides?)` 按记录重发一次 fetch，`overrides`（`ReplayOverrides`：`method` / `url` / `headers` / `body`）未提供的字段沿用原请求；返回本次重放产生的条目，采集暂停、URL 被忽略或源条目不存在时返回 `undefined` |
| `toast(text, tone)` | 面板内轻提示（success / error / info / warning） |
| `copy(text)` | 复制并自动提示，返回是否成功 |
| `onDispose(fn)` | 注册清理函数 |
| `devtools` | 内核实例，谨慎使用 |

`render` 仍在注册时执行。图表等依赖尺寸的组件可以在 `ctx.onActivate(() => chart.resize())` 中重新测量；如果是异步初始化完成后才订阅，先用 `ctx.isActive()` 检查当前是否已经显示。需要跟踪后续尺寸变化时，仍应使用 `ResizeObserver`。

`addStyle()` 不改写选择器。请给自定义样式加插件作用域，例如 `[data-plugin="orders"] .orders-toolbar { display: flex; }`，避免影响共享 ShadowRoot 内的壳层和其他插件。

#### 3.1 使用内置表单控件

在插件面板里，内置控件直接使用 DevTools 主题，不需要额外引入样式。简单场景可用 `button()`、`input()`、`switchControl()`、`toggle()`、`radio()` 和 `checkbox()`；需要程序化更新时，用 `mount()`。

```ts
import { definePlugin, Input, mount, switchControl } from '@rinova/devtools'

export const filters = definePlugin({
  id: 'filters',
  title: '筛选',
  render(container, ctx) {
    const query = mount(Input, { ariaLabel: '搜索', defaultValue: '' }, container)
    query.on('input', (value) => ctx.storage.set('query', value))
    ctx.onDispose(() => query.dispose())
    container.append(switchControl({
      ariaLabel: '仅显示错误',
      onChange: (value) => ctx.storage.set('errorsOnly', value)
    }))
  }
})
```

Vue SFC 中从 `@rinova/devtools-vue` 导入，在模板里直接使用：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RdtInput } from '@rinova/devtools-vue'

const query = ref('')
</script>

<template>
  <RdtInput ariaLabel="搜索" :value="query" @input="query = $event" />
</template>
```

React 从 `@rinova/devtools-react` 导入对应组件，例如 `<RdtInput ariaLabel="搜索" value={query} onInput={setQuery} />`。两端都提供 `RdtButton`、`RdtInput`、`RdtSwitch`、`RdtToggle`、`RdtRadio`、`RdtCheckbox`。输入框的 `input` 在编辑时触发，`change` 在浏览器提交值时触发。单选框使用同一 `name` 分组，不同组应使用不同 `name`。

带浮层的单选下拉用 `mount(Select, props, container)`，或从适配器导入 `RdtSelect`。Vue 可写成 `<RdtSelect ariaLabel="环境" :options="options" :value="environment" @change="environment = $event" />`；React 用 `ariaLabel`、`options`、`value` 和 `onChange`。`options` 接受 `{ value, label, disabled? }[]`。如果不需要外部维护选中状态，只传 `defaultValue`。浮层留在 DevTools 的 Shadow DOM 内，`Esc` 只关闭下拉，不关闭面板。

单选和多选都支持 `searchable`（按标签或值筛选）、`clearable`（提供清空按钮，触发器聚焦时也可按 `Delete`），以及选项上的 `group`（给同组连续选项添加标题）。单选清空使用 `onClear` / Vue `@clear`，受控模式下将 `value` 更新为 `null`；选中时的 `onChange` 仍只接收字符串。多选用 `mount(MultiSelect, ...)` 或 `RdtMultiSelect`，`value` / `defaultValue` 接收字符串数组，清空时 `onChange` 收到 `[]`，切换选项时保持下拉打开。

单选组和复选组可用 `radioGroup()` / `checkboxGroup()` 创建，或通过 `mount(RadioGroup, ...)` / `mount(CheckboxGroup, ...)` 动态更新。Vue / React 对应 `RdtRadioGroup` / `RdtCheckboxGroup`。设置 `label` 和 `options: [{ value, label, disabled? }]`（每个 `value` 唯一）；`RadioGroup` 的值为字符串或 `null`，`CheckboxGroup` 的值为字符串数组。使用 `defaultValue` 指定初值，或用 `value` 和 `onChange`（Vue `@change`）控制选择。工厂的 `value` 也只作为初值。省略 `name` 时各单选组自动隔离；如需原生表单提交，可显式指定 `name`，不同单选组应使用不同名称。

#### 3.2 使用浮层组件

`Tooltip` 用于悬停或聚焦时显示文字提示；`Popover` 点击打开，`content` 接受文字或原生 DOM 节点；`ContextMenu` 支持点击、右键定位和方向键导航。`ContextMenu` 的 `items` 接受 `{ value, label, icon?, danger?, disabled? }` 与 `{ divider: true }`，选中后回调 `onSelect(value)`。在原生插件中用 `mount()` 并登记 `ctx.onDispose()` 清理。

Vue 和 React 从各自的适配器包导入 `RdtTooltip`、`RdtPopover`、`RdtContextMenu`。`RdtPopover` 支持 Vue 默认插槽或 React children；也可继续通过 `content` 传入文本或 DOM。

```vue
<template>
  <RdtTooltip label="说明" text="只展示匹配当前筛选的请求" />
  <RdtPopover label="详情" content="当前请求由调试环境发出。" />
  <RdtContextMenu label="操作" :items="menuItems" @select="handleAction" />
</template>
```

#### 3.3 使用数据展示组件

原生插件通过 `mount()` 使用 `Table`、`JsonView`、`KeyValue` 和 `Tabs`，并用 `ctx.onDispose()` 清理。Vue / React 从对应适配器包导入 `RdtTable`、`RdtJsonView`、`RdtKeyValue` 和 `RdtTabs`。

| 组件 | 用法 |
| --- | --- |
| `Table` | 传入 `rows` 和 `columns`。排序默认开启（列上 `sortable: false` 关闭），`compare` 自定义比较，`sort` / `onSortChange` 可外部控制。开启 `selectable` 时推荐提供稳定且唯一的 `rowKey`（默认读取 `id`，否则退回行索引）。自定义列可用 `render(value, row)` 返回文字或原生 DOM；核心的 `defineTable<Row>()` 可为回调指定行类型。 |
| `JsonView` | `value` 传入数据对象，`depth` 控制初始展开层级，`collapsed` 使根节点初始折叠。节点展开时才生成子树；复制按钮复制形如 `$.requests[0]` 的路径。更新数据请替换对象引用。数组长度超过 `JSON_VIEW_PAGE_SIZE`（默认 100）时分页展示，刷新时会尽量保留当前页。 |
| `KeyValue` | `items` 接受 `{ key, value, copyable?, render? }`。复制的是原始值的文本表示，而不是自定义节点。`columns` 控制每行分组数。 |
| `Tabs` | `items` 接受 `{ key, label, content?, icon?, badge?, disabled? }`。使用 Vue 的 `#panel-<key>` 或 React 的 `panels={{ [key]: <Panel /> }}` 可渲染框架组件。切换时只隐藏未选中的内容，不重新挂载；使用 `activeKey` / `onChange` 可由消费端控制选中状态。 |

Playground 的「内置组件」板块可以交互试用这些组件。

#### 3.4 使用面板布局组件

`toolbar()` / `statusBar()` 用于组织面板操作和状态信息，`section()` 支持折叠分组，`scrollArea()` 提供独立滚动区。`field(label, control, hint)` 和 `empty(text, icon)` 的原有写法不变；也可传 `{ hint, error }` 或 `{ icon, action }`。

左右或上下分栏用 `mount(Splitter, props, container)`。`size` / `defaultSize` 表示第一栏所占的百分比，`minSize` / `maxSize` 限定调整范围。上下布局使用 `direction: 'vertical'`，可传 `height`（像素）来限制整个分栏高度。拖动和键盘操作会触发 `onResize`，尺寸是否持久化由插件决定：

```ts
const split = mount(Splitter, {
  first: listElement,
  second: detailElement,
  defaultSize: ctx.storage.get('split-size', 45),
  minSize: 25,
  maxSize: 70,
  onResize: (size) => ctx.storage.set('split-size', size)
}, container)
ctx.onDispose(() => split.dispose())
```

Vue / React 可直接导入 `RdtToolbar`、`RdtSection`、`RdtField`、`RdtScrollArea`、`RdtGrid`、`RdtGridItem`、`RdtSplitter`、`RdtStatusBar`、`RdtEmpty`，以及壳层封装 `RdtTitleBar`、`RdtWindowControls`、`RdtSideNav`。默认插槽 / children 分别填充工具栏内容、分组内容、表单控件、滚动区内容、网格与网格子项内容、第一栏、主要状态和空态操作。Vue 还支持工具栏 `#actions`、分栏 `#second`、状态栏 `#detail`；React 分栏可用 `secondPane`。未传插槽时，仍可使用原有 DOM 或文本 props。

#### 3.5 使用对话框、日期和代码查看器

原生插件通过 `mount()` 使用 `Dialog`、`DatePicker`、`CodeEditor`；Vue / React 从对应适配器导入 `RdtDialog`、`RdtDatePicker`、`RdtCodeEditor`。

- `Dialog` 是原生模态对话框，`content` 接受文本或原生 DOM 节点，`onClose(result)` 区分 `'confirm'` 和 `'cancel'`。如需禁止点击遮罩取消，设置 `closeOnBackdrop: false`。`mask` 默认 `true`，与 `modal` 独立；无遮罩时不能靠点击背景关闭。可按住对话框自己的标题栏拖动。面板级对话框随面板关闭而关闭，放大 / 还原时保持打开，拖拽夹在面板内并跟随面板；页面级对话框不用 `showModal()` 锁整页，也不随面板关闭，打开时仍可操作窗口按钮；遮罩挖空只紧紧包住真实、可点的标题栏，面板关闭后去掉挖空。Dialog 有合理最小宽度，短文案时不会收成窄条。对话框内的 `Select`、`DatePicker` 等定位浮层会挂到当前对话框内；`Esc` 先关闭内层浮层，再取消对话框。
- `DatePicker` 使用 `YYYY-MM-DD` 字符串，不附带时间或时区；不传 `range` 时为单日，点选即关闭。`range: true` 时选择两个日期后返回 `[start, end]`。可用 `min` / `max` 限制可选范围，并通过月标题做年 / 月快选。`value` 用于受控模式，`defaultValue` 用于指定初值。`readonly` 时可打开查看，但不能改选。
- `CodeEditor` 默认只读查看，设置 `editable` 后可直接编辑（编辑结果经 `onChange` 回传）；支持行号、按匹配行搜索定位、复制原始文本，以及 `json` / `js` / `css` / `html` 的基础高亮。高亮不是完整语法解析。行数超过 `CODE_EDITOR_HIGHLIGHT_MAX_LINES`（默认 500）或字符数超过 `CODE_EDITOR_HIGHLIGHT_MAX_CHARS`（默认 50 000）时降级为纯文本加行号，根节点增加 `is-plain`；降级后仍可阅读、搜索和复制（只读超大内容的搜索范围是预览）。降级内容只把可视区附近的行放进 DOM，因此浏览器自带的页内查找（Ctrl+F）找不到未渲染的行，请使用组件自带搜索；编辑态的文本框仍持有全文。

`RdtDialog` 支持 Vue 默认插槽与 React children，例如 `<RdtDialog label="筛选" title="筛选条件"><RdtDatePicker ariaLabel="起始日期" /></RdtDialog>`。在 Playground 的「内置组件 → Dialog」可以交互试用对话框与内嵌下拉。

#### 3.6 交互式文档与组件工作台

运行 `pnpm dev` 后打开 `examples/playground` 单页工作台（`http://localhost:5178`），可按「总览」「接入指南」「内置组件」「插件」「API」「实战案例」六个一级入口交互体验全部 36 个官方组件、Native / Vue 3 / React 18+ 代码切换、5 套内置主题 × 深浅模式以及页面左下角实时挂载的 DevTools 面板。

### 4. 用 Vue 写插件

插件容器是普通 DOM，直接挂一个 Vue 子应用即可；**别忘记卸载**。

```ts
import { createApp, h as vh } from 'vue'
import { definePlugin } from '@rinova/devtools'
import OrderPanel from './OrderPanel.vue'

export const orderPlugin = definePlugin({
  id: 'orders',
  title: '订单',
  icon: 'layers',
  render(container, ctx) {
    const app = createApp({
      render: () => vh(OrderPanel, { token: ctx.getValue('token', '') })
    })
    app.mount(container)
    ctx.onDispose(() => app.unmount())
  }
})
```

React 同理：

```tsx
import { createRoot } from 'react-dom/client'

render(container, ctx) {
  const root = createRoot(container)
  root.render(<OrderPanel token={ctx.getValue('token', '')} />)
  ctx.onDispose(() => root.unmount())
}
```

### 5. 样式

- 所有内容在 Shadow DOM 内，宿主样式不会影响你，你的样式也不会泄漏。
- 推荐使用内核 CSS 变量：`var(--rdt-text)`、`var(--rdt-surface)`、`var(--rdt-border)`、`var(--rdt-accent)`、`var(--rdt-mono)`。
- `h / button / tag / empty / segmented` 是**便利工具**，它们依赖 `rdt-*` class；class 名称不承诺稳定，生产插件建议自带样式，只依赖 CSS 变量。
- 不要在插件里 `document.body.appendChild` 浮层——它会在 shadow 之外，主题变量失效；用 `ctx.root` 或容器内绝对定位。`createPopup` 在没有打开的对话框、`.rdt-root` 或 ShadowRoot 时，会回退到带官方样式和 `position: fixed` 的页面浮层宿主（`#rdt-page-overlays`），而不是把未套主题的节点直接挂到 `document.body`。

### 6. 事件契约

| 事件 | 用途 |
| --- | --- |
| `plugin:activate` | `{ id }`，切到本面板时做一次懒刷新（存储面板即用此机制） |
| `config:change` | 配置变化 |
| `network:change` | 采集列表变化（开始/结束/清空） |
| `log:change` | 日志变化 |
| `ui:theme` / `ui:theme-mode` / `ui:themes` / `ui:plugin-order` / `ui:size` | 主题、深浅模式、主题列表、面板顺序、视图大小变化（另有 `ui:maximized`、`ui:autotuck`、`ui:avatar`、`ui:pos`、`ui:launcher-reset`、`ui:reset`） |
| `actions:change` | 快捷操作增删 |

自定义事件是自由命名空间，例如 `orders:refresh`；注意避免与内核事件重名。

### 7. 快捷操作

动作不是面板，而是"一键执行"，出现在 `快捷操作` 面板中。

```ts
actions: [
  {
    id: 'copy-token',
    label: '复制 TOKEN',
    description: '从配置读取 token 字段',
    icon: 'key',
    run: async (ctx) => {
      await ctx.copy(String(ctx.getValue('token', '')))
    }
  },
  {
    id: 'clear-cache',
    label: '清空演示缓存',
    tone: 'danger',
    confirm: '确认清空？', // 第一次点击变为「确认执行？」
    run: (ctx) => {
      localStorage.removeItem('demo-draft')
      ctx.toast('已清空', 'success')
    }
  }
]
```

运行时注册：`devtools.registerAction(action)`，返回注销函数。同 id 覆盖。

### 8. 约定与限制

- `render` 抛错不会影响内核，容器会显示错误信息，控制台有完整堆栈。
- 插件一旦注册即渲染，**不要在 render 里做昂贵的一次性初始化**；需要懒加载时监听 `plugin:activate`。
- 侧栏图标不支持运行时从字符串动态加载全部 lucide（会拖垮体积）；新增图标请在 `icons.ts` 登记。
- 网络面板、日志面板的数据源是全局采集器，插件可以通过 `ctx.network` 读取，但不要直接替换它们。


---

## 框架接入

内核只要求 DOM。下面每种方式最终都调用同一个 `createDevtools()`。

### 1. 原生 / 任意框架

```html
<script type="module">
  import { createDevtools } from '@rinova/devtools'

  const devtools = createDevtools({
    appName: 'My App',
    enabled: true,
    theme: 'auto',
    config: [
      { key: 'apiBase', type: 'text', label: 'API 地址' }
    ]
  })

  devtools.mount()
</script>
```

`avatar` 控制悬浮球与面板品牌标的出厂像素形象（`DevtoolsAvatar`）：`'bot'`（未来，默认）、`'faye'`（Faye）、`'prince'`（王子）、`'princess'`（公主）、`'cat'`（肥猫）。每个形象的招牌动作不同，见设计规范「像素角色」。用户在设置「形象」里选过后以本地记忆 `ui.avatar` 为准，变更派发 `ui:avatar` 事件（`{ avatar }`）；「清除本工具数据」回到 `avatar` 选项值。非法值忽略。

```ts
createDevtools({ avatar: 'cat' })
```

`defaultCorner` 控制出厂默认角，默认 `'bottom-left'`。同一取值同时约束：无拖拽记忆时的首次展开停靠、悬浮球初始位置、停在默认角时的放大锚点和「复位位置」。用户拖拽后的本地记忆优先，直到复位。

完整可运行演示与交互文档见 `examples/playground`（运行 `pnpm dev` 访问 `http://localhost:5178`）。

### 2. Vue 3

```bash
pnpm add @rinova/devtools @rinova/devtools-vue
```

```ts
// main.ts
import { createApp } from 'vue'
import App from './App.vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import { devtoolsOptions } from './devtools-options'

const app = createApp(App)
app.use(createVueDevtools(devtoolsOptions))
app.mount('#app')
```

```ts
// 任意组件
import { useDevtools } from '@rinova/devtools-vue'

const { values, isOpen, open, close, toggle, getValue, setValue } = useDevtools()

console.log(values.value.gateway) // 响应式
toggle()                          // 打开 / 关闭
open('network')                   // 直接打开网络面板
```

`useDevtools()` 返回：

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `devtools` | `DevtoolsInstance` | 内核实例 |
| `values` | `ShallowRef<ValueMap>` | 配置值响应式快照，变化时整体替换 |
| `isOpen` | `ShallowRef<boolean>` | 面板开关 |
| `open` / `close` / `toggle` | `(pluginId?: string) => void` | 面板控制 |
| `getValue` / `setValue` | — | 透传内核 |

组件方式（不装插件）：

```vue
<RinovaDevtools :options="{ appName: 'Demo' }" />
```

组件挂载时创建实例、卸载时 `destroy()`；但它 `provide` 的是自身子树，**父组件无法 `useDevtools()`**。需要组合式函数时用插件方式。

面板内使用官方组件时，从 `@rinova/devtools-vue` 引入 `Rdt*` 组件：支持布尔属性简写、`v-model`，以及 `class` / `style` 透传到真实根节点。插槽与 API 见本文上文。

### 3. React 18+

```bash
pnpm add @rinova/devtools @rinova/devtools-react react react-dom
```

```tsx
// main.tsx
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'
import { devtoolsOptions } from './devtools-options'

const { devtools, Provider } = createReactDevtools(devtoolsOptions)

root.render(
  <Provider>
    <App />
  </Provider>
)

function App() {
  const { values, isOpen, open, close, toggle } = useDevtools()
  return <span>{String(values.gateway)}</span>
}
```

`useDevtools()` 返回：`values`（普通对象快照）、`isOpen`（boolean）、`open / close / toggle`、`getValue / setValue`。内部用 `useSyncExternalStore` 订阅 `config:change` / `open` / `close`，并发渲染下不会丢更新。

即插即用组件（包裹子树，父子组件都能用 hook）：

```tsx
<RinovaDevtools appName="My App" enabled={import.meta.env.DEV}>
  <App />
</RinovaDevtools>
```

`options` 只在首次渲染读取，之后改配置请用 `devtools.setValue()` 或设置面板。完整交互文档与接入代码演示见 `examples/playground`。

面板内使用官方组件时，从 `@rinova/devtools-react` 引入 `Rdt*` 组件。`className` / `style` 会写到真实根节点；`Toolbar` / `StatusBar` 等可直接传入 React 节点。用法见本文上文。

### 4. Svelte

```ts
import { onMount } from 'svelte'
import { writable } from 'svelte/store'
import { createDevtools } from '@rinova/devtools'

const values = writable({})

onMount(() => {
  const devtools = createDevtools({ appName: 'Svelte App', config })
  const off = devtools.on('config:change', ({ values: v }) => values.set(v))
  devtools.mount()
  return () => {
    off()
    devtools.destroy()
  }
})
```

### 5. 生产环境隔离

推荐按需动态导入，让 devtools 完全不进入生产 chunk：

```ts
if (import.meta.env.DEV) {
  const { createDevtools } = await import('@rinova/devtools')
  const { default: options } = await import('./devtools-options')
  createDevtools(options).mount()
}
```

或者保留依赖但关闭：

```ts
createDevtools({ enabled: import.meta.env.DEV })
```

`enabled: false` 时不插入 DOM、不补丁全局函数；只是模块仍会被打包。对体积敏感的项目用动态导入。

### 6. SSR / Nuxt / Next

- `createDevtools()` 本身可在 Node 中执行（只创建对象，不碰 DOM）。
- `mount()` 在 `typeof document === 'undefined'` 时直接返回。
- Vue 插件在 `document.readyState === 'loading'` 时延迟到 `DOMContentLoaded`。
- Nuxt 只在客户端 plugin 中调用：`plugins/devtools.client.ts`。

### 7. 调试与自动化

- `exposeGlobal: true` 会挂到 `window.__RINOVA_DEVTOOLS__`，可在控制台执行：
  `__RINOVA_DEVTOOLS__.open('network')`、`.setValue('gateway', '...')`。
- 自定义全局名：`exposeGlobal: 'MY_TOOLS'`。
- Shadow DOM 是 `open` 模式，Playwright / CDP 可穿透：

```ts
const host = page.locator('rinova-devtools')
await host.locator('.rdt-launcher').click()
await host.locator('[data-plugin="network"]').click()
```

### 8. 多实例？

不要。网络与日志通过全局补丁实现，多实例会重复包装、`destroy()` 只还原一层。需要多个入口时共享同一个实例：

```ts
export const devtools = createDevtools(options)
```

### 9. 严格 CSP（style-src nonce）

面板样式放在 Shadow DOM 的 `<style>` 里；站点若只允许 `style-src 'nonce-xxx'`，需要把同一个 nonce 传给工具：

```ts
createDevtools({
  styleNonce: window.__CSP_NONCE__          // 字符串
  // 或每次挂载求值： styleNonce: () => document.querySelector('meta[name=csp-nonce]')?.content
})
```

要求：

- `<meta>` / 响应头里的 `style-src` 必须带 `'nonce-<值>'`；脚本本身走 `script-src 'self'` 或对应 nonce。
- 所有尺寸、定位都通过 CSSOM（`element.style.setProperty`）设置，不走 `style="..."` 属性，因此不触发 `style-src-attr`。
- 验证方式：`pnpm test:csp` 会用真实 Chrome 加载两份页面（有 nonce / 无 nonce），断言前者 0 条违规且面板样式生效，后者确实被拦截。本机实测结果：面板 `border-radius: 14px`、悬浮球 `15px`，0 违规。

### 10. 分发方式

| 方式 | 适用 | 做法 |
| --- | --- | --- |
| 私有 npm registry | 团队日常（推荐） | `pnpm release` 通过后 `pnpm -r --filter './packages/*' publish --access restricted` |
| tarball / `file:` | 离线、内网无 registry | 每个包 `pnpm pack` 生成 `.tgz`，使用方 `pnpm add ./rinova-devtools-1.0.1.tgz` |
| workspace 源码 | 本仓库内示例 | `workspace:^`，Vite alias 指向 `src` |

仓库根目录的 `prepare` 会在 `pnpm install` 后构建三个包，`file:` 指向包目录时也能拿到 `dist`；发布前 `prepack` 会重新构建。`pnpm test:pack` 会校验三包版本一致、tarball 只含 `dist + README + LICENSE`、`workspace:^` 已改写为真实版本范围、解包后 ESM 可导入。

### 11. 接入检查清单

- [ ] `storagePrefix` 改成项目专属，避免同域串配置
- [ ] `enabled` 绑定环境，生产关闭
- [ ] 配置的 `key` 与业务读取处一一对应，避免拼写漂移
- [ ] token 一类敏感字段加 `persist: false`（或 `copyable` 只读），避免落 localStorage
- [ ] 严格 CSP 站点传 `styleNonce`
- [ ] 真机 / 窄屏确认面板不遮挡关键操作（窄屏为全屏抽屉）
- [ ] 自定义插件在 `onDispose` 里清理定时器与子应用


---

## 内置面板

内置面板是六个第一方插件，与业务插件同构；可通过 `builtinPlugins` 只保留需要的那几个；传入数组时按书写顺序排列内置插件，未列入的内置插件不出现，业务插件仍接在内置插件后面。界面已改用官方 L2 组件搭建：`Field`、`Input`、`Textarea`、`Switch`、`Select`、`Segmented`、`Tag`、`Toolbar`、`ScrollArea`、`Section`、`Empty`。配置里 `select + allowCustom` 仍是自定义组合输入（输入框 + 预设菜单），因为官方 `Select` 不支持自由输入；其余选择类字段使用官方 `Select`。测试依赖的选择器（如 `.rdt-setting[data-setting]`、`.rdt-combo`、`.rdt-group__title`、`.rdt-action__run .rdt-btn`）保持不变。

```ts
createDevtools({ builtinPlugins: ['config', 'network'] }) // 数组 = 白名单，书写顺序即侧栏顺序
createDevtools({ builtinPlugins: ['network', 'config'] }) // 先「网络」再「配置」
createDevtools({ builtinPlugins: false })                 // 全部关闭
createDevtools({ pluginOrder: ['orders', 'network', 'console'] }) // 内置 + 业务统一混排
```

`pluginOrder?: string[]` 是全部插件的扁平 id 序列，书写顺序即侧栏顺序，内置与业务插件可混排。它只决定顺序、不决定出现与否：`builtinPlugins` 仍是内置白名单，序列里写了但未注册的 id 不占位、不报错；未列入的已注册插件按 `order`（缺省 100）+ `title` 字典序追加在后；`'settings'` 写入不生效、始终固定吸底。不传 `pluginOrder` 时保持现状：`builtinPlugins` 数组的书写顺序仍优先于 `order`，其余按 `order` + `title` 排。动态注册的插件：排序记忆里有其位置按记忆落位，否则追加在全部记忆项之后、与其它未记忆项一起按代码配置排（「设置」之上）；「恢复默认顺序」后按代码顺序归位。

用户也可以在侧栏直接排序：指针按住侧栏图标并移动（约 6px）进入拖拽，其余项平移让位并显示落点指示线，松手按最近间隙插入，Escape 或指针移出侧栏后松开则取消；键盘上聚焦侧栏项后按 `Ctrl`/`⌘` + `↑`/`↓`（小档顶部图标条为 `←`/`→`）移动一位。排序结果持久化为 `ui.pluginOrder`，**优先于代码配置**（代码里再改 `pluginOrder` / `order` 不覆盖用户排过的顺序）。「设置」、主题按钮、版本号不参与排序也不是落点；悬浮球悬停快捷胶囊里的面板顺序与侧栏一致。设置新增「面板顺序」行的「恢复默认顺序」可清掉记忆回到代码配置（无记忆时禁用）；「清除本工具数据」一并清除。

### 1. 配置（config）

- 按 `groups` 顺序渲染字段；未声明的分组追加在末尾。
- 所有修改**即时生效**并写入 localStorage，没有"保存"按钮。
- `persist: false` 的字段不落盘，标签旁显示「仅本页」，刷新后回到默认值。
- 底部提供「恢复默认」。滚动区只在标题栏和状态栏之间，「恢复默认」在滚动内容里，不会被底栏挡住。
- `select + allowCustom` 渲染为输入框 + 预设菜单，支持任意自定义地址。
- `text + copyable` 渲染为只读输入 + 复制按钮，适合 token、灰度号。

### 2. 网络（network）

**采集**

- 在 `mount()` 时补丁 `window.fetch`、`XMLHttpRequest` 与 `WebSocket`，并用 `PerformanceObserver` 观察 `img` 资源加载，面板未打开也持续记录。
- 记录：方法、URL、状态码、状态文案、耗时、请求头、请求体、响应头、响应体、大小。
- `NetworkEntry.kind` 为 `'fetch' | 'xhr' | 'img' | 'socket'`。IMG 只记录加载指标：方法记 `GET`，大小取 `transferSize` / `encodedBodySize`，状态码依赖浏览器 `responseStatus`，拿不到时记 0 并按成功处理。Socket 只记录握手：方法列显示 `WS`，`open` 记 101，`error` 或握手前 `close` 记异常，不统计收发消息帧。
- 响应体仅采集文本类型（json / text / xml / javascript / html / form），单条上限 200KB；二进制只记录大小。
- 流式响应（SSE）读取 clone 时最多等待 4 秒，拿不到内容会留空，不影响业务请求。
- XHR 无法读取请求头（浏览器不暴露），请求体为序列化后的字符串。

**列表**

- 搜索：URL / 方法 / 状态码。
- 过滤：全部 / Fetch/XHR / 异常 / IMG / Socket；异常 = 请求失败、非 2xx/3xx 或网络错误（含 Socket 握手失败）。
- 列表是官方 `Table`（`virtual`，行高随视图大小 26 / 32 / 36px，缓冲 6 行；1000 条记录时 DOM 里约 24 行）。默认列：路径（只显 `pathname + query`，同源与跨域同一口径、不带 host；单行省略，悬停 Tooltip 出完整 URL）、方法、状态、耗时（内嵌 `renderDurationBar` 归一化耗时条）、大小；列设置支持表头右上角可见齿轮图标按钮、右键表头或 `Shift+F10` 三重入口，可显示类型、开始时间。所有列默认可排序。排序与列宽存在插件存储里，刷新后恢复，「清除本工具数据」一并清除。`4xx` 告警行左侧带琥珀竖条，`5xx` / 失败行左侧带 3px 错误色竖条与淡红微底。
- 未选中时列表占满。选中一行后：插件内容区宽 ≥ 584px 时用官方 `Splitter` 左右分栏，列表默认占 67%，拖动范围按当前宽度与两侧像素下限计算（网络列表下限 314px、存储 376px、详情 176px，绝对范围 50%–75%），双击分割条回到 67% 并清掉已存比例；更窄时详情替换列表。分栏比例按插件存在界面偏好 `splitNetwork` / `splitStorage`，「清除本工具数据」一并清除。
- 点击行或在行上按 Enter / Space 打开详情；分栏时点另一行直接切换。当前请求被过滤隐藏时详情保持打开；被「清空记录」或环形缓冲淘汰时详情关闭。「重放」后选中新请求。
- 「清空记录」为两段式确认（`Button.confirm`，2600ms）。
- **增量通知**：同一 tick 内的多次采集合并成一次渲染，批量请求不会触发 N 次全量重绘；面板不可见时只记脏标记，打开时渲染一次。
- 顶部开关可暂停采集，暂停期间请求不被记录（但也不会被阻塞）。

**详情**

- 采用三段式卡片结构（详见 [网络详情](./design/pages/网络详情.md)）：
  - **顶部操作栏**：Method + 截断 `pathname + query`（悬停 Tooltip 显示完整 URL），右侧为 `cURL`（仅 `fetch` / `xhr`）与「关闭详情」图标按钮（`×`）。无左上角返回与顶部重复「重放」按钮。
  - **分段式标签栏**：`SegmentedTabs` 单行 5 页签——「概览」「头信息（含总数角标）」「载荷」「响应」「重放」（仅 `fetch` / `xhr` 显示重放）。
  - **概览**：键值卡片按当前语言展示「请求地址」「状态」「耗时」「传输大小」「请求时间（`YYYY-MM-DD HH:mm:ss`）」，悬停行右侧可复制；存在错误时附加错误卡片；`kind: 'img'` 附加图片预览卡片（标注自然宽高 `宽 × 高 px`，点击在新标签打开原图，加载失败显示文字说明）。
  - **头信息**：按「响应头 (N)」「请求头 (N)」可折叠分组卡片展示，分组头右侧提供权限微标签（`仅跨域公开` / `仅页面可见`）与整组复制按钮。
  - **载荷 / 响应**：URL 查询参数（保留重复键）与请求体 / 响应体均由内置只读 `CodeEditor` 渲染（JSON 自动 2 空格格式化），复用其「复制代码」与查找能力。
  - **重放**：内置表单（方法 `Select` + URL `Input` + 等高内联「发送请求」主按钮 + 与 URL 双向同步的参数编辑器 + 请求头 + 请求体，GET / HEAD 禁用请求体）。发送通过 `replay(id, overrides)` 执行，自动选中新生成的请求条目并切换回「概览」页签。
- Escape 在插件内任一位置（工具栏、页签、列表、详情）都生效，内层控件（确认态按钮、浮层、对话框）先处理，未被消费的 Escape 关闭详情并把焦点还给原行（原行不存在时聚焦列表区域）。
- 请求和响应头只显示页面脚本可采集的部分。浏览器自动追加且未公开的请求头、响应的 `Set-Cookie` 和未通过 CORS 公开的跨域响应头不在此列；需要查看实际发送的头时请使用浏览器原生网络面板。复制的 cURL 可能包含业务设置的 `Authorization`，分享前请先脱敏。

**已知限制**

- 只记录 `mount()` 之后的请求。
- 不记录 `EventSource`、`sendBeacon`；WebSocket 只记录握手，不记录消息帧；IMG 只记录 `mount()` 之后的资源加载。
- 重放走 `fetch`，原请求若依赖 XHR 特有行为（上传进度等）不等价。
- 不提供请求改写 / Mock / 断点。

### 3. 存储（storage）

- 三个页签：Local / Session / Cookie，实时统计数量。
- 列表是官方 `Table`：Key（120px）、Value（填充）、大小、操作（不可拖、不可隐藏）。操作列有「复制值」与「删除」两枚图标按钮，行悬停或聚焦时出现，删除确认态下保持可见。
- 搜索 key；点击一行或 Enter / Space 打开详情。分栏 / 替换规则同网络（界面偏好 `splitStorage`）；详情顶栏「返回」在最左，标题为存储类型 + Key，标题右侧有「复制值」图标按钮。切页签关闭详情。排序与列宽同样持久化，规则同网络。
- 详情 Value 可解析为 JSON 时以格式化文本（pretty-print）展示于文本框，编辑与「保存」均基于文本值，不提供树形视图。
- Local / Session：修改值、新增 key、删除 key；写入失败（配额）会提示。删除后焦点落在原位置的下一行（没有则上一行）。
- Cookie：只读展示与删除（`path=/` 与当前路径各尝试一次）。**HttpOnly Cookie 不可见**，属浏览器限制。
- 行内删除与详情删除均为两段式确认（2600ms）：详情按钮文案为「删除」（Cookie 详情同为「删除」），确认文案为「确认删除」。
- 工具栏右端「清空」（新增、刷新之后）：只清当前页签，不动本工具命名空间数据；两段式确认；当前页签没有条目时禁用。完成后 Toast 给出条数，列表显示空状态，焦点移到「新增」（Cookie 页签移到搜索框）。
- 切回本面板时会重新读取一次，能拿到业务刚写入的数据；不会监听同页后续写入（避免频繁重排）。

### 4. 日志（console）

- 补丁 `console.log / info / warn / error / debug`，保留原始输出。
- 同时捕获 `window.onerror` 与 `unhandledrejection`，计为 error。
- 过滤：全部 / 信息（log + info）/ 警告 / 错误；支持全文搜索。
- 同一级别 + 相同内容在 1.2 秒内重复出现会合并为计数，避免循环日志刷屏。
- 时间列完整显示 `时:分:秒.毫秒`；双击一行复制该条日志；右上角可复制当前筛选结果、清空（「清空日志」为两段式确认，2600ms）。
- 对象按 JSON 预览（处理循环引用、函数、BigInt），单条最长 600 字符。序列化失败不再退化为 `[object Object]`：抛错 getter / `toJSON`、异常或已吊销的 Proxy 等改走逐属性安全读取的兜底预览并标注类型，`Error`、`Map`、`Set` 保留可读信息；单参数失败不影响同行其它参数，宿主 `console` 调用不被打断。`window` `error` / `unhandledrejection` 的采集通知延后一个任务合并派发，订阅者不在事件派发中同步写布局——面板自身不再制造 ResizeObserver loop 报错（宿主页面的真实 RO 错误照常记录）。

### 5. 快捷操作（actions）

- 展示 `actions` 选项与 `registerAction()` 注册的动作。
- 整张卡片是唯一的行级可执行控件：点击卡片任意区域、聚焦卡片按 `Enter` / `Space` 都走同一条确认与执行链路；右侧「执行」仅作视觉强调与确认状态呈现，不是独立按钮，也不额外占 Tab 停靠点。卡片本身只占一个 Tab 停靠点（roving tabindex），方向键按注册顺序线性移动（大档双列展示时同样线性，不做二维导航）。
- `tone: 'danger'` 使用红色图标；`confirm` 启用两段式确认（第一次激活后「执行」视觉变为确认态并播倒计时收缩条，2.6 秒后复原）。
- 动作异常会被捕获并 toast，不会中断面板。

### 6. 设置（settings）

| 项 | 行为 |
| --- | --- |
| 搜索与分组 | 顶部实时搜索框按中英文标签、描述过滤设置项，自动隐藏空分组卡片，无匹配显示紧凑 `Empty`。设置行收拢在「外观与主题（4）」「悬浮球与像素角色（2）」「布局与数据维护（3）」三张圆角卡片内 |
| 语言 | 位于「外观与主题」首行，标签随当前语言显示（`语言` / `Language`）；切换原地刷新界面文字，重绘后自动还原控件焦点 |
| 视图大小 | 小 / 中 / 大（`size`：`'sm' | 'md' | 'lg'`，分别为 12px / 14px / 16px 基准字号）。出厂默认「大」（`'lg'`）；用户在本地选过的档位保持不变，持久化 |
| 主题 | 色板组（`role="radiogroup"`）：内置 5 种主题（默认 / 翠绿 / 紫罗兰 / 琥珀 / 岩灰）+ 已注册自定义主题，每枚双色圆点 + 名称；持久化为 `ui.theme` |
| 深浅模式 | 深色 / 浅色 / 跟随系统，对当前主题生效；跟随系统随 `prefers-color-scheme` 实时切换；持久化为 `ui.themeMode` |
| 形象 | 单选组（`role="radiogroup"`）：未来 / Faye / 王子 / 公主 / 肥猫，每项带实时微缩像素预览（仅选中项播放动画）；悬浮球与面板品牌标同步切换；持久化为 `ui.avatar` |
| 面板顺序 | 「恢复默认顺序」清除侧栏拖拽 / 键盘排序记忆（`ui.pluginOrder`），回到代码配置顺序；无排序记忆时禁用 |
| 面板与悬浮球位置 | 「复位位置」清除拖拽记忆与放大态，回到 `defaultCorner`（默认左下角），并与悬浮球错开 |
| 悬浮球贴边隐匿 | 可见标签与无障碍名称一致，独立于「复位位置」，使用官方 Field + Switch |
| 本地数据 | 清除本命名空间下的配置、界面偏好（含主题、深浅模式、形象、面板顺序）、插件存储；使用 `Button.confirm` 防跳变两段式确认 |
| 关于 | 底部信息条展示 `Rinova DevTools v{版本}` 与「存储命名空间：{前缀}」 |
| 滚动 | 只在标题栏和状态栏之间滚动，首屏与底部操作不被底栏挡住 |

### 7. 交互约定

- 悬浮球：单击开关面板；拖拽移动，松手后靠近边缘会吸附；位置持久化。
- 侧栏图标可拖拽排序（按住移动进入拖拽，Escape 或移出侧栏取消）；聚焦后 `Ctrl`/`⌘` + `↑`/`↓`（小档 `←`/`→`）移动一位。结果持久化并优先于代码配置；「设置」固定吸底不参与。
- 面板通过悬浮球或实例 API 开关，不监听全局快捷键。
- 面板内所有控件可键盘操作；但未实现完整焦点陷阱（面板不是 modal，不锁定页面滚动）。
- 窄屏（< 720px）：面板全屏，隐藏 resize 手柄。
- 面板打开时悬浮球淡出，避免遮挡关闭按钮。
- 严格 CSP：`styleNonce` 同时写到 Shadow DOM 的 `<style>` 上；见 05 第 9 节。

#### 命令面板

- 焦点在面板内时按 `Ctrl`/`⌘+K`（或点状态栏右端「搜索」入口）唤起；再按一次或 `Esc` 关闭，焦点回到唤起前的元素。焦点在宿主页面时不唤起、不拦截宿主行为；输入框组字（IME）中不响应；长按 repeat 不反复开关。
- 索引范围：全部已注册面板、快捷操作（随快捷操作面板启用）、配置字段（随配置面板启用）、设置行（只定位，不修改值、不直接执行危险操作）；网络 / 日志 / 存储等用户数据不进索引。未注册、已注销或未启用的条目不出现；运行中注册 / 注销即时刷新。
- 匹配：大小写不敏感、空格分词无序、全半角归一；内置条目固定可用 zh-CN 与 en-US 两种内置名称搜到（不受当前语言影响），消费端条目按当前实际显示文字匹配。命中片段高亮；不做拼音与纠错。
- 执行：选中面板结果切换面板（焦点落在侧栏对应项）；选中配置字段 / 设置行切到对应面板、滚动定位并聚焦行内首个可用控件（禁用则聚焦行容器）并播一次行级定位高亮（常亮 900ms 后淡出；系统开减少动态效果时静态 2s），**绝不改值**；选中动作即执行，`confirm` 动作在结果行内两段式确认（2600ms，与快捷操作面板同一确认与执行链路）。
- 空输入时列出全部面板；有使用记录时列「最近使用」（≤5 条，按最近一次使用倒序，去重，持久化键 `<prefix>:command-recent`）。
- 浮层内 `↑`/`↓` 跨组循环移动选中（`aria-activedescendant`，DOM 焦点始终留在搜索框），悬停即选中、点击等同回车，`Tab` 不离开浮层；被浮层消费的按键不再传播到宿主页面。打开期间切换语言：关键词保留，结果与浮层文字按新语言原地刷新。
- 边界：本轮不开放消费端自定义命令、不提供改键能力、不新增动作 hidden / disabled API；已注册动作按快捷操作面板同一可执行状态处理。

#### 列表键盘导航

- 网络、存储、日志、快捷操作四个内置列表共用一套键位：列表本身在 Tab 顺序中只占一站（roving tabindex），`↑`/`↓` 逐行移动（首尾停住不循环）、`Home`/`End` 到首尾、`PageUp`/`PageDown` 按一屏移动；`Enter` 打开详情（网络 / 存储）或执行（快捷操作），日志行 `Enter` 不产生额外操作。
- 行内按钮（存储行的复制 / 删除等）保留自然 Tab 可达，不接管方向键导航；焦点位于输入控件、带 `Ctrl`/`⌘`/`Alt` 修饰、输入法组字中时面板不拦截按键。
- 详情分栏打开时键盘移动使详情跟随当前行；`Esc` 关闭详情回到原行。窄屏替换形态下 `Enter` 打开详情后焦点进入返回 / 关闭控件。

### 8. 视觉规范

- 深浅模式出厂为「跟随系统」；5 种内置主题均含深 / 浅两套色板，深色 / 浅色完整可用。
- 强调色 `--rdt-accent: #2f6feb`，与 rinova 产品线一致。
- 字体：系统 UI 字体；数据区（URL、headers、代码、日志）使用等宽字体。
- 动效：面板滑入 260ms，悬浮球 160ms，toast 180ms；`prefers-reduced-motion` 下全部降级。
- 信息密度优先：列表行 30px，日志行 22–30px，标题 13px，正文 11.5px。

### 9. 截图

深色 · 网络详情：

![深色网络面板](./assets/panel-dark.png)

浅色 · 设置：

![浅色设置面板](./assets/panel-light.png)

窄屏 · 全屏抽屉：

![移动端面板](./assets/panel-mobile.png)
