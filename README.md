# Rinova DevTools

English | [简体中文](./README.zh-CN.md)

Live demo: [jove-rina.github.io/rinova-devtools](https://jove-rina.github.io/rinova-devtools/)

**Precision DevTools, Built Right Into Your App.** A framework-agnostic in-page debugging panel. One line to install. It provides environment config, network,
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
  theme: 'default',
  themeMode: 'auto',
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
      id: 'brand-emerald',
      label: 'Emerald',
      preview: ['#0f1714', '#10b981'],
      dark: { '--rdt-accent': '#10b981' },
      light: { '--rdt-accent': '#059669' }
    }
  ],
  theme: 'brand-emerald'
})
```

Themes can also be added at runtime with `registerTheme()`. The full token list is in
[docs/设计规范.md](./docs/设计规范.md) (Chinese).

## Packages

| Package | Description |
| --- | --- |
| `packages/core` → `@rinova/devtools` | Framework-agnostic core: shell, config, network, console, built-in panels, plugin system |
| `packages/vue` → `@rinova/devtools-vue` | Vue 3 plugin, `useDevtools()`, `<RinovaDevtools>` component |
| `packages/react` → `@rinova/devtools-react` | React provider, `useDevtools()`, `<RinovaDevtools>` component |
| `examples/playground` | Consumer-facing interactive docs and component / plugin / API workbench (`/`) |

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:5178
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm test:isolation  # production tree-shaking
pnpm test:pack       # tarballs / node16 type consumer / ESM import
pnpm test:csp        # strict CSP nonce check in a real browser (needs local Chrome or Edge)
pnpm test:e2e        # browser end-to-end assertions in real Chrome
pnpm build
pnpm verify       # build + typecheck + test
pnpm release      # verify + all pre-release checks
```

Requires Node ≥ 22.12 and pnpm 12. See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## Documentation

Start from [docs/README.md](./docs/README.md). The documents are written in Chinese:

- [Product definition](./docs/PRD.md)
- [Architecture](./docs/架构设计.md)
- [Config and state](./docs/API与使用说明.md)
- [Plugin development](./docs/API与使用说明.md)
- [Framework integration](./docs/API与使用说明.md)
- [Built-in panels](./docs/API与使用说明.md)
- [Decisions and roadmap](./docs/PRD.md)
- [Test plan and cases](./docs/测试用例.md)
- [Design system and Design Tokens](./docs/设计规范.md)
- [Design specs, SVGs and interactive demos](./docs/design/README.md)

## Browser support

**Chromium 111+ only** (Chrome, Edge and other browsers on the same engine):

- The build target is fixed to `chrome111`; the CSS uses `color-mix()` (Chrome 111+) and `dvh` (108+).
- The test baseline is real Chrome: `pnpm test:e2e` runs browser UI assertions and `pnpm test:csp` runs the
  strict CSP check.
- Firefox and Safari are not supported, and issues there do not block a release.

## Tech stack

TypeScript 5.9 · Vite 8 (lib mode) · Less 4.9 · lucide 1.68 · Vue 3.5 (adapter and examples only) · React 19
(adapter and examples only) · Vitest 5

No UI component library, no CSS framework, no remote resources, no telemetry.

## License

MIT
