# 2026-12-05 里程碑 5 全新 Playground 设计规范与设计稿（设计师）

## 背景

依据里程碑 5 [PRD.md](../../milestones/5-设计升级与改版/PRD.md) 第 9 节「需求 8：面向消费端的全新 Playground 重构设计」，在不参考、不沿用现行 Playground 布局结构的前提下，按 M5「精致极客暗黑风 + 高通透冷白浅色模式」全新体系完成 Playground 的页面级设计规范与 5 份 SVG 设计稿。

## 产出清单

1. **设计规范增补（[设计规范.md](../../milestones/5-设计升级与改版/设计规范.md) §7）**：
   - 定义与 M5 v2 Token 完全同源的文档站材质规范（含 `16px×16px` 点阵 Live 实验台与 `1px` 微高光规则）。
   - 定义 `48px` 吸顶顶栏（四大板块导航 + 全局快速检索 `⌘K` + 5 套主题色点 + `SM/MD/LG` 档位 + `zh-CN/en-US` 双语 + Dark/Light + 「体验面板」主按钮）及 `1440px / 1024px / 390px` 三档响应式收缩规范。
   - 定义四大核心板块的标准化板式：产品总览首屏、三端对照接入指南（持久化切换条与步骤时间轴）、左练右看业务实战案例、以及全量 34 个内置组件的独立文档五段式结构。
   - 明确 `⌘K` 宿主文档与 DevTools Shadow DOM 面板双焦点域隔离规则，以及内部测试夹具的导航/索引严格隔离。
2. **5 份高保真 SVG 设计稿（`docs/milestones/5-设计升级与改版/assets/playground/`）**：
   - `01-shell-and-overview.svg`：全站壳层、全局实时控制栏、Hero 首屏、Bento 矩阵与 Light 模式对照。
   - `02-integration-guide.svg`：消费端接入指南三栏板式与三端对照步骤。
   - `03-showcase-recipes.svg`：业务实战案例与右侧停靠 DevTools 实时联动视图。
   - `04-component-doc-page.svg`：34 组件独立文档标准页（以 `Toggle` 为例展示 Live 实验台与 Props/三端代码抽屉）。
   - `05-search-and-responsive.svg`：`⌘K` 全站检索浮层与三档响应式断点对照。
3. **索引与状态同步**：
   - 同步更新 [里程碑 5 README](../../milestones/5-设计升级与改版/README.md) 交付物清单与状态，并通过 XML 校验确保 5 份 SVG 解析无误。

## 下一步

- 请 jove 审阅 [设计规范.md](../../milestones/5-设计升级与改版/设计规范.md) §7 及 5 份 Playground SVG 设计稿；确认定稿后即可交开发工程师拆解任务并落地重构。
