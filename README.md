# Rinova Devtools

English | [简体中文](./README.zh-CN.md)

A framework-agnostic in-page debugging panel. One line to install. It provides environment config, network,
storage, console and quick actions, and lets your app extend it with its own debugging plugins.

- The core depends only on the DOM: **Vue / React / Svelte / plain pages share one feature set**
- The UI runs in Shadow DOM, so host styles and component libraries never leak in or out
- Dark / light / custom themes (Design Tokens), a movable panel with three size presets and drag-to-resize edges,
  and a draggable launcher that snaps to screen edges
- The network panel can copy cURL and replay requests, with virtual scrolling for 1000 entries
- The config panel is schema-driven and applies instantly; values with `persist: false` never reach localStorage
- View size and theme can be changed in the Settings panel and are persisted
- Strict-CSP sites integrate through `styleNonce`
- Chromium only (Chrome / Edge 111+); Firefox and Safari are not supported
- Built-in panels and app plugins share one shape; a new panel takes 40 lines or fewer

![Built-in panels](./docs/assets/panel-dark.png)

## Install

```bash
pnpm add @rinova/devtools
# Vue 3
pnpm add @rinova/devtools-vue
# React 18+
pnpm add @rinova/devtools-react
```

## Quick start

```ts
import { createDevtools } from '@rinova/devtools'

createDevtools({
  appName: 'My App',
  enabled: import.meta.env.DEV,
  theme: 'auto',
  size: 'md',
  storagePrefix: 'my-app-devtools',
  config: [
    {
      key: 'gateway',
      type: 'select',
      label: 'Gateway',
      allowCustom: true,
      options: [
        { label: 'Local', value: 'http://localhost:8080' },
        { label: 'Test', value: 'https://test.example.com' }
      ]
    },
    { key: 'token', type: 'text', label: 'TOKEN', copyable: true, mono: true },
    { key: 'abDebug', type: 'switch', label: 'AB debug' }
  ],
  onConfigChange: ({ changed, values }) => {
    console.info('[devtools]', changed, values[changed])
  }
}).mount()
```

Vue 3:

```ts
import { createVueDevtools } from '@rinova/devtools-vue'

app.use(createVueDevtools({ appName: 'My App', config: [...] }))
```

```ts
const { values, open } = useDevtools()
```

React 18+:

```tsx
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({ appName: 'My App', config: [...] })

root.render(<Provider><App /></Provider>)

function App() {
  const { values } = useDevtools()
  return <span>{String(values.gateway)}</span>
}
```

Click the launcher to open or close the panel, or call `devtools.open()` and `devtools.close()` from your app.
View size and theme changes made in the Settings panel are persisted.

### Custom themes

```ts
createDevtools({
  themes: [
    {
      id: 'emerald-dark',
      label: 'Emerald',
      base: 'dark', // tokens you do not declare fall back to the dark theme
      preview: ['#0f1714', '#10b981'],
      tokens: { '--rdt-accent': '#10b981' }
    }
  ],
  theme: 'emerald-dark'
})
```

Themes can also be added at runtime with `registerTheme()`. The full token list is in
[docs/11-Design-Tokens与主题规范.md](./docs/11-Design-Tokens与主题规范.md) (Chinese).

## Packages

| Package | Description |
| --- | --- |
| `packages/core` → `@rinova/devtools` | Framework-agnostic core: shell, config, network, console, built-in panels, plugin system |
| `packages/vue` → `@rinova/devtools-vue` | Vue 3 plugin, `useDevtools()`, `<RinovaDevtools>` component |
| `packages/react` → `@rinova/devtools-react` | React provider, `useDevtools()`, `<RinovaDevtools>` component |
| `examples/playground` | Vue 3 demo (`/`), plain DOM demo (`/vanilla.html`), React demo (`/react.html`) |

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:5178
pnpm typecheck
pnpm test         # core 172 + vue 5 + react 11
pnpm test:coverage
pnpm test:isolation  # production tree-shaking
pnpm test:pack       # tarballs / node16 type consumer / ESM import
pnpm test:csp        # strict CSP nonce check in a real browser (needs local Chrome or Edge)
pnpm test:e2e        # three examples in real Chrome (19 assertions)
pnpm build
pnpm verify       # build + typecheck + test
pnpm release      # verify + all pre-release checks
```

Requires Node ≥ 22.12 and pnpm 12. See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## Documentation

Start from [docs/README.md](./docs/README.md). The documents are written in Chinese:

- [Product definition](./docs/01-产品定义.md)
- [Architecture](./docs/02-架构设计.md)
- [Config and state](./docs/03-配置与状态.md)
- [Plugin development](./docs/04-插件开发.md)
- [Framework integration](./docs/05-框架接入.md)
- [Built-in panels](./docs/06-内置面板.md)
- [Decisions and roadmap](./docs/07-决策与路线图.md)
- [Test plan and cases](./docs/08-测试计划与用例.md)
- [Design Tokens and theme spec](./docs/11-Design-Tokens与主题规范.md)

## Browser support

**Chromium 111+ only** (Chrome, Edge and other browsers on the same engine):

- The build target is fixed to `chrome111`; the CSS uses `color-mix()` (Chrome 111+) and `dvh` (108+).
- The test baseline is real Chrome 158: `pnpm test:e2e` runs 19 UI assertions and `pnpm test:csp` runs the
  strict CSP check.
- Firefox and Safari are not supported, and issues there do not block a release.

## Tech stack

TypeScript 5.9 · Vite 8 (lib mode) · Less 4.9 · lucide 1.68 · Vue 3.5 (adapter and examples only) · React 19
(adapter and examples only) · Vitest 5

No UI component library, no CSS framework, no remote resources, no telemetry.

## License

MIT
