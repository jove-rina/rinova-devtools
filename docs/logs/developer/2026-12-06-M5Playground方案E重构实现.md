# 2026-12-06 开发日志 · M5 Playground 方案 E（瑞士建筑网格版）重构实现

## 变更概要

依据终版设计规范 [Playground方案E设计规范.md](../../milestones/5-设计升级与改版/Playground方案E设计规范.md) 与交互原型 [playground-swiss-demo.html](../../milestones/5-设计升级与改版/assets/playground-swiss-demo.html)，完成 `examples/playground/` 的方案 E（瑞士建筑网格 · 50/50 独立分栏工作台）重构，保留全量真实 `@rinova/devtools` 组件实例、实时 DevTools 面板联动、6 篇接入指南与 4 大实战案例。

## 核心改动

1. **状态、令牌隔离与 4 位像素角色（`state.ts`、`devtools-host.ts`、`utils/mascots.ts`、`index.html`）**：
   - `PlaygroundState` 新增 `avatar`（`'faye' | 'prince' | 'princess' | 'cat'`）持久化状态，并与 `createDevtools({ avatar })` 同步。
   - 令牌精确隔离：方案 E 令牌（`data-mode`、`data-theme`）挂载在 `<html>`，`@rinova/devtools-styles` 令牌（`data-theme`、`data-theme-base`、`data-size`）仅作用于 `.rdt-root` 容器（`#app`、`#rdt-page-overlays`、`[data-rdt-host]`），避免选择器冲突。
   - 新增 `utils/mascots.ts`：完整复用 `faye` / `prince` / `princess` / `cat` 16×16 原画矩阵，通过 CSP 安全的 SVG DOM 节点渲染。
2. **全站统一 `.code-pane`（`utils/code-pane.ts`）**：
   - 总览、接入指南、内置组件三处完全共用同一套 `.code-pane`（默认 `248px` / `.expanded` `372px` / `.full-height`）。
   - 支持 `Native / Vue 3 / React 18+` 全局同步滑动 Tab、`WRAP` / `EXPAND` / `COPY`（`1300ms` 绿色 `✓ COPIED` 反馈）、42px 行号、双模语法高亮、以及变更行自动识别与 `420ms` 主题色脉冲闪烁（`.hl.flash`）。
3. **瑞士网格样式与双层顶栏壳层（`styles/playground.css`、`pages/shell.ts`、`main.ts`）**：
   - 桌面端锁定 `body { height: 100vh; overflow: hidden; }`，`.split-doc` 实现 50/50 独立双栏滚动，`<= 960px` 自动降级单栏流式排布；接入 `prefers-reduced-motion: reduce` 降级与 `6px` 主题化滚动条。
   - 44px 主顶栏（`01 总览 / 02 接入指南 / 03 内置组件 / 04 实战案例` + 5 主题色块 + `EN / 中文` + `DARK / LIGHT` + `⌘K` + `体验面板`）+ 36px 二级组件标尺（左侧 4 分组全高滑条、中间 5 主题×深浅正交 `--stamp-*` 印章滑块、右侧 `INDEX 34` 四列矩阵过滤抽屉），持久挂载不销毁，切换平滑无闪烁。
   - 全局 `⌘K` 检索模态支持双焦点域隔离（焦点在 DevTools Shadow DOM 内时不劫持）。
4. **四大分栏工作台与内置 `Mascot` 组件落地（`packages/core|vue|react`、`pages/overview.ts`、`guide.ts`、`component-doc.ts`、`recipe.ts`、`components-demos.ts`）**：
   - **新增内置组件 `Mascot`（`RdtMascot`）**：在 `@rinova/devtools`、`@rinova/devtools-vue`、`@rinova/devtools-react` 新增独立可挂载组件 `Mascot` / `RdtMascot`（支持 `avatar` / `mood` / `reaction` / `size` / `shadow` / `active` / `interactive` / `onClick`），复用 `mascot.ts` 与 `--rdt-launcher-ground*` 零硬编码地影令牌，并补齐三端单测。
   - `01 总览`：直接挂载内置 `Mascot` 组件（移除 Playground 自建 SVG 重复原画），支持点击切换形象、气泡反应、光学地影高亮与右侧代码联动。
   - `02 接入指南`：顶部章节索引精简为单行 6 等分网格（`01 快速起步` ～ `06 生产隔离`）铺满整行，点击步骤卡同步高亮右侧全高 `.code-pane`。
   - `03 内置组件`：移除 `03 · 关键状态示例` 区块，并将组件目录与独立实验台扩展至含 `Mascot` 在内的 35 个内置组件；实验台下方 `状态控制` 移除 `value` / `checked` / `selected`、`<select>` 下拉框与尺寸控制，枚举项统一改用内联胶囊切换。
   - `04 实战案例`：将打开对应 DevTools 面板的按钮从触发操作列表中剥离，独立为顶部显著入口按钮。

## 验证记录（静态检查）

- 执行 `pnpm build`、`pnpm typecheck`（覆盖 `packages/core`、`packages/vue`、`packages/react`、`examples/playground`）与 `pnpm --filter @rinova/devtools-playground build`，全部通过（exit code 0）。
- 按仓库角色边界约定，开发工程师不自行运行 `pnpm test` / `pnpm test:e2e`，交由测试工程师统一执行与验收。
