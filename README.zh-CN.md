# Rinova DevTools

<p align="center">
  <a href="https://www.npmjs.com/package/@rinova/devtools"><img alt="core" src="https://img.shields.io/npm/v/@rinova/devtools?label=core"></a>
  <a href="https://www.npmjs.com/package/@rinova/devtools-vue"><img alt="vue" src="https://img.shields.io/npm/v/@rinova/devtools-vue?label=vue"></a>
  <a href="https://www.npmjs.com/package/@rinova/devtools-react"><img alt="react" src="https://img.shields.io/npm/v/@rinova/devtools-react?label=react"></a>
  <a href="https://github.com/jove-rina/rinova-devtools/blob/master/LICENSE"><img alt="MIT" src="https://img.shields.io/badge/MIT-blue"></a>
  <a href="https://www.npmjs.com/package/@rinova/devtools-vue"><img alt="Vue" src="https://img.shields.io/badge/Vue-42b883?logo=vuedotjs&logoColor=white"></a>
  <a href="https://www.npmjs.com/package/@rinova/devtools-react"><img alt="React" src="https://img.shields.io/badge/React-149eca?logo=react&logoColor=white"></a>
  <a href="https://devtools.jove-rina.top"><img alt="Docs" src="https://img.shields.io/badge/Docs-0969da"></a>
</p>

[English](./README.md) | 简体中文

在线体验：[DevTools Document](https://devtools.jove-rina.top)

**把调试台装进你的业务应用。** 框架无关的前端调试面板，一行接入，提供环境配置、网络、存储、日志与快捷操作，并允许业务用插件扩展自己的调试能力。

- 内核只依赖 DOM，**Vue / React / Svelte / 原生页面同一套能力**
- UI 运行在 Shadow DOM，宿主样式与组件库互不污染
- 深色 / 浅色 / 自定义主题（Design Tokens），面板可拖动位置，提供小 / 默认 / 大三档视图，也可拖拽边缘或左上角调整宽高，悬浮球可拖拽吸附
- 网络面板支持复制 cURL、重放请求，1000 条记录虚拟滚动
- 配置面板 schema 驱动、即时生效；`persist: false` 的敏感值不落 localStorage
- 视图大小与主题可在设置面板修改并持久化
- 严格 CSP 站点通过 `styleNonce` 接入
- 只支持 Chromium 内核（Chrome / Edge 111+），不承诺 Firefox / Safari
- 内置面板与业务插件同构，新增一个面板 ≤ 40 行

![页内调试面板概念图](./docs/assets/panel-showcase.zh-CN.svg)

## 安装

```bash
pnpm add @rinova/devtools
# Vue 3
pnpm add @rinova/devtools-vue
# React 18+
pnpm add @rinova/devtools-react
```

## 快速开始

```ts
import { createDevtools } from '@rinova/devtools'

createDevtools({
  appName: 'My App',
  enabled: import.meta.env.DEV,
  theme: 'default',
  themeMode: 'auto',
  storagePrefix: 'my-app-devtools',
  config: [
    {
      key: 'gateway',
      type: 'select',
      label: '网关',
      allowCustom: true,
      options: [
        { label: '本地', value: 'http://localhost:8080' },
        { label: '测试', value: 'https://test.example.com' }
      ]
    },
    { key: 'token', type: 'text', label: 'TOKEN', copyable: true, mono: true },
    { key: 'abDebug', type: 'switch', label: 'AB 调试' }
  ],
  onConfigChange: ({ changed, values }) => {
    console.info('[devtools]', changed, values[changed])
  }
}).mount()
```

Vue 3：

```ts
import { createVueDevtools } from '@rinova/devtools-vue'

app.use(createVueDevtools({ appName: 'My App', config: [...] }))
```

```ts
const { values, open } = useDevtools()
```

React 18+：

```tsx
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({ appName: 'My App', config: [...] })

root.render(<Provider><App /></Provider>)

function App() {
  const { values } = useDevtools()
  return <span>{String(values.gateway)}</span>
}
```

点击悬浮球开关面板，也可以调用 `devtools.open()` 和 `devtools.close()`。视图大小和主题可在设置面板修改并持久化。

### 自定义主题

```ts
createDevtools({
  themes: [
    {
      id: 'brand-emerald',
      label: '极客翠绿',
      preview: ['#0f1714', '#10b981'],
      dark: { '--rdt-accent': '#10b981' },
      light: { '--rdt-accent': '#059669' }
    }
  ],
  theme: 'brand-emerald'
})
```

也可以在运行时用 `registerTheme()` 动态添加。

## 包

| 包 | 说明 |
| --- | --- |
| `packages/core` → `@rinova/devtools` | 框架无关内核：Shell、配置、网络、日志、内置面板、插件系统 |
| `packages/vue` → `@rinova/devtools-vue` | Vue 3 插件、`useDevtools()`、`<RinovaDevtools>` 组件 |
| `packages/react` → `@rinova/devtools-react` | React Provider、`useDevtools()`、`<RinovaDevtools>` 组件 |
| `examples/playground` | 面向消费端的交互式文档与组件 / 插件 / API 演练场（`/`） |

## 本地开发

```bash
pnpm install
pnpm dev          # http://localhost:5178
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm test:isolation  # 生产摇树
pnpm test:pack       # tarball / node16 类型消费者 / ESM 导入
pnpm test:csp        # 严格 CSP nonce 实机检查（需本机 Chrome）
pnpm test:e2e        # 真实 Chrome 浏览器端到端检查
pnpm build
pnpm verify       # build + typecheck + test
pnpm release      # verify + 全部发布前检查
```

要求 Node ≥ 22.12，pnpm 12。更新记录见 [CHANGELOG.zh-CN.md](./CHANGELOG.zh-CN.md)。

## 浏览器支持

只支持 **Chromium 内核 111+**（Chrome、Edge 及同内核浏览器）：

- 构建目标固定为 `chrome111`；CSS 使用 `color-mix()`（Chrome 111 起）与 `dvh`（108 起）。
- 测试基线是真实 Chrome：`pnpm test:e2e` 跑浏览器端到端 UI 断言，`pnpm test:csp` 跑严格 CSP。
- 不承诺 Firefox / Safari；这两者的问题不作为发布门槛。

## 技术栈

TypeScript 5.9 · Vite 8（lib 模式）· Less 4.9 · lucide 1.68 · Vue 3.5（仅适配器与示例）· React 19（仅适配器与示例）· Vitest 5

无 UI 组件库、无 CSS 框架、无远程资源、无遥测。

## 许可

MIT
