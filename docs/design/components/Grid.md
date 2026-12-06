# Grid

分组：布局  
内核：`Grid`（工厂 `grid()`）、`GridItem`（工厂 `gridItem()`）  
适配器：`RdtGrid`、`RdtGridItem`
设计稿：[Grid.svg](./Grid.svg)

本文是该组件的交互与设计说明。属性全集和框架接入见 [API 与使用说明](../../API与使用说明.md)；字号、色值、间距和通用动效见 [设计规范](../../设计规范.md)。

## 1. 用途

基于 CSS Grid 的二维网格布局容器，用于面板内的多列卡片、指标概览、表单双列排布与响应式自适应网格；配套 `GridItem` 用于控制跨列、通栏或跨行。

## 2. 构成

- `Grid`：网格容器（`div.rdt-grid`），承接直接子项或 `GridItem`。
  - 列定义支持三种方式：固定等分裂数（`columns: number`，自动按 `repeat(n, minmax(0, 1fr))` 防止内容撑爆）、自定义轨道模板（`columns: string`，如 `'160px 1fr'`）、或响应式最小列宽（`minColumnWidth`，自动按 `repeat(auto-fit, minmax(min(100%, w), 1fr))` 随面板宽窄增减列数）。
  - 行列间距支持语义档位（`'none' | 'xs' | 'sm' | 'md' | 'lg'`）或自定义数值 / CSS 长度，并允许 `rowGap` / `columnGap` 独立覆盖。
  - 支持对齐（`align` / `justify`）与紧凑回填（`dense`）。
- `GridItem`：网格子项容器（`div.rdt-grid__item`），可选设置 `colSpan`（正整数或 `'full'` 整行通栏）、`rowSpan`、`colStart` / `rowStart` 及单项对齐（`align` / `justify`）。

## 3. 交互

- 纯布局容器，无交互事件、不拦截焦点或键盘顺序。
- 随面板拖拽缩放或字号档位切换自动重排；使用 `minColumnWidth` 时，宽面板多列展开、窄面板自动收拢至单列，不产生横向滚动条。

## 4. 状态

默认态（无悬停、禁用或选中态）。

## 5. 设计

- 间距默认走 `--rdt-space-*` Token，不硬编码像素值：
  - `none`：`0`
  - `xs`：`--rdt-space-2`
  - `sm`：`--rdt-space-3`
  - `md`（默认）：`--rdt-space-4`
  - `lg`：`--rdt-space-6`
- 网格容器与直接子项均设置 `min-width: 0`，避免长文本、代码块或表格把等分轨道撑出面板边界。
- Vue / React 适配器借助 `display: contents` 透传插槽内容，保证插槽内的子元素与 `RdtGridItem` 直接参与 CSS Grid 轨道排布，三端表现一致。

## 6. 使用要点

- 面板宽度可变时，优先用 `minColumnWidth`（如 `160`）代替写死过多列数；需要某一项在任意列数下都独占整行时，在 `GridItem` 上使用 `colSpan: 'full'`。
- 需要用户手动拖拽调节两栏比例时，用 [Splitter](./Splitter.md)，不要用 `Grid` 替代。
- 单行水平工具操作排布优先用 [Toolbar](./Toolbar.md)。
