# RIN-12 U3 默认尺寸下文档流 JsonView 被压成 0 高

- Linear：https://linear.app/rinova/issue/RIN-12
- 状态：进行中（以 Linear 为准）
- 修复基准：`7b05d00`（`feature_bot`）

## 说明

默认中等面板尺寸（约 420×460）下，文档流中 `.rdt-json-view` 高度被压成 0，「刷新并追加新节点」几乎点不到。不是页脚溢出问题。

## 结论

工程审核已通过。体验复查已通过（JsonView 约 1338.5px，按钮高 30px 可点，U2 壳内裁切未回退），记录在 [体验验收.md](../体验验收.md) 第 9 节。待测试回归并回写 `docs/22` 后关单。
