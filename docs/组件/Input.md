# Input

分组：表单控件  
内核：`Input`（工厂 `input()`）  
适配器：`RdtInput`

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../设计规范.md)。

## 1. 用途

单行文本输入，覆盖搜索、密码、链接、数字等常见类型。在窄面板里应能完整显示值的开头，并方便清除。

## 2. 构成

- 根节点是 `.rdt-input-wrap`（`class` / `style` 写在包装节点上）。工厂 `input()` 返回内部的 `input` 元素。
- 可选前缀图标。
- 输入区。
- 可清除时，在有内容且非禁用、非只读时显示清除按钮。

## 3. 交互

- 输入过程触发 `onInput`，失焦或提交语义触发 `onChange`；按 Enter（非输入法拼写中）触发 `onEnter`。
- 点击清除按钮清空内容并让输入框重新获得焦点。
- `type="search"` 时：隐藏浏览器自带清除按钮；未指定 `prefixIcon` 则使用搜索图标；未指定 `clearable` 时同样可清除。
- 禁用或只读时不能编辑，也不出现清除按钮。

## 4. 状态

空、已输入、悬停、焦点、禁用、只读、错误（错误态通常由 [Field](./Field.md) 的 `error` 声明，输入框标记 `aria-invalid`）。

## 5. 设计

- 高度：`md` 为 `--rdt-control-h`，`sm` 为 `--rdt-control-h-sm`。
- `mono` 时使用 `--rdt-font-mono`，适合 token、URL、ID。
- 前缀图标与清除按钮使用 `--rdt-icon-sm`，不挤占输入区到无法阅读。
- 边框、背景和焦点环走表面与焦点 Token，不写死色值。

## 6. 使用要点

- 无可见标签时必须提供 `ariaLabel`，或放在 [Field](./Field.md) 里由标签关联。
- 不要把多行内容塞进 Input，改用 [Textarea](./Textarea.md)。
