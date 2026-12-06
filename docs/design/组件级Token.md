# 组件级 Token（Tier 3）

本文沉淀 Tier 3 组件级 Token，默认派生自 [设计规范](../设计规范.md) 的 Tier 2 语义变量，供主题作者与内置组件按需覆写。实现源为 `packages/core/src/styles/tokens.less`。

## 1. 悬浮球与像素角色（Launcher & Mascot）

| Token | 默认值（深 / 浅） | 用途 |
| --- | --- | --- |
| `--rdt-launcher-size` | `36px` | 悬浮球点击热区尺寸 |
| `--rdt-launcher-mascot-size` | `32px` | 悬浮球内 16×16 像素角色渲染尺寸（2px/格） |
| `--rdt-launcher-mascot-shadow` | `drop-shadow(0 1px 1px rgba(0, 0, 0, 0.28))` | 无底板角色轻投影 |
| `--rdt-launcher-ground` | `rgba(0, 0, 0, 0.22)` | 脚下椭圆地影（拖拽时缩小淡化） |
| `--rdt-launcher-ground-open` | `var(--rdt-accent)` | 面板展开时的微光地影 |
| `--rdt-launcher-badge-ring` | `#0e1117` / `#f7f8fa` | 右上角标切割外环色 |
| `--rdt-mascot-led` | 按 5 主题 × 深浅映射（默认 `#38e8ff` / `#0ea5e9`） | `bot` 像素眼、耳灯、胸口核心条与推进器主色 |
| `--rdt-mascot-amp` | `1`（顶栏品牌标 `0.4`） | 角色跳跃幅度系数 |
| `--rdt-mascot-hair` / `hair-hi` / `hair-lo` | `var(--rdt-accent)` 及明暗混色 | `faye` 发色与高光/暗部 |
| `--rdt-mascot-heart` / `spark` / `alert` / `zzz` | `#ff5c8a` / `#ffb020` / `var(--rdt-error)` / `var(--rdt-text-tertiary)` | 情绪与动作气泡色 |

> 旧版无底板化之前的 `--rdt-launcher-bg`、`--rdt-shadow-launcher*` 仅作兼容保留，悬浮球不再消费。

## 2. 表格与列宽握点（Table）

| Token | 默认值（深 / 浅） | 用途 |
| --- | --- | --- |
| `--rdt-table-head-h` | `32px` | 吸顶表头高度 |
| `--rdt-table-row-h` | `var(--rdt-row-h)`（标准 `34px` / 高密 `28px`） | 表体行高 |
| `--rdt-table-grip` | `var(--rdt-border-strong)` | 列宽双竖线握点常态色（高 50%） |
| `--rdt-table-grip-hover` | `var(--rdt-text-secondary)` | 表头悬停时握点色 |
| `--rdt-table-grip-active` | `var(--rdt-accent)` | 握点悬停或拖拽中参考线色（拉满表头高） |

## 3. Switch 与 Toggle 几何

| Token / 部件 | `sm` | `md` | `lg` | 说明 |
| --- | --- | --- | --- | --- |
| Switch 轨道（宽 × 高） | `28 × 16px` | `32 × 18px` | `38 × 22px` | 关态 `--rdt-surface-3`，开态 `--rdt-accent` |
| Switch 滑块 | `12px` | `14px` | `16px` | 按压时沿横轴拉长 `3px` |
| Toggle 微开关轨（带文案） | `20 × 11px` | `24 × 13px` | `26 × 14px` | 关态滑块居左，开态通电 `--rdt-accent` 居右 |
| Toggle 仅图标键帽 | `25 × 25px` | `30 × 30px` | `34 × 34px` | 底部内嵌 LED 灯槽（`11×2.5px` / `14×3px`） |

## 4. 侧栏、详情与代码块

| Token | 默认值 | 用途 |
| --- | --- | --- |
| `--rdt-rail-indicator-w` | `2px` | 侧栏激活指示竖条宽度 |
| `--rdt-detail-card-radius` | `var(--rdt-radius-lg)`（`12px`） | 设置分组卡片与网络详情卡片圆角 |
| `--rdt-scrollbar-size` | `6px` | 全组件主题化细轨滚动条粗细 |
