import { act, createContext, useContext, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createReactDevtools, RdtField, RdtInput, RdtSplitter, RdtStatusBar, RdtSwitch, RdtTable, RdtTabs, RdtToolbar, RinovaDevtools, useDevtools } from '../src/index'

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

function host(): Element | null {
  return document.body.querySelector('rinova-devtools')
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
})

it('React tab panels retain context and component state when switched', () => {
  const Name = createContext('fallback')
  function Counter() {
    const name = useContext(Name)
    const [count, setCount] = useState(0)
    return <button onClick={() => setCount(count + 1)}>{name}: {count}</button>
  }
  render(<Name.Provider value="context">
    <RdtTabs items={[{ key: 'counter', label: 'Counter' }, { key: 'other', label: 'Other' }]}
      panels={{ counter: <Counter />, other: 'Other panel' }} />
  </Name.Provider>)
  const button = container!.querySelector<HTMLButtonElement>('[role="tabpanel"] button')!
  act(() => button.click())
  const tabs = container!.querySelectorAll<HTMLButtonElement>('[role="tab"]')
  act(() => tabs[1].click())
  expect(button.closest<HTMLElement>('[role="tabpanel"]')?.hidden).toBe(true)
  act(() => tabs[0].click())
  expect(button.textContent).toBe('context: 1')
  expect(button.closest<HTMLElement>('[role="tabpanel"]')?.hidden).toBe(false)
})

it('React control updates the same button when its parent accepts the change', () => {
  function Probe() {
    const [value, setValue] = useState(false)
    return <RdtSwitch ariaLabel="Record" value={value} onChange={setValue} />
  }
  render(<Probe />)
  const toggle = container!.querySelector('button')!
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  act(() => toggle.click())
  expect(container!.querySelector('button')).toBe(toggle)
  expect(toggle.getAttribute('aria-checked')).toBe('true')
})

describe('React Provider', () => {
  it('挂载后创建宿主，useDevtools 读取并响应配置变化', () => {
    const { devtools, Provider } = createReactDevtools({
      appName: 'React Test',
      storagePrefix: 'react-ctx',
      config: [{ key: 'token', type: 'text', label: 'TOKEN', defaultValue: 'a', persist: false }]
    })

    function Probe() {
      const { values, isOpen, setValue } = useDevtools()
      return (
        <div>
          <span data-testid="value">{String(values.token)}</span>
          <span data-testid="open">{String(isOpen)}</span>
          <button type="button" id="set" onClick={() => setValue('token', 'b')}>
            set
          </button>
        </div>
      )
    }

    render(
      <Provider>
        <Probe />
      </Provider>
    )

    expect(host()).toBeTruthy()
    expect(container?.querySelector('[data-testid="value"]')?.textContent).toBe('a')
    expect(container?.querySelector('[data-testid="open"]')?.textContent).toBe('false')

    act(() => {
      ;(container?.querySelector('#set') as HTMLButtonElement).click()
    })
    expect(container?.querySelector('[data-testid="value"]')?.textContent).toBe('b')
    expect(devtools.getValue('token')).toBe('b')

    act(() => devtools.open())
    expect(container?.querySelector('[data-testid="open"]')?.textContent).toBe('true')
    act(() => devtools.close())
    expect(container?.querySelector('[data-testid="open"]')?.textContent).toBe('false')
  })

  it('卸载 Provider 时销毁实例', () => {
    const { Provider } = createReactDevtools({ storagePrefix: 'react-unmount', enabled: true })
    render(<Provider>{null}</Provider>)
    expect(host()).toBeTruthy()
    act(() => root?.unmount())
    expect(host()).toBeNull()
    root = null
  })

  it('Provider 外部调用 useDevtools 抛错', () => {
    function Bad() {
      useDevtools()
      return null
    }
    expect(() => render(<Bad />)).toThrow(/未找到实例/)
  })
})

describe('<RinovaDevtools> 组件', () => {
  it('包裹子组件时提供服务，卸载后清理宿主', () => {
    function Probe() {
      const { values } = useDevtools()
      return <span data-testid="gateway">{String(values.gateway)}</span>
    }

    render(
      <RinovaDevtools
        appName="Component Test"
        storagePrefix="react-component"
        config={[{ key: 'gateway', type: 'text', label: '网关', defaultValue: 'local' }]}
      >
        <Probe />
      </RinovaDevtools>
    )

    expect(host()).toBeTruthy()
    expect(container?.querySelector('[data-testid="gateway"]')?.textContent).toBe('local')
    act(() => root?.unmount())
    expect(document.body.querySelector('rinova-devtools')).toBeNull()
    root = null
  })
})

it('passes className through to the real root and accepts ReactNode toolbar actions', () => {
  render(
    <RdtToolbar className="host-bar" actions={<button type="button">Action</button>}>
      <span>Main</span>
    </RdtToolbar>
  )
  const bar = container!.querySelector('.rdt-layout-bar')!
  expect(bar.classList.contains('host-bar')).toBe(true)
  expect(bar.textContent).toContain('Main')
  expect(bar.textContent).toContain('Action')
})

it('renders a StatusBar detail slot as a React node', () => {
  render(<RdtStatusBar detail={<em>meta</em>}>Ready</RdtStatusBar>)
  expect(container!.querySelector('.rdt-layout-bar--status')?.textContent).toContain('Ready')
  expect(container!.querySelector('em')?.textContent).toBe('meta')
})

it('renders table cells from React nodes and applies object style to the real root', () => {
  function Probe() {
    const [style, setStyle] = useState({ width: '180px' })
    return (
      <>
        <RdtInput ariaLabel="Name" style={style} />
        <button type="button" id="widen" onClick={() => setStyle({ width: '240px' })}>widen</button>
        <RdtTable
          ariaLabel="表格"
          columns={[{ key: 'id', title: 'ID', render: (value) => <em>{String(value)}</em> }]}
          rows={[{ id: 'row-1' }]}
        />
      </>
    )
  }
  render(<Probe />)
  act(() => { root!.render(<Probe />) })
  const wrap = container!.querySelector('.rdt-input-wrap') as HTMLElement
  expect(wrap.style.width).toBe('180px')
  act(() => { (container!.querySelector('#widen') as HTMLButtonElement).click() })
  expect(wrap.style.width).toBe('240px')
  expect(wrap.getAttribute('style') ?? '').not.toMatch(/180px/)
  expect(container!.querySelector('td em')?.textContent).toBe('row-1')
})

it('accepts both second and secondPane on a React splitter', () => {
  render(
    <RdtSplitter secondPane={<span id="legacy">Legacy</span>}>
      <span id="first">First</span>
    </RdtSplitter>
  )
  expect(container!.querySelector('#first')?.textContent).toBe('First')
  expect(container!.querySelector('#legacy')?.textContent).toBe('Legacy')
  act(() => root?.unmount())
  root = createRoot(container!)
  act(() => {
    root!.render(
      <RdtSplitter second={<span id="named">Named</span>} secondPane={<span id="legacy">Legacy</span>}>
        <span id="first">First</span>
      </RdtSplitter>
    )
  })
  expect(container!.querySelector('#named')?.textContent).toBe('Named')
  expect(container!.querySelector('#legacy')).toBeNull()
})

it('clicks a Field label to toggle the wrapped Switch without duplicating its id', () => {
  function Probe() {
    const [value, setValue] = useState(false)
    return (
      <RdtField label="采集开关">
        <RdtSwitch value={value} onChange={setValue} />
      </RdtField>
    )
  }
  render(<Probe />)
  const label = container!.querySelector<HTMLLabelElement>('.rdt-field__label')!
  const toggle = container!.querySelector<HTMLButtonElement>('button[role="switch"]')!
  expect(toggle.id).toBeTruthy()
  expect(label.htmlFor).toBe(toggle.id)
  expect(container!.querySelectorAll(`#${CSS.escape(toggle.id)}`)).toHaveLength(1)
  expect(toggle.closest('span')?.id).toBeFalsy()
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  act(() => label.click())
  expect(toggle.getAttribute('aria-checked')).toBe('true')
})


it('React useDevtools 暴露当前语言、切换与翻译（里程碑 4 需求 4）', () => {
  let api: ReturnType<typeof useDevtools> | null = null
  function Probe() {
    api = useDevtools()
    return <span id="loc">{api.locale}</span>
  }
  render(<RinovaDevtools><Probe /></RinovaDevtools>)
  expect(document.getElementById('loc')?.textContent).toBe('zh-CN')
  act(() => api!.setLocale('en-US'))
  expect(document.getElementById('loc')?.textContent).toBe('en-US')
  expect(api!.t('common.cancel')).toBe('Cancel')
})
