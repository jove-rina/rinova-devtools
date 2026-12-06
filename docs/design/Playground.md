# Playground 界面与入场 Motion 规范

本文定义 `examples/playground`（消费端交互式文档工作台）的现行设计方案：**瑞士建筑网格版（50/50 独立分栏）** 与 **Logo 机械锁芯驱动四门切割入场 Motion**。通用 Token 见 [设计规范](../设计规范.md)，品牌 Logo 与顶栏悬停动效见 [品牌](./品牌.md)。

- 工作台交互原型：[playground-swiss.html](./playground/playground-swiss.html)
- 开场 Motion 原型：[playground-intro-motion.html](./playground/playground-intro-motion.html)
- 分镜时序图：[Playground-Motion-Timeline.svg](./playground/Playground-Motion-Timeline.svg)

## 1. 架构与双层瑞士顶栏

1. **50/50 独立分栏与零外层滚动**：桌面端（`> 960px`）锁定 `100vh`，左侧文档栏（`.doc-col`）与右侧实时工作台（`.stage-col`）各自独立滚动；`<= 960px` 自动降级为单列流式排布。
2. **一级主顶栏（`44px`）**：
   - 左区：四象限切割准星内联 Logo（仅 Hover 播放加载巡检脉冲）+ `@rinova/devtools` + 四大编号导航（`01 总览` · `02 接入指南` · `03 内置组件` · `04 实战案例`），选中态使用 `--accent-soft` 底 + 底部 `2px` 弹簧滑动条。
   - 右区：5 套主题色块、`EN / 中文` 语言切换、`DARK / LIGHT` 深浅切换、`⌘K` 全站检索入口、`体验面板` 主按钮。
3. **二级组件标尺栏（`36px`，仅「03 内置组件」显示）**：左侧 4 分组全高单元格（表单 / 数据 / 布局 / 浮层）+ 中间瑞士印章水平滑块（深色半透明高光边 / 浅色高饱和实底白字）+ 右侧 `INDEX 34 ▾` 四列矩阵抽屉（`grid-template-rows: 0fr ↔ 1fr` 展开）。

## 2. 统一代码预览（`.code-pane`）与四大页面

- **全站统一 `.code-pane`**：总览、接入指南、内置组件三处复用同一套代码面板，包含 `Native / Vue 3 / React 18+` 全局同步滑动 Tab、行号列、深浅语法高亮、变更行 `420ms` 主题色脉冲闪烁、`WRAP` / `EXPAND` / `COPY`。
- **01 总览**：Hero 使用定稿主标语（`把调试台装进你的业务应用` / `Precision DevTools, Built Right Into Your App`）+ 5 位像素角色探针矩阵（`bot` 默认首位）+ 右侧斜线网格遥测舞台与代码区。
- **02 接入指南**：左侧可点击瑞士步骤卡，点击同步高亮右侧全高代码对应行。
- **03 内置组件**：切换组件采用无闪烁轻落过渡（`opacity: 0.88 → 1, translateY(2px → 0)`, `160ms`）；右侧提供斜线实时画布、单行内联属性胶囊条（`状态控制` + 开关胶囊 + `↺ reset`）与 `.code-pane`。
- **04 实战案例**：左侧模拟业务请求触发器，右侧实时停靠 DevTools 面板（新行 `rowSlide` 滑入，异常行保留左侧警示竖条）。

## 3. 入场 Motion：Logo 机械锁芯驱动四门切割（~1.95s）

1. **Act 1 · 锁芯聚合（`0–520ms`）**：全屏深炭黑四象限蓝图幕布（`#080a0f` + `40px` 网格）与四角遥测标签渐显，右上角等宽小数走表 `00.0% → 100.0%`；屏幕正中 `88×88px` 四象限切割准星 Logo 四叶自 `±14px` 向心归位，中心青色准星弹入锁定。
2. **Act 2 · 品牌定标（`280–960ms`）**：Logo 下方遮罩升起 `RINOVA DEVTOOLS` 与 `BUILT RIGHT INTO YOUR APP`。
3. **Act 3 · 准星旋锁与激光切缝（`960–1220ms`）**：字标淡出；中心准星放大 `1.35×` 并旋转 `135°` 闪亮解锁，触发白蓝高光激光沿十字缝扫出，Logo 四叶向外弹开 `±28px`。
4. **Act 4 · 四门起缝与对角退场（`1100–1920ms`）**：四扇全屏蓝图大门先裂开 `10px` 精密微缝，再以 `35ms` 对角错峰（`TL/BR` 先启，`TR/BL` 跟进）沿对角线划出视口；下方主工作台由 `scale(1.032)` 稳步落回 `scale(1)`。

### 触发与降级规则

- **频次**：同会话首访播放一次（`sessionStorage` 标记），深链直达组件或刷新跳过；支持 `?intro=1` 强制重播。
- **跳过与清理**：播放中按 `Escape` 或点击屏幕立即跳过；动画结束（`animationend`）卸载幕布 DOM 释放 GPU 合成层。
- **减弱动效**：`@media (prefers-reduced-motion: reduce)` 下直接跳过开场幕布，零闪烁呈现工作台。
