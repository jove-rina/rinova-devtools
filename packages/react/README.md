# @rinova/devtools-react

[@rinova/devtools](https://github.com/jove-rina/rinova-devtools) 的 React 适配器：`Provider`、`useDevtools()` 与 `<RinovaDevtools>` 组件。内核与 UI 全部来自框架无关的 `@rinova/devtools`，这里只做生命周期与状态订阅。

## 安装

```bash
pnpm add @rinova/devtools @rinova/devtools-react react react-dom
```

要求 React ≥ 18（`useSyncExternalStore`）。

## 用法一：Provider + hook

```tsx
import { createReactDevtools, useDevtools } from '@rinova/devtools-react'

const { Provider, devtools } = createReactDevtools({
  appName: 'My App',
  enabled: import.meta.env.DEV,
  config: [
    { key: 'gateway', type: 'select', label: '网关', options: [...] },
    { key: 'token', type: 'text', label: 'TOKEN', persist: false }
  ]
})

root.render(
  <Provider>
    <App />
  </Provider>
)

function App() {
  const { values, isOpen, setValue } = useDevtools()
  return <span>{String(values.gateway)}</span>
}
```

> `Provider` 在 effect 中 `mount()`，卸载时 `destroy()`；悬浮球行为与 Vue / 原生接入一致。

## 用法二：即插即用组件

```tsx
import { RinovaDevtools } from '@rinova/devtools-react'

root.render(
  <RinovaDevtools appName="My App" enabled={import.meta.env.DEV}>
    <App />
  </RinovaDevtools>
)
```

`options` 只在首次渲染读取；动态修改请调用 `devtools.setValue()` / `registerPlugin()`。

## API

| 导出 | 说明 |
| --- | --- |
| `createReactDevtools(options)` | 返回 `{ devtools, Provider }`，与 Vue 的 `createVueDevtools` 对齐 |
| `useDevtools()` | 返回 `{ devtools, values, isOpen, locale, open, close, toggle, getValue, setValue, setLocale, t }` |
| `RinovaDevtools` | 包裹子组件的即插即用组件 |

`useDevtools()` 内部用 `useSyncExternalStore` 订阅 `config:change` / `open` / `close`，并发渲染下不会丢更新。

## 许可

MIT
