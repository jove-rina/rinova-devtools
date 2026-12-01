# 11 Design Tokens 与主题规范

> `@rinova/devtools` 全量设计令牌（Design Tokens）与主题系统单一事实来源（Single Source of Truth）。
> 与 [10 UX 与 UI 重设计方案](./10-UX与UI重设计方案.md) 配套，确保所有内核组件、悬浮球、面板与第三方业务插件均可完全通过 CSS 变量换肤，**零视觉硬编码、零遗漏**。

---

## 1. Token 架构与命名规范

### 1.1 三层 Token 模型

```
┌──────────────────────────────────────────────────────────────────────┐
│ Tier 3 · 组件级 Tokens（Component Tokens）                            │
│   --rdt-launcher-bg / --rdt-panel-radius / --rdt-switch-thumb …     │
│   面向精细化定制，默认全部引用 Tier 2 语义变量，主题作者按需覆盖          │
├──────────────────────────────────────────────────────────────────────┤
│ Tier 2 · 语义级 Tokens（Semantic Tokens）  ◄── 主题切换核心层          │
│   --rdt-bg / --rdt-text / --rdt-accent / --rdt-ok / --rdt-http-get … │
│   颜色、状态、开发领域色、排版、间距、密度、圆角、阴影、动效、层级        │
├──────────────────────────────────────────────────────────────────────┤
│ Tier 1 · 基础标尺（Scale & Reference，Less 内部或只读常量）             │
│   字号梯度、间距 4px 基准网格、缓动曲线常量                             │
└──────────────────────────────────────────────────────────────────────┘
```

### 1.2 命名规范与作用域

- **统一前缀**：`--rdt-`（Rinova DevTools），全部定义在 Shadow DOM 根节点 `.rdt-root` 上，天然与宿主页面 CSS 隔离。
- **命名语法**：`--rdt-<domain>-<role>[-<variant>][-<state>]`
  - 示例：`--rdt-accent-hover`、`--rdt-error-soft`、`--rdt-http-post`、`--rdt-launcher-border-hover`、`--rdt-duration-fast`。
- **主题切换选择器**：
  - 默认深色：`.rdt-root`（等价 `.rdt-root[data-theme='dark']`）
  - 内置浅色：`.rdt-root[data-theme='light']`
  - 自定义主题：`.rdt-root[data-theme='<theme-id>']`
  - 视图大小三档切换：`.rdt-root[data-size='sm']`（小）· `.rdt-root[data-size='md']`（默认）· `.rdt-root[data-size='lg']`（大）

---

## 2. 全量 Design Tokens 定义表

### 2.1 品牌与强调色（Brand & Accent）

| Token | 用途说明 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-accent` | 主强调色（主按钮、激活指示条、Switch 开启） | `#3b82f6` | `#2563eb` |
| `--rdt-accent-hover` | 主强调色 hover 态 | `#60a5fa` | `#1d4ed8` |
| `--rdt-accent-active` | 主强调色 active 按压态 | `#2563eb` | `#1e40af` |
| `--rdt-accent-soft` | 强调色浅底（选中行、选中 Tab、Focus 扩散光） | `rgba(59, 130, 246, 0.14)` | `rgba(37, 99, 235, 0.10)` |
| `--rdt-accent-soft-hover` | 强调色浅底 hover 态 | `rgba(59, 130, 246, 0.22)` | `rgba(37, 99, 235, 0.16)` |
| `--rdt-accent-border` | 强调色描边（聚焦边框、激活胶囊描边、Resizer 高亮） | `rgba(59, 130, 246, 0.48)` | `rgba(37, 99, 235, 0.36)` |
| `--rdt-accent-text` | 强调色文字（链接、高亮标签，保证 AA 对比度） | `#60a5fa` | `#1d4ed8` |
| `--rdt-on-accent` | 强调色背景上的前景色（主按钮文字/图标） | `#ffffff` | `#ffffff` |

### 2.2 中性背景与表面层级（Surfaces & Backgrounds）

按海拔从低（内凹）到高（浮层）严格分层：

| Token | 用途说明 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-inset` | 最底层内凹背景（输入框、代码块、Segmented 槽） | `#0b0f14` | `#f4f6f9` |
| `--rdt-inset-hover` | 内凹控件 hover 背景 | `#0f141b` | `#edf0f5` |
| `--rdt-bg` | 面板主画布背景 | `#11161c` | `#f8f9fb` |
| `--rdt-bg-translucent` | 半透明毛玻璃面板背景（浮动窗/快捷胶囊） | `rgba(17, 22, 28, 0.88)` | `rgba(248, 249, 251, 0.88)` |
| `--rdt-surface` | 一级容器表面（顶栏、侧栏 Rail、状态栏、卡片） | `#161c23` | `#ffffff` |
| `--rdt-surface-2` | 二级容器表面（次按钮、下拉菜单、Toast、悬停卡片） | `#1d242e` | `#f1f4f8` |
| `--rdt-surface-3` | 三级容器表面（按钮 hover、Switch 关态、计数徽章底） | `#262f3b` | `#e5eaf0` |
| `--rdt-surface-elevated` | 最高层级浮层背景（Popover、命令面板、Tooltip） | `#1f2732` | `#ffffff` |
| `--rdt-overlay` | 局部遮罩（详情抽屉背景轻压暗） | `rgba(0, 0, 0, 0.36)` | `rgba(15, 23, 42, 0.16)` |
| `--rdt-backdrop-header` | 顶栏柔和渐变底 | `linear-gradient(180deg, var(--rdt-surface), var(--rdt-bg))` | `linear-gradient(180deg, var(--rdt-surface), var(--rdt-bg))` |
| `--rdt-highlight-top` | 顶边 1px 高光（拟物微光层次） | `rgba(255, 255, 255, 0.08)` | `rgba(255, 255, 255, 0.80)` |
| `--rdt-highlight-subtle` | 柔和内光（悬浮球/卡片顶部冷光） | `rgba(148, 184, 255, 0.18)` | `rgba(255, 255, 255, 0.65)` |

### 2.3 边框与分割线（Borders & Dividers）

| Token | 用途说明 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-border-subtle` | 极细列表行分割线 | `rgba(255, 255, 255, 0.055)` | `rgba(15, 23, 42, 0.06)` |
| `--rdt-border` | 标准结构边框（面板区块、输入框、卡片） | `#27303c` | `#dfe4ec` |
| `--rdt-border-strong` | 强调边框（浮层、下拉菜单、按钮 hover、Switch 关态） | `#384454` | `#c5cedb` |
| `--rdt-border-focus` | 焦点边框 | `var(--rdt-accent-border)` | `var(--rdt-accent-border)` |
| `--rdt-border-glass` | 毛玻璃容器外描边 | `rgba(255, 255, 255, 0.11)` | `rgba(15, 23, 42, 0.10)` |
| `--rdt-divider` | 通用分割线 | `var(--rdt-border)` | `var(--rdt-border)` |
| `--rdt-ring-offset` | 徽章外描边色（与宿主元素背景融合，用于角标切割感） | `var(--rdt-surface)` | `var(--rdt-surface)` |

### 2.4 文本与图标（Text & Icons）

| Token | 用途说明 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-text` | 主正文与标题文本（对比度 ≥ 12:1） | `#e8eef5` | `#18202a` |
| `--rdt-text-secondary` | 次级文本（标签、键值、未激活 Tab，≥ 7:1） | `#9ba8b8` | `#526071` |
| `--rdt-text-tertiary` | 辅助说明文本（时间戳、占位符、分组标题，≥ 4.5:1） | `#6e7d8f` | `#7d8a9a` |
| `--rdt-text-disabled` | 禁用态文本 | `#4b5664` | `#adb7c4` |
| `--rdt-text-inverse` | 反色文本（深底白字或浅底黑字） | `#0b0f14` | `#ffffff` |
| `--rdt-icon` | 默认图标色 | `#9ba8b8` | `#526071` |
| `--rdt-icon-hover` | 图标 hover 色 | `#e8eef5` | `#18202a` |
| `--rdt-icon-active` | 图标激活色 | `var(--rdt-accent-text)` | `var(--rdt-accent-text)` |
| `--rdt-icon-muted` | 弱化/空态装饰图标色 | `#5c6a7b` | `#94a1b2` |
| `--rdt-placeholder` | 输入框占位文本色 | `var(--rdt-text-tertiary)` | `var(--rdt-text-tertiary)` |

### 2.5 状态语义色（Semantic Status）

每组语义色均完整提供 5 个派生变量：`base`（前景/主色）、`hover`、`soft`（浅底）、`border`（描边）、`on`（实心底上的文字色）：

| Token | 用途说明 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-ok` | 成功 / 2xx / 采集中 | `#3fb950` | `#1a7f37` |
| `--rdt-ok-hover` | 成功 hover | `#56d364` | `#15692c` |
| `--rdt-ok-soft` | 成功浅底 | `rgba(63, 185, 80, 0.13)` | `rgba(26, 127, 55, 0.10)` |
| `--rdt-ok-border` | 成功描边 | `rgba(63, 185, 80, 0.36)` | `rgba(26, 127, 55, 0.28)` |
| `--rdt-on-ok` | 成功实心底上的前景 | `#ffffff` | `#ffffff` |
| `--rdt-warn` | 警告 / 3xx / 写操作 / 仅本页 | `#e3a830` | `#9a6700` |
| `--rdt-warn-hover` | 警告 hover | `#f2bc49` | `#7d5300` |
| `--rdt-warn-soft` | 警告浅底 | `rgba(227, 168, 48, 0.14)` | `rgba(154, 103, 0, 0.10)` |
| `--rdt-warn-border` | 警告描边 | `rgba(227, 168, 48, 0.38)` | `rgba(154, 103, 0, 0.28)` |
| `--rdt-on-warn` | 警告实心底上的前景 | `#11161c` | `#ffffff` |
| `--rdt-error` | 错误 / 4xx-5xx / 危险动作 / 异常角标 | `#f85149` | `#d1242f` |
| `--rdt-error-hover` | 错误 hover | `#ff7b72` | `#b41d27` |
| `--rdt-error-soft` | 错误浅底 | `rgba(248, 81, 73, 0.13)` | `rgba(209, 36, 47, 0.08)` |
| `--rdt-error-border` | 错误描边 | `rgba(248, 81, 73, 0.40)` | `rgba(209, 36, 47, 0.30)` |
| `--rdt-on-error` | 错误实心底上的前景 | `#ffffff` | `#ffffff` |
| `--rdt-info` | 信息 / 远程环境 / 提示 | `#58a6ff` | `#0969da` |
| `--rdt-info-hover` | 信息 hover | `#79c0ff` | `#0757b8` |
| `--rdt-info-soft` | 信息浅底 | `rgba(88, 166, 255, 0.13)` | `rgba(9, 105, 218, 0.10)` |
| `--rdt-info-border` | 信息描边 | `rgba(88, 166, 255, 0.36)` | `rgba(9, 105, 218, 0.28)` |
| `--rdt-on-info` | 信息实心底上的前景 | `#ffffff` | `#ffffff` |

### 2.6 开发者工具领域色（Devtools Domain）

专为网络、日志、环境与代码高亮定义，避免借用不恰当的通用色：

| 类别 | Token | 用途 | Dark（默认） | Light |
| --- | --- | --- | --- | --- |
| **HTTP 方法** | `--rdt-http-get` | `GET` / `HEAD` | `#60a5fa` | `#1d4ed8` |
| | `--rdt-http-post` | `POST` | `#3fb950` | `#1a7f37` |
| | `--rdt-http-put` | `PUT` / `PATCH` | `#e3a830` | `#9a6700` |
| | `--rdt-http-delete` | `DELETE` | `#f85149` | `#d1242f` |
| | `--rdt-http-other` | `OPTIONS` 等其它方法 | `#a371f7` | `#8250df` |
| **HTTP 状态** | `--rdt-status-2xx` | 200–299 | `var(--rdt-ok)` | `var(--rdt-ok)` |
| | `--rdt-status-3xx` | 300–399 | `var(--rdt-info)` | `var(--rdt-info)` |
| | `--rdt-status-4xx` | 400–499 | `var(--rdt-warn)` | `var(--rdt-warn)` |
| | `--rdt-status-5xx` | 500+ / 网络失败 | `var(--rdt-error)` | `var(--rdt-error)` |
| | `--rdt-status-pending` | 请求进行中 | `var(--rdt-text-tertiary)` | `var(--rdt-text-tertiary)` |
| **日志级别** | `--rdt-log-debug` | `debug` 级别标识 | `#7e8c9e` | `#6e7781` |
| | `--rdt-log-log` | `log` 级别标识 | `var(--rdt-text-secondary)` | `var(--rdt-text-secondary)` |
| | `--rdt-log-info` | `info` 级别标识 | `var(--rdt-info)` | `var(--rdt-info)` |
| | `--rdt-log-warn` | `warn` 级别标识 | `var(--rdt-warn)` | `var(--rdt-warn)` |
| | `--rdt-log-warn-bg` | `warn` 行淡底 | `rgba(227, 168, 48, 0.06)` | `rgba(154, 103, 0, 0.05)` |
| | `--rdt-log-error` | `error` 级别标识 | `var(--rdt-error)` | `var(--rdt-error)` |
| | `--rdt-log-error-bg` | `error` 行淡底 | `rgba(248, 81, 73, 0.085)` | `rgba(209, 36, 47, 0.06)` |
| **环境标识** | `--rdt-env-local` | 本地环境指示点 | `var(--rdt-ok)` | `var(--rdt-ok)` |
| | `--rdt-env-remote` | 远程/测试环境指示点 | `var(--rdt-info)` | `var(--rdt-info)` |
| | `--rdt-env-warn` | 预发/灰度/生产警示点 | `var(--rdt-warn)` | `var(--rdt-warn)` |
| **代码/JSON** | `--rdt-syn-key` | JSON 键名 | `#79c0ff` | `#0550ae` |
| | `--rdt-syn-string` | 字符串值 | `#a5d6ff` | `#0a3069` |
| | `--rdt-syn-number` | 数字值 | `#ffa657` | `#953800` |
| | `--rdt-syn-boolean` | 布尔值 | `#d2a8ff` | `#8250df` |
| | `--rdt-syn-null` | `null` / `undefined` | `#8b949e` | `#6e7781` |
| | `--rdt-syn-punct` | 括号、冒号、逗号 | `#6e7d8f` | `#8c959f` |

### 2.7 交互态与滚动条（Interaction & Chrome）

| Token | 用途说明 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-hover` | 列表行、幽灵按钮 hover 叠加层 | `rgba(255, 255, 255, 0.048)` | `rgba(15, 23, 42, 0.045)` |
| `--rdt-active` | 列表行、按钮按压叠加层 | `rgba(255, 255, 255, 0.085)` | `rgba(15, 23, 42, 0.08)` |
| `--rdt-selected` | 选中行底色 | `var(--rdt-accent-soft)` | `var(--rdt-accent-soft)` |
| `--rdt-focus-ring` | 键盘焦点外发光 | `0 0 0 2px var(--rdt-accent-soft)` | `0 0 0 2px var(--rdt-accent-soft)` |
| `--rdt-focus-outline` | `focus-visible` 轮廓色 | `var(--rdt-accent-border)` | `var(--rdt-accent-border)` |
| `--rdt-selection-bg` | 文本选中背景色 | `rgba(59, 130, 246, 0.28)` | `rgba(37, 99, 235, 0.18)` |
| `--rdt-scrollbar-thumb` | 滚动条滑块 | `rgba(148, 163, 184, 0.24)` | `rgba(15, 23, 42, 0.18)` |
| `--rdt-scrollbar-thumb-hover` | 滚动条滑块 hover | `rgba(148, 163, 184, 0.42)` | `rgba(15, 23, 42, 0.34)` |
| `--rdt-scrollbar-track` | 滚动条轨道 | `transparent` | `transparent` |
| `--rdt-resizer-active` | 拖拽缩放条激活高亮 | `var(--rdt-accent-border)` | `var(--rdt-accent-border)` |

### 2.8 排版系统（Typography —— 三档基准字号驱动：`12px` · `14px` · `16px`）

以 **小 (`sm`) = `12px`、默认 (`md`) = `14px`、大 (`lg`) = `16px`** 为主力字号基准，5 级字号阶梯随档位同步缩放：

| Token | 用途说明 | `sm`（小 · 12px） | `md`（默认 · 14px） | `lg`（大 · 16px） |
| --- | --- | --- | --- | --- |
| `--rdt-font-sans` | UI 正文字体栈 | 系统无衬线字体栈 | 同左 | 同左 |
| `--rdt-font-mono` | 数据 / URL / 代码 / 计数等宽字体栈 | 系统等宽字体栈 | 同左 | 同左 |
| `--rdt-font-base` | 根容器 `.rdt-root` 基准字号 | **`12px`** | **`14px`** | **`16px`** |
| `--rdt-text-2xs` | 角标、版本号、微标、大写分组标题 | `10px` | `11px` | `12px` |
| `--rdt-text-xs` | 状态栏、时间戳、代码块、辅助说明、Chip | `11px` | `12px` | `14px` |
| `--rdt-text-sm` | **主力字号**（列表正文、按钮、输入框、表单标签、日志正文） | **`12px`** | **`14px`** | **`16px`** |
| `--rdt-text-base` | 强调正文、区块主标题 | `13px` | `15px` | `17px` |
| `--rdt-text-md` | 详情大标题、空态标题 | `14px` | `16px` | `18px` |
| `--rdt-leading-none / tight / normal / relaxed` | 行高阶梯 | `1 / 1.35 / 1.5 / 1.6` | 同左 | 同左 |
| `--rdt-weight-regular / medium / semibold` | 字重阶梯 | `400 / 500 / 600` | 同左 | 同左 |

### 2.9 间距与布局密度（Spacing & Density）

#### 基础间距标尺（4px 网格）

| Token | 值 | 典型用途 |
| --- | --- | --- |
| `--rdt-space-0` | `0px` | 归零 |
| `--rdt-space-1` | `2px` | 极窄微距（Segmented 内边距） |
| `--rdt-space-2` | `4px` | 紧凑元素间距（过滤胶囊、图标与文字） |
| `--rdt-space-3` | `6px` | 工具栏控件间距、Rail 内边距 |
| `--rdt-space-4` | `8px` | 常规控件间隙、卡片内边距 |
| `--rdt-space-5` | `10px` | 容器水平内边距（紧凑态） |
| `--rdt-space-6` | `12px` | 面板外边距、区块间距 |
| `--rdt-space-7` | `16px` | 舒适态区块内边距 |
| `--rdt-space-8` | `24px` | 空态留白 |

#### 三档比例化几何与列宽 Tokens（按 `12px / 14px / 16px` 基准等比推导）

| Token | 说明 | `sm`（小 · 12px） | `md`（默认 · 14px） | `lg`（大 · 16px） |
| --- | --- | --- | --- | --- |
| `--rdt-panel-w` | 面板标准宽度 | `320px` | `420px` | `640px` |
| `--rdt-panel-h` | 面板标准高度 | `360px` | `460px` | `560px` |
| `--rdt-panel-collapsed-w` | 收起态胶囊宽度 | `228px` | `264px` | `304px` |
| `--rdt-header-h` | 合并顶栏高度 | `32px` | `38px` | `44px` |
| `--rdt-toolbar-h` | 单行工具栏高度 | `30px` | `36px` | `42px` |
| `--rdt-statusbar-h` | 底部状态栏高度 | `20px` | `24px` | `28px` |
| `--rdt-rail-w` | 侧栏宽度（`sm` 转为顶部 `28px` 横条） | `34px` | `40px` | `46px` |
| `--rdt-rail-item-size` | 导航图标按钮尺寸 | `24px` | `30px` | `34px` |
| `--rdt-icon-sm / --rdt-icon-md` | 控件图标 / 导航图标尺寸 | `12px / 14px` | `14px / 16px` | `16px / 18px` |
| `--rdt-iconbtn-size` | 顶栏图标按钮尺寸 | `22px` | `26px` | `30px` |
| `--rdt-row-h` | 虚拟滚动网络/存储行高 | `26px` | `32px` | `36px` |
| `--rdt-tab-h` | 存储页签高度 | `28px` | `32px` | `38px` |
| `--rdt-log-py` | 日志行垂直内边距 | `3px` | `4.5px` | `6px` |
| `--rdt-control-h-sm / --rdt-control-h` | 小控件 / 标准按钮输入框高度 | `21px / 26px` | `25px / 30px` | `28px / 34px` |
| `--rdt-switch-w / h / thumb-size / shift` | Switch 开关全套几何参数 | `28 / 16 / 10 / 12px` | `32 / 18 / 12 / 14px` | `36 / 20 / 14 / 16px` |
| `--rdt-tag-h` | 标签徽章高度 | `17px` | `20px` | `22px` |
| `--rdt-panel-pad-x / --rdt-panel-pad-y` | 内容区内边距 | `8px / 6px` | `11px / 8px` | `14px / 11px` |
| `--rdt-net-cols` | 网络列表四列网格模板 | `40px 32px 1fr 44px` | `46px 38px 1fr 52px` | `54px 44px 1fr 60px` |
| `--rdt-log-cols` | 日志列表三列网格模板 | `52px 34px 1fr` | `62px 40px 1fr` | `72px 46px 1fr` |
| `--rdt-kv-key-w` | 键值表左列最小宽度 | `64px` | `76px` | `90px` |
| `--rdt-code-max-h` | 代码块最大高度 | `170px` | `230px` | `320px` |

### 2.10 圆角系统（Radius）

| Token | 值 | 典型用途 |
| --- | --- | --- |
| `--rdt-radius-xs` | `4px` | Tag、小徽章、内联提示 |
| `--rdt-radius-sm` | `6px` | 按钮、输入框、Chip、菜单项、环境微标 |
| `--rdt-radius-md` | `8px` | 卡片、下拉菜单、Toast、Rail 按钮、代码块 |
| `--rdt-radius-lg` | `12px` | 面板主体、悬浮球默认圆角、浮动小窗 |
| `--rdt-radius-xl` | `16px` | 移动端底部 Sheet 顶部圆角 |
| `--rdt-radius-pill` | `9999px` | 快捷胶囊、Switch 轨道、药丸角标 |
| `--rdt-radius-full` | `50%` | 状态圆点、Switch 滑块、旋转环 |

### 2.11 阴影与毛玻璃（Elevation, Shadow & Blur）

| Token | 用途 | Dark（默认） | Light |
| --- | --- | --- | --- |
| `--rdt-shadow-xs` | 微立体感（Segmented 激活项） | `0 1px 2px rgba(0, 0, 0, 0.32)` | `0 1px 2px rgba(15, 23, 42, 0.08)` |
| `--rdt-shadow-sm` | 卡片/气泡轻阴影 | `0 4px 12px rgba(0, 0, 0, 0.28)` | `0 4px 12px rgba(15, 23, 42, 0.08)` |
| `--rdt-shadow-md` | 下拉菜单 / Tooltip | `0 10px 26px rgba(0, 0, 0, 0.44), 0 2px 6px rgba(0, 0, 0, 0.24)` | `0 10px 26px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06)` |
| `--rdt-shadow-lg` | 浮动小窗 / 命令面板 | `0 22px 54px rgba(0, 0, 0, 0.56), 0 4px 12px rgba(0, 0, 0, 0.34)` | `0 22px 54px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.08)` |
| `--rdt-shadow-panel` | 停靠面板主阴影 | `0 18px 48px rgba(0, 0, 0, 0.50), 0 2px 8px rgba(0, 0, 0, 0.30)` | `0 18px 48px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.06)` |
| `--rdt-shadow-toast` | Toast 浮层阴影 | `0 10px 24px rgba(0, 0, 0, 0.38)` | `0 10px 24px rgba(15, 23, 42, 0.12)` |
| `--rdt-shadow-launcher` | 悬浮球常态阴影 | `0 8px 22px rgba(0, 0, 0, 0.38), 0 2px 6px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.14)` | `0 8px 22px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.90)` |
| `--rdt-shadow-launcher-hover` | 悬浮球 hover 发光阴影 | `0 12px 28px rgba(0, 0, 0, 0.42), 0 6px 20px rgba(59, 130, 246, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.22)` | `0 12px 28px rgba(15, 23, 42, 0.16), 0 6px 20px rgba(37, 99, 235, 0.20), inset 0 1px 0 rgba(255, 255, 255, 1)` |
| `--rdt-shadow-launcher-drag` | 悬浮球拖拽抬升阴影 | `0 18px 36px rgba(0, 0, 0, 0.50), 0 4px 12px rgba(59, 130, 246, 0.24)` | `0 18px 36px rgba(15, 23, 42, 0.22), 0 4px 12px rgba(37, 99, 235, 0.18)` |
| `--rdt-blur-sm` | Tooltip / 轻量胶囊模糊 | `8px` | `8px` |
| `--rdt-blur-panel` | 浮动窗 / 悬浮球毛玻璃模糊 | `12px` | `12px` |

### 2.12 动效系统（Motion）

| Token | 用途 | 值 |
| --- | --- | --- |
| `--rdt-duration-instant` | 按压缩放、即刻微反馈 | `80ms` |
| `--rdt-duration-fast` | 按钮 hover、图标切换、面板关闭、幽灵透视 | `140ms` |
| `--rdt-duration-normal` | 面板打开、Tab 指示条滑动、快捷胶囊展开、Switch | `180ms` |
| `--rdt-duration-slow` | 悬浮球空闲贴边、磁吸回弹 | `280ms` |
| `--rdt-duration-pulse` | 网络遥测雷达波纹单次周期 | `520ms` |
| `--rdt-ease-standard` | 通用平滑过渡 | `cubic-bezier(0.2, 0, 0, 1)` |
| `--rdt-ease-enter` | 元素入场（快启缓停） | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `--rdt-ease-exit` | 元素退场（轻启快收） | `cubic-bezier(0.4, 0, 1, 1)` |
| `--rdt-ease-spring` | 弹性回弹（磁吸、悬浮球入场、角标弹出） | `cubic-bezier(0.34, 1.56, 0.64, 1)` |
| `--rdt-ease-spring-snappy` | 克制微弹（Switch、指示条、hover 弹出） | `cubic-bezier(0.22, 1.28, 0.36, 1)` |
| `--rdt-scale-press` | 按钮 / 悬浮球按压缩放比例 | `0.95` |
| `--rdt-scale-drag` | 悬浮球拖拽放大比例 | `1.06` |

### 2.13 层级系统（Z-Index，Shadow DOM 内部）

宿主 `<rinova-devtools>` 保持 `z-index: 2147483600`；Shadow DOM 内所有局部层级必须通过以下 Token 管理，禁止魔数：

| Token | 值 | 对应元素 |
| --- | --- | --- |
| `--rdt-z-base` | `1` | 常规面板内容 |
| `--rdt-z-panel` | `10` | 停靠/浮动面板壳体 |
| `--rdt-z-resizer` | `15` | 面板拖拽缩放手柄 |
| `--rdt-z-launcher` | `20` | 悬浮球与快捷胶囊 |
| `--rdt-z-popover` | `30` | 下拉菜单（Combo / Filter Menu） |
| `--rdt-z-tooltip` | `40` | 悬停提示与 Rail 浮动标签 |
| `--rdt-z-toast` | `50` | Toast 浮层通知 |
| `--rdt-z-command` | `60` | 命令面板（Cmd/Ctrl+K，v0.3 预留） |

### 2.14 组件级 Tokens（Component-Scoped）

全部组件级变量默认指向 Tier 2 语义变量，主题作者可在不破坏全局的前提下单独定制悬浮球或特定组件：

| 组件 | Token | Dark（默认） | Light |
| --- | --- | --- | --- |
| **Launcher（悬浮球）** | `--rdt-launcher-size` | `38px` | `38px` |
| | `--rdt-launcher-radius` | `var(--rdt-radius-lg)` | `var(--rdt-radius-lg)` |
| | `--rdt-launcher-margin` | `14px` | `14px` |
| | `--rdt-launcher-bg` | `linear-gradient(155deg, #252e3a 0%, #171d26 52%, #11161d 100%)` | `linear-gradient(155deg, #ffffff 0%, #f3f6fa 60%, #e9eef5 100%)` |
| | `--rdt-launcher-fg` | `#e6f0ff` | `#1e293b` |
| | `--rdt-launcher-border` | `rgba(148, 184, 255, 0.22)` | `rgba(15, 23, 42, 0.14)` |
| | `--rdt-launcher-border-hover` | `rgba(96, 165, 250, 0.55)` | `rgba(37, 99, 235, 0.45)` |
| | `--rdt-launcher-glow` | `radial-gradient(120% 70% at 30% 0%, rgba(96, 165, 250, 0.26), transparent 62%)` | `radial-gradient(120% 70% at 30% 0%, rgba(37, 99, 235, 0.10), transparent 62%)` |
| | `--rdt-launcher-pulse-color` | `var(--rdt-accent)` | `var(--rdt-accent)` |
| | `--rdt-launcher-idle-opacity` | `0.55` | `0.62` |
| | `--rdt-launcher-tuck-offset` | `55%` | `55%` |
| | `--rdt-launcher-pill-bg` | `var(--rdt-bg-translucent)` | `var(--rdt-bg-translucent)` |
| | `--rdt-launcher-pill-border` | `var(--rdt-border-glass)` | `var(--rdt-border-glass)` |
| | `--rdt-launcher-badge-bg` | `var(--rdt-error)` | `var(--rdt-error)` |
| | `--rdt-launcher-badge-fg` | `var(--rdt-on-error)` | `var(--rdt-on-error)` |
| | `--rdt-launcher-badge-ring` | `#11161d` | `#ffffff` |
| **Panel（面板壳）** | `--rdt-panel-bg` | `var(--rdt-bg)` | `var(--rdt-bg)` |
| | `--rdt-panel-border` | `var(--rdt-border)` | `var(--rdt-border)` |
| | `--rdt-panel-radius` | `var(--rdt-radius-lg)` | `var(--rdt-radius-lg)` |
| **Rail（侧栏）** | `--rdt-rail-bg` | `var(--rdt-surface)` | `var(--rdt-surface)` |
| | `--rdt-rail-indicator` | `var(--rdt-accent)` | `var(--rdt-accent)` |
| | `--rdt-rail-badge-bg` | `var(--rdt-error)` | `var(--rdt-error)` |
| | `--rdt-rail-badge-fg` | `var(--rdt-on-error)` | `var(--rdt-on-error)` |
| **Switch（开关）** | `--rdt-switch-w` | `28px` | `28px` |
| | `--rdt-switch-h` | `16px` | `16px` |
| | `--rdt-switch-track` | `var(--rdt-surface-3)` | `var(--rdt-surface-3)` |
| | `--rdt-switch-track-on` | `var(--rdt-accent)` | `var(--rdt-accent)` |
| | `--rdt-switch-thumb` | `var(--rdt-text-secondary)` | `#ffffff` |
| | `--rdt-switch-thumb-on` | `var(--rdt-on-accent)` | `var(--rdt-on-accent)` |
| **Code（代码块）** | `--rdt-code-bg` | `var(--rdt-inset)` | `var(--rdt-inset)` |
| | `--rdt-code-border` | `var(--rdt-border)` | `var(--rdt-border)` |
| **Toast（浮层提示）** | `--rdt-toast-bg` | `var(--rdt-surface-elevated)` | `var(--rdt-surface-elevated)` |
| | `--rdt-toast-border` | `var(--rdt-border-strong)` | `var(--rdt-border-strong)` |

---

## 3. 主题系统架构与自定义主题 API

### 3.1 内置与可扩展主题

- 内置开箱主题：
  - `dark`（默认深色，石墨冷灰 + 科技蓝）
  - `light`（内置浅色，洁净冷白 + 鲜明蓝）
  - `auto`（监听 `prefers-color-scheme` 实时切换）
- 推荐官方扩展主题包 / 预设示例：
  - `high-contrast`（WCAG AAA 级高对比主题，边框增强、阴影弱化）
  - `midnight`（纯黑 OLED 极客主题，适配低功耗/暗室调试）
  - 业务品牌主题（仅覆盖 `--rdt-accent*` 与 `--rdt-launcher-*` 即可完成品牌化）

### 3.2 `registerTheme` API 约定（对齐 09 产品设计方案 §4.3）

```ts
export interface DevtoolsThemeDefinition {
  /** 唯一主题标识，写入 data-theme 属性 */
  id: string
  /** 设置面板展示名称 */
  label: string
  /** 继承基准：未声明的 token 自动回退到 dark 或 light */
  base: 'dark' | 'light'
  /** 设置面板预览用的双色圆点 [背景色, 强调色] */
  preview?: [string, string]
  /** 增量覆盖的 CSS 变量表（键名可带或不带 --rdt- 前缀） */
  tokens: Partial<Record<`--rdt-${string}`, string>>
}
```

**使用示例（只需 6 行即可定制品牌主题）**：

```ts
devtools.registerTheme({
  id: 'emerald-dark',
  label: '翠绿深色',
  base: 'dark',
  preview: ['#0f1714', '#10b981'],
  tokens: {
    '--rdt-accent': '#10b981',
    '--rdt-accent-hover': '#34d399',
    '--rdt-accent-soft': 'rgba(16, 185, 129, 0.15)',
    '--rdt-accent-border': 'rgba(16, 185, 129, 0.45)',
    '--rdt-accent-text': '#34d399'
  }
})
```

### 3.3 严格 CSP 与 Shadow DOM 注入机制

为遵守 **ADR-009（严格 CSP）**：
- `registerTheme` 生成的样式规则优先通过 `CSSStyleSheet`（Constructable Stylesheets，`shadow.adoptedStyleSheets`）挂载，或在不支持时追加至已携带 `styleNonce` 的唯一 `<style>` 元素内，**绝不在 DOM 节点上拼接内联 `style="..."` 字符串**。
- 当主题继承 `base: 'light'` 时，内核在 `.rdt-root` 上同时维护 `data-theme-base="light"` 与 `data-theme="<id>"`，确保所有未覆写的变量自动继承浅色基线。

### 3.4 第三方插件消费规范

插件容器运行在同一个 Shadow DOM 内部，**强烈建议插件样式直接引用 `--rdt-*` 语义变量**：
- 优先使用 Tier 2 语义变量（如 `var(--rdt-surface)`、`var(--rdt-border)`、`var(--rdt-text-sm)`、`var(--rdt-radius-sm)`、`var(--rdt-duration-fast)`），即可零成本适配深色、浅色、自定义品牌主题、紧凑/舒适密度与减弱动态模式。
- 避免在插件中写死 `#fff`、`#000`、`rgba(0,0,0,...)` 等明暗敏感色值。

---

## 4. 旧版兼容别名与硬编码清理清单（Token Audit）

### 4.1 向后兼容别名（v0.2 → v0.3）

为防止已有业务插件因变量改名出现样式回退，在 `tokens.less` 中保留 v0.2 旧变量作为指向新变量的别名（标记 `@deprecated`，计划 v1.0 移除）：

| 旧变量（v0.2） | 映射至新变量（v0.3） |
| --- | --- |
| `--rdt-accent-strong` | `var(--rdt-accent-hover)` |
| `--rdt-accent-line` | `var(--rdt-accent-border)` |
| `--rdt-dim` | `var(--rdt-text-secondary)` |
| `--rdt-faint` | `var(--rdt-text-tertiary)` |
| `--rdt-font` | `var(--rdt-font-sans)` |
| `--rdt-mono` | `var(--rdt-font-mono)` |
| `--rdt-radius` | `var(--rdt-radius-lg)` |
| `--rdt-shadow` | `var(--rdt-shadow-panel)` |

### 4.2 现有样式文件硬编码清理对照表

落实「不要有遗漏」要求，对当前 `packages/core/src/styles/` 中全部硬编码项逐一清点并归口到新 Token：

| 文件 | 原硬编码内容 | 替换为新 Token |
| --- | --- | --- |
| `launcher.less` | 渐变背景 `#2b3644 / #1b222b / #11151b`、文字 `#e4edff` | `--rdt-launcher-bg`、`--rdt-launcher-fg` |
| `launcher.less` | 边框 `rgba(148,180,255,0.2)` / `rgba(126,166,255,0.5)` | `--rdt-launcher-border`、`--rdt-launcher-border-hover` |
| `launcher.less` | 顶部冷光 `radial-gradient(...)` | `--rdt-launcher-glow` |
| `launcher.less` | 多层阴影 `0 12px 28px rgba(16,24,40,0.32)...` | `--rdt-shadow-launcher`、`--rdt-shadow-launcher-hover` |
| `launcher.less` | 角标红渐变 `#ff6b5f -> #e5483c`、描边 `#10151b`、`#fff` | `--rdt-launcher-badge-bg`、`--rdt-launcher-badge-ring`、`--rdt-launcher-badge-fg` |
| `launcher.less` | Tooltip 背景 `rgba(18,22,27,0.94)`、文字 `#cdd7e1`、`blur(8px)` | `--rdt-launcher-pill-bg`、`--rdt-text`、`--rdt-blur-sm` |
| `launcher.less` | 尺寸 `46px`、圆角 `15px`、边距 `18px`、`z-index: 3` | `--rdt-launcher-size`、`--rdt-launcher-radius`、`--rdt-launcher-margin`、`--rdt-z-launcher` |
| `panel.less` | 面板圆角 `14px`、`top/right/bottom: 12px`、`z-index: 2 / 4` | `--rdt-panel-radius`、`--rdt-panel-gap`、`--rdt-z-panel`、`--rdt-z-resizer` |
| `panel.less` | 顶栏高 `47px`、Rail 宽 `52px`、状态栏高 `27px` | `--rdt-header-h`、`--rdt-rail-w`、`--rdt-statusbar-h` |
| `panel.less` | 品牌标 `#fff`、Rail 角标 `#fff` | `--rdt-on-accent`、`--rdt-rail-badge-fg` |
| `panel.less` | 动效 `0.26s cubic-bezier(0.22,0.75,0.25,1)` / `0.14s ease` | `--rdt-duration-normal`、`--rdt-ease-enter`、`--rdt-duration-fast` |
| `widgets.less` | 主按钮 `#fff`、Switch 滑块 `#fff` | `--rdt-on-accent`、`--rdt-switch-thumb-on` |
| `widgets.less` | 菜单阴影 `rgba(0,0,0,0.4)` / `rgba(16,24,40,0.16)`、`z-index: 20` | `--rdt-shadow-md`、`--rdt-z-popover` |
| `widgets.less` | Toast 阴影 `rgba(0,0,0,0.35)`、`z-index: 20` | `--rdt-shadow-toast`、`--rdt-z-toast` |
| `widgets.less` | 列表行 `color-mix(..., 55%)` 分割线、行高 `30px` / `32px` | `--rdt-border-subtle`、`--rdt-row-h` |
| `widgets.less` | HTTP 方法色、日志行错误淡底 | `--rdt-http-*`、`--rdt-log-error-bg` |
| `widgets.less` | 9 种零碎字号 `9px ~ 13px`、多种圆角 `4px ~ 10px` | `--rdt-text-2xs` ~ `--rdt-text-md`、`--rdt-radius-xs` ~ `--rdt-radius-pill` |
| `base.less` | 滚动条滑块 `--rdt-border-strong`、选中背景 `--rdt-accent-soft` | `--rdt-scrollbar-thumb`、`--rdt-scrollbar-thumb-hover`、`--rdt-selection-bg` |

---

## 5. Token 质量校验门槛

在后续工程实现阶段，以下检查纳入 `pnpm verify` / 测试套件：

1. **零未定义引用检查**：静态扫描所有 `.less` 文件中的 `var(--rdt-*)`，确保每一个被引用的变量都在 `tokens.less` 的 `.rdt-root` 根定义中存在。
2. **零颜色硬编码检查**：除 `tokens.less` 与 `transparent / currentColor / inherit` 外，其余样式文件禁止出现 `#hex`、`rgb()`、`rgba()`、`hsl()` 字面量。
3. **双主题完整对称检查**：单元测试校验 `dark` 与 `light` 下的所有颜色与阴影 Token 均成对定义，无缺漏。
4. **对比度自动校核**：核对 `--rdt-text` / `--rdt-text-secondary` / `--rdt-text-tertiary` 与 `--rdt-bg` / `--rdt-surface` 的对比度均达 WCAG AA 标准。
5. **严格 CSP 校验**：自定义主题通过 `registerTheme` 注入后，`pnpm test:csp` 在 `style-src 'nonce-...'` 下零报错。
