# 内置组件：交互与设计

本文档夹是官方内置组件的交互与设计说明，由设计师维护。每个组件一份文件，写清用途、构成、操作方式、状态和视觉约定，作为实现和走查的对照，而不是 API 全集。

- 属性、事件和框架接入以 [API 与使用说明](../../API与使用说明.md) 为准。
- 字号、色值、间距、组件几何和动效参数以 [设计规范](../../设计规范.md) 为准，本文只引用 Token，不另定一套尺寸。
- 跨组件的面板流程、悬浮球和「好用」原则见 [PRD](../../PRD.md) 的「体验与交互规范」一章。壳层见 [框架](../frameworks/README.md)。

Native / Vue / React 必须是同一张脸：除文档写明的差异外，不因框架改变流程、状态或可点范围。Vue / React 组件名为 `Rdt*`，内核从 `@rinova/devtools` 导出同名组件或工厂函数。

## 组件索引

### 表单控件

- [Button](./Button.md)
- [Input](./Input.md)
- [Textarea](./Textarea.md)
- [Tag](./Tag.md)
- [Segmented](./Segmented.md)
- [Switch](./Switch.md)
- [Toggle](./Toggle.md)
- [Checkbox](./Checkbox.md)
- [Radio](./Radio.md)
- [CheckboxGroup](./CheckboxGroup.md)
- [RadioGroup](./RadioGroup.md)
- [Select](./Select.md)
- [MultiSelect](./MultiSelect.md)
- [DatePicker](./DatePicker.md)
- [Field](./Field.md)

### 数据展示

- [Table](./Table.md)
- [JsonView](./JsonView.md)
- [KeyValue](./KeyValue.md)
- [CodeEditor](./CodeEditor.md)
- [Tabs](./Tabs.md)
- [SegmentedTabs](./SegmentedTabs.md)
- [Empty](./Empty.md)
- [Mascot](./Mascot.md)

### 布局

- [Toolbar](./Toolbar.md)
- [StatusBar](./StatusBar.md)
- [TitleBar](./TitleBar.md)
- [WindowControls](./WindowControls.md)
- [SideNav](./SideNav.md)
- [Section](./Section.md)
- [ScrollArea](./ScrollArea.md)
- [Splitter](./Splitter.md)
- [Grid](./Grid.md)

### 浮层

- [Tooltip](./Tooltip.md)
- [Popover](./Popover.md)
- [ContextMenu](./ContextMenu.md)
- [Dialog](./Dialog.md)

官方封装共 36 个组件。底层弹层能力由 `createPopup` 提供，不单独作为产品组件文档。

## 文档模板

新增组件时，按下面的结构新增一份 `组件名.md`，并在本索引中登记。不要把 API 速查整段复制进来，也不要在组件文档里重新定义字号或色值。

```markdown
# 组件名

分组：表单控件 / 数据展示 / 布局 / 浮层
内核：`Name`（工厂 `name()` 如有）
适配器：`RdtName`

## 1. 用途
## 2. 构成
## 3. 交互
## 4. 状态
## 5. 设计
## 6. 使用要点
```

## 维护约定

- 交互或视觉有变更，先改对应组件文档和根目录 [PRD](../../PRD.md) / [设计规范](../../设计规范.md)，再落地。
- 产品验收提出的组件问题，回写到对应组件文档，不散落在验收或走查里。
- 过程记录只写 `docs/logs/designer/`。不改他人维护的 API、产品需求和目录 README。
