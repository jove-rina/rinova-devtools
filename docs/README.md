# Rinova DevTools 文档

框架无关的前端调试面板，包名 `@rinova/devtools`（内核）、`@rinova/devtools-vue`（Vue 3 适配器）与 `@rinova/devtools-react`（React 18+ 适配器）。

根目录除 `milestones/` 和 `logs/` 以外是现行基线，也是唯一现行契约。进行中的工作在 `milestones/`。日志只记过程，不替代正式文档。已归档里程碑只作参考。基线自己写明现行规则，不靠归档里程碑补口径。

哪几个角色参与某一个里程碑，写在该里程碑 README，不在本文固定。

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
  README.md                 # 本文件：基线原则、目录、归属、阅读顺序
  PRD.md                    # 现行产品需求，产品经理维护
  设计规范.md               # 现行视觉规范、Design Tokens 和主题，设计师维护
  design/                   # 动效、文案膨胀和设计稿
  demos/                    # 可运行 Demo。目前尚无
  components/               # 官方内置组件的交互与设计说明，设计师维护
  pages/                    # 页面设计说明
  frameworks/               # 壳层、悬浮球、命令面板和列表导航
  架构设计.md               # 选型、架构、性能、风险，不含具体代码
  API与使用说明.md          # 现行 API 与使用说明，开发工程师维护
  测试用例.md               # 长期回归用例。执行结论不写在这里
  测试报告.md               # 被接受的测试报告。目前尚无
  验收规范.md               # 三套测试怎么执行、什么结论可以归档
  logs/
    product/                # 产品经理
    designer/               # 设计师
    developer/              # 开发工程师
    tester/                 # 测试工程师
    owner/                  # 仓库所有者
    lead/                   # 历史目录（旧「主管」），不在本次流程里
    check/                  # 历史目录（旧「验收角色」），不在本次流程里
  milestones/
    README.md               # 索引：有没有进行中的里程碑，归档在哪
```

changelog 在仓库根目录的 `CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`。

## 归属

| 文档 | 负责人 |
| --- | --- |
| `PRD.md`、里程碑 `PRD.md` | 产品经理 |
| `设计规范.md`、`design/`、`demos/`、`components/`、`pages/`、`frameworks/`、里程碑设计文档与 `assets/` | 设计师 |
| `架构设计.md`、`API与使用说明.md`、里程碑 `开发任务.md`、changelog | 开发工程师 |
| `测试报告.md`、`测试用例.md`、`验收规范.md`、里程碑 `测试报告.md` | 测试工程师 |
| 里程碑归档记录 | 仓库所有者 |

`logs/lead/` 和 `logs/check/` 不在本次流程里。文件保留，不再新增。

## 阅读顺序

| 文档 | 内容 |
| --- | --- |
| [PRD](./PRD.md) | 现行产品需求与交互 |
| [设计规范](./设计规范.md) | Design Tokens 和主题 |
| [设计稿与动效](./design/README.md) | 动效、文案膨胀和设计稿 |
| [组件](./components/README.md) | 官方内置组件的交互与设计 |
| [框架](./frameworks/README.md) | 壳层、悬浮球、命令面板和列表导航 |
| [页面](./pages/README.md) | 页面设计说明 |
| [Demo](./demos/README.md) | 定稿 Demo。目前尚无 |
| [架构设计](./架构设计.md) | 选型、架构、性能、风险 |
| [API 与使用说明](./API与使用说明.md) | 现行 API、配置、框架接入与使用说明 |
| [测试用例](./测试用例.md) | 长期回归用例 |
| [测试报告](./测试报告.md) | 被接受的测试报告。目前尚无 |
| [验收规范](./验收规范.md) | 三套测试与归档结论 |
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

谁执行哪一组命令，见 [验收规范](./验收规范.md)。
