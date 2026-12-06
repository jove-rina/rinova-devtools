# 里程碑 5：`@rinova/devtools` Logo、Favicon 与品牌 Motion 设计规范

> 状态：**已评审定稿（可交付开发）** · 2026-12-06 · 维护人：设计师 · 工作分支：`feature_milestone_5`
> 选定方案：**方案 03（四象限切割准星 / Quad-Gate Precision Aperture）**
> 矢量源文件：[logo-03-quad-aperture.svg](./assets/logo/logo-03-quad-aperture.svg)
> 动效展示原型：[logo-03-motion-demo.html](./assets/logo/logo-03-motion-demo.html)
> 关联规范：[Playground方案E设计规范.md](./Playground方案E设计规范.md) · [Playground入场Motion设计规范.md](./Playground入场Motion设计规范.md)

---

## 1. Logo 几何结构与视觉寓意

方案 03 以「**剖开应用内核、洞察全链路**」为核心意象，与 Playground 方案 E 瑞士建筑网格及四门切割开场 Motion 完全同源：

- **基准画布**：`viewBox="0 0 64 64"`，安全边距 `4px`。
- **外轮廓底座**：`56×56px` 圆角矩形（`rx="12"`），填充深炭黑 `#090B10`。
- **四象限叶片（`q-tl` / `q-tr` / `q-bl` / `q-br`）**：
  - 四个 `15×15px` 外圆角（`r=4`）、内 `45°` 斜切倒角几何叶片，叶片间保留精确 `6px` 十字光缝。
  - **三阶灰度 + 单象限主强调色**：左上 `#E2E8F0`、右上 `#94A3B8`、左下 `#94A3B8`、右下随主题主色联动（默认蓝 `#3B82F6`）。
- **中央准星核心（`q-core`）**：`8.5×8.5px` 圆角方块（`rx="1"`）绕中心 `(32, 32)` 旋转 `45°`，默认填充高光青色 `#38E8FF`（随主题 LED 联动）。

### 五套内置主题色联动映射

| 主题 | 右下象限主色 (`--accent`) | 中央准星高光 (`--core`) |
| --- | --- | --- |
| `default` | `#3B82F6` | `#38E8FF` |
| `emerald` | `#10B981` | `#34F5B5` |
| `violet` | `#8B5CF6` | `#C084FC` |
| `amber` | `#F59E0B` | `#FCD34D` |
| `slate` | `#64748B` | `#E2E8F0` |

---

## 2. 多尺寸 Favicon PNG 交付清单

全部由方案 03 矢量精确超采样渲染（透明底、8-bit RGBA、无锯齿），位于 `./assets/logo/favicons/`：

| 文件名 | 尺寸 | 适用场景 |
| --- | --- | --- |
| [favicon-16x16.png](./assets/logo/favicons/favicon-16x16.png) | `16×16` | 浏览器标签页标准图标 |
| [favicon-32x32.png](./assets/logo/favicons/favicon-32x32.png) | `32×32` | 高清 Retina 标签页 / 书签栏 |
| [favicon-48x48.png](./assets/logo/favicons/favicon-48x48.png) | `48×48` | 桌面快捷方式 / `.ico` 合成源 |
| [favicon-64x64.png](./assets/logo/favicons/favicon-64x64.png) | `64×64` | 面板顶栏 / 扩展图标 |
| [apple-touch-icon-180x180.png](./assets/logo/favicons/apple-touch-icon-180x180.png) | `180×180` | iOS Safari 主屏幕图标 |
| [favicon-192x192.png](./assets/logo/favicons/favicon-192x192.png) | `192×192` | Android / Web App Manifest |
| [favicon-512x512.png](./assets/logo/favicons/favicon-512x512.png) | `512×512` | PWA 启动图 / 应用商店 / README 徽标 |

---

## 3. 官方 Logo 独立 Motion 动效库（4 种全部保留）

所有动效均以 `transform-box: fill-box; transform-origin: center;` 驱动，仅使用 `transform` 与 `opacity`，可在组件库与 Playground 不同场景按需复用（验收原型见 [logo-03-motion-demo.html](./assets/logo/logo-03-motion-demo.html)）：

| 编号 | 动效名称 | 运动规格 | 推荐复用场景 |
| --- | --- | --- | --- |
| **01** | **四象限聚合入场（`Assemble`）** | 四叶从 `±12px` 四角向心归位（`620ms cubic-bezier(0.16,1,0.3,1)`，错峰 `0/45/45/90ms`），`260ms` 后中心准星 `scale(0) rotate(-90°) → scale(1) rotate(0°)` 弹入 | 开场 Motion 锁芯组装、品牌闪屏 |
| **02** | **悬停微张光圈（`Hover Aperture`）** | 四叶向外微张 `±2.6px`，中心准星 `rotate(90deg) scale(1.18)`（`280ms cubic-bezier(0.22,1.28,0.36,1)`） | 卡片图标、外链品牌按钮 |
| **03** | **加载巡检脉冲（`Loading Telemetry`）** | 四叶按顺时针（`TL → TR → BR → BL`）以 `0s / 0.2s / 0.4s / 0.6s` 错峰执行 `1.4s` 呼吸脉冲（`opacity 0.45 ↔ 1, scale 1 ↔ 1.04`）；中心准星 `2.8s cubic-bezier(0.65,0,0.35,1)` 间歇旋锁（`0° → 180° → 360°`, `scale 0.92 ↔ 1.15`） | **Playground 顶栏左上角品牌位（仅 Hover 触发）**、面板初始化 Loading |
| **04** | **点击解锁脉冲（`Click Trigger`）** | 点击瞬间四叶向外弹开 `±4.5px` 并回弹归位，中心准星完成 `180°` 翻转脉冲（`480ms cubic-bezier(0.22,1.28,0.36,1)`） | 悬浮球唤醒反馈、品牌彩蛋点击 |

---

## 4. Playground 左上角品牌位专属应用规则（定稿）

1. **视觉呈现**：替换原 `8×8px` 主题色纯方块，改为 `20×20px`（或 `22×22px`）内联矢量方案 03 Logo + `@rinova/devtools` 等宽粗体字标。
2. **动效触发条件（关键约束）**：
   - **默认常态静止**（不自动循环播放，避免分散文档阅读注意力与持续占用合成层）。
   - **仅当鼠标 `:hover`（或键盘 `:focus-visible`）品牌单元格时**，启动 **03 · 加载巡检脉冲（`Loading Telemetry`）** 动画；鼠标移出后立即停止动画并平滑复原至默认静态帧。
3. **减弱动态效果降级**：在 `@media (prefers-reduced-motion: reduce)` 下关闭脉冲与旋转动画，仅保留常规悬停反馈。

---

## 5. 工程接入清单（供开发实施）

- [ ] 将 `assets/logo/favicons/` 下的 PNG（及 `logo-03-quad-aperture.svg`）拷贝至 `examples/playground/public/` 并在 `index.html` 中声明 `<link rel="icon">` 与 `apple-touch-icon`。
- [ ] 在 Playground 主顶栏左上角接入内联 SVG 方案 03 Logo，绑定 `.brand:hover` / `.brand:focus-visible` 触发 `Loading Telemetry` 动效，并接入当前主题色变量 `--accent` / `--core`。
- [ ] 保留其余 3 种独立 Logo Motion CSS 类名（`assemble` / `hover-aperture` / `click-trigger`）供后续面板加载态与互动彩蛋复用。
