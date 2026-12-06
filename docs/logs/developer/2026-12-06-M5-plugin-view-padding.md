# 2026-12-06 M5 统一全插件内容面板四周默认留白与 `DevtoolsPlugin.padding` 日志

- **日期**：2026-12-06（Asia/Shanghai）
- **角色**：开发工程师
- **关联任务**：[开发任务.md](../../milestones/5-设计升级与改版/开发任务.md)（`M5-T15`）

## 实施事项

1. **新增 `DevtoolsPlugin.padding?: boolean` 与壳层控制（`packages/core/src/types.ts`、`ui/shell.ts`、`styles/panel.less`）**
   - 在 `DevtoolsPlugin` 上新增 `padding?: boolean`（默认 `true`），使 `.rdt-plugin-view` 默认带 `box-sizing: border-box` 与 `padding: var(--rdt-panel-pad-y) var(--rdt-panel-pad-x)` 四周统一留白。
   - 当插件显式设置 `padding: false` 时，`Shell.registerPlugin()` 在对应 `.rdt-plugin-view` 写入 `data-padding="false"`，`.rdt-plugin-view[data-padding='false']` 重置 `padding: 0`，便于全宽工具栏/表格或自行管理滚动区留白的插件保持边界贴边与滚动条贴右。

2. **内置 6 插件与配置/工具栏边距对齐（`packages/core/src/plugins/*.ts`、`styles/widgets.less`）**
   - 为 `config`、`actions`、`network`、`console`、`storage`、`settings` 6 个内置插件配置 `padding: false`，避免外层与内层双倍留白或滚动区裁切异常。
   - 修复 `.rdt-config` 左右 padding 为 `0` 导致 `Section` 分组卡片贴边的问题：将 `.rdt-config` 统一设为 `display: flex; flex-direction: column; gap: var(--rdt-space-4); padding: var(--rdt-panel-pad-y) var(--rdt-panel-pad-x) var(--rdt-space-7);`，去掉 `.rdt-group` 外边距/多余内边距，并将 `.rdt-config__footer` 与卡片对齐。
   - 将 `.rdt-toolbar` 水平内边距从 `--rdt-space-4` 统一为 `--rdt-panel-pad-x`，使全部面板的水平对齐基准完全一致。
   - 统一 `tokens.less` 中 `--rdt-panel-pad-x` / `--rdt-panel-pad-y` 四周等距值：`sm` 为 `6px`、`md` 为 `8px`、`lg` 为 `10px`，同步 `.rdt-config` 与 `.rdt-settings` 四周留白一致。
   - 优化 `widgets.less` 中 `.rdt-layout-section.rdt-group` 样式以覆盖 `layout.less` 层叠权重：显式设置 `.rdt-layout-section.rdt-group` 与 `:first-child` 的 `margin-top: 0`（确保首个分段上间距为 `0`），并将 `.rdt-layout-section__title.rdt-group__title` 调整为卡片内嵌全宽标题栏（移除负上边距悬浮）及均匀的 `.rdt-layout-section__body` 内边距与子项间距。
   - 同步升级 `layout.less` 中基础 `.rdt-layout-section` 样式：新增 `.rdt-layout-section:first-child { margin-top: 0; }`，将段间 `margin-top` 统一为 `var(--rdt-space-3)`，并将 `.rdt-layout-section__title`（含可折叠 `<details>`/`<summary>` 展开底线与 `[hidden]` 隐藏规则）统一为卡片内嵌全宽标题栏，同时对齐 `.rdt-layout-section.rdt-group` 底线为 `var(--rdt-border-subtle)`。
   - 调整 `.rdt-config__footer` 间距：将上边距归零（`margin-top: 0; padding: 0 0 var(--rdt-panel-pad-y);`），底部保留与当前档位一致的下间距（`sm: 6px`、`md: 8px`、`lg: 10px`）。

3. **单测补充与文档同步**
   - 在 `packages/core/test/layout.test.ts` 与 `packages/core/test/shell.test.ts` 补齐默认四周留白及 `padding: false` 契约单测。
   - 同步更新 `docs/API与使用说明.md`（§1.4）、`examples/playground/src/data/plugins-catalog.ts`、`examples/playground/src/data/api-catalog.ts`、`CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`。

4. **静态检查与构建**
   - 执行 `@rinova/devtools`、`@rinova/devtools-vue`、`@rinova/devtools-react` 与 `examples/playground` 全套 `tsc --noEmit`，以及 `vite build` 打包验证通过（按仓库分工约定未自行执行 `pnpm test` / `pnpm test:e2e`）。
