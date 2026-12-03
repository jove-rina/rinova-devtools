# Switch

分组：表单控件  
内核：`Switch`（工厂 `switchControl()`）  
适配器：`RdtSwitch`

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../设计规范.md)。

## 1. 用途

切换单个布尔设置，如「采集中 / 暂停」「自动贴边」。结果应立刻可读：开或关一眼可辨。

## 2. 构成

轨道 + 滑块。无障碍名称由 `ariaLabel` 提供（开关本身通常没有可见文案，文案放在 [Field](./Field.md) 或设置行左侧）。

## 3. 交互

- 点击或键盘激活（Enter / Space）切换，触发 `onChange`。
- 角色为 `switch`，用 `aria-checked` 表示开闭。
- 禁用时不可切换，外观禁用（整体 `opacity: 0.55`，光标 `not-allowed`）。禁用时开 / 关仍要一眼可辨：开为强调色轨道、滑块在右；关为可见的中性描边轨道、灰色滑块在左（见第 5 节）。只读时同样不可切换，但仍可聚焦阅读，不降低透明度。只读弱标记：轨道外缘加一圈 1px 虚线描边（`--rdt-border-strong`），轨道与滑块颜色不变，光标 `default`，不出现悬停与按下拉长。禁用与只读同时设置时按禁用处理。

## 4. 状态

关、开、悬停、焦点、按下（滑块可轻微拉长）、禁用且关、禁用且开、只读。

## 5. 设计

- 几何全部使用 `--rdt-switch-w` / `--rdt-switch-h` / thumb 相关 Token，随三档视图缩放，不写死像素。
- 关闭轨道为 `--rdt-switch-track`，打开为 `--rdt-switch-track-on`（强调色）；滑块颜色分开关态。
- 禁用且关（`.rdt-switch:disabled:not([aria-checked='true'])`）：轨道底色不变，1px 实线描边改用 `--rdt-switch-border-disabled`，滑块改用 `--rdt-switch-thumb-disabled`，整体仍 0.55。取值：深色分别为 `var(--rdt-border-strong)`（`#384454`）和 `var(--rdt-switch-thumb)`，与现状相同；浅色均为 `#64748b`。目的是浅色主题叠透明度后轨道轮廓（对白底约 2.1:1）和滑块（对轨道约 1.9:1）仍看得见（2026-12-03 按实现样式截图取色复核：白底上描边 2.14:1、滑块 1.92:1），不与背景融成一片。禁用且开不变（强调色轨道与描边，`--rdt-switch-thumb-on` 滑块）。详见里程碑 2 设计规范 3.10。
- 切换动画见设计规范动效清单，减弱动态时只保留颜色变化。

## 6. 使用要点

- 必须提供 `ariaLabel`，或保证 Field 标签能关联到开关。
- 需要「部分选中」时用 [Checkbox](./Checkbox.md) 的 `indeterminate`，不要用 Switch。
