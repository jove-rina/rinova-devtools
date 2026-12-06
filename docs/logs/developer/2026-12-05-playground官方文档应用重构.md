# 2026-12-05 playground 官方文档应用重构

开发工程师。按用户明确要求“ playground 全部重构为一个标准的官方文档应用，全部使用内置组件搭建”，并在进一步确认后按“只做开发实现、旧页面全部替换”的边界执行。本次只改 `examples/playground/`、其 lockfile importer 与本开发日志；未改 `packages/core` / `packages/vue` / `packages/react` 源码，未改测试工程师维护的 e2e 脚本，未 commit、未 push。

## 一、重构结果

- `/` 现在是框架无关的官方文档应用，不再挂载旧 PoleMoment 业务工作台，也不再依赖 Vue / React / `@lucide/vue` 渲染主应用。
- 文档应用使用 `@rinova/devtools` 内核导出的组件与 DOM 工厂搭建：`Tabs` 做左侧文档导航与页内分类，`Section` / `Grid` / `Splitter` / `Toolbar` / `StatusBar` 做内容结构，`Table` / `JsonView` / `KeyValue` / `CodeEditor` 做数据与代码展示，`Button` / `Input` / `Select` / `Segmented` / `Tag` 等做交互控制。
- 页面结构为：首页、快速开始、使用指南、组件、API 参考、框架接入、实验室、设计 Tokens。使用 hash 路由（如 `#/components/form-controls`），组件页按表单控件 / 数据展示 / 布局 / 浮层分四类展示 34 个真实组件实例。
- 顶栏内置主题、明暗模式、密度切换：5 套内置主题、Dark / Light、sm / md / lg 均作用于同一个 `.rdt-root` 文档宿主，并写入 `localStorage`；设计 Tokens 页会随切换实时重算计算值。
- 组件示例卡已从自定义 `<pre>` + 自定义复制按钮改为官方 `Section` + 官方 `CodeEditor`；代码复制使用 CodeEditor 自带工具栏。
- 保留并重写交互式实验室：可触发 GET / POST / 慢请求 / 大响应 / 500 / IMG / WebSocket / console / storage 事件，并用 `devtools.network.entries()` 在页面内展示实时结果。
- 保留 Vite mock API 中间件与 `/api/large` 懒生成大 payload 等能力；构建入口只保留 `index.html`。

## 二、DevTools 实例

- `src/devtools.ts` 重写为文档站自己的实例：配置字段覆盖 `select` / `text` / `switch` / `number` / `textarea`、`copyable`、`persist: false`、分组等形态；动作覆盖跳转实验室、复制 token、触发演示请求、清空演示存储。
- 新增内置面板插件 `docs-inspector`（文档示例）：完全由 `definePlugin` + 官方 `Toolbar` / `Table` / `JsonView` / `Splitter` / `StatusBar` / `Button` / `Section` 组成，用于演示业务插件如何读取共享网络采集器。
- 验证时发现内核当前没有把 `NetworkCapture.subscribeChange` 桥接成公开事件 `network:change`；示例插件已用 1s 轻量轮询兜底，因此功能可用。该事件契约差异属于内核 / API 文档一致性问题，超出本次 playground 重构边界，未顺手改内核，建议后续单独立项确认。

## 三、移除与依赖收敛

删除旧业务演示与测试夹具入口：`App.vue`、`vanilla.ts/html`、`react-main.tsx/html`、`components*.html/ts`、`bare/default/flow-clip/large-code` 夹具、`request-diagnostics/` 与旧画廊入口。`gallery-components.ts` / `gallery-tokens.ts` 作为组件目录与 Token 页内容源保留，但旧 PoleMoment 品牌与 PM 单号示例已替换为 Rinova / RDT 示例口径。

`examples/playground/package.json` 只保留 `@rinova/devtools`、`typescript`、`vite`；移除 Vue / React 适配器、`vue`、`react`、`@lucide/vue`、`@vitejs/plugin-vue`、`vue-tsc` 等主应用不再使用的依赖。`pnpm-lock.yaml` 只同步 playground importer 及不再被引用的锁定条目。

## 四、验证

- `pnpm --filter @rinova/devtools-playground typecheck`：通过。
- `pnpm --filter @rinova/devtools-playground build`：通过；产物约 `main` JS 499 kB（gzip 136.7 kB）、CSS 159.7 kB（gzip 25.0 kB）。
- `git diff --check`：通过。
- 浏览器手工检查（`http://localhost:5178/`）：
  - 桌面 1440px 下首页、组件页、实验室、设计 Tokens 页均正常渲染；
  - 375px 移动宽度下顶栏、横向文档导航、组件搜索与分类页签均可用；
  - 修复了嵌套水平 Tabs 被外层垂直 Tabs descendant 选择器影响的问题，以及移动端搜索框把 `flex-basis: 320px` 当成高度的问题；
  - 打开 DevTools 面板、`docs-inspector` 自定义插件、网络捕获读取均正常；手动 `fetch('/api/search?...')` 后 `window.__RINOVA_DEVTOOLS__.network.entries()` 有记录；
  - Dark / Light 切换会更新 `.docs-app` 的 `data-theme`、计算背景色与本地记忆。

按角色边界，本次未运行 `pnpm test` / `pnpm test:e2e`，也未做功能验收。

## 五、测试工程师需要注意的破坏面

- `scripts/e2e-browser.mjs` 仍硬编码 `/vanilla.html`、`/react.html`、`/components*.html`、`/flow-clip.html`、`/default.html` 等旧夹具路由；这些路由已按用户要求全部删除，现有 e2e 在更新前必然失败。
- 旧 e2e 中依赖 PoleMoment 工作台 DOM、请求诊断页、布局裁剪夹具、大文本夹具的断言都需要重新设计。新的长期回归入口建议以 `/` hash 路由为准，但是否保留或重建专门性能 / 布局夹具应由产品与测试口径决定。
- 根目录 `AGENTS.md` 项目概览仍描述 playground 为 “Vue 演示 + 纯 DOM + React”；该描述已落后于本次用户授权的重构。按角色边界未改该文件，请仓库所有者或对应文档负责人后续统一口径。
