# 更新日志

[English](./CHANGELOG.md) | 简体中文

本文档记录项目的所有重要变更。三个包（`@rinova/devtools`、`@rinova/devtools-vue`、`@rinova/devtools-react`）统一版本号。

## 未发布

### 新增

- Playground 发布到 GitHub Pages：<https://jove-rina.github.io/rinova-devtools/>。push `master` 后由 `.github/workflows/deploy-playground.yml` 构建发布。子路径部署下路由可直达、可刷新（`404.html` 兜底）；静态站缺失的 `/api/*` 由 Service Worker 接管，状态码、延迟与上传摘要与 `pnpm dev` 一致。

## 1.0.1 - 2026-12-06

### 变更

- 三个发布包的 README 从 <https://devtools.jove-rina.top/panel-showcase.en-US.svg> 加载展示图，文档链接指向 <https://devtools.jove-rina.top>。

## 1.0.0 - 2026-12-06

首个稳定版本。`@rinova/devtools`、`@rinova/devtools-vue`、`@rinova/devtools-react` 由 `0.12.5` 同步升至 `1.0.0`。本版纳入此前记在「未发布」中的国际化与面板内键盘体验，以及视觉改版。

### 破坏性变更

- 移除 `DevtoolsOptions` 中已失效的 `@deprecated` 选项（`dock`、`density`、`width`、`minWidth`、`maxWidth`），移除未再使用的 `DockSide`、`DevtoolsDensity`、`DevtoolsBuiltinTheme` 类型，清理过期死 CSS 类与未使用的 i18n 文案键。

### 新增

- `DevtoolsPlugin.padding?: boolean`（默认 `true`）：`.rdt-plugin-view` 默认提供统一的四周内边距（`var(--rdt-panel-pad-y) var(--rdt-panel-pad-x)`），内置全宽/自带滚动区面板及自定义插件可通过 `padding: false` 自行控制布局边距；同步将配置面板（`.rdt-config`）与共享工具栏（`.rdt-toolbar`）的水平内边距统一为 `--rdt-panel-pad-x`。
- 新增默认像素形象 `'bot'`（精密悬浮探针），配套 5 套内置主题 × 深浅模式联动的 `--rdt-mascot-led` 令牌（内置角色共 5 位：`bot` / `faye` / `prince` / `princess` / `cat`），并公开导出 `Mascot` / `RdtMascot`、`createMascot`、`mascotOf`、`MASCOT_AVATARS`、`MASCOT_MOODS`、`MASCOT_REACTIONS`。
- 新增 `SegmentedTabs` / `RdtSegmentedTabs` 单行不换行胶囊轨分段页签组件（支持角标计数与可选关联面板）。
- `Table` 工程网格升级：新增 `filterable` / `filter` / `defaultFilter` / `filterPredicate` / `onFilterChange`、`densityToggle` / `onDenseChange`（标准 34px / 高密 28px）、`batchActions`、`footer`、`columnSettingsButton`（表头最右端可见列设置图标按钮，与右键及 `Shift+F10` 并存）、拖拽列宽实时像素标尺气泡，以及 `renderDurationBar()` 导出辅助函数。
- 全新消费端交互文档工作台（`examples/playground`）：50/50 独立分栏，覆盖总览、接入指南、全部 36 个内置组件、内置与自定义插件、API 现场调用台与实战案例，支持中英文双语、5 主题 × 深浅联动、`⌘K` 全站检索与品牌 Logo 开场动效。
- 命令面板：焦点在面板内时按 `Ctrl`/`⌘+K`（或点状态栏右端「搜索」入口）唤起，再按一次或 `Esc` 关闭并回到唤起前焦点。可搜索并执行四类条目：已注册面板（切换面板）、快捷操作（含两段式确认，与快捷操作面板同一确认与执行链路）、配置字段与设置行（只切面板、滚动定位并聚焦，绝不改值或直接执行）；网络 / 日志 / 存储等用户数据不进索引。匹配大小写不敏感、空格分词无序、全半角归一；内置条目固定可用中、英两种内置名称搜到。空输入列全部面板，有记录时列「最近使用」（≤5 条，去重倒序，持久化键 `<prefix>:command-recent`，「清除本工具数据」一并清除）。`↑`/`↓` 跨组循环移动选中、悬停即选中、点击等同回车、`Tab` 不离开浮层；打开期间切换语言关键词保留、结果原地按新语言刷新。运行中注册 / 注销面板、动作、配置字段即时刷新索引。本轮不开放自定义命令、不提供改键能力、不新增动作 hidden / disabled API。
- 列表键盘导航：网络、存储、日志、快捷操作四个内置列表共用一套键位——列表只占一个 Tab 停靠点（roving tabindex），`↑`/`↓` 逐行（首尾停住）、`Home`/`End` 首尾、`PageUp`/`PageDown` 按屏移动；`Enter` 打开详情或执行（日志行无操作）；详情分栏时移动行使详情跟随，`Esc` 关闭详情回到原行；窄屏替换形态 `Enter` 打开详情后焦点进入返回控件。行内按钮保留自然 Tab 可达，不接管方向键。
- `Table` 新增 `onRowFocus`（键盘在行间移动焦点后触发）与 `rowAriaLabel`（行级可读名称）属性；可点行的数据行支持完整的行级键盘导航（键位同上，排序后按视觉顺序、虚拟滚动按全量顺序移动并滚入可见，行删除 / 过滤后焦点移到相邻行）。Vue `RdtTable` 与 React `RdtTable` 同步支持这两个属性。
- 国际化：面板、内置插件与组件文案全部改为 `zh-CN` / `en-US` 内置字典。新增选项 `locale`（默认 `zh-CN`）、`fallbackLocale`（默认 `en-US`）、`locales`、`messages`；实例方法 `setLocale`、`getLocale`、`listLocales`、`registerLocale`、`registerMessages`、`t`；事件 `ui:locale`；插件上下文 `t`、`getLocale`。查找顺序：当前语言的消费端覆盖、当前语言内置、回退语言的消费端覆盖、回退语言内置、键名；空字符串视为未提供。所选语言持久化在 `ui.locale`，清除本地数据时一并清除。
- 设置「外观」组第一行新增语言行（标签固定「语言 · Language」）；切换时文字原地替换，不重建插件、不关面板，面板根节点 `lang` 跟随当前语言。
- Vue 与 React 的 `useDevtools()` 返回 `locale`、`setLocale`、`t`。

### 变更

- 全局视觉体系升级（v2 Design Tokens）：拉开深浅表面海拔阶梯、壳层/浮层 `1px` 光学微高光 `--rdt-highlight-top`、玻璃边框 `--rdt-border-glass`、双环精确焦点 `--rdt-focus-ring`、全组件 `6px` 主题化细轨滚动条、硬件锁存感 `Toggle`、全表单统一虚线只读态、`Button` 两段式确认防跳变网格占位，以及 `JsonView` 分页定高。
- 网络详情页重构为三段式 5 页签卡片结构（「概览」「头信息」「载荷」「响应」「重放」），集成 `SegmentedTabs`、`CodeEditor` 与内联发送重放按钮，去掉顶部冗余返回与重放按钮。
- 设置面板重构为三大圆角分组卡片（「外观与主题」「悬浮球与像素角色」「布局与数据维护」），顶部新增中英文实时搜索过滤与 `Empty` 空态。
- 快捷操作卡片语义：整张卡片是唯一的行级可执行控件，点击卡片任意区域、聚焦后按 `Enter` / `Space` 都走同一条确认与执行链路；卡片右侧「执行」不再是可以单独聚焦与点击的按钮，仅作视觉强调与确认状态呈现（确认态文案与倒计时收缩条不变）。卡片只占一个 Tab 停靠点，方向键按注册顺序线性移动（大档双列展示时同样线性）。
- 对话框页脚：取消与确定同高（`--rdt-control-h`）同宽，宽度取较宽文案并由新 token `--rdt-dialog-action-min-w` / `--rdt-dialog-action-max-w` 夹住（sm / md / lg 为 72–112 / 84–128 / 96–144px）。文案单行显示，超出以省略号截断，完整文字见 `title`。加载时文案隐藏但保留占位、转圈居中，宽度不变。取消按钮不再残留图标按钮尺寸，异步确认进行中呈禁用态；危险确认为实色。对话框最小宽度随尺寸档变化（`--rdt-dialog-min-w`：240 / 280 / 320px）。
- 放大态下缩放以放大后的矩形为起点：按下未移动不改变任何状态，首次有效移动即退出放大态并保持拖出的尺寸与位置，放大前记录作废，之后再放大 / 还原回到拖出的尺寸。拖动标题栏仍是先还原再拖动。
- 缩放时显示边框拖拽动效：被拖动的边显示 2px 强调色高亮线与外发光（角手柄为相邻两边，角标换成强调色），首次有效移动出现，松手淡出；`prefers-reduced-motion: reduce` 下只保留静态高亮。
- `--rdt-font-sans` 在 `"SF Pro Text"` 之后、中文字体之前加入 `"Segoe UI"`。
- 悬浮球与面板锚定角同角时，放大后的面板不再盖住悬浮球：下角面板底边止于球上方 8px，上角面板顶边止于球下方 8px，宽度照常铺满；向外拖动缩放用同一上限。
- 悬浮球贴在视口某条边（不在角上）时，放大后的面板让出那条边的窄条，止于球外 8px；让出后小于最小尺寸则改让另一轴。
- 拖动悬浮球时，放大态面板按松手吸附后的位置让边，松手吸附后按新位置重算。

## 0.12.5 - 2026-12-04

### 新增

- 导出 `CODE_EDITOR_HIGHLIGHT_MAX_CHARS`（50 000）：`CodeEditor` 内容字符数超过该值时同样降级为纯文本，单行超长的压缩内容不再生成数万个高亮节点。

### 变更

- 网络详情与重放：请求体与参数以两个 Tab 区分，参数显示数量徽标；请求头保持独立区块；参数从 URL 解析且保留重复键。重放编辑页的 参数标签与 URL 输入框双向同步，发送与「cURL」都以 URL 为准。
- 网络详情：请求体 / 响应体标题行不再有独立的复制按钮，复制使用文本框工具栏的「复制代码」（复制的是展示的文本，JSON 为格式化后的内容）。
- 重放编辑页的发送按钮改为「发送请求」。
- 状态栏的采集状态由英文改为「采集」/「暂停」。
- 放大态的面板：拖动标题栏或缩放手柄时先还原，再开始拖动或缩放；单击或双击标题栏仍只切换放大 / 还原。
- `CodeEditor` 大文本性能：降级为纯文本的内容只渲染可视区附近的行，滚动时按需替换；搜索在内存字符串上对全文计算，高亮模式下只改动命中有变化的行。约 1.2 MB / 4.7 万行时，搜索每次输入由约 1.5 s 降到约 10–30 ms，挂载由约 5 s 降到约 0.2 s。超过 1024 字符的行分段渲染，单段文本最多标记 1000 处命中，「格式化」的 JSON 判断只在按钮可见时进行。命中计数与上一个 / 下一个跳转作用于屏幕上展示的内容。
- 降级内容按可视区渲染后，浏览器自带的页内查找找不到窗口外的行，请使用组件自带搜索；编辑态的文本框仍持有全文。

- 只读的 `CodeEditor` 内容超过 `CODE_EDITOR_PREVIEW_CHARS`（20 000 字符）时只展示前面一段，末尾以 `… [truncated N chars]` 标出被截断的字符数；「复制代码」仍复制全文，编辑态始终为全文，搜索范围为预览。

### 修复

- `CodeEditor` 反复搜索不再把高亮行的文本节点越拆越碎。

## 0.12.0 - 2026-12-04

里程碑 3「插件排序与面板增强」的发布版本：`pluginOrder` 统一混排内置与业务插件、侧栏拖拽 / 键盘排序并持久化；主题改为「主题 × 深浅模式」正交结构，内置 5 种主题各含深浅两套；新增按钮式 `Toggle` 组件；网络 / 存储详情收敛路径口径、JSON 格式化文本展示、IMG 预览与可编辑重放；修复 console 对象参数退化与面板自身 ResizeObserver loop 报错。组件 API 与用法见 `docs/API与使用说明.md`。

### 破坏性变更

- `DevtoolsThemeDefinition` 结构变化：由单 `base` + `tokens` 扩展为 `{ id, label, preview?, dark?, light? }` 深浅双套增量 token 表（`dark` / `light` 至少声明其一；未声明的 token 回落到内置 `default` 主题同侧的一套）。旧格式 `{ base, tokens }` 仍兼容但已标记 deprecated：视为只提供 `base` 一侧的一套，深浅切到另一侧时按 `default` 主题该侧渲染（主题保持选中）。
- `options.theme` 语义变化：现在解释为**主题 id**（内置 `'default' | 'emerald' | 'violet' | 'amber' | 'slate'` 或已注册的自定义主题 id），出厂 `'default'`。旧值 `'dark' | 'light' | 'auto'` 仍接受，但不再指代主题，而是映射为「默认主题 + 对应深浅模式」。
- 迁移方式：需要固定深色 / 浅色 / 跟随系统时改用新增的 `themeMode` 选项（`DevtoolsThemeMode`）；`rt.ui.setTheme` 与持久化 `ui.theme` 中的 `'dark' | 'light' | 'auto'` 同样只切深浅模式、不改已选主题，且这三个词不能注册成主题 id。本地 `ui.theme` 旧值自动迁移（`'dark' | 'light' | 'auto'` → 默认主题 + 对应模式；旧自定义主题 id → 按其 `base` 定模式）。`DevtoolsBuiltinTheme` 保留为 `DevtoolsThemeMode` 的 deprecated 别名。

### 新增

- `pluginOrder?: string[]`（`DevtoolsOptions`）：覆盖内置与业务插件的扁平 id 序列，书写顺序即侧栏顺序，可混排。只决定顺序、不决定出现与否：`builtinPlugins` 仍是内置白名单，序列里写了但未注册的 id 不占位、不报错；未列入的已注册插件按 `order`（缺省 100）+ `title` 追加在后；`'settings'` 写入不生效、始终固定吸底。
- 侧栏拖拽排序：指针按住侧栏图标移动进入拖拽，其余项平移让位并显示落点指示线；松手按最近间隙插入，Escape 或指针移出侧栏后松开则取消。键盘排序：聚焦侧栏项后 `Ctrl`/`⌘` + `↑`/`↓`（小档顶部图标条为 `←`/`→`）移动一位，侧栏项声明 `aria-keyshortcuts`，移动经 `role="status"` 区域播报。结果持久化为 `ui.pluginOrder` 并**优先于代码配置**；「设置」、主题按钮、版本号不参与排序也不是落点；悬浮球快捷胶囊顺序与侧栏一致。设置新增「面板顺序」行的「恢复默认顺序」（无记忆时禁用）；「清除本工具数据」一并清除。
- 主题系统：新增 `themeMode` 选项与 `ui.themeMode` 持久化，新增 `DevtoolsThemeMode`、`DevtoolsBuiltinThemeId` 类型，导出 `BUILTIN_THEMES` / `BUILTIN_THEME_IDS`。内置 5 种主题（默认 / 翠绿 / 紫罗兰 / 琥珀 / 岩灰）各含深浅两套色板。设置面板「主题」为色板组（`role="radiogroup"`，含已注册自定义主题），「深浅模式」为独立 Segmented；侧栏太阳 / 月亮按钮只切深浅（跟随系统时点击变为显式的相反档），名称与 Tooltip 为「主题：{主题名} · {模式}」。新增 `ui:theme-mode`、`ui:themes`、`ui:plugin-order` 事件。
- `Toggle` 组件（内核 `Toggle` / `toggle()` / `ToggleProps`；Vue / React `RdtToggle`）：按钮式开关，按下保持在开 / 关并以 `aria-pressed` 暴露状态；`label` / `icon` / `value` / `defaultValue` / `size` / `disabled` / `readonly` / `loading` / `ariaLabel` / `title` / `onChange`，仅图标时 `ariaLabel` 必填，Vue 支持 `v-model`。不提供 `type: 'toggle'` 配置字段。官方组件总数变为 33 个。
- 可编辑重放：`network.replay(id, overrides?)` 新增 `ReplayOverrides`（`method` / `url` / `headers` / `body`，未提供的字段沿用原请求）。网络详情顶栏操作为 `cURL` 与 `重放`：点「重放」进入编辑态，表单预填当前请求的方法（GET / POST / PUT / PATCH / DELETE / HEAD / OPTIONS）、URL、请求头（可增删改，空 key 行发送时忽略）、请求体（GET / HEAD 禁用），改完「发送」；编辑态内「复制 cURL」与「发送」基于当前草稿，「返回」回到当前条目详情；发送产生的新条目自动选中。
- 网络详情「请求体」「响应体」与存储详情「Value」：内容可解析为 JSON 时按格式化文本（pretty-print）展示，非 JSON 按原文展示，不提供树形视图；存储 Value 编辑与保存仍基于文本值。
- `kind: 'img'` 详情新增「预览」区块：按条目 URL 直接渲染图片，成功标注自然尺寸「宽 × 高 px」，点击图片或图标在新标签打开原图；加载失败只显示文字说明，不出现破图。
- 形象：`avatar?: DevtoolsAvatar`（`DevtoolsOptions`）设置悬浮球与品牌标的出厂像素形象：`'faye'`（Faye，默认，发色随主题强调色的高冷赛博少女，戴发光耳机）、`'prince'`（王子）、`'princess'`（公主）、`'cat'`（肥猫）。Faye 动作克制：眼睛只左右侧目，打开面板弯起笑眼微笑，成功时甩发并闪星芒，出错保持镇定只让耳机灯闪烁，睡觉时耳机灯熄灭；挂载与切入时播放未来感入场：扫描线自下而上显影，像素粒子汇聚，脚下光环扩散，耳机灯开机；王子挥剑、举剑致意、横剑格挡，常态剑身闪光；公主比心、转圈、唱歌，出错时心碎，常态眨单眼；肥猫招财猫招手、肚皮弹、炸毛，尾巴一直摇。设置新增「形象」单选组（带预览）；选择持久化为 `ui.avatar`，派发 `ui:avatar`，「清除本工具数据」回到选项值。`TitleBar` 新增 `avatar` 属性（含 Vue `RdtTitleBar`）。
- `CodeEditor` 在 `editable` 时工具栏新增「格式化」按钮：内容为合法 JSON 时整段格式化（2 空格缩进，不改写数字与字符串字面量），否则禁用；结果经 `onChange` 回传。

### 变更

- 网络列表「路径」列与详情顶栏统一只显 `pathname + query`（同源与跨域同一口径，不再带 host；截断时悬停 Tooltip 仍出完整 URL）；详情信息区首行为完整 URL（可复制），URL 无法解析时各处回退显示原文。
- `builtinPlugins` 数组只管内置白名单（书写顺序通过 `order` 参与排序）；全部插件顺序改由 `pluginOrder` 统一配置，不传时维持 `builtinPlugins` 书写顺序优先于 `order` 的现状。
- 持久化 `ui` 结构：新增 `themeMode`、`pluginOrder` 字段；`theme` 改存主题 id（旧值按上述规则迁移）。
- `components.html` 组件示例覆盖全部 33 个官方组件（新增 `Toggle`）。
- 重放请求体与存储 `Value` 在发送 / 保存时压缩：JSON 内容去掉结构间空白（不重新序列化，大整数与键序保持不变）；非 JSON 原样发送 / 保存，编辑区草稿不被改写。展示用格式化也不再经过 `JSON.parse` / `JSON.stringify`。
- 悬浮球改为无底板的 16×16 像素角色（去掉背景、边框、阴影与毛玻璃，只在脚下留地影；状态点与错误计数保留），面板左上角品牌标使用同一角色。表情随运行态切换（拖拽 > 未读错误 > 悬停或展开 > 暂停抓包或打瞌睡 > 常态）；常态会呼吸、眨眼、左右张望，约 45 秒无任何操作与消息后打瞌睡；对 DevTools 的每次操作和每条新消息播放一次反应：面板内点按与切换面板时点头、打开面板挥手冒爱心、成功提示与切换主题 / 深浅 / 视图大小 / 形象时欢呼冒星光、新日志说话冒省略号、新请求留意、新错误受惊冒「!」；遵循 `prefers-reduced-motion`。新增 Token `--rdt-launcher-mascot-size`（32px）、`--rdt-launcher-mascot-shadow`、`--rdt-launcher-ground`、`--rdt-launcher-ground-open` 与 `--rdt-mascot-*` 气泡色；`--rdt-brand-mark-size` 改为 `24px`（紧凑 `16px`、舒适 `32px`）。悬浮球不再使用 `--rdt-launcher-bg` / `-border` / `-border-hover` / `-glow` 与 `--rdt-shadow-launcher*`。

### 修复

- console 采集对象参数不再退化为 `[object Object]`：`JSON.stringify` 失败时改走逐属性安全读取的兜底预览（抛错 getter / `toJSON`、异常 Proxy、revoked Proxy 均不抛错），`Error`、`Map`、`Set` 与空枚举特殊对象保留类型标注；单参数失败不拖垮整行，宿主 console 调用不被打断。
- 面板自身不再产生 ResizeObserver loop 报错污染日志：`watchLayout` 的 `onChange` 在 rAF 内包 try/catch、不再冒到宿主 `window.onerror`；`window` `error` / `unhandledrejection` 的采集通知延后一个任务合并派发，订阅者不再在事件派发中同步写布局。宿主页面的真实 RO 错误照常记录（只晚一个任务）。

## 0.11.0 - 2026-12-03

里程碑 2（面板体验与组件完善）：整个面板壳层改用官方组件，原位放大、图标侧栏 + 即时 Tooltip、网络 / 存储官方 `Splitter` 两栏布局、所有删除与清空走二次确认。组件 API 与用法见 `docs/API与使用说明.md`。

### 破坏性变更

- 移除面板缩小（胶囊）与侧栏展开 / 收起，内核、Vue、React 三端同时移除，传入已移除的属性会报类型错误：
  - `WindowControls` / `RdtWindowControls`：删除 `collapsed`、`onMinimize`、`onExpand` 与「缩小 / 展开」按钮，只剩放大 / 还原与关闭。
  - `TitleBar` / `RdtTitleBar`：删除 `collapsed` 与 `data-collapsed`。
  - `SideNav` / `RdtSideNav`：删除 `expanded`、`expandable`、`onToggleExpand`、展开按钮与名称标签（`.rdt-rail__toggle`、`.rdt-rail__label`、`.rdt-rail__theme-label`、`.is-expanded`）。
  - 运行时 `rt.ui` 删除 `getCollapsed`、`setCollapsed`、`getRailExpanded`、`setRailExpanded`；事件总线不再发出 `ui:collapsed`、`ui:rail`。
  - 样式 Token 删除 `--rdt-panel-collapsed-w`、`--rdt-rail-w-expanded`；`PANEL_SIZE_SPECS` 删除 `collapsedWidth` / `collapsedHeight`。
  - 本地存储 `{storagePrefix}:ui` 的 `collapsed`、`collapsedPos`、`railExpanded` 不再读取：旧数据加载时忽略、不报错，面板按展开态显示在原位置、侧栏按图标宽显示，下次写入时丢弃这些字段。
- 迁移方式：不再需要缩小或侧栏展开时直接删除上述属性、事件与方法调用；需要缩小类行为的消费端自行实现（例如用 `devtools.close()` 收起面板）。依赖 `aria-label="缩小"`、`"展开"`、`"展开导航"` 的选择器需删除；`data-rdt-*` 稳定选择器不变。

### 新增

- 壳层开放官方封装 `TitleBar`、`WindowControls`、`SideNav`（Vue / React 为 `RdtTitleBar`、`RdtWindowControls`、`RdtSideNav`）。标题栏左侧是探针、应用名和环境标签，中间是当前页名，右侧只放放大（还原）/ 关闭；主题不进窗口按钮组。
- `createDevtools({ defaultCorner })` 出厂默认角为 `'bottom-left'`，同时约束首次展开停靠、悬浮球初始位置和「复位位置」的目标。
- `Dialog` 增加 `mask`（默认 `true`，与 `modal`、`closeOnBackdrop` 独立），并可用自己的标题栏拖动。面板级对话框随面板关闭而关闭、拖拽时跟随面板；页面级对话框锚在页面上，不随面板关闭。
- 设置将「面板与悬浮球位置」的「复位位置」与「悬浮球贴边隐匿」分开，后者使用可见标签且与无障碍名称一致。设置页和配置页的滚动区都只在标题栏和状态栏之间，首屏与底部操作（包括配置页的「恢复默认」）不被底栏挡住。侧栏收起时，主题入口与页签一样使用立即出现的官方 Tooltip，不再依赖原生 `title`。未定位停靠会露出对角的自由缩放手柄（出厂左下角时为右上角），并隐藏贴在默认角那一侧的边和对角手柄。
- 浮层与模态组件（`Tooltip`、`Popover`、`ContextMenu`、`Dialog`）支持自定义 `trigger` 和受控 `open` / `onOpenChange`。Vue 提供 `#trigger` 插槽。React 中 `Tooltip` / `ContextMenu` 可用 `children` 作触发器，`Popover` / `Dialog` 的 `children` 仍是内容。
- `Dialog` 增加 `confirmTone`、`confirmDisabled`、`hideCancel`、异步 `onConfirm`（复用按钮 `loading`），以及 `modal: 'page' | 'panel'`。
- `Table` 增加 `activeRowKey`、`onRowClick`、受控 `selectedKeys`、表头全选 / 半选和三态排序。playground 中 RequestDiagnostics 示例的详情区会跟随当前行。
- Vue 表单与导航组件支持 `v-model`。React 的 `RdtToolbar.actions`、`RdtStatusBar.detail` 可传入 `ReactNode`。`class` / `className` / `style` 写到真实根节点。Vue `RdtTable` 支持 `#cell-{key}` 插槽，React 列 `render` 可返回 React 节点。
- `DatePicker` 增加 `placeholder`、`clearable`、日历图标和区间高亮。`Field` 支持 `layout: 'horizontal'`。
- `ComponentHandle.patchProps()` 可浅合并 props。布局插槽接受节点、字符串或它们的数组。
- 新增 L2 / 两端封装组件 `Textarea`（`RdtTextarea`）、`Tag`（`RdtTag`）和受控 `Segmented`（`RdtSegmented`）。
- `Input` 增加 `clearable`、`mono`、`prefixIcon`、`size`；`type="search"` 会隐藏浏览器自带清除按钮。
- `JsonView` 按 `--rdt-syn-*` 区分键和值类型，可展示 `Error` / `Map` / `Set` / `Date` / `RegExp`，悬停提供复制值和复制路径，刷新时保留展开路径。
- `CodeEditor` 高亮改走 `--rdt-syn-*`，支持可选工具栏 / 搜索（`toolbar`、`searchable`）、跨行注释和命中词标记；复制成功使用 `flashCopied`。
- `KeyValue` 增加 `compact` 紧凑行，复制改为图标反馈并写入完整值。
- `Splitter` 改为 1px 视觉线 + 8px 命中区和微手柄，双击手柄回到 `defaultSize`。
- `Empty` 增加 `compact` 尺寸。
- 新增组件 API 速查 `docs/API与使用说明.md`。
- `createPopup` 与 Dialog 的锚点跟踪改为由 `scroll`（capture）、`resize`、`visualViewport`、`ResizeObserver` 和面板拖拽事件 `rdt-panel-move`（`PANEL_MOVE_EVENT`）驱动，并用一次性 rAF 合并同一帧内的事件，不再常驻每帧空转。非 Shadow DOM 场景下，浮层会挂到打开的 `dialog.rdt-dialog[open]`、最近的 `.rdt-root`、ShadowRoot，或回退到带官方样式的页面浮层宿主（`#rdt-page-overlays`），不再直接挂到 `document.body`。同时导出 `watchLayout()`。
- `JsonView` 在数组长度超过 `JSON_VIEW_PAGE_SIZE`（100）时按页展开，提供上一页 / 下一页，并在刷新时尽量保留当前页；普通对象不分页。
- `CodeEditor` 在行数超过 `CODE_EDITOR_HIGHLIGHT_MAX_LINES`（500）时不再做语法高亮，只保留纯文本与行号，根节点带 `is-plain`。降级提示位于工具栏行尾，空间不足时整体换行。组件仍是只读查看器，降级后仍可阅读、搜索和复制。
- 六个内置面板（配置、快捷操作、网络、日志、存储、设置）改用官方 L2 组件搭建界面（`Field`、`Input`、`Textarea`、`Switch`、`Select`、`Segmented`、`Tag`、`Toolbar`、`ScrollArea`、`Section`、`Empty`）。配置里 `select + allowCustom` 仍使用原有组合输入，因为官方 `Select` 不支持自由输入。
- 网络采集新增两类条目：`<img>` 加载（`PerformanceObserver`；`NetworkEntry.kind: 'img'`，方法 `GET`，大小取 `transferSize` / `encodedBodySize`，状态码依赖浏览器 `responseStatus`，拿不到按成功）与 WebSocket 握手（包装 `WebSocket`；`kind: 'socket'`，方法 `WS`，`open` 记 101，`error` 或握手前 `close` 记异常，不统计收发消息帧）。过滤栏改为「全部 / Fetch/XHR / 异常 / IMG / Socket」。IMG、Socket 详情不显示「复制 cURL」「重放」，两按钮移到详情标题栏右侧与 URL 同行；请求头 / 响应头等区块改为带边框卡片，长说明改为标题旁短标签加悬停完整说明。
- `createPopup` 新增 `closeOnAnchorPress`：点击锚点（触发器）区域按外侧点击关闭，表格列设置弹层已启用。
- 示例新增 `components.html`：全部 32 个官方组件按功能分四组插件展示（表单控件、数据展示、布局与壳层、浮层交互），首页加入口；调试演示新增加载图片、图片 404、Socket 连接、Socket 失败按钮，mock 服务对应新增 `/api/image`、`/api/image-missing`、`/api/ws`、`/api/ws-refused`。

### 变更

- 侧栏选中态改为中性竖条：左缘 2px 主文字色竖条、图标主文字色、无底色；悬停只有中性浅底；去掉强调色底块、弹簧回弹与按下缩放，焦点用内收 outline。新增 Token "--rdt-nav-indicator"、"--rdt-nav-icon"、"--rdt-nav-icon-hover"、"--rdt-nav-icon-selected"、"--rdt-nav-bg-hover"、"--rdt-nav-bg-selected"、"--rdt-nav-radius"。"--rdt-rail-indicator" 改为 "--rdt-nav-indicator" 的别名，保留一个版本，已弃用。
- 组件内滚动条沿用 ScrollArea 的主题 Token。原生控件和默认滚动条跟随面板的浅色或深色主题。
- 只读表单控件使用虚线标识，保留原文字色和透明度，选择与日期浮层增加「只读」提示。禁用的分段控件整组透明度为 0.55。
- 浅色主题下，禁用且关闭的 Switch 使用更清晰的描边和滑块，整体透明度仍为 0.55。
- DatePicker 触发器禁用时透明度为 0.55，同时只读时也相同。普通按钮与图标按钮禁用时仍为 0.45。
- `DatePicker` 默认单日点选即关闭，并支持年 / 月快选；新增 `min` / `max` 与 `readonly`。
- `Table` 列设置没有可见按钮：右键任一数据列表头，或在表头单元格上按 Shift+F10 / 菜单键打开。表头行是一个 Tab 停靠点（roving tabindex），所有数据列表头可聚焦，左 / 右 / Home / End 移动；可排序列上 Enter / Space 仍切换排序。表头单元格带 `aria-description="右键或 Shift+F10 打开列设置"`。Escape 关闭并把焦点还给打开它的表头单元格。至少保留一列；`columnSettings: false` 关闭全部入口。本未发布周期内曾加入的表头齿轮按钮已去掉，连同其粘性占位与最后一列表头的预留右内边距。需要可见按钮的消费端可自行放按钮并受控 `hiddenKeys`。
- `Table` 列边界常驻一条 1px 细线把柄，悬停把柄或拖动中加粗为 2px 并变强调色，颜色走新增 Token `--rdt-table-grip`、`--rdt-table-grip-hover`、`--rdt-table-grip-active`；热区 11px，把柄不可聚焦，最后一列把柄收在表格内。列宽通过 `hiddenKeys` / `columnWidths` 等接口受控；最小 64px，列给了更小的 `width` 或显式 `minWidth` 时以列自身为下限。标题 / 路径等关键列默认至少 160px。
- `Table` 新增 `virtual`（`true` 或 `{ rowHeight, overscan }`）固定行高虚拟滚动：只渲染可视行 ± 缓冲行，追加数据时复用已渲染行；列选项 `fill`、`minWidth`、`resizable: false`、`hideable: false`；`rowClass` 回调；可点行支持 Enter / Space 键盘激活。单元格内交互控件的点击与按键不再触发行点击。Vue `RdtTable` 支持 `virtual` 简写。Native、Vue、React 行为一致。
- JsonView 复制后就地显示并播报结果。反馈期间复制按钮保持可见且等宽，1200ms 后还原，再次点击同一按钮会重启计时。
- `JsonView` 的「复制值」与「复制路径」改为可区分的文字按钮；分页态默认定高 20rem，翻页时分页条位置保持不变，树区滚回顶部；`Error` / `Map` / `Set` 使用弱徽章，`Date` 展示可读的 UTC 时间；长文本默认折叠并可展开。
- 官方 `Button` 增加 `confirm` 两段式确认（默认「确认执行？」，倒计时 `BUTTON_CONFIRM_MS`）；按钮宽度随当前可见文案自适应，不再按较宽文案预留。
- 只有图标、没有可见文案的 `Button` 开启 `confirm` 后，确认态保持图标与原尺寸，只切换语气、无障碍名称和 Tooltip，不再换成文字。确认态下焦点在按钮上按 Escape 会立即复原且不执行，该次按键不再冒泡到外层面板或对话框。所有确认按钮的倒计时统一为 `BUTTON_CONFIRM_MS`（2600ms）。
- 产品名统一写作 `Rinova DevTools`（D、T 大写），原为 `Rinova Devtools`。涉及设置「关于」、示例页、README 与文档标题。包名、代码标识符、`window.__RINOVA_DEVTOOLS__` 与默认存储前缀均不变。
- 设置里的「清除本工具数据」改用官方 `Button` 的两段式确认（确认文案「确认清除？」，倒计时统一为 2600ms，不再使用自绘的 3000ms），确认态下按 Escape 可复原。
- 设置里的视图大小文案改为「小 / 中 / 大」（原为「小 / 默认 / 大」），出厂默认由「默认」（`'md'`）改为「大」（`size: 'lg'`）。已在本地选过档位的用户保持原选择。设置底部「关于」只保留两行：`Rinova DevTools v{版本}` 与存储命名空间。
- `createDevtools({ builtinPlugins })` 按数组书写顺序排列内置插件，未列入的内置插件不出现，业务插件仍接在后面。
- `Select` / `MultiSelect` / `DatePicker` / `Segmented` / `Switch` / `Checkbox` / `Radio` 及其分组在 Native、Vue、React 上补齐一致的 `disabled` / `readonly`：只读可查看、不可改选，且不降低透明度。
- `CodeEditor` 降级后在工具栏给出「内容较大，已用纯文本展示」，搜索改用官方中号 `Input`，工具栏控件齐高。官方 e2e 按交互稿第 4 节补齐了本批对应用例。
- 网络、存储列表改用官方 `Table`（网络开启虚拟滚动），选中一行后插件内容区宽 ≥ 584px 时用官方 `Splitter` 分栏（列表默认 67%，拖动范围按两侧像素下限计算——网络列表 ≥314px、存储 ≥376px、详情 ≥176px，夹在 50%–75%；双击回 67%），更窄时详情替换列表。分栏比例按插件存入界面偏好 `splitNetwork` / `splitStorage`，「清除本工具数据」一并清除。详情顶栏固定，「返回」在最左。依赖旧自绘行选择器（`.rdt-netrow`、`.rdt-netlist`、`.rdt-store-row`）的脚本需改用 `.rdt-table tbody tr[data-row-key]`。
- 网络「清空记录」、日志「清空日志」、存储行内删除与存储详情「删除」（Cookie 详情同为「删除」，确认文案「确认删除」）改用官方 `Button` 两段式确认（2600ms）。存储工具栏新增「清空」：只清当前页签，空页签禁用，完成后 Toast 给出条数。
- 放大改为原位放大，不再铺满视口：面板靠锚定角的那个角点像素不动，向另外两边长到 8px 安全边距。停在默认角时锚定默认角，拖离后按面板中心所在象限选最近的视口角。只增不减，锚点越界先夹回，可用区域不足时取最小尺寸 280×220；长大区域遇到悬浮球时止于其外 8px；视口变化时按同一锚点重算。还原回到放大前的位置与尺寸，放大过程不改位置记忆。
- `Table` 单元格对齐改用 `data-align` 属性加样式表，不再写内联 `text-align`。`rowClass` 换函数引用不再导致整表重建行；表头、列设置在结构不变时不重建，列设置勾选项在首次打开时才构建。
- `Table` 所有列默认可排序（`sortable !== false`；存储「操作」列显式关闭）。排序指示改用 lucide 图标（`arrow-up` / `arrow-down` / `arrow-up-down`）占实际宽度，不再用预留宽度的伪元素；单元格左右内边距 10px；表头补全字号、加粗、次级文字色与悬停 / 排序高亮。
- 网络列表默认列改为 路径、方法、状态、耗时、大小（路径最前，大小默认显示）。排序与列宽按插件持久化到 `ctx.storage`，刷新后恢复，「清除本工具数据」一并清除；列显隐不持久化。
- 存储详情标题右侧新增「复制值」图标按钮；删除确认文案统一为「确认删除」，Cookie 详情按钮文案为「删除」。
- 日志时间列放宽到 12.5ch，完整显示 `时:分:秒.毫秒`。
- Field 行距收紧：上下内边距与行间距为 2px，`horizontal` 布局内边距 3px。

### 修复

- 网络列表与详情的 `ResizeObserver` 回调改为 `requestAnimationFrame` 合并，不再报「ResizeObserver loop completed」。
- Fetch 记录的 `NetworkEntry.ok` 改为 2xx / 3xx 均为成功，与 XHR 同口径（原先用只认 2xx 的 `response.ok`），可见的 3xx 不再显示为失败行，也不计入「异常」过滤与错误角标。
- 侧栏插件图标与主题按钮的 Tooltip 传入 `dismiss: 'immediate'`，指针或焦点离开即收起；其它 Tooltip 仍保留默认 120ms。
- 侧栏主题按钮的无障碍名称与 Tooltip 改为当前模式（「主题：深色」/「主题：浅色」，跟随系统时为「主题：跟随系统（深色）」，自定义主题为其 `label`），不再写切换目标；点击仍为切换。
- 网络面板：关闭详情时原行即使已滚出虚拟窗口，也先由 Table 滚回可见再聚焦；原行被过滤时才聚焦列表区域。
- 存储面板：列表、页签计数、「清空」禁用与空状态统一只按用户键计算（不含本工具 `{storagePrefix}:` 命名空间键），清空后只剩工具自有键的页签显示 0、清空按钮禁用并显示空状态。删除 Cookie 后核实结果：设在其它 path 或 domain 上、当前页面删不掉时给出失败提示，不再报成功；清空时如实报告未能删除的个数。「新增」打开空白详情时不再高亮上一次看过的行。
- `Table` 表头键盘：`selectable` 时全选列并入表头唯一的 roving Tab 停靠点（复选框不再单独进入 Tab 序列，在该单元格上按 Space / Enter 切换全选）；右键选择列不再被拦截，只有数据列表头打开列设置；方向键 / Home / End 移到不可见的表头时横向滚入可见。
- 网络 / 存储详情的 Escape 在插件内任一位置（工具栏、页签、列表、详情）都生效，确认态按钮等内层控件先处理；关闭后焦点回到原行，原行被过滤或刚才是新增时聚焦列表区域。详情未打开时 Escape 不做任何事（仍没有全局 Escape 关闭面板）。窗口关闭按钮 `title` 改为「关闭」，去掉不实的「(Esc)」提示。
- 原位放大在进入放大态时锁定锚定角、基础矩形与视图档位：视口变化只按快照重算放大矩形，锚点不再跳到别的角；放大态下切换档位不再清掉尺寸与位置记忆，还原后回到放大前的档位；还原时的防越界夹取写回位置记忆。极小视口下面板保持 280×220 最小尺寸（样式 `max-width` / `max-height` 不再压低），沿锚定角一侧贴安全边距；`maximizedRect()` 与壳层同口径先收窄超出视口的基础矩形。
- `network.replay(id)` 改为返回本次重放产生的条目，不再返回列表最新一条：并发捕获的其它请求不会被当作重放结果；采集暂停或 URL 被忽略时返回 `undefined`，网络面板如实提示「重放失败」，不再选中旧条目。
- 默认宽度下优先保证当前页名称完整；空间不足时先收或截摘要，仍不够再截页名并用官方 Tooltip 出示全名。标题栏空间不够时先完整收起环境微标（不留残画占位，padding / 边框 / 圆点一并去掉），把位置让给应用名；仍不够再截应用名，并用官方 Tooltip 出示全名。同时去掉 `.rdt-brand { max-width: 42% }`，改由 `flex: 0 1 auto` 分配空间。空间是否够用按标题栏里品牌区实际可获得的宽度判断，而不是已经收缩后的品牌宽度，避免短应用名、标题栏并不紧时仍把环境微标收起。
- 去掉 Vanilla 展开时视口里同步出现的幽灵顶栏；展开态只保留面板内一条顶栏。
- 页面级 Dialog 遮罩挖空只紧紧包住真实、可点的标题栏；面板关闭后去掉挖空，恢复完整遮罩。
- 侧栏 Tooltip 同一时间只保留一条，指针离开当前项立刻收起上一条。
- Dialog 设合理最小宽度，短文案时不再收成窄条。
- 设置首屏不再把「悬浮球贴边隐匿」的说明切在句子中间。
- 演示页和根目录 README「右下角悬浮球」文案改为左下。
- 面板级 Dialog 的遮罩改为只盖住标题栏以下的内容区，打开时点放大 / 还原 / 关闭不会先关掉对话框；页面级不再使用 `showModal()` 锁住整页，窗口操作仍可用且不关闭对话框。面板级拖拽夹在面板内并跟随面板。

- 官方 `Section` 包住文档流 `JsonView` 时不再把树压成 0 高，高度跟随内容。确定高度的分栏或滚动容器里，`JsonView` 仍在组件内部滚动。
- 拖动面板标题栏不再把锚定浮层当成外部点击立刻关掉。拖动过程中浮层跟随 `rdt-panel-move` 重新定位，松手后仍保持打开。
- 页面级 `createPopup` / `Popover` 改挂到带官方样式、`position: fixed` 的浮层宿主（`#rdt-page-overlays`），不再直接挂到 `document.body`，打开时不会把页面撑走，也不会在视口底部变成未套主题的通栏。
- 关闭面板时会派发 `rdt-panel-move`，让 `createPopup` 与 Dialog 在去掉常驻 rAF 后仍能在面板关闭时收起，不会把下拉留在 DOM 里。
- 文档流插件里的 `JsonView` 不再因 `overflow: auto` 被压成 0 高，操作按钮保持可点高度，改由插件视图滚动。确定高度的分栏或滚动容器里，`JsonView` 仍在组件内部滚动。
- 面板改为 header / 主区 / 状态栏的 grid，文档流长内容在主区内滚动，不会画到状态栏或底部圆角上。底部缩放把手的层叠高于状态栏。
- `Empty` 的 compact 尺寸不再被后面的 `.rdt-empty` 规则盖掉。默认高度改为 `auto`，不再用 `height: 100%`，避免文档流中连续放置时被撑满父级。
- 面板内容会在状态栏上方裁切（状态栏提高层叠）。Splitter 窗格内由 `Table` 自己滚动，表头才能钉住。
- Vue 布尔属性简写生效（如 `<RdtInput disabled />`、`<RdtJsonView collapsed />`、`<RdtSwitch defaultValue />`），未传入的可选布尔不会被默认成 `false`。
- 存储面板的 Tab 类名不再与公共 `Tabs` 样式冲突。
- 按钮 `loading` 与小号图标尺寸、Dialog / CodeEditor / Tooltip 的 Design Tokens、`segmented()` 键盘行为（radiogroup、方向键、Home / End），以及设置面板重建后的焦点恢复。
- Dialog 的 `::backdrop` 改用 `var(--rdt-overlay)`，并提供兜底值。
- 受控 `ContextMenu` 会把右键坐标写入 `pendingPoint`，等 `open: true` 后再在该点打开。
- `Dialog` 不再把已挂载的自定义触发器搬进包装节点，销毁时也不会摘掉它。
- Vue 字符串 `style` 会记录并在下次更新时回滚，不会反复追加。
- Vue 适配层会在首次挂载前创建插槽传送宿主，自定义 `#trigger` 不会落在默认按钮上。
- React 适配层首次挂载使用投影后的 props，表格列 `render` 返回的 React 节点不会再被内核当作 DOM 节点插入。
- 异步 Dialog 成功关闭后再打开，确定按钮不再残留 loading。
- 异步 `onConfirm` 失败时，对话框内会显示简短错误并允许重试。
- `hideCancel` 的取消按钮在视觉和无障碍树上都会被隐藏（`.rdt-btn[hidden]` 不再被 `display: inline-flex` 盖掉）。
- `modal: 'panel'` 的对话框可用 Escape 关闭，行为与页面级模态对齐。
- 表格单元格与可排序表头改为不换行并用省略号截断，避免排序后路径和表头被挤换行。
- Vue / React 下点击 Field 标签可切换内部 Switch：`label[for]` 只会落到可聚焦控件，不再和 `display: contents` 包裹节点共用同一个 id；控件稍后挂上时也会重新绑定。
- 小号按钮高度改用 `var(--rdt-control-h-sm)`。
- 表格可排序表头不再把箭头写进标题，改为预留宽度的指示器；表头补了 `z-index`，末行不再出现双边线。
- `KeyValue` 空状态不再写死「状态」标签。
- `Select` 清空会同时触发 `onChange(null)`。非连续同名分组会归并。多选超过 1 项时展示「已选 N 项」。
- `Field` 改为 `<div>`，用 `<label for>` 关联首个可聚焦控件；`error` 时设置 `aria-invalid` 并高亮控件。
- 只读 `Radio` / `RadioGroup` 点击其他项后，原选中项不再被取消、整组也不会变成无选中：只读时在 `click` 阶段阻止原生勾选变化，控件仍可聚焦（不是 `disabled`），不触发 `onChange`；`CheckboxGroup` / `Checkbox` 同样不会被点动。Native / Vue / React 三端一致。
- `DatePicker` 用方向键走到 `min` / `max` 边界后再按越界方向，焦点保持在当前日期，不再因目标按钮 `disabled` 而掉到页面 `body`，之后方向键和 Escape 仍可用。
- `Input` / `Textarea` 的 `disabled` 现在有明显的停用观感：透明度与 `Select` / `Switch` 同档（0.55），光标为 `not-allowed`；`readonly` 保持原有可读观感，不再比禁用更“灰”。
- 分页 `JsonView` 放进 `ScrollArea`（`.rdt-layout-scroll`）这类自适应高度容器时，不再被 `max-height: 100%` 盖掉 20rem 上限而撑到数千像素、把分页条推出可视区；分栏窗格等定高容器仍取 100%。官方 e2e 增加了对应断言。
- 统一只读与禁用的观感：只读 `Input` 不再比 `Textarea` 更淡，两者都保持正常文字色；禁用的 `Select`、`DatePicker`、`Switch`、`Checkbox`、`Radio`、`Segmented` 光标统一为 `not-allowed`（`Switch` 原为 pointer，`Select` / `Checkbox` / `Radio` 原为 default）。官方 e2e 按控件拆成独立断言，三端覆盖。

### 验证

- Vue / React 包新增正式 `test:coverage` 脚本；根目录 `pnpm test:coverage` 会跑完三个包。
- `pnpm typecheck`：core / vue / react / playground 通过。
- `pnpm test`：core 211、vue 19、react 19。
- `pnpm test:e2e`：27 项浏览器断言全部通过（含三套组件示例页）。
- `pnpm test:coverage`：三个包均通过阈值。内核 `layout.ts` 语句 94.64%、分支 81.25%；`overlays.ts` 分支 75%；React `form-controls.ts` 分支 65.09%。

## 0.10.0 - 2026-12-01

版本号从 `0.2.0` 直接升到 `0.10.0`。本版本包含面板与悬浮球的 UX/UI 重设计、基于 Design Tokens 的主题系统，以及让发布前检查能在 Windows 上运行的修复。

### 新增

- **三档面板大小**：`size: 'sm' | 'md' | 'lg'`（默认 `'md'`）。每一档决定字号、行高与布局，`lg` 为双栏布局。也可以在设置面板切换，并会持久化。
- **面板任意拖拽**：展开态与收起态都可以拖到任意位置。切换档位或展开时，面板会被约束在可视区域内。
- **收起迷你条**：面板可以收起成可拖拽的迷你条，只保留品牌名、当前标题以及展开、关闭按钮。
- **悬浮球重设计**：可拖拽并吸附屏幕边缘。`launcher: { autoTuck: true }`（默认开启）时，空闲 4 秒后会向吸附边缘半隐藏。
- **主题系统**：
  - 新增 `themes` 选项，以及运行时的 `registerTheme()` / `listThemes()`，用于自定义主题。
  - 主题声明 `id`、`label`、`base`（`'dark' | 'light'`）与增量 `tokens`；未声明的 token 回退到基准主题。
  - `theme` 除了 `'dark' | 'light' | 'auto'`，现在也接受任何已注册的主题 id。
  - 已注册的主题会作为预设显示在设置面板里。
  - 完整的 Design Tokens（颜色、排版、间距、圆角、阴影、动效、层级）见 `docs/设计规范.md`。
- 新增导出类型：`DevtoolsBuiltinTheme`、`DevtoolsThemeDefinition`、`PanelSize`、`PanelPosition`、`LauncherOptions`、`FloatRect`。
- 为重设计后的外壳新增图标。
- 新增设计文档 `09`（产品设计方案）、`10`（UX 与 UI 重设计方案）、`11`（Design Tokens 与主题规范），以及 playground 里的 `bare.html` 演示页。
- 更新日志与 README 提供中英文两个版本。

### 变更

- **Toast 提示现在跟随面板**，不再固定在右下角。面板展开时显示在面板底部居中；收起时显示在迷你条正下方；只剩悬浮球时回退到右下角。位置在 toast 弹出时计算一次，toast 显示期间拖动面板，它不会跟着移动。
- 六个内置面板（配置、网络、存储、日志、快捷操作、设置）都做了紧凑化，并使用新的 Design Tokens 重做了样式。
- 面板顶栏合并为单行可拖拽顶栏；视图大小只在设置面板里配置。
- 类型导出：`DevtoolsTheme` 现在是 `DevtoolsBuiltinTheme | (string & {})`。

### 废弃

下列选项仍能通过类型检查，但不再生效，请改用 `size`。

- `DockSide` 与停靠相关的选项：右、左、底部的停靠切换已移除，改为任意拖拽。
- `DevtoolsDensity` 与 `density`。
- 面板宽度、高度选项。

### 修复

- 发布前检查脚本现在可以在 Windows 上运行：
  - `pnpm` 通过 shell 调用（原来报 `spawn pnpm ENOENT`）。
  - `tar` 解压使用相对路径，因为 GNU tar 会把 `D:` 当成远程主机。
  - `tsc` 改用 `node` 调用，不再直接执行 `.bin` 脚本。
  - 在 Windows 与 Linux 上自动探测 Chrome / Edge，并规范化可执行文件路径。正斜杠的 exe 路径会让 Chrome 立刻退出，退出码是 21。

### 验证

- 单元测试 188 条（core 172、vue 5、react 11）。
- `pnpm test:isolation`、`pnpm test:pack`、`pnpm test:csp` 与 `pnpm test:e2e`（Chrome 158，19 项浏览器断言）全部通过。

## 0.2.0

- 新增 React 适配器 `@rinova/devtools-react`，API 与 Vue 版对齐。
- 网络列表虚拟化，支持 1000 条记录。
- 面板宽度与底部高度持久化；快捷键可配置。
- 配置字段支持 `persist: false`，敏感值不会写入 localStorage。
- 通过 `styleNonce` 支持严格 CSP；构建目标固定为 `chrome111`（仅 Chromium）。
- 通过根 `prepare` 脚本与各包 `prepack` 分发；`scripts/check-packages.mjs` 校验版本一致、tarball 内容、`workspace:` 改写与 ESM 导入。

## 0.1.0

- 首个版本：框架无关内核与 Shadow DOM UI、六个内置面板（配置、网络、存储、日志、快捷操作、设置）、插件系统，以及 Vue 3 适配器。
