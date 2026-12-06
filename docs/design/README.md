# 设计稿、可运行 Demo 与跨组件视觉规则

设计系统（设计原则、基础 Token 与主题架构）以 [设计规范](../设计规范.md) 为准。组件说明见 [components](./components/README.md)，壳层见 [frameworks](./frameworks/README.md)，页面见 [pages](./pages/README.md)。

本目录按领域组织全部现行定稿的规则文档、矢量设计稿（SVG / PNG）与可运行交互 Demo（HTML）。

## 拆分后的规则文档

- [主题](./主题.md)：五套内置主题的强调色族与自定义主题约定。
- [组件级 Token](./组件级Token.md)：Tier 3 组件级 Token（悬浮球、像素角色、表格握点、Switch/Toggle 几何等）。
- [品牌](./品牌.md)：品牌主标语、四象限切割准星矢量 Logo、7 尺寸 Favicon PNG 与 4 种官方 Logo Motion。
- [动效](./动效.md)：各交互场景的时长、位移与减弱动态效果降级。
- [文案膨胀](./文案膨胀.md)：语言变长时的换行、省略和完整文案。
- [Playground](./Playground.md)：消费端文档工作台（瑞士建筑网格 50/50 分栏）与 Logo 机械锁芯四门切割入场 Motion。

## 总览图

- [overview-design-system.svg](./overview-design-system.svg)：设计系统与 Token 总览。
- [overview-panel-pages.svg](./overview-panel-pages.svg)：面板壳层与 6 页全景预览。

## 按目录归档的设计稿与可运行 Demo

### 1. 品牌（`./logo/`）
- 设计稿：[logo-03-quad-aperture.svg](./logo/logo-03-quad-aperture.svg) · `logo/favicons/`（16 / 32 / 48 / 64 / 180 / 192 / 512px PNG）
- Demo：[logo-motion.html](./logo/logo-motion.html)（4 态独立 Logo Motion 动效库）

### 2. Playground（`./playground/`）
- 设计稿：[Playground-Motion-Timeline.svg](./playground/Playground-Motion-Timeline.svg)（入场 Motion 分镜与精确时序图）
- Demo：[playground-swiss.html](./playground/playground-swiss.html)（瑞士建筑网格工作台）· [playground-intro-motion.html](./playground/playground-intro-motion.html)（Logo 机械锁芯驱动四门切割入场 Motion）

### 3. 框架（`./frameworks/`）
- 设计稿：[ShellAndDocking.svg](./frameworks/ShellAndDocking.svg) · [LauncherAndMascot.svg](./frameworks/LauncherAndMascot.svg) · [CommandPalette.svg](./frameworks/CommandPalette.svg) · [ListNavigation.svg](./frameworks/ListNavigation.svg) · [command-palette.svg](./frameworks/command-palette.svg) · [list-focus.svg](./frameworks/list-focus.svg) · [resize-edge-feedback.svg](./frameworks/resize-edge-feedback.svg)
- Demo：[bot-mascot.html](./frameworks/bot-mascot.html)（默认像素角色 `bot` 6 态情绪 × 5 主题 LED）

### 4. 页面（`./pages/`）
- 设计稿：[Settings-GroupedCards.svg](./pages/Settings-GroupedCards.svg) · [locale-setting.svg](./pages/locale-setting.svg)
- Demo：[settings-grouped-cards.html](./pages/settings-grouped-cards.html)（设置分组卡片）· [network-detail.html](./pages/network-detail.html)（网络详情）

### 5. 内置组件（`./components/`，全量 34 份 SVG + 组件 Demo）
- **Demo**：[table-swiss-grid.html](./components/table-swiss-grid.html)（`RdtTable` 瑞士高密度工程网格）
- **表单控件（15）**：[Button](./components/Button.svg) · [Input](./components/Input.svg) · [Textarea](./components/Textarea.svg) · [Tag](./components/Tag.svg) · [Segmented](./components/Segmented.svg) · [Switch](./components/Switch.svg) · [Toggle](./components/Toggle.svg) · [Checkbox](./components/Checkbox.svg) · [Radio](./components/Radio.svg) · [CheckboxGroup](./components/CheckboxGroup.svg) · [RadioGroup](./components/RadioGroup.svg) · [Select](./components/Select.svg) · [MultiSelect](./components/MultiSelect.svg) · [DatePicker](./components/DatePicker.svg) · [Field](./components/Field.svg)
- **数据展示（6）**：[Table-SwissGrid](./components/Table-SwissGrid.svg) · [JsonView](./components/JsonView.svg) · [KeyValue](./components/KeyValue.svg) · [CodeEditor](./components/CodeEditor.svg) · [Tabs](./components/Tabs.svg) · [Empty](./components/Empty.svg)
- **布局（9）**：[Toolbar](./components/Toolbar.svg) · [StatusBar](./components/StatusBar.svg) · [TitleBar](./components/TitleBar.svg) · [WindowControls](./components/WindowControls.svg) · [SideNav](./components/SideNav.svg) · [Section](./components/Section.svg) · [ScrollArea](./components/ScrollArea.svg) · [Splitter](./components/Splitter.svg) · [Grid](./components/Grid.svg)
- **浮层（4）**：[Tooltip](./components/Tooltip.svg) · [Popover](./components/Popover.svg) · [ContextMenu](./components/ContextMenu.svg) · [Dialog](./components/Dialog.svg)
