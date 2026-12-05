# 框架设计说明

本目录放面板壳层、停靠与布局骨架、面板级浮层和跨面板行为框架的设计说明，由设计师维护。每个框架一份文件；组件自身说明仍在 [components/](../components/README.md)，页面说明放在 `pages/`（待补）。

- 字号、色值、间距、组件几何和动效参数以 [设计规范](../设计规范.md) 为准。
- 跨组件流程与行为口径以 [PRD](../PRD.md) 为准；里程碑阶段口径以对应里程碑 PRD 为准。
- 属性与接口以 [API 与使用说明](../API与使用说明.md) 为准，本文不复制 API 全集。

## 索引

- [CommandPalette](./CommandPalette.md)：面板级命令面板浮层与状态栏入口。
- [ListNavigation](./ListNavigation.md)：内置列表的键盘焦点、当前行与快速搜索框架。
