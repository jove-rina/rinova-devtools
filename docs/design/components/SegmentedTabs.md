# SegmentedTabs

分组：数据展示  
内核：`SegmentedTabs`  
适配器：`RdtSegmentedTabs`

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../../设计规范.md)。

## 1. 用途

胶囊轨分段式页签条，严格单行不换行（超出容器宽度时横向滚动），适合卡片/详情顶部的高频页签切换（如网络详情的「概览 / 头信息 / 载荷 / 响应 / 重放」）。与内容区线型导航 [Tabs](./Tabs.md)、表单单选控件 [Segmented](./Segmented.md) 各自承担不同语义。

## 2. 构成

- 外槽轨道（`.rdt-segmented-tabs__list`，`role="tablist"`）：凹陷微灰底，单行水平排布。
- 页签项（`.rdt-segmented-tabs__tab`，`role="tab"`）：支持可选图标 `icon`、文本 `label`、角标计数 `badge` 与 `disabled`。
- 可选关联面板区（`.rdt-segmented-tabs__content`）：当 `items` 中任意一项传入 `content` 时渲染对应的 `role="tabpanel"`，未传 `content` 时仅渲染页签条本身。

## 3. 交互

- 支持受控（`activeKey` + `onChange`）与非受控（`defaultActiveKey`）两种模式。
- 严格遵循 WAI-ARIA `tablist` 键盘模型：单组占一个 Tab 停靠点，焦点在激活页签上时用 `←` / `→` 循环切换可用项，`Home` / `End` 跳转首尾，自动跳过禁用项；若关联面板存在，则同步设置 `aria-controls` 与 `aria-labelledby`。
- `size` 支持 `'sm'` 与 `'md'`（默认 `'md'`）。

## 4. 状态

默认、悬停、激活（`.is-active`）、焦点、禁用（`disabled`），以及可选的 `sm` 紧凑尺寸。

## 5. 设计

- 外槽采用 `--rdt-inset` 背景与 `1px solid --rdt-border` 描边，内边距 `3px`，圆角 `--rdt-radius-md`。
- 激活页签表现为 `--rdt-surface` 纯白/亮面胶囊 + `--rdt-border` 细描边与 `--rdt-shadow-xs` 微浮起，文字为 `--rdt-text` 加粗。
- 角标（`.rdt-segmented-tabs__badge`）使用等宽字号 `--rdt-text-2xs`，激活态保持高对比辨识。
- 焦点使用双环 `--rdt-focus-ring`。在 `prefers-reduced-motion: reduce` 下关闭过渡动画。

## 6. 使用要点

- 页签较多或容器较窄时保持单行横向滚动，不折成两行；避免在每个页签文案里放入过长句子。
- 若只需受控切换外部视图（不把面板内容放进 `items[].content`），直接省略 `content` 即可，组件不会渲染空的 `tabpanel` 容器。
