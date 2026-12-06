# 2026-12-06 M5 Playground 全量国际化（I18N）排查与补齐日志

- **日期**：2026-12-06（Asia/Shanghai）
- **角色**：开发工程师
- **关联任务**：[开发任务.md](../../milestones/5-设计升级与改版/开发任务.md)（`M5-T8` 增量修复）
- **依据文档**：[Playground方案E设计规范.md](../../milestones/5-设计升级与改版/Playground方案E设计规范.md)

## 排查与修复事项

1. **状态词典与顶部壳层（`examples/playground/src/state.ts`、`pages/shell.ts`）**
   - 补齐 `DICT` 缺失双语键：主导航/主题组/检索/语言切换/深浅切换/GitHub `aria-label` 与 `title`、总览/指南/组件/实战案例四页舞台标题、状态徽标、属性前缀、重置按钮、网络详情与空态文案。
   - 修复 `shell.ts`：`⌘K` 全站检索中指南项（`shortTitleEn`）与实战案例项（`titleEn`）此前未随英文切换，以及组件矩阵抽屉 `title`、导航地标 `aria-label`、主题色块标签随语言切换同步更新。

2. **宿主 DevTools 实例与自定义业务插件（`examples/playground/src/devtools-host.ts`）**
   - `createOrderInspectorPlugin`：使用动态 `title` getter 并在 `render` 内监听 `ctx.on('ui:locale')`，实时刷新 `Section`、`KeyValue`、`Field`、`Select`、`Button`、`Tag` 与 Toast 文案。
   - `config` 分组/字段与 `actions` 动作列表：通过动态属性 getter 提供中英文标签、分组名、选项文案、占位符、描述与 Toast，配合内核 `ui:locale` 重建联动生效。

3. **四大核心页面与全量数据/Demo 词条**
   - `pages/overview.ts`：补齐 Eyebrow、核心规格行名称（`适配器`/`隔离机制`/`组件矩阵`）及舞台遥测顶条/在线状态徽标双语。
   - `data/guides.ts` & `pages/guide.ts`：为全部 6 篇接入指南及其步骤补齐 `titleEn`、`shortTitleEn`、`summaryEn`、`verifyNoteEn`、`verifyAction.labelEn`、步骤 `titleEn`/`descEn`/`codeTitleEn`/`codeEn`，并同步 `stepBadge`、`chaptersBar`、`pager` 与代码步注释前缀。
   - `data/recipes.ts` & `pages/recipe.ts`：为全部 4 个实战案例补齐 `tabLabelEn`、`titleEn`、`descEn`、`panelLabelEn`、`openPanelLabelEn`、`observeNoteEn`、`codeToggleLabelEn`、`codeEn` 与全部触发按钮文案及 Toast 反馈；页面右侧 `LIVE DEVTOOLS TELEMETRY`、过滤框、清空、重放、脱敏提示与空态同步中英文。
   - `data/components-catalog.ts` & `pages/component-doc.ts`：为全部 35 个内置组件补齐 `summaryEn`、`boundaryNoteEn`、`a11yKeysEn`、API 行 `defaultValEn`/`descEn`，以及工作台标题/状态徽标/默认值标签双语。
   - `components-demos.ts`：为全部 35 个组件的 `mountLive` 示例、控制胶囊标签、事件状态徽标、表格列头与批量动作、下拉分组选项及三端联动代码示例接入 `isEn` 双语分支。

4. **静态检查与构建**
   - 使用 `./node_modules/.bin/tsc --noEmit -p examples/playground/tsconfig.json` 与 `./node_modules/.bin/vite build examples/playground` 验证 Playground 类型检查与生产打包通过（按仓库开发阶段分工约定，未自行执行 `pnpm test` / `pnpm test:e2e`）。
