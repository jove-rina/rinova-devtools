# 里程碑 3 issues 索引

> Linear 议题尚未创建，下表编号均为「待建」，不使用 RIN 编号。建单后请改文件名并回填链接。进度以 Linear 为准。

来源：[开发审核.md](../开发审核.md) I1、I2（分级「重要」）；产品判断均为设计加码项、需求本体已达标，延期立项。基线：分支 `feature_milestone_3` 工作区（未提交）。

| 编号 | 标题 | 优先级 | 状态 | 回写 / 改动归属 | 文件 |
| --- | --- | --- | --- | --- | --- |
| 待建 M3 | 日志行内 JsonView 展开（结构化参数 chevron + 只读树） | 普通 | 未开始 | UED：展开态视觉细则；开发：`console.ts` 行渲染与捕获端对象引用 | [待建-M3-日志行内JsonView展开.md](./待建-M3-日志行内JsonView展开.md) |
| 待建 M3 | `SideNav` 承载排序并向消费端开放（reorderable + 回调） | 普通 | 未开始 | UED：`SideNav.md` 条目；开发：`shell-chrome.ts` / `shell.ts` 迁移 | [待建-M3-SideNav排序能力开放.md](./待建-M3-SideNav排序能力开放.md) |

## 不在本目录

- `.rdt-order-end` 的 DOM 序 / 视觉序兼容 hack：为兼容旧测试选择器有意保留，测试改选择器后即可拆除，属代码内清理项，见开发审核移交清单。
- Toggle `loading` 属性文档口径：UED 定夺，回写 `docs/components/Toggle.md`，不立项。
- 其余建议级发现（IMG 预览 `referrerPolicy`、sm 档触控拖拽与横滚竞争、Toggle `aria-readonly` 恒 false）：见开发审核建议清单，随下个里程碑顺手处理。
