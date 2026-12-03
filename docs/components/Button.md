# Button

分组：表单控件  
内核：`Button`（工厂 `button()`）  
适配器：`RdtButton`

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../设计规范.md)。

## 1. 用途

触发一次操作。用于工具栏、表单提交、危险确认、图标操作和「复制成功」这类即时反馈。

## 2. 构成

- 可选前导图标，或 loading 时的旋转指示（与图标互斥）。
- 文案（`label`）。图标按钮也必须有 `ariaLabel` 或 `title`，不能只靠图形。

## 3. 交互

- 单击触发 `onClick`。`disabled` 或 `loading` 时不可点。
- `confirm`（`true` 或自定义文案）开启两段式确认：第一次点击进入待确认（默认「确认执行？」，`data-armed`，倒计时 `BUTTON_CONFIRM_MS` 为 2600ms，语气切到危险），第二次点击才真正执行。超时未确认则自动复原。该能力只在官方 `Button` / `RdtButton` 上开放，底层 `button()` 工厂不提供。
- `loading` 期间按钮保持不可用，并暴露 `aria-busy`，避免重复提交。
- 键盘：可聚焦，Enter / Space 激活（原生 button 行为）。
- 复制类操作成功后，图标短暂切换为打勾，随后自动还原（时长见设计规范动效清单）。
- 按钮没有 `readonly`。

## 4. 状态

默认、悬停、焦点、按下、禁用、加载、待确认。

## 5. 设计

- 尺寸：`md` 用 `--rdt-control-h`，`sm` 用 `--rdt-control-h-sm`。圆角 `--rdt-radius-sm`，字号走主力文本 Token。
- 语气：`default` / `primary` / `danger` / `ghost`。主按钮用强调色与 `--rdt-on-accent`；危险用错误语义色；幽灵按钮无实底，靠文字和图标识别。
- 焦点使用 `--rdt-focus-ring`。不要为单按钮另定字号。

## 6. 使用要点

- 图标-only 必须有无障碍名称。
- 异步提交应使用 `loading`，不要在点击后立刻销毁按钮导致焦点丢失。
- Vue / React 为 `RdtButton`，行为与内核一致。
