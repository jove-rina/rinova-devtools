# SideNav

分组：布局  
内核：`SideNav`  
适配器：`RdtSideNav`
设计稿：[SideNav.svg](./SideNav.svg)

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../../设计规范.md)。

> 现行规则：固定为图标栏 + 即时 Tooltip（无展开 / 收起态），选中态采用克制中性竖条，对消费端同样生效。

## 1. 用途

在中、大档展示插件导航；小档收成顶部图标栏。

## 2. 构成

- 插件项：只有图标，宽度固定为 `--rdt-rail-w`。没有名称标签。
- 页脚：主题在设置上方，同样只有图标。
- 选中指示条（`.rdt-rail__indicator`）。
- 没有展开 / 收起按钮。

## 3. 交互

- 悬停或键盘聚焦插件项、主题、设置时，立即（`delay` 为 0）显示官方 Tooltip：中、大档在右侧，小档在下方。指针离开或失焦立即收起，同一时间只有一条。不用原生 `title`，可访问名称是 `aria-label`。
- 主题项的 Tooltip 与 `aria-label` 写当前模式（如「主题：深色」），点击在深色 / 浅色之间切换。
- 键盘：插件项可 Tab 聚焦，Enter / Space 激活（与现行一致）。
- 小档主题放在设置之后、栏尾；版本号不显示。

## 4. 状态

默认、悬停、键盘焦点、选中、选中 + 悬停（与选中相同）、选中 + 焦点（焦点环完整可见）。

## 5. 设计

- 根节点是 `nav.rdt-rail`，`role="tablist"`。
- 选中态：只用一种主要指示，不用渐变、发光、彩色阴影或彩色底块。选中项左缘一条 2px 竖条 `--rdt-nav-indicator`（主文字色），图标 `--rdt-nav-icon-selected`，底色 `--rdt-nav-bg-selected`（透明）。悬停只出现 `--rdt-nav-bg-hover` 底色，不出竖条。选中再悬停与选中相同。焦点环 `outline: 2px solid var(--rdt-accent-border)`，叠在选中项上仍完整可见。Token 取值见 [设计规范](../../设计规范.md) 与 [组件级 Token](../组件级Token.md)。
- 小档选中为底部 2px 横条，颜色同竖条。
- 指示条位置按实际矩形计算，移动用 `--rdt-duration-fast` + `--rdt-ease-standard` 平移，不用弹簧回弹；项不做按下缩放。
- 项圆角 `--rdt-nav-radius`（4px）。

## 6. 使用要点

- 更新插件项时用 `setProps` 刷新，不要清空整条侧栏再重建，以免丢掉已挂载的 SideNav。
- 主题必须留在侧栏页脚或小档顶部图标栏，不要进 [WindowControls](./WindowControls.md)。
- 属性：`items`、`footer`、`indicator`、`ariaLabel`。
