# 里程碑 5：设计升级与改版

> 状态：**需求 1–8 已全部完成开发（待测试验收）**（2026-12-05 立项，同日增补并完成需求 8 Playground 重构开发；工作分支 `feature_milestone_5`，日期按 Asia/Shanghai）。
> 本里程碑需求 1–7 的 [PRD.md](./PRD.md)、[设计规范.md](./设计规范.md) 及 40 份 SVG 设计稿已确认定稿并同步回写根目录设计基线（`docs/设计规范.md`、`docs/components/Toggle.md`、`docs/components/Table.md`）；需求 8「面向消费端的全新 Playground 重构设计」已完成设计规范（[设计规范.md](./设计规范.md) §7）、5 份 SVG 设计稿与全新重构实现，所有开发任务见 [开发任务.md](./开发任务.md)，现整体待测试工程师验收。

## 改版目标与视觉方向

- **视觉风格**：**精致极客暗黑风（Linear / Raycast 方向）**，同步提供高通透冷白 Light 模式与 5 套内置主题（`default` / `emerald` / `violet` / `amber` / `slate`）对称映射。
- **核心升级点**：
  1. **表面海拔阶梯重构**：拉开 `--rdt-inset`（`#090b0f`）→ `--rdt-bg`（`#0e1117`）→ `--rdt-surface`（`#141820`）→ `--rdt-surface-2`（`#1b212c`）→ `--rdt-surface-elevated`（`#181d26`）的光学层级，消除旧版偏灰混浊感。
  2. **1px 微高光与精制描边**：面板壳层、浮层、Section 卡片与主要按键顶部引入 `1px` 光学微高光 `--rdt-highlight-top` 与玻璃外轮廓 `--rdt-border-glass`，靠精细结构边界而非厚重阴影体现质感。
  3. **双环精确焦点系统**：采用 `1px --rdt-bg` 隔离内隙 + `2px --rdt-accent-border` 外环，确保键盘焦点在任意深浅底色与主题下锐利可辨。
  4. **壳层与像素角色融合**：保留无底板像素角色悬浮球（`faye` / `prince` / `princess` / `cat`），升级椭圆光学地影、右上角标切割描边与悬停毛玻璃快捷胶囊；优化顶栏、Icon Rail 与底栏信息密度。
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

### 四、全新 Playground 设计稿（5 份 SVG + 动效规范，需求 8 · 方案 B 极简版定稿）

| 编号 | 设计主题 | 说明 | 设计稿 / 文档 |
| --- | --- | --- | --- |
| **01** | 产品总览页 | 52px 轻顶栏（3 组控件）、居中 Hero、单块三端代码卡、无框细线入口、「外观」气泡与 Light 对照 | [01-overview.svg](./assets/playground-plan-b/01-overview.svg) |
| **02** | 接入指南页 | 两栏去 TOC、无框 6 篇目录、代码块内嵌三端 Tab、关键行高亮与现场验证 | [02-integration-guide.svg](./assets/playground-plan-b/02-integration-guide.svg) |
| **03** | 业务实战案例页 | 4 大案例轻切换、左侧极简业务触发按钮与折叠代码、右侧停靠真实 DevTools 面板联动 | [03-showcase-recipes.svg](./assets/playground-plan-b/03-showcase-recipes.svg) |
| **04** | 单组件独立文档页 | 34 组件四分组目录、居中单栏、「预览 / 代码」一体化实验台、单行核心开关与极简 API 表 | [04-component-doc.svg](./assets/playground-plan-b/04-component-doc.svg) |
| **05** | 全局检索与响应式 | `⌘K` 全站检索浮层（双焦点域隔离）及 1024px / 390px 断点极简适配 | [05-search-and-responsive.svg](./assets/playground-plan-b/05-search-and-responsive.svg) |
| **动效** | 交互体验与动效规范 | 克制动效 Token、逐模块微交互参数、减弱动效降级与静态验收 Demo | [Playground交互体验与动效规范.md](./Playground交互体验与动效规范.md) · [motion-demo.html](./assets/playground-plan-b/motion-demo.html) |

## 阶段推进与分工

| 角色 | 职责与交付 | 状态 |
| --- | --- | --- |
| **产品经理** | 产出并维护 [PRD.md](./PRD.md)（需求 1–8 已定稿）。归档时回写根目录 `PRD.md` | 需求 1–8 已写入 PRD；根目录回写待归档 |
| **设计师** | 需求 1–7 [设计规范.md](./设计规范.md) 与 40 份 SVG 设计稿已定稿并回写基线；需求 8 Playground 方案 B 极简版设计规范（§7）、5 份 SVG 与动效规范已定稿 | 需求 1–8 设计已定稿 |
| **开发工程师** | 拆解 [开发任务.md](./开发任务.md)，已完成需求 1–7 与需求 8（方案 B）实施及配套单测 | 需求 1–8 开发完成，待测试验收 |
| **测试工程师** | 需求 1–7 的 `测试用例.md` 与 E2E 脚本已编写、尚未执行；需求 8（Playground）用例与增量验收尚未编写。验收通过后更新 `功能验收.md` 并归档 | 待补需求 8 用例并执行验收 |
