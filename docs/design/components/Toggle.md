# Toggle

分组：表单控件  
内核：`Toggle`  
适配器：`RdtToggle`
设计稿：[Toggle.svg](./Toggle.svg)

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../../设计规范.md)。

## 1. 用途

按钮式开关：按下一次在开 / 关之间切换并**保持状态**，适合工具栏与面板内的模式切换，如「保持日志」「静音」「只显示异常」。与 `Switch`（设置型布尔）、`Segmented`（互斥多选一）、`Button`（一次性动作）不是一回事，职责边界见第 6 节。

## 2. 构成

- 一个原生 `<button>`，内容可以是图标、文案或图标 + 文案；仅图标时必须提供 `ariaLabel`。
- 没有可见文案时，无障碍名称由 `ariaLabel` 提供；有可见文案时以文案为名称。

## 3. 交互

- 点击或键盘（Enter / Space）切换开 / 关，触发 `onChange`。状态用 `aria-pressed="true | false"` 暴露。
- `disabled`：不可聚焦完成操作、不能切换，整体 `opacity: 0.55` + `cursor: not-allowed`，开 / 关配色仍可辨。
- `readonly`：可以聚焦阅读当前状态但不能切换；外框改为虚线弱标记（颜色不变），光标 `default`，无悬停高亮，文字与透明度不变。
- `disabled` 与 `readonly` 同时设置时按禁用处理，不画虚线。
- `loading`：与 [Button](./Button.md) 同口径——切换进行中显示旋转指示（与图标互斥、文案保留），不可点也不能切换，开 / 关值保持不变，并暴露 `aria-busy`，避免重复切换；与 `readonly` 同设时按禁用处理，不画虚线。
- 尺寸 `sm` / `md` 两档；三种适配器行为与观感一致。

## 4. 状态

关、开、悬停、焦点、按下、禁用且关、禁用且开、只读、加载中。

## 5. 设计

- 走「硬件锁存键帽 + 开关双通道」设计语言，告别整块实心强调底，与一次性动作 `Primary Button` 彻底拉开辨识度，不依赖颜色也可分辨开 / 关：
  - **带文案形态（锁存键帽 + 右侧内嵌微开关轨）**：高度 `md` 用 `--rdt-control-h`、`sm` 用 `--rdt-control-h-sm`，圆角 `--rdt-radius-sm`。关态为浮起键帽（`--rdt-surface-2` + `--rdt-border` + 顶 `1px --rdt-highlight-top` + 底 `2px --rdt-border-strong` 物理压边），右侧独立内嵌微型开关轨（`md` `24×13px` / `sm` `20×11px`，`--rdt-inset` 槽），中性滑块居**左**；开态为视觉下沉 `1px` 的锁存态（`--rdt-accent-soft` + `--rdt-accent-border` + 顶部极浅内阴影），图标与文字点亮为 `--rdt-accent-text`，右侧微轨通电变为 `--rdt-accent` 实心强调色、白色滑块滑至**右**端。
  - **仅图标形态（方形锁存键 + 底部 LED 状态灯槽）**：方形按键（宽 = 高，`--rdt-radius-sm`），图标略上移 `2.5px`；正下方内嵌独立水平灯槽（`md` `14×3px` / `sm` `11×2.5px`）：关态为熄灭凹槽（`--rdt-inset`），开态点亮为 `--rdt-accent` 发光灯条，直观区分于普通 `IconButton`。
- 受控与过程态：`readonly` 沿用统一虚线外框且滑块锁定当前开/关位（`opacity: 1`、`cursor: default`）；`loading` 仅左侧显示 `rdt-spinner`（替代图标、保留文案），右侧微滑块保持原位不抖动；`disabled` 保持 `opacity: 0.55`，开/关位置与轨道明暗仍可辨。
- 焦点沿用双环 `--rdt-focus-ring`；动效走 `--rdt-duration-normal` + `--rdt-ease-spring-snappy`（减弱动态效果下关闭位移与弹性过渡）。
- **带文案形态逐态 Token**：
  - 默认关态：`background: var(--rdt-surface-2)`、`border: 1px solid var(--rdt-border)`、`box-shadow: inset 0 1px 0 var(--rdt-highlight-top), inset 0 -2px 0 var(--rdt-border-strong)`、`color: var(--rdt-text-secondary)`；右侧微轨 `var(--rdt-inset)`、滑块 `var(--rdt-text-tertiary)`。
  - 悬停关态：`background: var(--rdt-surface-3)`、`border-color: var(--rdt-border-strong)`、`color: var(--rdt-text)`。
  - 开态（含悬停）：`background: var(--rdt-accent-soft)`、`border-color: var(--rdt-accent-border)`、`color: var(--rdt-accent-text)`、`box-shadow: inset 0 1px 2px var(--rdt-overlay)`，视觉下沉 `1px`；右侧微轨通电为 `var(--rdt-accent)`，滑块 `var(--rdt-on-accent)` 滑至右端。
  - `readonly`：`border-style: dashed`、`border-color: var(--rdt-border-strong)`、`background: var(--rdt-inset)`、`opacity: 1`、`cursor: default`。
  - `disabled`：`opacity: 0.55`、`cursor: not-allowed`。
- **仅图标形态逐态 Token**：正方形按键，关态底色 `var(--rdt-surface-2)`、灯槽 `var(--rdt-inset)`；开态底色 `var(--rdt-accent-soft)`、边框 `var(--rdt-accent-border)`、灯槽点亮为 `var(--rdt-accent)`；图标略上移为灯槽留出空间。

## 6. 使用要点

- **用 Toggle**：工具栏 / 面板内需要「按下即保持」的二态切换（保持日志、静音、锁定滚动）。
- **用 [Switch](./Switch.md)**：设置行 / 表单里的布尔设置，语义是「这项偏好开不开」（`role="switch"`）。
- **用 [Segmented](./Segmented.md)**：三个及以上互斥选项里选一个。
- **用 [Button](./Button.md)**：触发一次性动作，不需要保持按下状态。
- 切换伴随异步操作时给 `loading`，进行中不能再切换；不要在异步期间只设 `disabled` 而不给进行中反馈。
- 布尔配置字段仍走 `type: 'switch'`；配置 Schema 不提供 `type: 'toggle'`。
