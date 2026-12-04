# Rinova DevTools 文档

框架无关的前端调试面板，包名 `@rinova/devtools`（内核）、`@rinova/devtools-vue`（Vue 3 适配器）与 `@rinova/devtools-react`（React 18+ 适配器）。

本文说明文档目录的用法、约定和规范。根目录只放现行基线；各内置组件的交互与设计说明写入 `components/`；过程记录按角色写入 `logs/`；阶段性工作写入 `milestones/`。

## 30 秒上手

```bash
pnpm install
pnpm dev          # 打开 http://localhost:5178 观看演示
```

```ts
import { createDevtools } from '@rinova/devtools'

createDevtools({
  appName: 'My App',
  enabled: import.meta.env.DEV,
  config: [
    { key: 'apiBase', type: 'text', label: 'API 地址' },
    { key: 'debugAb', type: 'switch', label: 'AB 调试' }
  ]
}).mount()
```

点击左下角悬浮球开关面板。

## 目录结构

```
docs/
  README.md                 # 本文件：用法、约定、规范
  PRD.md                    # 现行产品需求文档（需求 + 交互），产品经理维护
  设计规范.md               # 现行视觉规范、Design Tokens 和主题，设计师维护
  架构设计.md               # 选型、架构、性能、风险，不含具体代码
  API与使用说明.md          # 现行 API 与使用说明，开发工程师维护
  测试用例.md               # 现行长期回归用例，测试工程师维护
  验收规范.md               # 验收标准与规范（不是某次结论）
  components/               # 官方内置组件的交互与设计说明，设计师维护
    README.md               # 组件索引与维护约定
  pages/                    # 页面的设计说明（按页面一份），设计师维护
  frameworks/               # 框架的设计说明（面板壳层、停靠与布局骨架等），设计师维护
  logs/
    product/                # 产品经理
    designer/               # 设计师（原 ued/，历史文件名保留）
    developer/              # 开发工程师
    test/                   # 测试工程师
    jove/                   # 仓库所有者的工作日志
    lead/                   # 历史目录（旧「主管」角色），不再新增
    check/                  # 历史目录（旧「验收角色」走查日志），不再新增
  milestones/
    README.md               # 里程碑索引与状态
```

changelog 放在仓库根目录的 `CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`，不放在 `docs/` 下。

## 文档规范

### 1. 写什么、不写什么

- 根目录只放现行基线，不写某次验收结论或过程日志。过时口径留在已归档里程碑，不要两份说法同时存在。
- `PRD.md` 是产品需求文档，只写业务与产品层面的内容（需求、流程、状态、体验约定），不写实现代码。视觉规范、Design Tokens 和主题写在 `设计规范.md`。
- `docs/components/` 是官方内置组件的交互与设计说明，由设计师维护，每个组件一份文件。属性与接口以 `API与使用说明.md` 为准，字号、色值等以 `设计规范.md` 为准，跨组件流程以 `PRD.md` 为准。目录名固定为 `components`，不要写成 `docs/组件/`。
- 里程碑用 `PRD.md` 写该阶段的需求与交互；若该阶段有视觉或 Token 变更，再补一份 `设计规范.md`，否则只引用根目录那份。
- 里程碑只写该阶段的 PRD、设计、拆解、用例和结论。完成后在该里程碑 `README.md` 标明已完成、日期和结论摘要，即归档。
- 日志只记过程，不替代正式文档。按角色目录、以日期命名，例如 `docs/logs/developer/2026-12-04.md`。群里只发总结。
- 里程碑里若有内容成为新基线，由对应负责人更新根目录那一份，不要复制出第二份现行文档。新增的长期回归用例，归档时由测试补进根目录 `测试用例.md`。

### 2. 命名与格式

- 对外文档用简体中文。组件名、API 和代码标识保持原文。
- 根目录和里程碑使用已定文件名：根目录 `PRD.md`、`设计规范.md`、`架构设计.md`、`API与使用说明.md`、`测试用例.md`、`验收规范.md`；里程碑 `PRD.md`、`设计规范.md`（有视觉变更时）、`开发任务.md`、`测试用例.md`、`功能验收.md`。不再新增 `docs/23` 这类编号文件；根目录 `产品需求.md`、`交互设计.md` 已合并为 `PRD.md`。
- 里程碑目录为 `序号-短主题`，如 `1-内置组件`。
- 里程碑 1–3 按当时约定归档，目录里的 `产品需求.md`、`交互设计.md`、`体验验收.md`、`产品验收.md`、`开发审核.md` 等文件名是历史记录，保留不改。`docs/logs/` 下历史文件名同样保留。
- `issues/` 命名为 `RIN-xx-短标题.md`，只写说明和结论，进度以 Linear 为准，不和 `开发任务.md` 重复列任务。
- 配图放该里程碑 `assets/`，文内用相对路径引用。
- 标题层级从一级标题（文档名）开始，日期按 Asia/Shanghai（CST）记录。

### 3. 归属与协作

| 文档 | 负责人 |
| --- | --- |
| PRD.md（根目录与里程碑） | 产品经理 |
| 设计规范.md（根目录；里程碑仅在该阶段有视觉或 Token 变更时才写） | 设计师 |
| components/（官方内置组件交互与设计，目录名不要写成 组件/） | 设计师 |
| pages/、frameworks/（页面与框架设计说明） | 设计师 |
| 架构设计.md | 开发工程师 |
| API与使用说明.md | 开发工程师 |
| 开发任务.md | 开发工程师 |
| 测试用例.md、验收规范、里程碑功能验收.md、issues/ | 测试工程师 |
| docs README 与目录约定 | 全员可提修改，jove 确认 |

- 各写各的日志目录，不改他人文档。
- 谁改了对外接口，就在同一份提交里更新 `API与使用说明.md` 和仓库根目录的 changelog，不把过程写进 API 文档。
- 设计或 UI 有变更，先改对应的设计规范或 `docs/components/` 下的组件文档再落地；交互流程的变更先写进 PRD 再落地。
- `feature_bot` 和 `feature_jove` 不要同时改同一份共用文档。`jove` 只写 `docs/logs/jove/`。
- 里程碑 `开发任务.md` 只写任务拆解（目标、范围、依赖、顺序），引用 Linear 编号，不贴实现代码。

### 4. 工作流程

1. 产品经理梳理需求形成 PRD（含交互描述）。
2. 涉及 UI / 视觉变更时，设计师按设计规范开展工作，更新 `设计规范.md` 或 `docs/components/`。
3. 开发工程师完成架构设计、API 与使用说明、开发任务拆解，并实现核心功能、编写单元测试。开发不做功能自测与验收，任务完成后交测试；多个任务互无冲突时可并行。
4. 测试工程师编写测试用例（单元、E2E、功能、回归），做增量功能验收与回归验收：关键路径 e2e（持续卡住可标记跳过并写明原因）、人工走查关键路径，缺陷提交到 `issues/`。
5. 开发按 `issues/` 修复缺陷并回归对应单测，测试回归验收后关闭该缺陷。
6. 功能验收通过后在里程碑 `README.md` 标明完成即归档；新增的长期回归用例补进根目录 `测试用例.md`。

### 5. 阅读入口

| 文档 | 内容 |
| --- | --- |
| [PRD](./PRD.md) | 现行产品需求与交互规范 |
| [设计规范](./设计规范.md) | 现行视觉规范、Design Tokens 和主题 |
| [组件](./components/README.md) | 官方内置组件的交互与设计说明 |
| [架构设计](./架构设计.md) | 选型、架构、性能、风险 |
| [API 与使用说明](./API与使用说明.md) | 现行 API、配置、框架接入与使用说明 |
| [测试用例](./测试用例.md) | 现行长期回归用例 |
| [验收规范](./验收规范.md) | 验收标准与规范 |
| [里程碑索引](./milestones/README.md) | 各阶段工作与归档状态 |
| [工作日志](./logs/README.md) | 按角色分目录的过程记录 |

## 仓库结构

```
packages/core     @rinova/devtools       内核（无框架依赖）
packages/vue      @rinova/devtools-vue   Vue 3 适配器
packages/react    @rinova/devtools-react React 适配器
examples/playground                     Vue 3 演示 + 纯 DOM（/vanilla.html）+ React（/react.html）
docs                                    本目录
```

## 验证命令

```bash
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm test:isolation
pnpm test:pack
pnpm test:csp
pnpm test:e2e
pnpm build
pnpm verify       # build + typecheck + test
pnpm release      # verify + 全部发布前检查
```
