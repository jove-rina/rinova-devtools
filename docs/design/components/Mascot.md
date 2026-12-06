# Mascot

分组：数据展示  
内核：`Mascot`（工厂 `createMascot()`，读取实例 `mascotOf(el)`）  
适配器：`RdtMascot`

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../../设计规范.md)；悬浮球运行态与招牌动作完整对照见 [Launcher](../frameworks/Launcher.md)。

## 1. 用途

16×16 原生像素角色组件：既驱动面板悬浮球与顶栏品牌标，也可直接在业务插件或文档页面中独立挂载，支持 5 位内置角色、5 态情绪表情、8 种一次性反应与可选光学地影。

## 2. 构成

- 外层容器（`.rdt-mascot-host`）：持有 `--rdt-mascot-size`（默认 `48px`，最小 `16px`），控制交互属性 `data-interactive` / `data-active`。
- 角色画布：16×16 栅格矢量像素画（`shape-rendering: crispEdges`），按眼、嘴锚点叠加表情与气泡图层。
- 光学地影（`shadow` 为 `true` 时显示）：角色脚下的椭圆投影。

## 3. 交互

- `avatar`：选择内置角色，支持 `'bot'`（默认，精密悬浮探针）、`'faye'`（赛博少女）、`'prince'`（持剑王子）、`'princess'`（皇冠公主）、`'cat'`（招财橘猫）。
- `mood`：持续情绪状态，支持 `'idle'` / `'happy'` / `'surprised'` / `'alert'` / `'sleep'`。
- `reaction`：一次性动作，支持 `'hop'` / `'nod'` / `'notice'` / `'talk'` / `'wave'` / `'cheer'` / `'shock'` / `'enter'`（`enter` 为 `bot` 与 `faye` 专属入场动效），高 `rank` 进行中时忽略低 `rank` 动作。
- `interactive` / `onClick`：开启后宿主暴露 `role="button"`、`tabIndex=0`，支持鼠标点击与键盘 `Enter` / `Space` 触发 `cheer` 反应并回调 `onClick`。
- `mascotOf(el)`：从已挂载的 DOM 节点获取底层 `MascotInstance`，命令式调用 `setAvatar`、`setMood`、`react`、`enter`。

## 4. 状态

- 5 位内置角色：`bot` / `faye` / `prince` / `princess` / `cat`。
- 5 种情绪：`idle` / `happy` / `surprised` / `alert` / `sleep`。
- 激活态（`active`）与交互态（`interactive`），焦点使用双环 `--rdt-focus-ring`。

## 5. 设计

- 16×16 整格像素渲染，不产生锯齿模糊。
- `bot` 角色的天线尖端、双侧耳灯、胸口核心条、像素眼与推进器火焰跟随 `--rdt-mascot-led`（5 套内置主题 × 深浅模式独立配色），`faye` 发色跟随 `--rdt-mascot-hair`。
- 在 `prefers-reduced-motion: reduce` 下停止悬浮位移、呼吸、眨眼、推进器闪烁与反应动画，保留颜色、表情与告警状态语义。

## 6. 使用要点

- 列表或角色选择器中预览多个角色时，建议只给当前选中项传入 `active: true`（或结合样式控制），避免多个角色同时持续播放呼吸与眨眼动画。
- 只需要纯展示时不要设置 `interactive` 或 `onClick`，以免给装饰性角色加上多余的按钮焦点停靠点。
