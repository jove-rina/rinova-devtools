# @rinova/devtools-react

<p align="center">
  <a href="https://www.npmjs.com/package/@rinova/devtools-react"><img alt="npm" src="https://img.shields.io/npm/v/@rinova/devtools-react.svg"></a>
  <a href="https://www.npmjs.com/package/@rinova/devtools-react"><img alt="React" src="https://img.shields.io/badge/React-149eca?logo=react&logoColor=white"></a>
  <a href="https://github.com/jove-rina/rinova-devtools/blob/master/packages/react/LICENSE"><img alt="MIT" src="https://img.shields.io/badge/MIT-blue"></a>
  <a href="https://devtools.jove-rina.top"><img alt="Docs" src="https://img.shields.io/badge/Docs-0969da"></a>
</p>

Documentation: [DevTools Document](https://devtools.jove-rina.top)

![Concept of the in-page debugging panel](https://devtools.jove-rina.top/panel-showcase.en-US.svg)

React 18+ adapter for `@rinova/devtools`. Provides `createReactDevtools()` with a Context Provider, `useSyncExternalStore`-backed `useDevtools()` hook, drop-in `<RinovaDevtools />` component, and 36 `Rdt*` React components.

## Installation

```bash
pnpm add @rinova/devtools-react
# or
npm install @rinova/devtools-react
```

> **Peer dependencies**: `react >= 18.0.0` and `react-dom >= 18.0.0`. `@rinova/devtools` is installed automatically as a direct dependency.

## Quick Start (Provider + Hook)

Create a single DevTools instance outside your render tree and wrap your app with `<Provider>`:

```tsx
// main.tsx
import { createRoot } from 'react-dom/client'
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'

const { Provider } = createReactDevtools({
  appName: 'My React App',
  enabled: import.meta.env.DEV,
  theme: 'default',
  themeMode: 'auto',
  config: [
    { key: 'apiBase', type: 'text', label: 'API Base', defaultValue: 'http://localhost:8080' },
    { key: 'mockMode', type: 'switch', label: 'Mock Mode', defaultValue: false }
  ]
})

function App() {
  const { values, isOpen, open, setValue } = useDevtools()

  return (
    <div>
      <p>
        API Base: {String(values.apiBase)} (Panel open: {String(isOpen)})
      </p>
      <button onClick={() => open('network')}>Open Network Panel</button>
      <button onClick={() => setValue('mockMode', !values.mockMode)}>Toggle Mock</button>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <Provider>
    <App />
  </Provider>
)
```

## Drop-In Component Usage

Mount `<RinovaDevtools>` directly to tie the instance lifecycle to a React subtree (children can still call `useDevtools()`):

```tsx
import { RinovaDevtools } from '@rinova/devtools-react'

export function Root() {
  return (
    <RinovaDevtools
      appName="My React App"
      enabled={import.meta.env.DEV}
      onReady={(devtools) => console.log('Ready:', devtools.getLocale())}
    >
      <App />
    </RinovaDevtools>
  )
}
```

## Using Official `Rdt*` Components

All 36 built-in DevTools UI primitives are exported as typed React components:

```tsx
import { useState } from 'react'
import { RdtButton, RdtSection, RdtSwitch } from '@rinova/devtools-react'

export function DebugPanel() {
  const [enabled, setEnabled] = useState(true)

  return (
    <RdtSection title="Debug Controls">
      <RdtSwitch value={enabled} onChange={setEnabled} ariaLabel="Enable feature" />
      <RdtButton label="Clear Cache" tone="danger" confirm="Confirm clear?" onClick={() => {}} />
    </RdtSection>
  )
}
```

## API Reference

| Export | Description |
| --- | --- |
| `createReactDevtools(options)` | Returns `{ devtools, Provider }`. `Provider` mounts on effect, destroys on unmount, and supports `autoMount` and `onReady`. |
| `useDevtools()` | Subscribes via `useSyncExternalStore` and returns `{ devtools, values, isOpen, locale, open, close, toggle, getValue, setValue, setLocale, t }`. |
| `RinovaDevtools` | Drop-in component accepting `DevtoolsOptions`, `autoMount`, `onReady`, and `children`. |
| `Rdt*` Components (36) | `RdtButton`, `RdtInput`, `RdtTextarea`, `RdtTag`, `RdtSegmented`, `RdtSwitch`, `RdtToggle`, `RdtCheckbox`, `RdtRadio`, `RdtCheckboxGroup`, `RdtRadioGroup`, `RdtSelect`, `RdtMultiSelect`, `RdtDatePicker`, `RdtField`, `RdtTable`, `RdtJsonView`, `RdtKeyValue`, `RdtCodeEditor`, `RdtTabs`, `RdtSegmentedTabs`, `RdtEmpty`, `RdtMascot`, `RdtToolbar`, `RdtStatusBar`, `RdtTitleBar`, `RdtWindowControls`, `RdtSideNav`, `RdtSection`, `RdtScrollArea`, `RdtSplitter`, `RdtGrid`, `RdtGridItem`, `RdtTooltip`, `RdtPopover`, `RdtContextMenu`, `RdtDialog`. |

## Browser Support

**Chromium 111+ only** (Chrome, Edge, and Chromium-based browsers).

## License

MIT
