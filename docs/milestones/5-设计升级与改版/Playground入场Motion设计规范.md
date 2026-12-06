# 里程碑 5：Playground 入场 Motion 设计规范（定稿 · 融合方案 1：Logo 机械锁芯驱动四门切割）

> 状态：**已评审定稿（可交付开发）** · 2026-12-06 · 维护人：设计师 · 工作分支：`feature_milestone_5`
> 选定方案：**融合方案 1（Logo 机械锁芯驱动四门切割 / Quad-Aperture Keylock Split）**
> 交互验收原型：[playground-motion-logo-1-keylock.html](./assets/playground-motion-logo-1-keylock.html)
> 分镜时序参考：[Playground-Motion-Timeline.svg](./assets/Playground-Motion-Timeline.svg)
> 关联规范：[Logo与品牌动效设计规范.md](./Logo与品牌动效设计规范.md) · [Playground方案E设计规范.md](./Playground方案E设计规范.md)

---

## 1. 设计目标与四幕叙事

本入场 Motion 将正式定稿的 **Logo 方案 03（四象限切割准星）** 深度融入瑞士蓝图四门切割开场，使 Logo 不再是静态贴片，而是整个视口四扇蓝图大门的**中心机械锁芯**：

1. **Act 1 · 锁芯聚合与蓝图点亮（`0ms – 520ms`）**：全屏深炭黑四象限蓝图幕布（`#080a0f` + `40×40px` 极细网格）就位，四角遥测标签渐显，右上角等宽小数计数器启动走表（`00.0% → 100.0%`）；屏幕正中 `88×88px` 方案 03 Logo 的四片象限叶自四角（`±14px`）向心聚合，中央青色菱形准星随后旋转弹入锁定。
2. **Act 2 · 品牌定标（`280ms – 960ms`）**：Logo 下方遮罩升起 `RINOVA DEVTOOLS` 主字标与 `BUILT RIGHT INTO YOUR APP` 副标，与走表进度同步完成系统自检隐喻。
3. **Act 3 · 准星旋锁与激光切缝（`960ms – 1220ms`）**：字标轻向上淡出；Logo 中心青色准星放大至 `1.35×`、高速旋转 `135°` 并闪亮解锁，同步触发高光白蓝激光脉冲沿十字切缝向四边扫出，Logo 四片象限叶向外弹开 `±28px` 驱动外围大门机构。
4. **Act 4 · 四门微缝起动与对角退场（`1100ms – 1920ms`）**：四扇全屏蓝图幕布执行**两段式机械开合**——先向外裂开 `10px` 精密微缝透出下方工作台光线，随后以 `35ms` 对角错峰（`TL/BR` 先启，`TR/BL` 跟进）沿对角线加速划出视口；下方 Playground 主舞台由 `scale(1.032)` 稳步落回 `scale(1)`，左上角顶栏品牌 Logo 无缝接管。

---

## 2. 图层结构与视觉规格

| 图层 | z-index | 样式规格 | 说明 |
| --- | --- | --- | --- |
| **底层 · Playground 主舞台** | `1` | 初始 `scale(1.032)`、`opacity: 0.30`；顶栏左上角嵌入 `20×20px` 方案 03 Logo（仅 Hover 触发加载巡检脉冲） | 保持真实 DOM 渲染，幕布切开无二次白屏 |
| **中层 · 四象限蓝图门（`.quad-gate`）** | `50` | 4 块 `50% × 50%` 面板，底色 `#080a0f`，`40px` 蓝图细网格，靠中心双边 `1px solid rgba(59,130,246,0.30)` | 四角遥测标签（`SYS // RINOVA-KERNEL`、`00.0%`、`QUAD APERTURE LOCK`、`34 COMPONENTS READY`）随各门划出视口 |
| **上层 · 锁芯 Logo / 切缝激光 / 字标** | `51` | 居中 `88×88px` 矢量方案 03 Logo（四叶独立 `<path>` + 独立 `<g>` 准星）、`2px` 十字高光激光、等宽字标 | 全部 `pointer-events: none`，结束后卸载容器释放合成层 |

---

## 3. 精确时间轴与关键帧参数表（开发逐项对照）

> 严格仅操作 GPU 合成属性（`transform` / `opacity` / `filter`），零 Reflow。

| 元素 | 起始延迟 | 时长 | 缓动曲线 | 关键帧变化 |
| --- | --- | --- | --- | --- |
| 四角遥测标签 (`.gate-tag`) | `120ms` | `280ms` | `ease` | `opacity: 0 → 1`；右上角 `rAF` 四次方缓出走表 `00.0% → 100.0%`（`200ms` 起，`700ms` 完） |
| Logo 四叶聚合 (`kl-tl/tr/bl/br`) | `80/110/110/140ms` | `480ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `translate(±14px, ±14px) opacity 0 → (0, 0) opacity 1` |
| Logo 中心准星 (`.kl-core`) | `220ms` | `1200ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `0% scale(0) -90°` → `30% scale(1) 0°` → `72% 保持` → `85% scale(1.35) 135° brightness(1.6)` → `100% scale(0) 180° opacity 0` |
| 主字标 / 副标入场 | `280ms` / `380ms` | `440ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `translateY(115%) opacity 0 → translateY(0) opacity 1` |
| 主字标 / 副标呼出 | `960ms` | `240ms` | `ease` | `translateY(0) opacity 1 → translateY(-10px) opacity 0` |
| 十字激光扫缝 (`h` / `v`) | `1020ms` / `1040ms` | `320ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `0% scale(0) opacity 0` → `40% scale(1) opacity 1` → `100% opacity 0` |
| Logo 四叶解锁弹开 | `1040ms` | `340ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `translate(0,0) → translate(±28px, ±28px) scale(1.1) opacity 0` |
| **四门 `TL / BR` 对角切开** | `1100ms` | `760ms` | `cubic-bezier(0.74, 0, 0.22, 1)` | `0% (0,0)` → `16% (±10px, ±10px)` 微缝 → `100% (±103%, ±103%)` |
| **四门 `TR / BL` 对角切开** | `1135ms` | `760ms` | `cubic-bezier(0.74, 0, 0.22, 1)` | 同上，滞后 `35ms` 对角错峰 |
| 主舞台景深接管 | `1200ms` | `720ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `scale(1.032) opacity 0.30 → scale(1) opacity 1` |

---

## 4. 触发频次、跳过与无障碍策略

1. **会话级单次播放**：同会话首次进入 Playground 自动播放（`sessionStorage.setItem('rdt-playground-intro-seen', '1')`）；深链直达子页面或刷新不重复打扰；支持 URL 参数 `?intro=1` 强制重播用于演示与 QA 验收。
2. **随时跳过**：播放期间按 `Escape` 或点击视口任意处立即结束幕布并卸载 `.motion-overlay`。
3. **无障碍降级**：`@media (prefers-reduced-motion: reduce)` 下直接跳过开场幕布，主舞台零动画呈现。
4. **合成层清理**：监听 `.gate-tr` 的 `animationend`（约 `1900ms`）自动移除 `.motion-overlay` 节点，释放 GPU 显存。

---

## 5. 工程交付清单（供开发实施）

- [ ] `examples/playground`：按 [playground-motion-logo-1-keylock.html](./assets/playground-motion-logo-1-keylock.html) 落地 `IntroMotion` 开场组件，复用方案 03 Logo 的四叶与准星 SVG 结构。
- [ ] 接入 `sessionStorage` 首访控制、`?intro=1` 调试开关、`Esc`/点击跳过、`animationend` 自动卸载与 `prefers-reduced-motion` 降级。
- [ ] 核对 Dark / Light 双模及主标语（中文 `把调试台装进你的业务应用` / 英文 `Precision DevTools, Built Right Into Your App`）在开场退场后的一致性。
