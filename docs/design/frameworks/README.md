# 框架设计说明

壳层、悬浮球与跨插件键盘框架的设计与交互说明。每份文档独立闭环，包含对应设计稿、交互原型与专属动效；通用 Token 见 [设计规范](../../设计规范.md)，业务流程见 [PRD](../../PRD.md)。

## 索引

- [Shell](./Shell.md)：面板停靠形态、视口适配、悬浮球避让、顶栏侧栏与边框拖拽缩放反馈（含 [ShellAndDocking.svg](./ShellAndDocking.svg) · [resize-edge-feedback.svg](./resize-edge-feedback.svg)）。
- [Launcher](./Launcher.md)：无底板悬浮球、默认像素角色 `bot` 及 5 位角色原画、情绪与反应（含 [LauncherAndMascot.svg](./LauncherAndMascot.svg) · [bot-mascot.html](./bot-mascot.html)）。
- [CommandPalette](./CommandPalette.md)：`⌘K` / `Ctrl+K` 命令面板浮层、分组高亮与两段式危险确认（含 [CommandPalette.svg](./CommandPalette.svg) · [command-palette.svg](./command-palette.svg)）。
- [ListNavigation](./ListNavigation.md)：列表键盘焦点行与当前行视觉区分、级别竖条与行内控件焦点退让（含 [ListNavigation.svg](./ListNavigation.svg) · [list-focus.svg](./list-focus.svg)）。
