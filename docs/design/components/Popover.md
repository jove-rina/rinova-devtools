# Popover

分组：浮层  
内核：`Popover`  
适配器：`RdtPopover`
设计稿：[Popover.svg](./Popover.svg)

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../../设计规范.md)。

## 1. 用途

从触发器打开一块可交互的内容浮层，如短表单、说明加操作。比 Tooltip 更重，比 Dialog 更轻，不锁整个页面（除非内容自己这样做）。

## 2. 构成

- 触发器（`aria-haspopup="dialog"`，维护展开状态）。
- 浮层（`role="dialog"`，可聚焦），默认插槽 / React `children` 为内容。
- 可有关闭控件；`closeOnOutside` 控制点外部是否关闭。

## 3. 交互

- 点击触发器打开；再次点击或按约定关闭。打开后焦点进入浮层。
- Escape 或（允许时）点击外部关闭，并把焦点还给触发器。
- 自定义触发器已被挂载时，不得把该节点搬到别处。
- 受控使用 `open` / `onOpenChange`。

## 4. 状态

关闭、打开、由外部关闭 / Escape 关闭。

## 5. 设计

- 层级 `--rdt-z-popover`，阴影 `--rdt-shadow-md`，圆角 `--rdt-radius-md`。
- 内边距与面板密度一致，不要做成第二块巨型面板。
- 放置策略 `placement`（含 `auto`）应避免溢出视口或被面板裁切。

## 6. 使用要点

- 需要强确认、异步提交或锁页面 / 锁面板时，用 [Dialog](./Dialog.md)。
- 只读短说明用 Tooltip。
