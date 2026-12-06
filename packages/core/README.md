# @rinova/devtools

<p align="center">
  <a href="https://www.npmjs.com/package/@rinova/devtools"><img alt="npm" src="https://img.shields.io/npm/v/@rinova/devtools.svg"></a>
  <a href="https://github.com/jove-rina/rinova-devtools/blob/master/packages/core/LICENSE"><img alt="MIT" src="https://img.shields.io/badge/MIT-blue"></a>
  <a href="https://devtools.jove-rina.top"><img alt="Docs" src="https://img.shields.io/badge/Docs-0969da"></a>
</p>

Documentation: [DevTools Document](https://devtools.jove-rina.top)

![Concept of the in-page debugging panel](https://devtools.jove-rina.top/panel-showcase.en-US.svg)

**Precision DevTools, Built Right Into Your App.**

Framework-agnostic, DOM-only core package for Rinova DevTools. Runs inside Shadow DOM so host styles and component libraries never collide, ships zero UI framework dependencies, and tree-shakes cleanly in production.

- **Built-in panels**: Config (schema-driven), Quick Actions, Network (cURL copy, request replay, virtual scroll, inline duration bar), Storage (`localStorage` / `sessionStorage` / Cookie), Console Logs, and Settings.
- **Themes & i18n**: 5 built-in themes (`default`, `emerald`, `violet`, `amber`, `slate`) × Dark / Light / System mode, runtime `registerTheme()`, built-in `zh-CN` & `en-US` locales.
- **36 official UI primitives**: Build custom business plugins with the exact same visual language (`Button`, `Table`, `CodeEditor`, `JsonView`, `Dialog`, `Splitter`, etc.).
- **Strict CSP ready**: Pass `styleNonce` for nonce-protected environments.

> Using Vue 3 or React 18+? Install `@rinova/devtools-vue` or `@rinova/devtools-react` for reactive hooks, providers, and `Rdt*` components.

## Installation

```bash
pnpm add @rinova/devtools
# or
npm install @rinova/devtools
```

## Quick Start

```ts
import { createDevtools } from '@rinova/devtools'

const devtools = createDevtools({
  appName: 'My App',
  enabled: import.meta.env.DEV,
  theme: 'default',
  themeMode: 'auto',
  avatar: 'bot', // 'bot' | 'faye' | 'prince' | 'princess' | 'cat'
  storagePrefix: 'my-app-devtools',
  config: [
    {
      key: 'gateway',
      type: 'select',
      label: 'API Gateway',
      allowCustom: true,
      options: [
        { label: 'Local', value: 'http://localhost:8080' },
        { label: 'Staging', value: 'https://staging.example.com' }
      ]
    },
    { key: 'token', type: 'text', label: 'Auth Token', copyable: true, mono: true, persist: false },
    { key: 'abDebug', type: 'switch', label: 'Enable A/B Debug' }
  ],
  onConfigChange: ({ changed, values }) => {
    console.info('[devtools]', changed, values[changed])
  }
})

devtools.mount()
```

### Zero-Cost Production Isolation

Guard the dynamic import with `import.meta.env.DEV` (or your bundler's dead-code flag) so `@rinova/devtools` is completely excluded from production bundles:

```ts
if (import.meta.env.DEV) {
  const { createDevtools } = await import('@rinova/devtools')
  createDevtools({ appName: 'My App' }).mount()
}
```

## Writing a Custom Plugin

Use `definePlugin()` together with the exported UI primitives (`mount`, `Button`, `Section`, `Table`, `JsonView`, etc.):

```ts
import { createDevtools, definePlugin, mount, Button, Section, h } from '@rinova/devtools'

const featureFlagsPlugin = definePlugin({
  id: 'feature-flags',
  title: 'Flags',
  icon: 'flag',
  render(container, ctx) {
    const refreshBtn = mount(Button, {
      label: 'Reload Flags',
      tone: 'primary',
      onClick: () => ctx.toast('Feature flags refreshed', 'success')
    })
    const card = mount(Section, {
      title: 'Runtime Flags',
      content: [h('div', { text: `Current gateway: ${ctx.getValue('gateway', 'default')}` }), refreshBtn.el]
    })
    container.appendChild(card.el)
    ctx.onDispose(() => {
      refreshBtn.dispose()
      card.dispose()
    })
  }
})

createDevtools({
  appName: 'My App',
  plugins: [featureFlagsPlugin]
}).mount()
```

## Custom Themes & Strict CSP

```ts
createDevtools({
  styleNonce: window.__CSP_NONCE__,
  themes: [
    {
      id: 'brand-emerald',
      label: 'Brand Emerald',
      preview: ['#0f1714', '#10b981'],
      dark: { '--rdt-accent': '#10b981' },
      light: { '--rdt-accent': '#059669' }
    }
  ],
  theme: 'brand-emerald'
}).mount()
```

## Core API Overview

| Export | Description |
| --- | --- |
| `createDevtools(options)` | Creates a DevTools instance (`mount`, `destroy`, `open`, `close`, `toggle`, `getValue`, `setValue`, `registerPlugin`, `registerAction`, `registerTheme`, `setLocale`, `t`, `on`) |
| `definePlugin(plugin)` / `defineConfig(fields)` | Type-safe helpers with zero runtime overhead |
| `mount(ComponentDef, props)` / `defineComponent` | Mounts and manages official UI primitives with `.setProps()` / `.patchProps()` / `.dispose()` |
| UI Primitives (36) | `Button`, `Input`, `Textarea`, `Tag`, `Segmented`, `Switch`, `Toggle`, `Checkbox`, `Radio`, `CheckboxGroup`, `RadioGroup`, `Select`, `MultiSelect`, `DatePicker`, `Field`, `Table`, `defineTable`, `renderDurationBar`, `JsonView`, `KeyValue`, `CodeEditor`, `Tabs`, `SegmentedTabs`, `Empty`, `Mascot`, `Toolbar`, `StatusBar`, `TitleBar`, `WindowControls`, `SideNav`, `Section`, `ScrollArea`, `Splitter`, `Grid`, `GridItem`, `Tooltip`, `Popover`, `ContextMenu`, `Dialog`, `createPopup` |
| Utilities & Constants | `BUILTIN_THEMES`, `BUILTIN_THEME_IDS`, `BUILTIN_LOCALES`, `formatBytes`, `formatDuration`, `formatDateTime`, `prettyJSON`, `toCurl`, `VERSION` |

## Browser Support

**Chromium 111+ only** (Chrome, Edge, and Chromium-based browsers). Uses modern CSS (`color-mix()`, `dvh`) and Shadow DOM isolation.

## License

MIT
