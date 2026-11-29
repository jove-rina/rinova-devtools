import { StrictMode, useState, type ReactNode } from 'react'
import { act } from 'react'
import { renderToString } from 'react-dom/server'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { createReactDevtools, RinovaDevtools, useDevtools } from '../src/index'

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(node: ReactNode): void {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root!.render(node)
  })
}

const hosts = () => document.body.querySelectorAll('rinova-devtools')

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
  localStorage.clear()
})

describe('React 边界', () => {
  it('StrictMode 双调用 effect 后只保留一个宿主', () => {
    const { Provider } = createReactDevtools({ storagePrefix: 'react-strict', enabled: true })
    render(
      <StrictMode>
        <Provider>{null}</Provider>
      </StrictMode>
    )
    expect(hosts()).toHaveLength(1)
  })

  it('内联 onReady 不会导致反复 mount / destroy', () => {
    let readyCount = 0
    const { Provider } = createReactDevtools({ storagePrefix: 'react-onready', enabled: true })

    function Host() {
      const [count, setCount] = useState(0)
      return (
        <div>
          <button type="button" id="rerender" onClick={() => setCount((value) => value + 1)}>
            {count}
          </button>
          <Provider
            onReady={() => {
              readyCount += 1
            }}
          >
            {null}
          </Provider>
        </div>
      )
    }

    render(<Host />)
    const firstHost = hosts()[0]
    expect(readyCount).toBe(1)

    act(() => {
      ;(container?.querySelector('#rerender') as HTMLButtonElement).click()
    })
    act(() => {
      ;(container?.querySelector('#rerender') as HTMLButtonElement).click()
    })
    expect(readyCount).toBe(1)
    expect(hosts()).toHaveLength(1)
    expect(hosts()[0]).toBe(firstHost)
  })

  it('autoMount=false 时手动 mount，卸载仍会清理', () => {
    const { devtools, Provider } = createReactDevtools({ storagePrefix: 'react-manual', enabled: true })
    render(
      <Provider autoMount={false}>
        <span>ok</span>
      </Provider>
    )
    expect(hosts()).toHaveLength(0)
    act(() => devtools.mount())
    expect(hosts()).toHaveLength(1)
    act(() => root?.unmount())
    expect(hosts()).toHaveLength(0)
    root = null
  })

  it('两个 Provider 的配置互不串值', () => {
    const a = createReactDevtools({
      storagePrefix: 'react-a',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'a' }]
    })
    const b = createReactDevtools({
      storagePrefix: 'react-b',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'b' }]
    })

    function Probe() {
      const { values } = useDevtools()
      return <span>{String(values.gateway)}</span>
    }

    render(
      <div>
        <a.Provider>
          <Probe />
        </a.Provider>
        <b.Provider>
          <Probe />
        </b.Provider>
      </div>
    )
    expect(container?.textContent).toBe('ab')
    act(() => a.devtools.setValue('gateway', 'changed-a'))
    expect(container?.textContent).toBe('changed-ab')
    expect(b.devtools.getValue('gateway')).toBe('b')
  })

  it('<RinovaDevtools> 内联 onReady 只触发一次', () => {
    let readyCount = 0
    function Host() {
      const [count, setCount] = useState(0)
      return (
        <div>
          <button type="button" id="tick" onClick={() => setCount((value) => value + 1)}>
            {count}
          </button>
          <RinovaDevtools
            storagePrefix="react-rinova-edge"
            enabled
            onReady={() => {
              readyCount += 1
            }}
          >
            {null}
          </RinovaDevtools>
        </div>
      )
    }
    render(<Host />)
    expect(readyCount).toBe(1)
    act(() => {
      ;(container?.querySelector('#tick') as HTMLButtonElement).click()
    })
    expect(readyCount).toBe(1)
    expect(hosts()).toHaveLength(1)
  })

  it('Provider 卸载后再调用 setValue 不抛错', () => {
    const { devtools, Provider } = createReactDevtools({
      storagePrefix: 'react-after-unmount',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'x' }]
    })
    render(<Provider>{null}</Provider>)
    act(() => root?.unmount())
    root = null
    expect(() => devtools.setValue('gateway', 'y')).not.toThrow()
    expect(devtools.getValue('gateway')).toBe('y')
  })

  it('SSR 渲染不挂载 DOM，useDevtools 读到默认值', () => {
    const { Provider } = createReactDevtools({
      appName: 'SSR',
      storagePrefix: 'react-ssr',
      config: [{ key: 'gateway', type: 'text', label: 'G', defaultValue: 'server' }]
    })
    function Probe() {
      const { values } = useDevtools()
      return <span>{String(values.gateway)}</span>
    }
    const html = renderToString(
      <Provider>
        <Probe />
      </Provider>
    )
    expect(html).toContain('server')
    expect(document.body.querySelectorAll('rinova-devtools')).toHaveLength(0)
  })
})
