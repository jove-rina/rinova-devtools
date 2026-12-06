# 2026-12-06 M5 Playground 新增「插件」与「API」页面日志

- **日期**：2026-12-06（Asia/Shanghai）
- **角色**：开发工程师
- **关联任务**：[开发任务.md](../../milestones/5-设计升级与改版/开发任务.md)（`M5-T14`）
- **依据文档**：[Playground方案E设计规范.md](../../milestones/5-设计升级与改版/Playground方案E设计规范.md)

## 实施事项

1. **一级导航顺序与路由状态（`examples/playground/src/state.ts`、`main.ts`、`pages/shell.ts`）**
   - 在「03 内置组件」之后按顺序新增「`04 插件`」（`/plugins/*`，默认 `/plugins/config`）与「`05 API`」（`/api/*`，默认 `/api/create-devtools`），原「实战案例」顺延为「`06 实战案例`」。
   - 在 `shell.ts` 中新增 36px 二级标尺 `subRuler`，分别服务「04 插件」（分组：`内置插件 6` / `自定义插件 4`，右侧快捷按钮直达当前面板）与「05 API」（分组：`内核 4` / `扩展 3` / `适配与底层 3`，右侧提供 `⌘K` 检索触发）。
   - 同步补齐 `DICT` 中英文双语词条与 `⌘K` 全站检索索引（覆盖全部插件条目及 API 条目与其成员名）。

2. **插件页面与实时沙箱（`examples/playground/src/data/plugins-catalog.ts`、`pages/plugins.ts`、`devtools-host.ts`）**
   - 覆盖 6 个内置插件（`Config` / `Actions` / `Network` / `Console` / `Storage` / `Settings`）与 4 篇自定义插件文档（`definePlugin`、`PluginContext`、`Order & Registry`、`UI & Sub-Apps`）。
   - 在 `devtools-host.ts` 中新增 `toggleDemoPlugin()`（动态注撤 `playground-probe`）与 `toggleDemoAction()`（动态注撤 `playground-ping`），右侧实时工作台支持在线修改配置、发送演示请求/日志、读写 `localStorage`、切换主题/形象以及实时列出并打开已注册插件。

3. **消费端 API 页面（`examples/playground/src/data/api-catalog.ts`、`pages/api-doc.ts`）**
   - 依据 `packages/core`、`packages/vue`、`packages/react` 实际导出编写 10 组消费端 API 文档与三端代码预设（`createDevtools`、`DevtoolsInstance`、`Config & State`、`Network & Utils`、`Plugins & Actions`、`Themes & i18n`、`Events Bus`、`@rinova/devtools-vue`、`@rinova/devtools-react`、`UI & Utilities`）。
   - 左侧支持按成员名/签名/说明实时过滤；右侧提供现场 API 调用输出台，可直接执行实例方法、查看返回值与实时订阅事件流，并与底部统一 `.code-pane` 联动。

4. **消费端视角插件文档核查与优化（`data/plugins-catalog.ts`、`pages/plugins.ts`、`devtools-host.ts`、`state.ts`）**
   - 为全部 10 篇插件文档新增交互式「`01 · 接入步骤` / `01 · 开发步骤`」步骤卡，点击步骤自动联动并高亮右侧 `.code-pane` 对应代码预设。
   - 补齐 10 篇文档全部 20 份三端（Native / Vue 3 / React 18+）完整可复制代码，消除占位符、补全 `import` 与 React `<Provider><MainView /></Provider>` 包装，并在 `UI & Sub-Apps` 新增完整 `OrderInspectorPanel.vue` / `OrderInspectorPanel.tsx` 子应用组件源码与 Shadow DOM 样式隔离说明。
   - 对照内核真实实现修正细节：`definePlugin` 去除 `plugin.refresh?.()` 误导说明并明确 `enabled` 求值时机与 `badge()` 重算触发条件；`Order & Registry` 写明 5 级排序优先级；`Console` 体验台改用本次演示发送计数以准确反映点击反馈。

5. **消费端视角 API 文档核查与优化（`data/api-catalog.ts`、`pages/api-doc.ts`、`data/plugins-catalog.ts`、`state.ts`）**
   - 为全部 10 组 API 文档新增交互式「`01 · 快速用法`」步骤卡并双向同步右侧 `.code-pane`，全量扩展至每组 2 份完整、严格 TS 可编译的三端示例（补全 `.mount()`、`<Provider>`、`devtools.on<T>()` 泛型、`<RinovaDevtools>` 与 `Rdt*` 组件及 `defineComponent` / `Mascot`）。
   - 修复源码核查中发现的真实错误：移除 `network-api` Vue 示例中不存在的 `devtools.copy?.()` 误用（改为 `navigator.clipboard.writeText` + `devtools.toast`）；将 `api-catalog.ts`、`api-doc.ts` 现场调用台与 `plugins-catalog.ts` 中错误的 `'panel.title.network'` 键修正为真实内置键 `'network.title'` / `'settings.title'` / `'shell.statusRequests'`。

6. **静态检查与构建**
   - 执行 `./node_modules/.bin/tsc --noEmit -p examples/playground/tsconfig.json` 与 `./node_modules/.bin/vite build examples/playground` 验证通过（按仓库开发阶段分工约定，未自行执行 `pnpm test` / `pnpm test:e2e`）。
