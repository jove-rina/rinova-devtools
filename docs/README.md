# Rinova Devtools 文档

框架无关的前端调试面板，包名 `@rinova/devtools`（内核）、`@rinova/devtools-vue`（Vue 3 适配器）与 `@rinova/devtools-react`（React 18+ 适配器）。

## 阅读顺序

| 文档 | 内容 |
| --- | --- |
| [01 产品定义](./01-产品定义.md) | 定位、目标用户、能力清单、与参考实现的关系、不做什么 |
| [02 架构设计](./02-架构设计.md) | 分层、目录、挂载流程、Shadow DOM、事件模型、状态归属 |
| [03 配置与状态](./03-配置与状态.md) | 字段 schema、取值优先级、持久化键、运行时开关 |
| [04 插件开发](./04-插件开发.md) | 插件 API、上下文、Vue / React 子应用写法、事件契约 |
| [05 框架接入](./05-框架接入.md) | 原生、Vue、React、Svelte、SSR、生产隔离、自动化选择器 |
| [06 内置面板](./06-内置面板.md) | 六个内置面板的行为、限制与视觉规范 |
| [07 决策与路线图](./07-决策与路线图.md) | ADR、已知问题、v0.2 / v0.3 计划 |
| [08 测试计划与用例](./08-测试计划与用例.md) | 179 条自动化用例、Chrome 端到端断言、回归门槛 |
| [09 产品设计方案](./09-产品设计方案.md) | 易用性、扩展性、接入能力分析与演进方案 |
| [10 UX 与 UI 重设计方案](./10-UX与UI重设计方案.md) | 灵动开发探针悬浮球、低占地紧凑面板、内置面板优化与交互动效体系 |
| [11 Design Tokens 与主题规范](./11-Design-Tokens与主题规范.md) | 三层全量 Design Tokens 定义（Dark/Light）、组件变量、主题扩展 API 与硬编码清理 |
| [12 插件组件体系方案](./12-插件组件体系方案.md) | 官方面板域组件集、组件模型、popup 基建、P1/P2 范围与决策 |
| [13 内置组件审核报告](./13-内置组件审核报告.md) | 全量内置组件与框架适配层优缺点走查、共性缺陷分析与 P0–P3 优化优先级矩阵 |
| [14 P1 审核报告](./14-P1审核报告.md) | P1 落地后的代码审核结论（审核当时的条件通过与 I1–I3 记录；其后修复见《13》回写与提交 `59b89cb`） |
| [15 P1 验收测试报告](./15-P1验收测试报告.md) | 针对 `59b89cb` 的 P1 验收及 `f7063ae` 补回归：命令结果、覆盖率、人工结论与缺陷分级；首轮配图在 `docs/assets/p1-acceptance/`，补回归配图在 `docs/assets/p1-regression-f7063ae/` |
| [15 P1 验收测试用例](./15-P1验收测试用例.md) | 代码测试、已有 e2e 与 playground 人工步骤（首轮与 `f7063ae` 补回归结果均已回填） |
| [16 内置组件 API 与使用说明](./16-内置组件API与使用说明.md) | 已落地的组件 API、Vue / React 用法、以及 P1 明确留下的限制 |
| [17 P1 体验走查报告](./17-P1体验走查报告.md) | P1 相关界面的交互与可用性走查：阻塞 / 重要 / 建议分级，配图在 `docs/assets/p1-ux-walkthrough/` |
| [18 组件 API 速查](./18-组件API速查.md) | 官方内置组件的属性速查（含 P2 新增组件）；完整说明见《16》 |
| [19 P2 审核报告](./19-P2审核报告.md) | P2 落地后的代码审核结论（条件通过；功能基准为 `b2b019a`） |
| [20 P2 体验走查报告](./20-P2体验走查报告.md) | P2 相关界面的交互与可用性走查：阻塞 / 重要 / 建议分级，配图在 `docs/assets/p2-ux-walkthrough/`、`docs/assets/p2-ux-regression-u1-u2/`、`docs/assets/p2-ux-regression-u2-b4a7327/`、`docs/assets/p2-ux-regression-u3-7b05d00/` |
| [21 P2 体验问题 U1 / U2 审核报告](./21-P2-U1-U2审核报告.md) | U1 / U2 修复提交 `01fbd82` 的代码审核结论（通过） |
| [22 P2 验收测试报告](./22-P2验收测试报告.md) | 针对功能基准 `b2b019a` 的 P2 验收及 `01fbd82` 回归：命令结果、覆盖率、人工结论与缺陷分级。P2 验收尚未关闭（U2 补充页壳内裁切仍为打开的重要项）。首轮配图在 `docs/assets/p2-acceptance/`，回归配图在 `docs/assets/p2-regression-01fbd82/` |
| [22 P2 验收测试用例](./22-P2验收测试用例.md) | 代码测试、已有 e2e 与 playground 人工步骤（首轮与 `01fbd82` 回归结果均已回填） |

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

点击右下角悬浮球开关面板。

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
pnpm typecheck    # 四个 workspace 全量类型检查
pnpm test         # 当前为 core 211 + vue 19 + react 19，共 249 条
pnpm test:coverage
pnpm test:isolation
pnpm test:pack    # tarball / node16 类型消费者 / ESM 导入
pnpm test:csp     # 严格 CSP nonce 实机检查
pnpm test:e2e     # 真实 Chrome 跑三个示例
pnpm build        # core → vue → react 依次构建
pnpm verify       # build + typecheck + test
pnpm release      # verify + 全部发布前检查
```

完整用例与浏览器回归步骤见 [08-测试计划与用例](./08-测试计划与用例.md)。

## 工作日志

按天记录在 [logs/](./logs/README.md)，文件名 `YYYY-MM-DD.md`。当天开发日志：[2026-12-02](./logs/2026-12-02.md)；P2 审核日志：[2026-12-02 P2 审核](./logs/2026-12-02-P2审核.md)；P2 体验走查：[2026-12-02 P2 体验走查](./logs/2026-12-02-P2体验走查.md)；U1/U2 审核日志：[2026-12-02 P2 U1/U2 审核](./logs/2026-12-02-P2-U1-U2审核.md)；P2 测试验收：[2026-12-02 P2 测试验收](./logs/2026-12-02-P2测试验收.md)；此前：[2026-12-01](./logs/2026-12-01.md)、[P1 测试验收](./logs/2026-12-01-P1测试验收.md)、[P1 体验走查](./logs/2026-12-01-P1体验走查.md)。
