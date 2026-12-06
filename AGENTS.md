# AGENTS.md

本文给在本仓库工作的 AI 代理（和新成员）看。先看里程碑 README 里的参与角色，再按该角色的边界读写文档和代码。文档体系见 [docs/README.md](./docs/README.md)。

## 项目概览

框架无关的前端调试面板。pnpm monorepo，Node >= 22.12，pnpm 12。

```
packages/core     @rinova/devtools        内核（无框架依赖）
packages/vue      @rinova/devtools-vue    Vue 3 适配器
packages/react    @rinova/devtools-react  React 18+ 适配器
examples/playground                       面向消费端的交互式文档与组件 / 插件 / API 演练场（/）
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

`pnpm test` 覆盖单元测试，以及写在同一套 Vitest 里的功能用例。`pnpm test:e2e` 是端到端测试。仓库没有单独的功能测试命令。

## 角色范围

哪几个角色参与某一个里程碑，写在该里程碑 README 的「参与角色」，不在这里固定。没被选中的角色不进入该里程碑，不建该角色的文档。

| 角色 | 写入范围 | 不写 |
| --- | --- | --- |
| 产品经理 | 里程碑 `PRD.md`，`docs/logs/product/`。归档时才把 PRD 同步到 `docs/PRD.md` | 实现代码、设计稿、交互和 Demo、测试脚本 |
| 设计师 | 里程碑阶段设计文档，`assets/` 中的设计稿和 Demo，`docs/logs/designer/`。归档时才把定稿同步到设计基线（`docs/设计规范.md` 与 `docs/design/`） | PRD、实现代码、测试脚本。归档前不改基线设计文档 |
| 开发工程师 | 代码，里程碑 `开发任务.md`，`docs/架构设计.md`，`docs/API与使用说明.md`，`CHANGELOG.md`，`docs/logs/developer/`。测试工程师也参与时，另写单元测试、功能测试和 E2E 脚本 | PRD、设计稿、交互和 Demo。不执行三套测试，不写测试报告 |
| 测试工程师 | 里程碑 `测试报告.md`，`docs/logs/tester/`。归档时把测试报告覆盖到 `docs/测试报告.md` | PRD、设计稿、实现代码和测试脚本。不跳过单元测试和功能测试 |
| 仓库所有者 | 里程碑 README 中的归档记录，`docs/logs/owner/` | 不默认改写各角色的正式文档 |

各写各的日志目录，不改他人日志和他人负责的文档。发现别的角色的文档有问题，写进自己的日志，交给该角色，不直接改。

`docs/logs/lead/`、`docs/logs/check/` 是历史目录，不在本次流程里，不删除，也不再新增。

## 阶段顺序

选中的角色按这个顺序交接：产品 → 设计 → 开发 → 测试 → 归档。没选中的阶段整段跳过，上一份产出交给下一个选中的角色。

1. 产品。PRD 只写业务规则、交互流转、状态和待确认问题。本阶段要用的待确认项未关闭前，后面的角色不开工。
2. 设计。做设计、交互和 Demo。探索稿放里程碑 `assets/`。
3. 开发。按已有的 PRD、设计稿和 Demo 实现。同一次更新架构设计、API 与使用说明、`CHANGELOG.md`。测试工程师也参与时，补齐三套脚本。交接前只跑静态检查。
4. 测试。执行 `pnpm test` 与 `pnpm test:e2e`。失败则反馈开发；开发修复后交回，测试复测。完成后写里程碑 `测试报告.md`。
5. 归档。仓库所有者指示后，把选中角色的最终结果同步到基线。

开发和测试都参与时，开发工程师在交接完成前不运行 `pnpm test`、`pnpm test:coverage` 和 `pnpm test:e2e`。静态检查是 `pnpm typecheck`，与构建相关时加 `pnpm build`。

## 变更顺序

1. 产品规则变更：先写进 PRD，再改设计或代码。
2. 设计、交互或 Demo 变更：先改设计和原型，再改代码。
3. 实现引起的使用方式、数据契约或架构变化：同一次更新 API 与使用说明、架构设计和 `CHANGELOG.md`。测试工程师也参与时，测试脚本随这次实现一起提交。
4. 测试失败：先改代码或脚本，再交测试复测。除符合跳过条件的 E2E 外，不把失败记成通过。跳过条件见 [docs/验收规范.md](./docs/验收规范.md)。
5. 归档：选中角色的最终结果同步进基线。基线只保留这一份现行结果。

## 文档结构

- `docs/` 根目录除 `milestones/` 和 `logs/` 以外是现行基线，也是唯一现行契约。进行中的里程碑不是现行契约。
- 进行中的工作写在 `docs/milestones/<序号-短主题>/`。已归档里程碑只作参考，结论不回改。
- 基线自己写明现行规则，不靠引用归档里程碑补口径。
- 日志只记过程，不替代正式文档。路径是 `docs/logs/product/`、`designer/`、`developer/`、`tester/`、`owner/`。文件名 `YYYY-MM-DD.md` 或 `YYYY-MM-DD-主题.md`。日期按 Asia/Shanghai。
- changelog 在仓库根目录 `CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`。

当前里程碑状态以 [docs/milestones/README.md](./docs/milestones/README.md) 为准。

## 文档写作约定

- 对外文档用简体中文；组件名、API、代码标识保持原文。
- 里程碑目录命名为 `序号-短主题`。文内用相对路径引用。
- `开发任务.md` 只写目标、范围、依赖、顺序、ownership、状态。测试工程师也参与时才写测试命令。不贴实现代码。
- 架构设计不贴实现代码。PRD 不写实现方案。
- 配图放该里程碑 `assets/`，相对路径引用。
- 里程碑 1–3 的历史文件名保留不改。

## Git 约定

- 发布基线是 `master`。里程碑实现从 `master` 切出 `feature_milestone_<序号>`。
- 不要改 `master` 或 `feature_jove`。`feature_bot` 与 `feature_jove` 不同时修改同一份共用文档。
- 只做本地 commit，未经用户确认不 push。
- 当前进行中的里程碑和分支以 [docs/milestones/README.md](./docs/milestones/README.md) 为准。
