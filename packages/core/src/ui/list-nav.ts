/** 面板内简单列表的 roving tabindex 与方向键导航辅助。 */

const modified = (event: KeyboardEvent) => event.ctrlKey || event.metaKey || event.altKey

const activeElementOf = (root: HTMLElement) => (root.getRootNode() as Document | ShadowRoot).activeElement

function reveal(row: HTMLElement) {
  // scrollIntoView 的即时 nearest 模式满足「同帧、无平滑动画」；jsdom 中该 API 可能不存在。
  row.scrollIntoView?.({ block: 'nearest' })
}

export interface SimpleListNavOptions {
  /** 列表滚动容器，也是 keydown / focusin 的委托边界 */
  container: HTMLElement
  /** 行选择器；行必须带 data-list-key。默认 `[data-list-key]` */
  itemSelector?: string
  /** 键盘移动焦点行后回调（程序性 focusKey 不触发） */
  onFocus?: (key: string, row: HTMLElement) => void
  /** 行上 Enter / Space 的行为；未提供时行 Enter 不产生额外操作 */
  onActivate?: (key: string, row: HTMLElement, event: KeyboardEvent) => void
  /** PageUp / PageDown 一页的行数；默认可视高度 ÷ 首行高度估算 */
  pageStep?: () => number
}

export interface SimpleListNav {
  /** 当前 roving 逻辑行 key */
  currentKey(): string | undefined
  /** 当前 DOM 顺序的全部行 key */
  keys(): string[]
  /** 重绘列表：重绘前焦点在列表内时，重绘后按 key 还原到同一行（失效则相邻行） */
  paint(write: () => void): void
  /** 数据或 DOM 顺序变化后重新同步 roving tabindex */
  sync(): void
  /**
   * 程序化聚焦某一行；`null` 聚焦当前行（无当前行则第一行）。
   * 返回是否找到并聚焦了行。不触发 onFocus。
   */
  focusKey(key: string | null): boolean
  dispose(): void
}

/**
 * 简单 div 列表的键盘导航。行本身 roving tabindex 只占一个 Tab 停靠点；
 * 行内按钮仍在自然 Tab 顺序中，方向键只在焦点正好位于行上时接管。
 */
export function createListNav(options: SimpleListNavOptions): SimpleListNav {
  const selector = options.itemSelector ?? '[data-list-key]'
  let current: string | undefined
  let currentIndex = -1
  // 未真正进入过列表时，roving 停靠点始终跟第一行；只有焦点进入 / 键盘移动 / 程序聚焦后才按 key 记忆
  let adopted = false
  let disposed = false

  const rows = () => [...options.container.querySelectorAll<HTMLElement>(selector)]
    .filter((row) => row.dataset.listKey !== undefined)
  const keyOf = (row: HTMLElement) => row.dataset.listKey ?? ''

  function applyRoving() {
    for (const row of rows()) row.tabIndex = keyOf(row) === current ? 0 : -1
  }

  function sync() {
    const items = rows()
    if (!items.length) {
      current = undefined
      currentIndex = -1
      adopted = false
      return
    }
    let index = adopted && current !== undefined ? items.findIndex((row) => keyOf(row) === current) : -1
    if (index < 0) {
      // 未进入列表时停第一行；行被删除或过滤掉时，同一序号位置是原下一行，越界退到末行（原上一行）
      index = adopted && currentIndex >= 0 ? Math.min(currentIndex, items.length - 1) : 0
      current = keyOf(items[index])
    }
    currentIndex = index
    applyRoving()
  }

  function focusRow(row: HTMLElement) {
    current = keyOf(row)
    currentIndex = rows().indexOf(row)
    adopted = true
    applyRoving()
    row.focus({ preventScroll: true })
    reveal(row)
  }

  function focusIndex(index: number, notify: boolean) {
    const items = rows()
    const row = items[index]
    if (!row) return false
    focusRow(row)
    if (notify) options.onFocus?.(keyOf(row), row)
    return true
  }

  function pageStep() {
    if (options.pageStep) return Math.max(1, Math.floor(options.pageStep()))
    const first = rows()[0]
    const rowHeight = first ? first.getBoundingClientRect().height || first.offsetHeight || 32 : 32
    const viewport = options.container.clientHeight || rowHeight
    return Math.max(1, Math.floor(viewport / Math.max(1, rowHeight)))
  }

  const onKeydown = (event: KeyboardEvent) => {
    if (disposed || event.isComposing || modified(event)) return
    const target = event.target instanceof Element ? event.target : null
    const row = target?.closest<HTMLElement>(selector)
    // 行内控件保留自己的按键与自然 Tab 行为，不接管方向键导航
    if (!row || row !== target || !options.container.contains(row)) return
    const items = rows()
    const index = items.indexOf(row)
    if (index < 0) return
    let next: number | undefined
    if (event.key === 'ArrowDown') next = Math.min(items.length - 1, index + 1)
    else if (event.key === 'ArrowUp') next = Math.max(0, index - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else if (event.key === 'PageDown') next = Math.min(items.length - 1, index + pageStep())
    else if (event.key === 'PageUp') next = Math.max(0, index - pageStep())
    if (next !== undefined) {
      event.preventDefault()
      event.stopPropagation()
      if (next !== index) focusIndex(next, true)
      return
    }
    if ((event.key === 'Enter' || event.key === ' ') && options.onActivate) {
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) options.onActivate(keyOf(row), row, event)
    }
  }

  const onFocusIn = (event: FocusEvent) => {
    const target = event.target instanceof Element ? event.target : null
    const row = target?.closest<HTMLElement>(selector)
    if (!row || !options.container.contains(row)) return
    const key = keyOf(row)
    if (key === current) return
    current = key
    currentIndex = rows().indexOf(row)
    adopted = true
    applyRoving()
  }

  options.container.addEventListener('keydown', onKeydown)
  options.container.addEventListener('focusin', onFocusIn)

  return {
    currentKey: () => current,
    keys: () => rows().map(keyOf),
    sync,
    paint(write) {
      const active = activeElementOf(options.container)
      const hadFocus = active instanceof HTMLElement && options.container.contains(active)
      write()
      sync()
      if (!hadFocus) return
      const target = rows().find((row) => keyOf(row) === current) ?? rows()[0]
      // 只恢复「焦点仍在列表里」的场景；焦点在搜索框或列表外时刷新绝不抢焦点
      target?.focus({ preventScroll: true })
    },
    focusKey(key) {
      sync()
      const items = rows()
      const target = key === null
        ? items.find((row) => keyOf(row) === current) ?? items[0]
        : items.find((row) => keyOf(row) === key)
      if (!target) return false
      focusRow(target)
      return true
    },
    dispose() {
      disposed = true
      options.container.removeEventListener('keydown', onKeydown)
      options.container.removeEventListener('focusin', onFocusIn)
    }
  }
}
