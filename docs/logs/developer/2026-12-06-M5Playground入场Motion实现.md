# 2026-12-06 M5 品牌 Logo、Favicon 与融合开场 Motion 实现日志

- **日期**：2026-12-06（Asia/Shanghai）
- **角色**：开发工程师
- **关联任务**：[开发任务.md](../../milestones/5-设计升级与改版/开发任务.md)（`M5-T13`）
- **依据文档**：[Logo与品牌动效设计规范.md](../../milestones/5-设计升级与改版/Logo与品牌动效设计规范.md) · [Playground入场Motion设计规范.md](../../milestones/5-设计升级与改版/Playground入场Motion设计规范.md) · [playground-motion-logo-1-keylock.html](../../milestones/5-设计升级与改版/assets/playground-motion-logo-1-keylock.html)

## 完成事项

1. **多尺寸 Favicon 与 SVG Logo 接入（`examples/playground/public/`、`examples/playground/index.html`）**
   - 从里程碑 5 `assets/logo/` 拷贝 `logo-03-quad-aperture.svg` 及全部 7 张 Favicon PNG（`16/32/48/64/192/512` 与 `apple-touch-icon-180x180.png`）至 `examples/playground/public/`。
   - 在 `examples/playground/index.html` 声明对应 `<link rel="icon">` 与 `<link rel="apple-touch-icon">` 标签。

2. **方案 03 Logo 组件、5 主题色映射与 4 种独立 Motion（`utils/logo.ts`、`pages/shell.ts`、`styles/playground.css`）**
   - 新增 `examples/playground/src/utils/logo.ts`（`createBrandLogoSvg`），以 CSP 安全的 SVG DOM 节点复用方案 03 四象限切割准星几何（支持带外框与无外框锁芯两种形态）。
   - 在 `playground.css` 五套内置主题（`default` / `emerald` / `violet` / `amber` / `slate`）下映射 `--logo-accent` 与 `--logo-core`，并完整保留 4 种独立 Logo Motion CSS 类名（`assemble` / `hover-aperture` / `loading-telemetry` / `click-trigger`）。
   - 替换顶栏左上角 `.brand-dot` 为 `20×20px` 方案 03 内联 SVG（`.brand-logo`）：**常态静止**，仅在 `.strip-brand:hover` 或 `.strip-brand:focus-visible` 时播放「03 加载巡检脉冲」，移出即停并平滑复原；`@media (prefers-reduced-motion: reduce)` 下自动禁用动画。

3. **融合方案 1 开场 Motion 升级与主标题定稿同步（`intro-motion.ts`、`main.ts`、`state.ts`、`styles/playground.css`）**
   - 将 `intro-motion.ts` 与 `playground.css` §9 升级为**融合方案 1（Logo 机械锁芯驱动四门切割）**：
     - 中央 `88×88px` 无框方案 03 Logo 作为机械锁芯，四叶自 `±14px` 向心聚合（`80/110/110/140ms`）→ 中心准星弹入并于 `1040ms` 节点旋锁 `135°` 闪亮（`brightness(1.6)`）→ 十字激光脉冲扫缝（`1020ms` / `1040ms`）与四叶 `±28px` 解锁弹开 → 四扇蓝图大门 `10px` 微缝蓄力与 `35ms` 对角错峰划出视口（`1100ms` / `1135ms`）→ 主舞台 `scale(1.032) opacity 0.30 → scale(1) opacity 1` 接管。
     - 保留 `rAF` 四次方缓出 `00.0% → 100.0%` 走表（`200ms` 起，`700ms` 完）、`sessionStorage`（`rdt-playground-intro-seen`）同会话首访控制、`?intro=1` 强制重播、子路径/组件深链跳过、`Escape`/点击随时跳过（防误触底层且放行 DevTools 宿主）、`prefers-reduced-motion: reduce` 零幕布降级、移动端 `<= 960px` 字号与锁芯缩放适配，以及 `.gate-tr` / `.app-content` 的 `animationend` 卸载清理与 `2150ms` 兜底定时器。
   - 保持总览 Hero 主标题定稿文案：中文 `把调试台装进你的业务应用` / 英文 `Precision DevTools, Built Right Into Your App`（`state.ts`）。

## 静态检查

- 执行 `./examples/playground/node_modules/.bin/tsc --noEmit -p examples/playground/tsconfig.json`、`./packages/core/node_modules/.bin/tsc --noEmit -p packages/core/tsconfig.json`、`./node_modules/.bin/tsc --noEmit -p packages/vue/tsconfig.json`、`./node_modules/.bin/tsc --noEmit -p packages/react/tsconfig.json` 与 `./examples/playground/node_modules/.bin/vite build examples/playground`，全部通过（exit code 0，产物输出至 `examples/playground/dist/`）。
- 按仓库开发阶段分工约定，未自行运行 `pnpm test` 与 `pnpm test:e2e`，留待测试工程师统一执行与验收。
