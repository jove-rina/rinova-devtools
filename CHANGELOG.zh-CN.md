# 更新日志

[English](./CHANGELOG.md) | 简体中文

本文档记录项目的所有重要变更。三个包（`@rinova/devtools`、`@rinova/devtools-vue`、`@rinova/devtools-react`）统一版本号。

## 0.10.0 - 2026-12-01

版本号从 `0.2.0` 直接升到 `0.10.0`。本版本包含面板与悬浮球的 UX/UI 重设计、基于 Design Tokens 的主题系统，以及让发布前检查能在 Windows 上运行的修复。

### 新增

- **三档面板大小**：`size: 'sm' | 'md' | 'lg'`（默认 `'md'`）。每一档决定字号、行高与布局，`lg` 为双栏布局。也可以在设置面板切换，并会持久化。
- **面板任意拖拽**：展开态与收起态都可以拖到任意位置。切换档位或展开时，面板会被约束在可视区域内。
- **收起迷你条**：面板可以收起成可拖拽的迷你条，只保留品牌名、当前标题以及展开、关闭按钮。
- **悬浮球重设计**：可拖拽并吸附屏幕边缘。`launcher: { autoTuck: true }`（默认开启）时，空闲 4 秒后会向吸附边缘半隐藏。
- **主题系统**：
  - 新增 `themes` 选项，以及运行时的 `registerTheme()` / `listThemes()`，用于自定义主题。
  - 主题声明 `id`、`label`、`base`（`'dark' | 'light'`）与增量 `tokens`；未声明的 token 回退到基准主题。
  - `theme` 除了 `'dark' | 'light' | 'auto'`，现在也接受任何已注册的主题 id。
  - 已注册的主题会作为预设显示在设置面板里。
  - 完整的 Design Tokens（颜色、排版、间距、圆角、阴影、动效、层级）见 `docs/11-Design-Tokens与主题规范.md`。
- 新增导出类型：`DevtoolsBuiltinTheme`、`DevtoolsThemeDefinition`、`PanelSize`、`PanelPosition`、`LauncherOptions`、`FloatRect`。
- 为重设计后的外壳新增图标。
- 新增设计文档 `09`（产品设计方案）、`10`（UX 与 UI 重设计方案）、`11`（Design Tokens 与主题规范），以及 playground 里的 `bare.html` 演示页。
- 更新日志与 README 提供中英文两个版本。

### 变更

- **Toast 提示现在跟随面板**，不再固定在右下角。面板展开时显示在面板底部居中；收起时显示在迷你条正下方；只剩悬浮球时回退到右下角。位置在 toast 弹出时计算一次，toast 显示期间拖动面板，它不会跟着移动。
- 六个内置面板（配置、网络、存储、日志、快捷操作、设置）都做了紧凑化，并使用新的 Design Tokens 重做了样式。
- 面板顶栏合并为单行可拖拽顶栏；视图大小只在设置面板里配置。
- 类型导出：`DevtoolsTheme` 现在是 `DevtoolsBuiltinTheme | (string & {})`。

### 废弃

下列选项仍能通过类型检查，但不再生效，请改用 `size`。

- `DockSide` 与停靠相关的选项：右、左、底部的停靠切换已移除，改为任意拖拽。
- `DevtoolsDensity` 与 `density`。
- 面板宽度、高度选项。

### 修复

- 发布前检查脚本现在可以在 Windows 上运行：
  - `pnpm` 通过 shell 调用（原来报 `spawn pnpm ENOENT`）。
  - `tar` 解压使用相对路径，因为 GNU tar 会把 `D:` 当成远程主机。
  - `tsc` 改用 `node` 调用，不再直接执行 `.bin` 脚本。
  - 在 Windows 与 Linux 上自动探测 Chrome / Edge，并规范化可执行文件路径。正斜杠的 exe 路径会让 Chrome 立刻退出，退出码是 21。

### 验证

- 单元测试 188 条（core 172、vue 5、react 11）。
- `pnpm test:isolation`、`pnpm test:pack`、`pnpm test:csp` 与 `pnpm test:e2e`（Chrome 158，19 项浏览器断言）全部通过。

## 0.2.0

- 新增 React 适配器 `@rinova/devtools-react`，API 与 Vue 版对齐。
- 网络列表虚拟化，支持 1000 条记录。
- 面板宽度与底部高度持久化；快捷键可配置。
- 配置字段支持 `persist: false`，敏感值不会写入 localStorage。
- 通过 `styleNonce` 支持严格 CSP；构建目标固定为 `chrome111`（仅 Chromium）。
- 通过根 `prepare` 脚本与各包 `prepack` 分发；`scripts/check-packages.mjs` 校验版本一致、tarball 内容、`workspace:` 改写与 ESM 导入。

## 0.1.0

- 首个版本：框架无关内核与 Shadow DOM UI、六个内置面板（配置、网络、存储、日志、快捷操作、设置）、插件系统，以及 Vue 3 适配器。
