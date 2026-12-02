# Rinova Devtools 文档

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
  产品需求.md               # 现行产品需求 / PRD 总览，产品维护
  交互设计.md               # 现行跨阶段交互原则和关键流程，UED 维护
  设计规范.md               # 现行视觉规范、Design Tokens 和主题，UED 维护
  架构设计.md               # 选型、架构、性能、风险，不含具体代码
  API与使用说明.md          # 现行 API 与使用说明，开发维护
  测试用例.md               # 现行长期回归用例
  验收规范.md               # 验收标准与规范（不是某次结论）
  components/               # 官方内置组件的交互与设计说明，UED 维护
    README.md               # 组件索引与维护约定
  logs/
    developer/              # 开发
    lead/                   # 主管
    test/                   # 测试
    check/                  # 验收角色（体验验收过程日志；历史文件名保留）
    product/                # 产品
    ued/                    # UED
    jove/                   # 仓库所有者的工作日志
  milestones/
    README.md               # 里程碑索引与状态
    1-内置组件/             # 当前里程碑（进行中，暂不归档）
```

changelog 放在仓库根目录的 `CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`，不放在 `docs/` 下。

## 文档规范

### 1. 写什么、不写什么

- 根目录只放现行基线，不写某次验收结论或过程日志。过时口径留在已归档里程碑，不要两份说法同时存在。
- `docs/components/` 是官方内置组件的交互与设计说明，由 UED 维护，每个组件一份文件。属性与接口以 `API与使用说明.md` 为准，字号、色值等以 `设计规范.md` 为准，跨组件流程以 `交互设计.md` 为准。目录名固定为 `components`，不要写成 `docs/组件/`。
- 根目录 `交互设计.md` 只写跨阶段交互原则和关键流程；视觉规范、Design Tokens 和主题写在 `设计规范.md`。里程碑用「交互设计」写该阶段的流程、状态和「好用」标准；若该阶段有视觉或 Token 变更，再补一份「设计规范」，否则只引用根目录那份。
- 里程碑只写该阶段的需求、设计、拆解、用例、结论和走查。完成后在该里程碑 `README.md` 标明已完成、日期和结论摘要，即归档。
- 日志只记过程，不替代正式文档。按角色目录、以日期命名，例如 `docs/logs/lead/2026-12-02.md`。群里只发总结。
- 里程碑里若有内容成为新基线，由对应负责人更新根目录那一份，不要复制出第二份现行文档。新增的长期回归用例，归档时由测试补进根目录 `测试用例.md`。

### 2. 命名与格式

- 对外文档用简体中文。组件名、API 和代码标识保持原文。
- 根目录和里程碑使用已定文件名，不再新增 `docs/23` 这类编号文件。
- 里程碑目录为 `序号-短主题`，如 `1-内置组件`。
- 根目录验收标准与规范的正式文件名为 `验收规范.md`，不再使用根目录 `验收.md`。根目录长期回归用例的正式文件名为 `测试用例.md`，不再使用根目录 `测试验收.md`。里程碑里的功能验收结论用 `功能验收.md`，用例用 `测试用例.md`，不再使用里程碑 `验收.md` 或 `测试验收.md`。里程碑开发任务拆解用 `开发任务.md`，工程审核记录用 `开发审核.md`，不再使用里程碑 `开发.md` 或 `审核.md`。`docs/logs/` 下的历史审核日志文件名保留不改。
- 里程碑里验收角色的正式文档文件名为 `体验验收.md`，不再使用 `体验走查.md`。`docs/logs/check/` 下的历史日志文件名和当时的走查叙述保留不改。
- `issues/` 命名为 `RIN-xx-短标题.md`，只写说明和结论，进度以 Linear 为准，不和 `开发任务.md` 重复列任务。
- 配图放该里程碑 `assets/`，文内用相对路径引用。
- 标题层级从一级标题（文档名）开始，日期按 Asia/Shanghai（CST）记录。

### 3. 归属与协作

| 文档 | 负责人 |
| --- | --- |
| 产品需求.md（根目录与里程碑） | 产品 |
| 交互设计.md（根目录与里程碑） | UED |
| 设计规范.md（根目录；里程碑仅在该阶段有视觉或 Token 变更时才写） | UED |
| components/（官方内置组件交互与设计，目录名不要写成 组件/） | UED |
| 架构设计.md | 开发维护，主管审核选型 |
| API与使用说明.md | 开发 |
| 测试用例.md、验收规范中的功能条款、里程碑功能验收.md | 测试 |
| 验收规范中的产品条款、里程碑产品验收.md | 产品 |
| 验收规范中的走查条款、体验验收.md | 验收角色 |
| 开发任务.md | 开发 |
| 审核记录（里程碑 `开发审核.md`） | 主管 |
| docs README 与目录约定 | 主管 |

- 各写各的日志目录，不改他人文档。
- 谁改了对外接口，就在同一份提交里更新 `API与使用说明.md` 和仓库根目录的 changelog，不把过程写进 API 文档。
- 设计或 UI 有变更，先改对应的交互设计、设计规范或 `docs/components/` 下的组件文档再落地。产品验收提出的设计问题由 UED 回写进对应文档，不散落在功能验收、体验验收或产品验收里。
- `feature_bot` 和 `feature_jove` 不要同时改同一份共用文档。`jove` 只写 `docs/logs/jove/`。
- 里程碑 `开发任务.md` 只写任务拆解（目标、范围、依赖、顺序），引用 Linear 编号，不贴实现代码。

### 4. 里程碑收尾顺序

1. 测试主笔 `功能验收.md`（是否达到功能标准，不写进产品验收或体验验收）。
2. 验收角色写 `体验验收.md`（只评好不好用；问题按阻塞 / 重要 / 建议分级，写清模块、场景、现象、为何影响使用、建议改法；未接到安排不开始走查）。
3. 产品再写 `产品验收.md`（目标是否达成、设计或 UI 是否合理）。
4. 需要跟进的条目进入 `issues/`，进度以 Linear 为准。
5. 全部完成且可以归档时，在该里程碑 `README.md` 写明已完成。

### 5. 阅读入口

| 文档 | 内容 |
| --- | --- |
| [产品需求](./产品需求.md) | 现行产品需求总览 |
| [交互设计](./交互设计.md) | 现行跨阶段交互原则和关键流程 |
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
