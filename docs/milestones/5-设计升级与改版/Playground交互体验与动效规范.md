# 里程碑 5 Playground（方案 B）交互体验与动效规范

> 状态：**已验收定稿** · 2026-12-05 · 适用范围：`examples/playground` 全站壳层、四大板块与交互实验台
> 视觉设计基线：[设计规范.md](./设计规范.md) §7 · 交互验收 Demo：[motion-demo.html](./assets/playground-plan-b/motion-demo.html)

---

## 1. 动效设计原则

1. **克制且服务于反馈**：所有动效仅用于「建立空间关系、确认用户操作、指示实时状态变化」，不做无意义的装饰性循环呼吸或长距离位移动画。
2. **短距高频、合成层优先**：位移控制在 `4px ~ 10px` 内，时长控制在 `80ms ~ 220ms`；动画属性严格优先使用 `transform`、`opacity` 与 `grid-template-rows`，避免触发布局重排（Reflow）。
3. **不阻塞连续操作**：页面切换、Tab 切换、Popover 弹出与 `⌘K` 打开过程中，不锁定点击交互，快速连续点击可平滑打断并过渡到最新状态。
4. **与 DevTools 面板同源**：全面复用 `@rinova/devtools` 既有的 `--rdt-duration-*` 与 `--rdt-ease-*` Token，保持文档站与内置面板同一套物理手感。

---

## 2. 动效 Token 定义

| Token | 默认值 | 用途 |
| --- | --- | --- |
| `--rdt-duration-instant` | `80ms` | 按下微缩（`:active`）、即时点击响应 |
| `--rdt-duration-fast` | `140ms` | Hover 态、浮层退场、复制成功反馈、视图档位切换 |
| `--rdt-duration-normal` | `180ms` | Popover / `⌘K` 弹出、滑动 Tab 指示条、Toggle 滑块位移 |
| `--rdt-duration-slow` | `280ms` | 面板/抽屉折叠展开等较大幅度过渡 |
| `--rdt-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | 通用平滑过渡（背景色、边框色、手风琴） |
| `--rdt-ease-enter` | `cubic-bezier(0.16, 1, 0.3, 1)` | 页面切入、列表新行滑入、Hero 错峰入场（快启缓停） |
| `--rdt-ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | 浮层与遮罩关闭（轻启快收） |
| `--rdt-ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | 复制成功勾选弹出、悬浮球悬停抬起 |
| `--rdt-ease-spring-snappy` | `cubic-bezier(0.22, 1.28, 0.36, 1)` | 滑动指示条、Toggle 滑块、Popover 轻弹入场 |

---

## 3. 逐模块交互与动效明细

### 3.1 全站壳层与顶栏（52px）

| 交互点 | 触发条件 | 动效参数 | 时长与缓动 |
| --- | --- | --- | --- |
| **品牌锚点** | Hover | 像素图标 `scale(1.06)`，文字 `opacity: 0.85` | `140ms` / `--rdt-ease-spring` |
| **一级导航** | Hover / Active | 文字色在 `--rdt-text-secondary` 与 `--rdt-text` 间过渡；当前页加粗 | `140ms` / `--rdt-ease-standard` |
| **顶栏按钮**（`⌘K` / 外观 / `体验面板`） | 按下（`:active`） | `transform: scale(0.96)` | `80ms` / `--rdt-ease-standard` |
| **「外观」气泡浮层** | 打开 / 关闭 | 打开：`opacity 0 → 1` + `scale(0.96) translateY(-6px) → 1`（`transform-origin: top right`）；关闭：`140ms` 快速收起 | 入 `180ms` `--rdt-ease-spring-snappy` / 出 `140ms` `--rdt-ease-exit` |
| **深浅 / 主题色切换** | 切换 Dark/Light 或 5 套主题 | 页面背景、文字与表面色平滑交叉过渡；主题色点 Hover `scale(1.18)`，选中 `scale(1.12)` | `200ms` / `--rdt-ease-standard` |

### 3.2 页面切换与总览首屏

| 交互点 | 触发条件 | 动效参数 | 时长与缓动 |
| --- | --- | --- | --- |
| **一级板块切换** | 切换总览 / 指南 / 案例 / 组件 | 目标视图 `opacity: 0 → 1` + `translateY(6px → 0)` | `200ms` / `--rdt-ease-enter` |
| **总览 Hero 错峰入场** | 首次进入总览页 | 4 段（徽章 / 标题与副标题 / 行动行 / 代码卡与底栏）依次以 `0ms / 45ms / 90ms / 135ms` 延迟执行 `translateY(10px → 0)` + `opacity: 0 → 1` | `260ms` / `--rdt-ease-enter` |
| **3 栏无框入口** | Hover 任意入口列 | 背景浅亮至 `--rdt-surface`，右侧箭头 `→` 轻移 `translateX(4px)` | `140ms` / `--rdt-ease-spring-snappy` |

### 3.3 按键反馈、复制与滑动 Tab

| 交互点 | 触发条件 | 动效参数 | 时长与缓动 |
| --- | --- | --- | --- |
| **主按钮（Primary）** | `:active` | `transform: scale(0.97)` | `80ms` / `--rdt-ease-standard` |
| **一键复制按钮** | 点击「复制」/「复制代码」 | 文案切换为 `✓ 已复制`（绿色语义底 `--rdt-ok-soft` + `scale(1.04)` 轻弹），`1400ms` 后自动复原 | `140ms` / `--rdt-ease-spring` |
| **滑动 Tab 指示条** | 切换 `Native / Vue 3 / React 18+`、`预览 / 代码`、或案例 Tab | 底部 `2px --rdt-accent` 指示条通过 `width` 与 `translateX` 平滑滑移至目标 Tab；代码区同步做 `100ms` 轻度淡入切换 | `180ms` / `--rdt-ease-spring-snappy` |

### 3.4 组件实验台（以 Toggle 为例）

1. **实验台尺寸联动**：全局切换 `SM` / `MD` / `LG` 时，实验台容器支持平滑尺度微调（`180ms` `--rdt-ease-spring-snappy`），不产生布局跳变。
2. **Toggle 开关物理手感**：
   - 按下（`:active`）：键帽 `translateY(1px) scale(0.98)`，微开关滑块按压时轻微拉长（`9px → 12px`）。
   - 切换开/关：微滑块以 `180ms` `--rdt-ease-spring-snappy` 滑移至左/右端；仅图标形态底部的 LED 灯条同步点亮并带柔和 `--rdt-accent` 发光。
   - 过程态：`loading` 态显示稳定旋转指示并锁定滑块位置；`readonly` 态切换为 `1px dashed` 外框且禁用按压/悬停位移动效。

### 3.5 实战案例：实时列表、折叠手风琴与面板工具栏

1. **DevTools 面板实时新增行**：左侧点击触发模拟请求后，右侧面板列表顶部插入新行并执行 `rowSlideIn`（`translateY(-8px → 0)` + `opacity: 0 → 1` + `--rdt-accent-soft` 短暂高光脉冲后褪去，`220ms` `--rdt-ease-enter`）。
2. **代码折叠手风琴**：点击「查看该场景接入配置代码」时，箭头 `▸` 旋转 `90deg`（`180ms` `--rdt-ease-spring-snappy`），代码容器通过 `grid-template-rows: 0fr ↔ 1fr` 平滑展开/收起（`220ms` `--rdt-ease-standard`），避免硬编码 `max-height` 导致的缓动失真。
3. **面板工具栏搜索原地展开与筛选响应**：面板内工具栏搜索默认收起为单个图标按钮；点击原地平滑展开为输入框并自动聚焦（`180ms` `--rdt-ease-spring-snappy`）；无内容失焦/`Esc` 自动收起，**有搜索内容时保持展开不收起**；右侧类型筛选组随容器与展开态自适应，不截断末尾项。

### 3.6 `⌘K` 全站检索与像素角色悬浮球

1. **`⌘K` 命令面板**：
   - 遮罩层：`rgba(0, 0, 0, 0.45)` + `backdrop-filter: blur(4px)`，`140ms` 淡入。
   - 浮层主体：`scale(0.97) translateY(-8px) → 1`，入场 `180ms` `--rdt-ease-spring-snappy`，退场 `140ms` `--rdt-ease-exit`。
   - 列表选中/悬停行：`100ms` 背景平滑切换至 `--rdt-accent-soft`。
2. **左下角像素角色悬浮球**：
   - Hover 时角色主体轻盈上浮 `translateY(-4px) scale(1.05)`（`140ms` `--rdt-ease-spring`），脚下椭圆光学地影同步微缩淡化（`scale(0.85)`, `opacity: 0.55`）。
   - 按下时 `scale(0.94)`（`80ms`），点击直接唤起/聚焦现场 DevTools 面板。

---

## 4. 减弱动态效果（Accessibility）降级规范

必须响应系统级 `@media (prefers-reduced-motion: reduce)`（并兼容组件库内部减弱动效开关）：

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

- 降级后保留所有**颜色切换、显隐状态、复制成功文案与 `loading` 指示**，仅移除位移、缩放与错峰延迟。

---

## 5. 开发实现与验收清单

- [ ] 顶栏「外观」气泡、Tab 滑动指示条、`⌘K` 浮层均使用 `transform` / `opacity` 过渡，无布局抖动。
- [ ] 总览 Hero 仅在首次进入或显式切换回总览时触发错峰入场，不重复闪烁。
- [ ] 所有可点按钮具备 `80ms` `:active` 按压微反馈；复制按钮 `1400ms` 后自动复原。
- [ ] 实战案例触发请求后，右侧停靠面板新行滑入流畅；折叠代码使用 `grid-template-rows` 过渡。
- [ ] 开启系统「减弱动态效果」后，所有页面与控件切换瞬间完成、无残留动画。
