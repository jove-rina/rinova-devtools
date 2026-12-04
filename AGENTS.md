# AGENTS.md

本文给在本仓库工作的 AI 代理（和新成员）看。先确认自己扮演哪个角色，再按该角色的边界读写文档和代码。完整文档规范见 [docs/README.md](./docs/README.md)，验收标准见 [docs/验收规范.md](./docs/验收规范.md)。

## 项目概览

框架无关的前端调试面板。pnpm monorepo，Node >= 22.12，pnpm 12。

```
packages/core     @rinova/devtools        内核（无框架依赖）
packages/vue      @rinova/devtools-vue    Vue 3 适配器
packages/react    @rinova/devtools-react  React 18+ 适配器
examples/playground                       Vue 演示 + 纯 DOM（/vanilla.html）+ React（/react.html）
docs                                      文档（见下）
scripts                                   发布前检查与 e2e 脚本
```

## 常用命令

```bash
pnpm install
pnpm dev              # playground，http://localhost:5178
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm test:isolation   # 生产隔离检查
pnpm test:pack
pnpm test:csp
pnpm test:e2e
pnpm build
pnpm verify           # build + typecheck + test
pnpm release          # verify + 全部发布前检查
```

交付前至少跑与改动相关的检查；功能验收门槛是 `typecheck`、`test` 通过，关键路径补跑 `test:e2e`（持续卡住可按验收规范标记跳过）。

## 角色分工

| 角色 | 职责 | 写入范围 |
| --- | --- | --- |
| 产品经理 | 梳理里程碑需求，产出 PRD（纯产品与业务：需求、业务交互流转，不含代码性质内容） | `PRD.md`（根目录与里程碑）、`logs/product/` |
| 设计师 | 从专业 APP 设计角度制定设计规范，按页面、框架、组件三个维度产出规范与文档，有能力时出设计稿 | `设计规范.md`、`components/`、`pages/`、`frameworks/`、里程碑 `设计规范.md`、里程碑 `assets/`、`logs/designer/` |
| 开发工程师 | 架构设计、API 与使用说明、开发任务拆解、核心功能实现、单元测试用例编写。不做功能自测与验收，实现后交测试；按测试提交的 bug issue 修复并回归单测 | 代码与单元测试、`架构设计.md`、`API与使用说明.md`、两份 changelog、里程碑 `开发任务.md`、`logs/developer/` |
| 测试工程师 | 测试用例（单元、E2E、功能、回归）；功能验收（增量功能验收、回归验收）；提交 bug issue 并跟进回归 | `测试用例.md`（根目录与里程碑）、`验收规范.md`、里程碑 `功能验收.md`、`issues/`、e2e 脚本、`logs/test/` |
| jove | 仓库所有者 | 只写 `logs/jove/` |

通用规则：

- 各写各的日志目录，不改他人日志和他人负责的文档。`logs/lead/`、`logs/check/` 是历史目录，不再新增。
- 日志只记过程，不替代正式文档；群里只发总结。
- 发现别人负责的文档有问题，写进自己的日志或 `issues/`，交对应负责人改。

## 工作流程

正常顺序：**产品经理梳理需求产出 PRD → 涉及设计时设计师先出设计规范与组件 / 页面 / 框架文档 → 开发工程师拆任务并实现（含单元测试）→ 测试工程师测试与功能验收**。

缺陷闭环：测试发现问题提交 bug issue → 开发修复并回归对应单测 → 测试回归验收该问题。

各环节可串行也可并行：开发拆出的多个任务互无冲突时可并发实施；某个任务完成即可先进入该任务的测试与验收，不必等整个阶段做完。

### 变更顺序

1. 设计或 UI 有变更：先改对应的设计规范或 `docs/components/` 文档，再落地代码。
2. 交互流程有变更：先写进 PRD，再落地代码。
3. 对外接口有变更：同一次提交里更新 `API与使用说明.md` 和两份 changelog，不把过程写进 API 文档。
4. 里程碑内新基线：由对应负责人更新根目录那一份，不复制出第二份现行文档。

### 里程碑收尾顺序

1. 测试工程师写 `功能验收.md`（功能是否达标，含命令结果、覆盖率、缺陷分级），缺陷进 `issues/`。
2. 需要跟进的条目进入 `issues/`，进度以 Linear 为准。
3. 功能验收通过后，里程碑 `README.md` 标明已完成、日期、结论摘要，即归档；新增的长期回归用例由测试补进根目录 `测试用例.md`。

### 缺陷分级

- 阻塞：主路径不可用、数据损失或无法继续验收，必须修复后才能关闭阶段。
- 重要：影响关键场景，本阶段修复，或明确延期并立项。
- 建议：体验或一致性改进，可记入 issues，不阻塞关闭。

修复后必须回归对应用例。

## 文档结构

- 根目录 `docs/` 只放现行基线：`PRD.md`、`设计规范.md`、`架构设计.md`、`API与使用说明.md`、`测试用例.md`、`验收规范.md`。不写某次结论或过程，也不保留两份互相矛盾的口径。
- `docs/components/`：官方内置组件的交互与设计说明，一组件一文件，设计师维护。目录名固定为 `components`。属性以 API 文档为准，色值字号以设计规范为准，跨组件流程以 PRD 为准。
- `docs/pages/`（页面）与 `docs/frameworks/`（框架，如面板壳层、停靠与布局骨架）：设计师按一个页面或框架一份文件维护，规则同 `components/`。
- 设计规范按三个维度组织：页面、框架、组件，三者的文档互相引用，不各自复制色值字号。
- `docs/milestones/<序号-短主题>/`：阶段性工作。含 `PRD.md`、`设计规范.md`（有视觉变更时）、`开发任务.md`、`测试用例.md`、`功能验收.md`、`issues/`、`assets/`。完成后在该里程碑 `README.md` 写明已完成、日期、结论摘要，即归档。归档里程碑的结论不回改。
- `docs/logs/<角色>/`：按日期命名 `YYYY-MM-DD.md`，同日专题用 `YYYY-MM-DD-主题.md`。日期按 Asia/Shanghai。
- changelog 在仓库根目录 `CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`，不放在 `docs/` 下。
- 里程碑 1–3 按旧流程归档（含产品需求、交互设计、体验验收、产品验收、开发审核等历史文件名），保留不改。

当前里程碑状态以 [docs/milestones/README.md](./docs/milestones/README.md) 为准。

## 文档写作约定

- 对外文档用简体中文；组件名、API、代码标识保持原文。
- 使用既定文件名，不新增 `docs/23` 之类编号文件；不使用已废弃名称（根目录 `产品需求.md`、`交互设计.md`、`验收.md`、`测试验收.md`，里程碑 `验收.md`、`开发.md`、`审核.md`、`体验走查.md`）。`logs/` 与已归档里程碑里的历史文件名保留不改。
- 里程碑目录 `序号-短主题`；issues 命名 `RIN-xx-短标题.md`，只写说明与结论。
- 配图放该里程碑 `assets/`，相对路径引用。
- 标题从一级标题（文档名）开始；`开发任务.md` 只写目标、范围、依赖、顺序，引用 Linear 编号，不贴实现代码。

## Git 约定

- 当前里程碑工作分支为 `feature_milestone_4`，自 `master` 切出；里程碑 3 已合并入 `master`。不要改 `master` 或 `feature_jove`（以里程碑 README 的最新说明为准）。
- 只做本地 commit，未经用户确认不 push。
- `feature_bot` 与 `feature_jove` 不同时修改同一份共用文档。

## 开工前检查

1. 确认自己的角色和被分派的任务。
2. 读 `docs/milestones/README.md` 找到当前里程碑，再读其 README、PRD。
3. 只在自己的写入范围内改文档；越界的问题记录并转交。
4. 完成后在自己的 `docs/logs/<角色>/` 记一条过程日志，并更新 `docs/logs/README.md` 索引。
