# 里程碑 5：设计升级与改版

> 本目录已归档，只作参考。现行规则以 `docs/` 根目录基线为准。
> 状态：**已完成并归档（2026-12-06，测试阶段按仓库所有者指示标记为跳过）**（2026-12-05 立项，2026-12-06 收口归档；工作分支 `feature_milestone_5`，日期按 Asia/Shanghai）。
> 本里程碑需求 1–8、新增默认形象 `bot`、网络详情 5 页签卡片、表格工程网格与设置分组卡片均已完成开发与设计定稿；消费端 Playground 已清理全部内部文档引用与过期描述，代码过期类型与死样式已完成治理；最终结论与基线回写见文末「归档结论（2026-12-06）」。

## 归档结论（2026-12-06）

- **测试阶段决定**：按仓库所有者指示，里程碑 5 测试验收阶段标记为**跳过**。归档前已完成三包与 Playground 构建（`pnpm build` / `@rinova/devtools-playground build`）、全仓库静态类型检查（`pnpm typecheck`）与 Playground/基线文档静态引用扫描，并已修复 M5 改版遗留的旧断言/用例漂移，使 `pnpm test`（core 666 项 / vue 38 项 / react 33 项）全部通过；E2E 与完整测试工程师验收阶段按指示跳过。
- **基线同步情况**：
  - 产品规则已回写 [docs/PRD.md](../../PRD.md)。
  - 设计与组件/框架/页面规范已回写 [docs/设计规范.md](../../设计规范.md)、[docs/components/README.md](../../components/README.md)（36 个组件，新增 `Mascot.md` 与 `SegmentedTabs.md`，自包含化 `Toggle.md` 与 `Table.md`）、[docs/frameworks/Launcher.md](../../frameworks/Launcher.md)、[docs/pages/设置.md](../../pages/设置.md) 与 [docs/pages/网络详情.md](../../pages/网络详情.md)。
  - 架构、API 与更新日志已同步至 [docs/架构设计.md](../../架构设计.md)、[docs/API与使用说明.md](../../API与使用说明.md)、[CHANGELOG.md](../../../CHANGELOG.md) 与 [CHANGELOG.zh-CN.md](../../../CHANGELOG.zh-CN.md)。
- **Playground 与过期治理**：`examples/playground/` 已移除全部 `M5`/设计方案编号/`docs/` 路径引用、修正组件总数（36）及错误 API 示例；代码侧移除已失效的 `@deprecated` 选项（`dock`/`density`/`width`/`minWidth`/`maxWidth`）、未使用类型（`DockSide`/`DevtoolsDensity`/`DevtoolsBuiltinTheme`）、死 CSS 规则与未使用的 10 个 i18n 键。
- **归档日志**：[2026-12-06-里程碑5归档.md](../../logs/owner/2026-12-06-里程碑5归档.md)。

## 改版目标与视觉方向

- **视觉风格**：**精致极客暗黑风（Linear / Raycast 方向）**，同步提供高通透冷白 Light 模式与 5 套内置主题（`default` / `emerald` / `violet` / `amber` / `slate`）对称映射。
- **核心升级点**：
  1. **表面海拔阶梯重构**：拉开 `--rdt-inset`（`#090b0f`）→ `--rdt-bg`（`#0e1117`）→ `--rdt-surface`（`#141820`）→ `--rdt-surface-2`（`#1b212c`）→ `--rdt-surface-elevated`（`#181d26`）的光学层级，消除旧版偏灰混浊感。
  2. **1px 微高光与精制描边**：面板壳层、浮层、Section 卡片与主要按键顶部引入 `1px` 光学微高光 `--rdt-highlight-top` 与玻璃外轮廓 `--rdt-border-glass`，靠精细结构边界而非厚重阴影体现质感。
  3. **双环精确焦点系统**：采用 `1px --rdt-bg` 隔离内隙 + `2px --rdt-accent-border` 外环，确保键盘焦点在任意深浅底色与主题下锐利可辨。
  4. **壳层与像素角色融合**：保留无底板像素角色悬浮球，新增 **`bot`（精密悬浮探针）并设为新默认形象**（`bot` 默认 / `faye` / `prince` / `princess` / `cat` 共 5 位），升级椭圆光学地影、右上角标切割描边与悬停毛玻璃快捷胶囊；优化顶栏、Icon Rail 与底栏信息密度。
  5. **收口历史设计遗留项**：
     - **S1 / S7 只读态升级**：微凹底 + `1px dashed` 精致虚线描边 + 默认光标，保持 `opacity: 1` 高可读，下拉/日历浮层内保留「只读」弱标签。
     - **S2 Button 确认态防跳变**：原文案与确认文案网格叠层占位，按钮宽度锁死不挤动同行控件，底部 `2px` 线性倒计时条。
     - **S3 Table 列设置可见入口**：表头右侧常驻精简低干扰列设置图标按钮（保留右键与 `Shift+F10` 入口）。
     - **S6 JsonView 分页定高**：分页态树区定高 + 固定底部分页栏，翻页不跳高。
     - **N1 滚动条主题化**：全组件采用 `6px` 细轨透明滑块 Token，彻底消除深色模式下亮白滚动条。

## 交付物清单（全部以 SVG 呈现）

### 一、设计规范与总览

| 文档 / 设计稿 | 说明 | 链接 |
| --- | --- | --- |
| 产品需求文档（PRD） | 需求 1–8 业务规则与收口口径（定稿）；需求 8 为方案 B（极简版）Playground 重构 | [PRD.md](./PRD.md) |
| 改版设计规范 | Token 升级表、Toggle 逐态表、视觉原则、Playground 方案 B 规范 | [设计规范.md](./设计规范.md) |
| **框架设计规范明细** | **4 大框架**（壳层停靠、悬浮球角色、CommandPalette、ListNavigation）逐项实现规格 | [框架设计规范明细.md](./框架设计规范明细.md) |
| **BOT 新默认形象规范** | 新增 `bot`（方案 A · 精密悬浮探针）16×16 像素原画、5 主题 LED 联动、6 态反应与默认形象变更规范 | [BOT形象设计规范.md](./BOT形象设计规范.md) · [bot-mascot-demo.html](./assets/bot-mascot-demo.html) |
| **组件设计规范明细** | **全量 34 个内置组件**逐一 Token、高光、双环焦点、状态矩阵与收口实现规格 | [组件设计规范明细.md](./组件设计规范明细.md) |
| 设计系统与 Token 总览 | 表面海拔、5 主题矩阵、排版阶梯、双环焦点、滚动条 | [overview-design-system.svg](./assets/overview-design-system.svg) |
| 新版面板全景与 6 页预览 | 完整面板壳层 + 配置/网络/存储/日志/快捷操作/设置全景 | [overview-panel-pages.svg](./assets/overview-panel-pages.svg) |

### 二、框架设计稿（4 份）

| 框架 | 说明 | 设计稿 |
| --- | --- | --- |
| 壳层与多形态停靠 | 右/左/底停靠、Float 浮动窗、Maximize 避让、窄屏 Sheet、拖拽边高亮 | [ShellAndDocking.svg](./assets/frameworks/ShellAndDocking.svg) |
| 悬浮球与像素角色 | 4 角色原画、地影升级、5 态情绪/反应、快捷胶囊、角标与品牌标同步 | [LauncherAndMascot.svg](./assets/frameworks/LauncherAndMascot.svg) |
| CommandPalette | 状态栏键帽入口、88%≤560px 浮层、分组高亮、两段式危险倒计时 | [CommandPalette.svg](./assets/frameworks/CommandPalette.svg) |
| ListNavigation | 焦点行双环、当前行底色、级别竖条、行内按钮退让、双列快捷操作 | [ListNavigation.svg](./assets/frameworks/ListNavigation.svg) |

### 三、内置组件设计稿（34 份，一组件一 SVG）

| 分类 | 组件列表（点击查看对应 SVG） |
| --- | --- |
| **表单控件（15）** | [Button](./assets/components/Button.svg) · [Input](./assets/components/Input.svg) · [Textarea](./assets/components/Textarea.svg) · [Tag](./assets/components/Tag.svg) · [Segmented](./assets/components/Segmented.svg) · [Switch](./assets/components/Switch.svg) · [Toggle](./assets/components/Toggle.svg) · [Checkbox](./assets/components/Checkbox.svg) · [Radio](./assets/components/Radio.svg) · [CheckboxGroup](./assets/components/CheckboxGroup.svg) · [RadioGroup](./assets/components/RadioGroup.svg) · [Select](./assets/components/Select.svg) · [MultiSelect](./assets/components/MultiSelect.svg) · [DatePicker](./assets/components/DatePicker.svg) · [Field](./assets/components/Field.svg) |
| **数据展示（6）** | [Table](./assets/components/Table.svg) · [JsonView](./assets/components/JsonView.svg) · [KeyValue](./assets/components/KeyValue.svg) · [CodeEditor](./assets/components/CodeEditor.svg) · [Tabs](./assets/components/Tabs.svg) · [Empty](./assets/components/Empty.svg) |
| **布局（9）** | [Toolbar](./assets/components/Toolbar.svg) · [StatusBar](./assets/components/StatusBar.svg) · [TitleBar](./assets/components/TitleBar.svg) · [WindowControls](./assets/components/WindowControls.svg) · [SideNav](./assets/components/SideNav.svg) · [Section](./assets/components/Section.svg) · [ScrollArea](./assets/components/ScrollArea.svg) · [Splitter](./assets/components/Splitter.svg) · [Grid](./assets/components/Grid.svg) |
| **浮层（4）** | [Tooltip](./assets/components/Tooltip.svg) · [Popover](./assets/components/Popover.svg) · [ContextMenu](./assets/components/ContextMenu.svg) · [Dialog](./assets/components/Dialog.svg) |

### 四、全新 Playground 设计稿与规范（需求 8 · 方案 E 瑞士建筑网格版终版定稿）

| 编号 | 设计主题 | 说明 | 设计稿 / 文档 |
| --- | --- | --- | --- |
| **终版规范** | **方案 E（瑞士建筑网格版）设计规范** | **定稿规范**：50/50 零外层滚动分栏、44px+36px 双层瑞士顶栏、5 主题×深浅自适应选中态、全站统一 `.code-pane`、中英双语、4 像素角色总览舞台与无闪烁微动效 | [Playground方案E设计规范.md](./Playground方案E设计规范.md) |
| **交互原型** | **方案 E 交互验收原型** | 可直接在浏览器验收全部 5 套主题 × 深浅模式、中英文、34 组件矩阵与三端代码联动的静态 Demo | [playground-swiss-demo.html](./assets/playground-swiss-demo.html) |
| **动效基线** | 交互体验与动效规范 | 克制动效 Token、逐模块微交互参数与减弱动效降级规范 | [Playground交互体验与动效规范.md](./Playground交互体验与动效规范.md) |
| **前期留档** | 方案 B（极简版）5 份 SVG 参考稿 | 早期极简单栏版参考视觉稿（总览 / 指南 / 案例 / 组件 / 检索响应式） | [01](./assets/playground-plan-b/01-overview.svg) · [02](./assets/playground-plan-b/02-integration-guide.svg) · [03](./assets/playground-plan-b/03-showcase-recipes.svg) · [04](./assets/playground-plan-b/04-component-doc.svg) · [05](./assets/playground-plan-b/05-search-and-responsive.svg) |

## 阶段推进与分工

| 角色 | 职责与交付 | 状态 |
| --- | --- | --- |
| **产品经理** | 产出并维护 [PRD.md](./PRD.md)（需求 1–8 已定稿）并回写根目录 `PRD.md` | 已完成并回写基线 |
| **设计师** | 需求 1–8 设计规范、SVG 设计稿与原型已定稿，并回写根目录设计/组件/框架/页面基线 | 已完成并回写基线 |
| **开发工程师** | 拆解 [开发任务.md](./开发任务.md)，完成需求 1–8（M5-T1～T15）、Playground 去内链治理、过期清理与 API/架构/Changelog 同步 | 已完成并回写基线 |
| **测试工程师** | 需求 1–7 的 `测试用例.md` 与 E2E 脚本已编写 | 已跳过（经仓库所有者确认） |
| **仓库所有者** | 核验归档条件、标记测试跳过、汇总基线同步与归档记录 | 已归档（2026-12-06） |
