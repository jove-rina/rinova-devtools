# 2026-12-05 里程碑 5 全新 Playground 重构实现（开发工程师）

## 背景

依据 jove 调整后的优先级（「先把 Playground 做完」）与里程碑 5 [PRD.md](../../milestones/5-设计升级与改版/PRD.md) §9、[设计规范.md](../../milestones/5-设计升级与改版/设计规范.md) §7 及 5 份 Playground SVG 设计稿，彻底移除 `examples/playground/src/` 下旧版页面代码，从零完成面向消费端的官方交互式文档与体验中心开发。

## 实现内容

1. **旧版清理与 Vite / 样式底座**：
   - 删除旧版 `devtools.ts`、`docs-pages.ts`、`gallery-components.ts`、`gallery-kit.ts`、`gallery-tokens.ts`、`styles.css`、`main.ts`。
   - 更新 `examples/playground/index.html` 与 `vite.config.ts`（新增 `@rinova/devtools-styles` 别名，补充 `/api/orders` 与 `/api/orders/checkout` 模拟接口）。
   - 编写 `examples/playground/src/styles/playground.css`，复用 `@rinova/devtools` v2 `--rdt-*` Tokens 实现 48px 吸顶顶栏、三栏/两栏/单栏响应式（1440 / 1024 / 390px）、点阵预览舞台（`.pg-stage`）、代码块高亮、Live 实验台及 `⌘K` 全站检索浮层。
2. **状态路由与真实 DevTools 宿主桥接**：
   - `examples/playground/src/state.ts`：管理主题（5 套）、深浅（Dark/Light）、档位（`sm`/`md`/`lg`）、语言（`zh-CN`/`en-US`）及三端代码偏好持久化；实现 `#/`、`#/guide/<slug>`、`#/recipes/<slug>`、`#/components/<id>` Hash SPA 路由；按核心 `.rdt-root` 规范同步属性至 `html`、`#app`、`[data-rdt-host]` 及 `#rdt-page-overlays`。
   - `examples/playground/src/devtools-host.ts`：挂载真实 `createDevtools({...}).mount()`，内置演示配置、二次确认动作及自定义业务插件 `order-inspector`。
3. **四大核心板块与 34 个内置组件独立覆盖**：
   - **产品总览（`pages/overview.ts`）**：Hero 首屏 + 六大内置面板一键体验卡 + 实时探针条 + 三大入口 Bento 矩阵 + Quick Start 与安全基线。
   - **消费端接入指南（`pages/guide.ts`、`data/guides.ts`）**：6 篇指南（快速起步、业务配置与持久化、快捷操作与二次确认、自定义业务插件、主题深浅与多语言、生产隔离与严格 CSP），均配 `Native / Vue 3 / React 18+` 持久化三端代码、步骤时间轴与现场验证入口。
   - **业务实战案例（`pages/recipe.ts`、`data/recipes.ts`）**：4 大可实时触发并联动 DevTools 面板的业务案例（多环境联调配置、接口排查与 500/慢/大载荷请求诊断、日志与存储联动、自定义业务插件）。
   - **34 个内置组件独立文档与交互示例（`pages/component-doc.ts`、`data/components-catalog.ts`、`components-demos.ts`）**：按表单控件（15）/ 数据展示（6）/ 布局（9）/ 浮层（4）四分组实现 34 个独立页面，全部使用 `@rinova/devtools` `mount(...)` 真实渲染交互实验台 + Props 控制台 + 三端代码抽屉 + 分场景示例 + API/键盘速查表，并在切页时自动清理句柄。
   - **全站检索与导航壳层（`pages/shell.ts`）**：`⌘K` 浮层实现宿主文档与 DevTools Shadow DOM 面板双焦点域隔离；1024px 自动收折「外观」浮层，390px 收折为抽屉导航。

## 方案 B 高保真对齐与交互修复（同日增量更新）

1. **修复全站点击穿透与路径路由**：
   - 修复 `#app.rdt-root` 继承 `base.less` `.rdt-root { pointer-events: none; position: absolute; inset: 0; }` 导致全站无法点击的根因。
   - 改为 History API 路径路由（`/`、`/guide/:slug`、`/recipes/:slug`、`/components/:id`），修复 `navigate()` 未触发视图刷新的问题。
   - 清理全部面向消费端文案中的内部代号（`S1`/`S2`/`S3`/`S6`/`N1`/`M4`/`M5` 等）。
2. **高保真对齐方案 B（极简版）5 份 SVG 视觉稿**：
   - **52px 极简顶栏**：精简右侧为 `⌘K` 检索、`外观`（284px 收纳浮层）、`体验面板` 3 组控件，去除版本号胶囊与导航多余装饰。
   - **总览页**：无侧栏居中排版 + 单块内嵌三端 Tab 代码卡 + 3 栏无框细线入口。
   - **接入指南**：两栏去 TOC，代码块内嵌 `Native | Vue 3 | React 18+` Tab 与关键行高亮。
   - **实战案例**：4 案例轻切换 + 左 44px 极简触发行与默认折叠代码 + 右侧停靠真实 DevTools 实时联动卡片（支持过滤、清空、详情查看、重放与复制 cURL）。
   - **34 组件独立页**：两栏去 TOC，一体化 `预览 | 代码` 实验台 + 底部单行内联状态开关 + 2 列轻卡片 + 无外框 3 列极简 API 细线表。
3. **交互体验与动效规范完整落地**：
   - 复用 `--rdt-duration-*` 与 `--rdt-ease-*` Token 落地全站动效：品牌锚点 hover、按钮 `80ms` 按压微缩、外观气泡 `.is-open` 弹性入退场与原位状态同步（连续切换选项不闪烁/不自动关闭）、主题与深浅 `200ms` 交叉过渡、一级板块切入与总览 Hero 错峰入场、3 栏入口箭头位移、`✓ 已复制` `1400ms` 弹性反馈、滑动 `2px` Tab 指示条（代码卡 / 实战案例 / 组件实验台）、Toggle 物理按压手感、实战案例新行 `rowSlideIn` 滑入与 `grid-template-rows` 折叠手风琴、`⌘K` 入退场动效，以及 `@media (prefers-reduced-motion: reduce)` 无障碍降级。

## 编译验证

- `./examples/playground/node_modules/.bin/tsc --noEmit -p examples/playground/tsconfig.json`：通过（0 错误）。
- `./examples/playground/node_modules/.bin/vite build examples/playground`：构建成功（产出 `examples/playground/dist/`）。
- `packages/core`、`packages/vue`、`packages/react` `tsc --noEmit`：均通过（0 错误）。
- 注：因沙箱网络限制，`pnpm` 引擎签名校验受阻，改用本地包内 `.bin/tsc` 与 `.bin/vite` 完成上述检查；功能与 E2E 测试按协作约定留待测试工程师运行验收。
