# 里程碑 5 新增像素形象：`BOT`（精密悬浮探针 · 新默认形象）设计规范

> 状态：**已评审定稿** · 2026-12-05 · 维护人：设计师 · 工作分支：`feature_milestone_5`
> 选定方案：**方案 A（BOT-A · 精密悬浮探针 / Hover Probe）**
> 交互验收原型：[bot-mascot-demo.html](./assets/bot-mascot-demo.html)
> 关联代码基线：`packages/core/src/ui/mascot-avatars.ts` · `packages/core/src/types.ts`（`DevtoolsAvatar`）

---

## 1. 形象定位与默认形象变更

1. **成为新的默认形象**：`DEFAULT_AVATAR` 由 `'faye'` 正式升级为 **`'bot'`**，原有 4 位形象（`faye` / `prince` / `princess` / `cat`）完整保留在设置面板与配置项中供用户自由切换，内置形象总数扩充为 **5 位**：
   - `bot`（**默认** · 精密悬浮探针 / Hover Probe）
   - `faye`（赛博少女 / Cyber Girl）
   - `prince`（持剑王子 / Sword Prince）
   - `princess`（皇冠公主 / Crown Princess）
   - `cat`（招财橘猫 / Lucky Cat）
2. **设计气质**：采用「陶瓷白护甲 + 黑曜石曲面面罩 + 主题联动 LED 像素眼 + 底部等离子悬浮推进器」的极客硬件语言，冷静、克制、高精度，在 Dark / Light 双模及 5 套内置主题下均具备极高剪影辨识度，与 M5 瑞士网格 / Linear 面板风格浑然一体。

---

## 2. 16×16 像素原画矩阵与色板定义

严格遵循 `packages/core/src/ui/mascot-avatars.ts` 的 `AvatarArt` 规格（16 行 × 16 列，`.` 为透明，表情层由 `mascot.ts` 按锚点叠加）：

### 2.1 原画栅格（`rows`）

```text
Col: 0123456789012345
 0:  .......CC.......   ← 顶部信号天线发光尖端
 1:  .......OO.......   ← 天线杆
 2:  ....OOOOOOOO....   ← 头顶轮廓
 3:  ...OWWWWWWWWO...   ← 陶瓷白顶面高光
 4:  ..OWWVVVVVVWWO..   ← 面罩上沿护框
 5:  .OOVVVVVVVVVVOO.   ← 侧耳护罩 + 黑曜石面罩（宽 10px）
 6:  .OCVVVVVVVVVVCO.   ← 侧耳主题 LED + 面罩眼区（y=6..7）
 7:  .OCVVVVVVVVVVCO.   ← 侧耳主题 LED + 面罩眼区
 8:  .OOVVVVVVVVVVOO.   ← 面罩下沿
 9:  ..OMWWWWWWWWMO..   ← 陶瓷白下颌与钛银修边
10:  ...OOMMMMMMOO...   ← 钛银颈环
11:  ..OOWWMMMMWWOO..   ← 悬浮胸甲双肩
12:  ..OWMMCCCCMMWO..   ← 胸口主题 LED 核心条
13:  ...OOMMMMMMOO...   ← 收窄底盘
14:  .....OODDOO.....   ← 等离子推进器喷口
15:  ................   ← 第 15 行留给独立动画部件 thruster（离子焰）
```

### 2.2 静态结构色板（`palette`）

| 符号 | 语义 | 色值 | 说明 |
| --- | --- | --- | --- |
| `O` | 外轮廓与机械缝 | `#1B1F2A` | 深蓝黑轮廓，兼顾深浅双模清晰边界 |
| `W` | 陶瓷白护甲 | `#EEF2F8` | 冷调陶瓷白，避免纯白刺眼 |
| `M` | 钛银机身 | `#94A3B8` | 中性金属质感，承接颈环与底盘 |
| `D` | 推进器喷口 | `#475569` | 深灰金属喷口 |
| `V` | 黑曜石曲面面罩 | `#0C1018` | 极深暗色面罩，衬托高亮 LED 像素眼 |
| `C` | 主题联动 LED 灯 | 动态令牌（见 2.3） | 天线尖端、双侧耳灯、胸口核心条、像素眼与推进器火焰 |

### 2.3 五套内置主题 × 深浅模式 LED 联动色板（`C`）

| 主题 | Dark 模式 LED 色 | Light 模式 LED 色 | Alert 告警覆盖色 |
| --- | --- | --- | --- |
| `default`（科技蓝） | `#38E8FF` | `#0EA5E9` | `#FF4D4F` |
| `emerald`（翠绿） | `#34F5B5` | `#10B981` | `#FF4D4F` |
| `violet`（紫罗兰） | `#C084FC` | `#8B5CF6` | `#FF4D4F` |
| `amber`（琥珀） | `#FCD34D` | `#F59E0B` | `#FF4D4F` |
| `slate`（岩灰） | `#E2E8F0` | `#64748B` | `#FF4D4F` |

---

## 3. 表情锚点、可动部件（`props`）与情绪反应规范

### 3.1 眼部与嘴部定义（`AvatarArt` 映射）

- **`eyes`**：
  - `at: [[5, 6], [9, 6]]`，`w: 2`，`h: 2`
  - `ink`: 跟随主题 LED 色（`alert` 态切换 `#FF4D4F`），`lid: '#0C1018'`（与黑曜石面罩底色一致），`glint: '#FFFFFF'`（左上 1px 高光，透明度 `0.7`）
  - `happy`（`wave` / `cheer`）：相对左眼 `[[-1, 1], [0, 0], [1, 1]]`（`^ ^` 微笑像素眼，右眼镜像）
  - `closed`（眨眼 / `sleep`）：相对左眼 `[[-1, 1], [0, 1], [1, 1]]`（`— —` 休眠横线，`sleep` 态 `opacity: 0.55`）
  - `track: true`：常态与扫描态支持双眼随鼠标位置在面罩内 `±1px` 视线追踪
- **`mouth: null`**：纯数字面罩设计，不绘制嘴部，保持精密硬件的克制感。
- **`entrance: true`**：支持挂载与切换角色时的入场动效。

### 3.2 可动部件（`props`）与 6 态情绪/动作表

| 状态 / 反应 | 眼部表现 | 专属部件与动效 | 气泡（Bubble） |
| --- | --- | --- | --- |
| **常态 `idle`** | `2×2` 发光像素眼 + 鼠标视线追踪 + 定时自然眨眼 | 零重力平稳悬浮（`2.8s ease-in-out`，幅度 `-0.65px`），地影反相缩放；底部 `thruster` 离子焰（`x=6..9, y=15`）以 `360ms steps(2)` 微弱闪烁 | 无 |
| **招手 `wave`** | `^ ^` 微笑像素眼 | 机身轻柔侧倾致意（`-6deg → +4deg`，`650ms` `--rdt-ease-spring`） | `HI!` / `spark` |
| **扫描 `notice`** | 正常发光眼 + 视线追踪 | 面罩内部触发 `scan` 部件（`x=3..12, y=5`, 10×1px 主题色全息扫描条，`1.1s` 上下扫过面罩） | `SCAN` |
| **欢呼 `cheer`** | `^ ^` 微笑像素眼 | 推进器短促助推轻跃（`-1.4px` + 轻微挤压回弹 `460ms` `--rdt-ease-pop`） | `◈ OK` / `diamond` |
| **告警 `alert` / `shock`** | 红色 `! !` 像素警示眼（`#FF4D4F`） | 机身高频轻颤（`±0.4px`, `320ms`），天线尖端、双耳灯与推进器同步转红 | `! ERR` |
| **休眠 `sleep`** | 低亮 `— —` 横条眼（`opacity: 0.55`） | 悬浮频率放缓至 `4.6s`，机身微降透明度（`0.88`），推进器收束为 `2×1px` 低亮微光 | `ZZZ` |

---

## 4. 多尺寸落地校验与减弱动效降级

| 使用场景 | 推荐尺寸 | 校验要点 |
| --- | --- | --- |
| **悬浮球（Launcher）** | `34×34px`（`image-rendering: pixelated`） | 无底板渲染；脚下配柔和椭圆地影（展开态转为主题微光地影）；右上未读角标与左下状态点均带 `2px --rdt-bg` 切割环 |
| **Playground 角色卡** | `48×48px`（首页探针矩阵）/ `84×84px`（右侧遥测大图） | 作为首页默认选中角色展示，右侧同步 `avatar: 'bot'` 三端代码 |
| **面板顶栏缩微品牌标** | `20×20px` | 保持头盔轮廓与双眼发光像素锐利，无锯齿模糊 |
| **减弱动态效果** | `prefers-reduced-motion: reduce` | 停止悬浮上下位移、推进器闪烁与扫描线移动，保留全部颜色、表情与告警状态语义 |

---

## 5. 工程接入范围清单（供开发实施）

- [ ] `packages/core/src/types.ts`：`DevtoolsAvatar` 联合类型新增 `'bot'`。
- [ ] `packages/core/src/ui/mascot-avatars.ts`：新增 `BOT: AvatarArt` 完整定义，并将 `DEFAULT_AVATAR` 由 `'faye'` 更新为 `'bot'`。
- [ ] `packages/core/src/ui/mascot.less`：新增 `[data-avatar="bot"]` 悬浮、推进器闪烁、面罩扫描线与告警微颤动效，并接入 `prefers-reduced-motion` 降级。
- [ ] `packages/core/src/i18n/`：补充 `avatar.bot` 中英文文案（`zh-CN`: `悬浮探针` / `BOT`，`en-US`: `Bot`）。
- [ ] `examples/playground`：总览页角色矩阵扩充至 5 位并将 `bot` 设为首位默认选中。
