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

交付前至少跑与改动相关的检查；功能验收门槛是 `typecheck`、`test` 通过，关键路径补跑 `test:e2e`。

## 角色分工

| 角色 | 职责 | 写入范围 |
| --- | --- | --- |
| 产品 | 产品需求、产品验收 | `产品需求.md`（根目录与里程碑）、里程碑 `产品验收.md`、验收规范的产品条款、`logs/product/` |
| UED | 交互与视觉设计 | `交互设计.md`、`设计规范.md`、`components/`、里程碑同名文档、`logs/ued/` |
| 开发 | 实现、API 文档、任务拆解 | 代码、`API与使用说明.md`、`架构设计.md`、里程碑 `开发任务.md`、`logs/developer/` |
| 主管 (lead) | 任务分配、工程审核、进度跟踪、目录约定 | 里程碑 `开发审核.md`、`docs/README.md`、`logs/lead/`；不替代三层验收 |
| 测试 | 功能验收 | 根目录 `测试用例.md`、里程碑 `测试用例.md` 与 `功能验收.md`、验收规范的功能条款、`logs/test/` |
| 验收角色 | 体验验收（走查，只评好不好用） | 里程碑 `体验验收.md`、验收规范的走查条款、`logs/check/` |
| jove | 仓库所有者 | 只写 `logs/jove/` |

通用规则：

- 各写各的日志目录，不改他人日志和他人负责的文档。
- 日志只记过程，不替代正式文档；群里只发总结。
- 发现别人负责的文档有问题，写进自己的日志或 `issues/`，交对应负责人改。

## 文档结构

- 根目录 `docs/` 只放现行基线：产品需求、交互设计、设计规范、架构设计、API 与使用说明、测试用例、验收规范。不写某次结论或过程，也不保留两份互相矛盾的口径。
- `docs/components/`：官方内置组件的交互与设计说明，一组件一文件，UED 维护。目录名固定为 `components`。属性以 API 文档为准，色值字号以设计规范为准，跨组件流程以交互设计为准。
- `docs/milestones/<序号-短主题>/`：阶段性工作。含产品需求、交互设计、（有视觉变更时）设计规范、开发任务、测试用例、功能验收、体验验收、产品验收、开发审核、`issues/`、`assets/`。完成后在该里程碑 `README.md` 写明已完成、日期、结论摘要，即归档。归档里程碑的结论不回改。
- `docs/logs/<角色>/`：按日期命名 `YYYY-MM-DD.md`，同日专题用 `YYYY-MM-DD-主题.md`。日期按 Asia/Shanghai。
- changelog 在仓库根目录 `CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`，不放在 `docs/` 下。

当前里程碑状态以 [docs/milestones/README.md](./docs/milestones/README.md) 为准。

## 工作流程

### 变更顺序

1. 设计或 UI 有变更：先改对应的交互设计、设计规范或 `docs/components/`，再落地代码。
2. 对外接口有变更：同一次提交里更新 `API与使用说明.md` 和两份 changelog，不把过程写进 API 文档。
3. 里程碑内新基线：由对应负责人更新根目录那一份，不复制出第二份现行文档。

### 里程碑收尾顺序

1. 测试写 `功能验收.md`（功能是否达标，含命令结果、覆盖率、缺陷分级）。
2. 验收角色写 `体验验收.md`（只评好不好用，对照交互设计里的「好用」标准；未接到安排不开始走查）。
3. 产品写 `产品验收.md`（目标是否达成，设计与 UI 是否合理）。设计问题交 UED 回写。
4. 需要跟进的条目进入 `issues/`，进度以 Linear 为准。
5. 主管确认工程侧收口，里程碑 README 标明已完成；新增的长期回归用例由测试补进根目录 `测试用例.md`。

### 缺陷分级

- 阻塞：主路径不可用、数据损失或无法继续验收，必须修复后才能关闭阶段。
- 重要：影响关键场景，本阶段修复，或明确延期并立项。
- 建议：体验或一致性改进，可记入 issues，不阻塞关闭。

修复后必须回归对应用例。

## 文档写作约定

- 对外文档用简体中文；组件名、API、代码标识保持原文。
- 使用既定文件名，不新增 `docs/23` 之类编号文件；不使用已废弃名称（根目录 `验收.md`、`测试验收.md`，里程碑 `验收.md`、`开发.md`、`审核.md`、`体验走查.md`）。`logs/` 下历史文件名保留不改。
- 里程碑目录 `序号-短主题`；issues 命名 `RIN-xx-短标题.md`，只写说明与结论。
- 配图放该里程碑 `assets/`，相对路径引用。
- 标题从一级标题（文档名）开始；`开发任务.md` 只写目标、范围、依赖、顺序，引用 Linear 编号，不贴实现代码。

## Git 约定

- 当前里程碑工作分支为 `feature_bot`；不要改 `master` 或 `feature_jove`（以里程碑 README 的最新说明为准）。
- 只做本地 commit，未经用户确认不 push。
- `feature_bot` 与 `feature_jove` 不同时修改同一份共用文档。

## 开工前检查

1. 确认自己的角色和被分派的任务；验收类角色未接到安排不开始。
2. 读 `docs/milestones/README.md` 找到当前里程碑，再读其 README、产品需求、交互设计。
3. 只在自己的写入范围内改文档；越界的问题记录并转交。
4. 完成后在自己的 `docs/logs/<角色>/` 记一条过程日志，并更新必要的索引（如 `docs/logs/README.md`）。
