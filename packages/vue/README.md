# @rinova/devtools-vue

<p align="center">
  <a href="https://www.npmjs.com/package/@rinova/devtools-vue"><img alt="npm" src="https://img.shields.io/npm/v/@rinova/devtools-vue.svg"></a>
  <a href="https://www.npmjs.com/package/@rinova/devtools-vue"><img alt="Vue" src="https://img.shields.io/badge/Vue-42b883?logo=vuedotjs&logoColor=white"></a>
  <a href="https://github.com/jove-rina/rinova-devtools/blob/master/packages/vue/LICENSE"><img alt="MIT" src="https://img.shields.io/badge/MIT-blue"></a>
  <a href="https://devtools.jove-rina.top"><img alt="Docs" src="https://img.shields.io/badge/Docs-0969da"></a>
</p>

Documentation: [DevTools Document](https://devtools.jove-rina.top)

![Concept of the in-page debugging panel](https://devtools.jove-rina.top/panel-showcase.en-US.svg)

Vue 3 adapter for `@rinova/devtools`. Provides a Vue plugin, reactive composable (`useDevtools`), drop-in `<RinovaDevtools />` component, and 36 `Rdt*` Vue components that match the DevTools design system.

## Installation

```bash
pnpm add @rinova/devtools-vue
# or
npm install @rinova/devtools-vue
```

> **Peer dependency**: `vue >= 3.5.0`. `@rinova/devtools` is installed automatically as a direct dependency.

## Quick Start (Plugin + Composable)

Register the plugin once on your Vue app to auto-mount the DevTools panel and provide the instance down the component tree:

```ts
// main.ts
import { createApp } from 'vue'
import { createVueDevtools } from '@rinova/devtools-vue'
import App from './App.vue'

const app = createApp(App)

app.use(
  createVueDevtools({
    appName: 'My Vue App',
    enabled: import.meta.env.DEV,
    theme: 'default',
    themeMode: 'auto',
    config: [
      { key: 'apiBase', type: 'text', label: 'API Base', defaultValue: 'http://localhost:8080' },
      { key: 'mockMode', type: 'switch', label: 'Mock Mode', defaultValue: false }
    ]
  })
)

app.mount('#app')
```

Read reactive config values, panel open state, and locale inside any component with `useDevtools()`:

```vue
<script setup lang="ts">
import { useDevtools } from '@rinova/devtools-vue'

const { values, isOpen, locale, open, toggle, setValue } = useDevtools()
</script>

<template>
  <div>
    <p>API Base: {{ values.apiBase }} (Panel open: {{ isOpen }})</p>
    <button @click="open('network')">Open Network Panel</button>
    <button @click="setValue('mockMode', !values.mockMode)">Toggle Mock</button>
  </div>
</template>
```

The instance is also exposed on `app.config.globalProperties.$devtools` and via `inject(DEVTOOLS_KEY)`.

## Drop-In Component Usage

If you prefer component-scoped lifecycle management without registering a global Vue plugin, mount `<RinovaDevtools />` directly:

```vue
<script setup lang="ts">
import { RinovaDevtools } from '@rinova/devtools-vue'
import type { DevtoolsInstance } from '@rinova/devtools'

const options = {
  appName: 'Scoped Demo',
  enabled: import.meta.env.DEV
}

function onReady(devtools: DevtoolsInstance) {
  console.log('DevTools mounted:', devtools.getLocale())
}
</script>

<template>
  <RinovaDevtools :options="options" @ready="onReady" />
</template>
```

## Using Official `Rdt*` Components

All 36 built-in DevTools components are exported as native Vue 3 components with identical styling and keyboard accessibility:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RdtButton, RdtSection, RdtSwitch, RdtTable } from '@rinova/devtools-vue'

const enabled = ref(true)
</script>

<template>
  <RdtSection title="Debug Controls">
    <RdtSwitch v-model="enabled" aria-label="Enable feature" />
    <RdtButton label="Clear Cache" tone="danger" confirm="Confirm clear?" @click="() => {}" />
  </RdtSection>
</template>
```

## API Reference

| Export | Description |
| --- | --- |
| `createVueDevtools(options)` | Creates a Vue 3 plugin (`install`, `devtools`). Supports all `DevtoolsOptions` plus `autoMount` (default `true`). |
| `useDevtools()` | Returns `{ devtools, values, isOpen, locale, open, close, toggle, getValue, setValue, setLocale, t }` with `ShallowRef` reactivity. |
| `RinovaDevtools` | Drop-in component (`:options`, `:auto-mount`, `@ready`; exposes `devtools`, `open`, `close`, `toggle`). |
| `DEVTOOLS_KEY` | Vue `InjectionKey<DevtoolsInstance>` for manual `inject()`. |
| `Rdt*` Components (36) | `RdtButton`, `RdtInput`, `RdtTextarea`, `RdtTag`, `RdtSegmented`, `RdtSwitch`, `RdtToggle`, `RdtCheckbox`, `RdtRadio`, `RdtCheckboxGroup`, `RdtRadioGroup`, `RdtSelect`, `RdtMultiSelect`, `RdtDatePicker`, `RdtField`, `RdtTable`, `RdtJsonView`, `RdtKeyValue`, `RdtCodeEditor`, `RdtTabs`, `RdtSegmentedTabs`, `RdtEmpty`, `RdtMascot`, `RdtToolbar`, `RdtStatusBar`, `RdtTitleBar`, `RdtWindowControls`, `RdtSideNav`, `RdtSection`, `RdtScrollArea`, `RdtSplitter`, `RdtGrid`, `RdtGridItem`, `RdtTooltip`, `RdtPopover`, `RdtContextMenu`, `RdtDialog`. |

## Browser Support

**Chromium 111+ only** (Chrome, Edge, and Chromium-based browsers).

## License

MIT
