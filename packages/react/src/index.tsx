import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode
} from 'react'
import {
  createDevtools,
  type ConfigChangePayload,
  type ConfigValue,
  type DevtoolsInstance,
  type DevtoolsOptions,
  type ValueMap
} from '@rinova/devtools'

export interface ReactDevtoolsOptions extends DevtoolsOptions {
  /** Provider / 组件挂载时自动 mount，默认 true */
  autoMount?: boolean
}

export interface UseDevtoolsReturn {
  devtools: DevtoolsInstance
  /** 配置值快照；任意键变更后整体替换 */
  values: ValueMap
  isOpen: boolean
  /** 当前语言（里程碑 4 需求 4） */
  locale: string
  open(pluginId?: string): void
  close(): void
  toggle(): void
  getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T): T
  setValue(key: string, value: ConfigValue): void
  setLocale(code: string): void
  t(key: string, params?: Parameters<DevtoolsInstance['t']>[1]): string
}

const DevtoolsContext = createContext<DevtoolsInstance | null>(null)

export interface ProviderProps {
  autoMount?: boolean
  children?: ReactNode
  /** 实例挂载完成（effect 执行后） */
  onReady?: (devtools: DevtoolsInstance) => void
}

function subscribeValues(devtools: DevtoolsInstance, onChange: () => void, ref: { current: ValueMap }): () => void {
  return devtools.on<ConfigChangePayload>('config:change', (payload) => {
    ref.current = { ...payload.values }
    onChange()
  })
}

/** 从 Context 读取实例，并用 useSyncExternalStore 订阅配置与开关状态 */
export function useDevtools(): UseDevtoolsReturn {
  const devtools = useContext(DevtoolsContext)
  if (!devtools) {
    throw new Error('[rinova-devtools] 未找到实例：请用 createReactDevtools().Provider 或 <RinovaDevtools> 包裹组件')
  }

  const valuesRef = useRef<ValueMap>({ ...devtools.getValues() })
  const openRef = useRef(devtools.isOpen())
  const localeRef = useRef(devtools.getLocale())
  const subscribeLocaleStore = useCallback(
    (onChange: () => void) =>
      devtools.on<{ locale: string }>('ui:locale', (payload) => {
        localeRef.current = payload.locale
        onChange()
      }),
    [devtools]
  )

  const subscribeValuesStore = useCallback(
    (onChange: () => void) => subscribeValues(devtools, onChange, valuesRef),
    [devtools]
  )
  const subscribeOpenStore = useCallback(
    (onChange: () => void) => {
      const offs = [
        devtools.on('open', () => {
          openRef.current = true
          onChange()
        }),
        devtools.on('close', () => {
          openRef.current = false
          onChange()
        })
      ]
      return () => offs.forEach((off) => off())
    },
    [devtools]
  )

  const values = useSyncExternalStore(subscribeValuesStore, () => valuesRef.current, () => valuesRef.current)
  const isOpen = useSyncExternalStore(subscribeOpenStore, () => openRef.current, () => openRef.current)
  const locale = useSyncExternalStore(subscribeLocaleStore, () => localeRef.current, () => localeRef.current)

  return useMemo(
    () => ({
      devtools,
      values,
      isOpen,
      locale,
      open: (pluginId?: string) => devtools.open(pluginId),
      close: () => devtools.close(),
      toggle: () => devtools.toggle(),
      getValue<T extends ConfigValue = ConfigValue>(key: string, fallback?: T): T {
        return devtools.getValue(key, fallback)
      },
      setValue(key: string, value: ConfigValue): void {
        devtools.setValue(key, value)
      },
      setLocale(code: string): void {
        devtools.setLocale(code)
      },
      t(key: string, params?: Parameters<DevtoolsInstance['t']>[1]): string {
        return devtools.t(key, params)
      }
    }),
    [devtools, values, isOpen, locale]
  )
}

export interface ReactDevtools {
  devtools: DevtoolsInstance
  Provider: (props: ProviderProps) => ReactNode
}

/**
 * 创建实例并返回 Provider，与 Vue 版 API 对齐：
 *
 * ```tsx
 * const { devtools, Provider } = createReactDevtools({ appName: 'My App' })
 * <Provider><App /></Provider>
 * useDevtools() // 子组件内读取 values / isOpen
 * ```
 */
export function createReactDevtools(options: ReactDevtoolsOptions = {}): ReactDevtools {
  const { autoMount = true, ...coreOptions } = options
  const devtools = createDevtools(coreOptions)

  function Provider({ autoMount: auto = autoMount, children, onReady }: ProviderProps): ReactNode {
    // 用 ref 取最新的 onReady：内联回调每次渲染都是新引用，不能作为 effect 依赖，
    // 否则父组件每次重渲染都会 destroy + mount 一次。
    const readyRef = useRef(onReady)
    readyRef.current = onReady
    useEffect(() => {
      if (auto) devtools.mount()
      readyRef.current?.(devtools)
      return () => devtools.destroy()
    }, [auto, devtools])
    return createElement(DevtoolsContext.Provider, { value: devtools }, children)
  }
  Provider.displayName = 'RinovaDevtoolsProvider'

  return { devtools, Provider }
}

export interface RinovaDevtoolsProps extends ReactDevtoolsOptions {
  children?: ReactNode
  onReady?: (devtools: DevtoolsInstance) => void
}

/**
 * 即插即用组件：挂载时创建实例，卸载时销毁。
 * options 只在首次渲染时读取；需要动态改配置请用 devtools API。
 */
export function RinovaDevtools({ children, onReady, autoMount = true, ...options }: RinovaDevtoolsProps): ReactNode {
  const instanceRef = useRef<DevtoolsInstance | null>(null)
  if (!instanceRef.current) instanceRef.current = createDevtools(options)
  const devtools = instanceRef.current
  const readyRef = useRef(onReady)
  readyRef.current = onReady

  useEffect(() => {
    if (autoMount) devtools.mount()
    readyRef.current?.(devtools)
    return () => devtools.destroy()
  }, [devtools, autoMount])

  return createElement(DevtoolsContext.Provider, { value: devtools }, children)
}

export type { ConfigChangePayload, ConfigValue, DevtoolsInstance, DevtoolsOptions, ValueMap }
export { RdtButton, RdtInput, RdtTextarea, RdtTag, RdtSegmented, RdtSwitch, RdtToggle, RdtCheckbox, RdtRadio, RdtSelect, RdtMultiSelect } from './form-controls'
export { RdtCheckboxGroup, RdtRadioGroup } from './form-controls'
export { RdtTooltip, RdtPopover, RdtContextMenu } from './form-controls'
export { RdtTable, RdtJsonView, RdtKeyValue, RdtTabs, RdtSegmentedTabs } from './form-controls'
export { RdtToolbar, RdtSection, RdtField, RdtScrollArea, RdtSplitter, RdtStatusBar, RdtEmpty, RdtGrid, RdtGridItem } from './form-controls'
export { RdtDialog, RdtDatePicker, RdtCodeEditor } from './form-controls'
export { RdtTitleBar, RdtWindowControls, RdtSideNav, RdtMascot } from './form-controls'
