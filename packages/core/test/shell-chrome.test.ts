import { expect, it, vi } from 'vitest'
import { Dialog, TitleBar, mount } from '../src/index'
import { click, mountDevtools, q, qa, shadow } from './helpers'

function cssVar(name: string): string {
  return q('.rdt-root').style.getPropertyValue(name)
}

function stored(prefix: string): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(`${prefix}:ui`) ?? '{}')
}

function dragHeader(fromX: number, fromY: number, toX: number, toY: number): void {
  const header = q('.rdt-panel__header')
  header.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: fromX, clientY: fromY, pointerId: 1 }))
  header.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: toX, clientY: toY, pointerId: 1 }))
  header.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: toX, clientY: toY, pointerId: 1 }))
}

function windowButton(label: string): HTMLButtonElement {
  return q<HTMLButtonElement>(`button[aria-label="${label}"]`)
}

it('WindowControls 只有放大 / 还原与关闭两枚，没有缩小 / 展开，主题不在窗口按钮组里', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-controls' })
  devtools.open()
  const controls = q('.rdt-window-controls')
  expect(controls.querySelectorAll('button')).toHaveLength(2)
  expect(controls.querySelector('[aria-label="放大"]')).not.toBeNull()
  expect(controls.querySelector('[aria-label="关闭"]')).not.toBeNull()
  expect(controls.querySelector('[aria-label="缩小"], [aria-label="展开"]')).toBeNull()
  expect(q('.rdt-panel').hasAttribute('data-collapsed')).toBe(false)
  expect(shadow().querySelector('.rdt-window-controls .rdt-rail__theme, .rdt-window-controls .rdt-header__theme-btn')).toBeNull()
  expect(q('.rdt-rail__theme')).not.toBeNull()
  expect(q('.rdt-rail__theme').getAttribute('title')).toBeNull()
  expect(q('.rdt-rail__theme').getAttribute('aria-label')).toMatch(/^主题：/)
})

it('主题按钮的无障碍名称与 Tooltip 写当前「主题 · 模式」，不写切换目标（里程碑 3 交互设计 §3）', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-theme-label', theme: 'dark' })
  devtools.open()
  expect(q('.rdt-rail__theme').getAttribute('aria-label')).toBe('主题：默认 · 深色')
  click(q('.rdt-rail__theme'))
  expect(q('.rdt-rail__theme').getAttribute('aria-label')).toBe('主题：默认 · 浅色')
})

it('侧栏插件图标与主题按钮的 Tooltip 指针离开即收起（dismiss: immediate）', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-rail-dismiss', size: 'md' })
  devtools.open()
  vi.useFakeTimers()
  try {
    for (const trigger of [q('.rdt-rail__item'), q('.rdt-rail__theme')]) {
      const rect = new DOMRect(20, 100, 32, 32)
      vi.spyOn(trigger, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(rect)
      trigger.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
      expect(shadow().querySelector('[role="tooltip"]')).not.toBeNull()
      trigger.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
      expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
    }
  } finally {
    vi.useRealTimers()
  }
})

it('跟随系统时主题名称写出主题与跟随系统模式', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-theme-auto', theme: 'auto' })
  devtools.open()
  expect(q('.rdt-rail__theme').getAttribute('aria-label')).toBe('主题：默认 · 跟随系统')
})

it('双击标题栏只切换放大 / 还原，原位放大：左下角不动，向上、向右长到安全边距', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-maximize' })
  devtools.open()
  const header = q('.rdt-panel__header')
  header.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  expect(q('.rdt-panel').dataset.maximized).toBe('true')
  expect(q('.rdt-panel').dataset.positioned).toBe('true')
  // 出厂左下停靠：左 12px、下 56px（给悬浮球留空），放大后这个角点不动
  expect(cssVar('--rdt-x')).toBe('12px')
  expect(cssVar('--rdt-y')).toBe('8px')
  expect(cssVar('--rdt-w')).toBe(`${window.innerWidth - 12 - 8}px`)
  expect(cssVar('--rdt-h')).toBe(`${window.innerHeight - 56 - 8}px`)
  expect(windowButton('还原')).toBeTruthy()

  click(windowButton('还原'))
  expect(q('.rdt-panel').dataset.maximized).not.toBe('true')
  expect(windowButton('放大')).toBeTruthy()
})

it('关闭面板后面板收起，悬浮球仍在', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-close' })
  devtools.open()
  expect(devtools.isOpen()).toBe(true)
  click(windowButton('关闭'))
  expect(devtools.isOpen()).toBe(false)
  expect(q('.rdt-panel').classList.contains('is-open')).toBe(false)
  expect(q('.rdt-launcher').style.display).not.toBe('none')
})

it('默认角为左下；旧本地记忆 collapsed / collapsedPos 加载后为展开态、位置不变，下次写入时丢弃', () => {
  localStorage.setItem('chrome-corner:ui', JSON.stringify({ size: 'md', collapsed: true, collapsedPos: { x: 300, y: 300 } }))
  const devtools = mountDevtools({ storagePrefix: 'chrome-corner' })
  devtools.open()
  const panel = q('.rdt-panel')
  expect(panel.dataset.corner).toBe('bottom-left')
  expect(q('.rdt-launcher').dataset.edge).toBe('left')
  expect(panel.dataset.positioned).toBeFalsy()
  expect(panel.hasAttribute('data-collapsed')).toBe(false)
  expect(cssVar('--rdt-collapsed-x')).toBe('')

  dragHeader(20, 20, 200, 120)
  const saved = stored('chrome-corner')
  expect(saved.panelPos).toBeTruthy()
  expect('collapsed' in saved).toBe(false)
  expect('collapsedPos' in saved).toBe(false)
})

it('接入方可改 defaultCorner，复位也回到该角', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-top-right', defaultCorner: 'top-right', size: 'md' })
  devtools.open()
  const panel = q('.rdt-panel')
  expect(panel.dataset.corner).toBe('top-right')
  expect(q('.rdt-root').dataset.corner).toBe('top-right')
  expect(q('.rdt-launcher').dataset.edge).toBe('right')
  expect(panel.dataset.positioned).toBeFalsy()

  click(windowButton('放大'))
  expect(panel.dataset.anchor).toBe('top-right')
  expect(panel.dataset.maximized).toBe('true')
  devtools.open('settings')
  const resetBtn = qa<HTMLButtonElement>('.rdt-btn').find((button) => button.textContent?.trim() === '复位位置')!
  click(resetBtn)
  expect(panel.dataset.maximized).not.toBe('true')
  expect(panel.dataset.corner).toBe('top-right')
  expect(panel.dataset.positioned).toBeFalsy()
  expect(stored('chrome-top-right').panelPos ?? null).toBeNull()
})

it('侧栏只有图标：没有展开按钮与名称标签，用 aria-label 而不是原生 title；旧记忆 railExpanded 被忽略', () => {
  localStorage.setItem('chrome-rail:ui', JSON.stringify({ railExpanded: true }))
  const devtools = mountDevtools({ storagePrefix: 'chrome-rail' })
  devtools.open()
  const rail = q('.rdt-rail')
  expect(rail.classList.contains('is-expanded')).toBe(false)
  expect(rail.hasAttribute('data-expanded')).toBe(false)
  expect(shadow().querySelector('.rdt-rail__toggle, button[aria-label="展开导航"], button[aria-label="收起导航"]')).toBeNull()
  expect(shadow().querySelector('.rdt-rail__label, .rdt-rail__theme-label')).toBeNull()
  for (const item of qa('.rdt-rail__item')) {
    expect(item.getAttribute('aria-label')).toBeTruthy()
    expect(item.getAttribute('title')).toBeFalsy()
  }
})

it('设置里「悬浮球贴边隐匿」与「复位位置」分开，复位会清掉放大态', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-settings' })
  devtools.open('settings')
  const body = q('.rdt-plugin-view[data-plugin="settings"], .rdt-plugin-view.is-active')
  const text = body.textContent ?? ''
  expect(text).toContain('悬浮球贴边隐匿')
  expect(text).toContain('复位位置')
  expect(text).not.toContain('复位到右下角')
  const hideSwitch = qa<HTMLElement>('[role="switch"]').find((el) =>
    (el.getAttribute('aria-label') ?? '') === '悬浮球贴边隐匿'
    || (el.closest('.rdt-field')?.textContent ?? '').includes('悬浮球贴边隐匿')
  )
  expect(hideSwitch).toBeTruthy()
  const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) => button.textContent?.trim() === '复位位置')
  expect(reset).toBeTruthy()

  click(windowButton('放大'))
  expect(q('.rdt-panel').dataset.maximized).toBe('true')
  click(reset!)
  expect(q('.rdt-panel').dataset.maximized).not.toBe('true')
})

it('Dialog 可用标题栏拖动，mask 为 false 时不能点遮罩关闭', () => {
  const closed = vi.fn()
  const host = document.createElement('div')
  document.body.append(host)
  const component = mount(Dialog, {
    label: '打开',
    title: '可拖动',
    mask: false,
    modal: 'page',
    content: '正文',
    onClose: closed
  }, host)
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    show: { value: () => { dialog.open = true } },
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  trigger.click()
  expect(dialog.open).toBe(true)
  expect(dialog.classList.contains('is-unmasked')).toBe(true)
  dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(dialog.open).toBe(true)
  expect(closed).not.toHaveBeenCalled()

  const titlebar = dialog.querySelector('.rdt-dialog__titlebar') as HTMLElement
  expect(titlebar).not.toBeNull()
  vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 80, 280, 160))
  Object.defineProperty(dialog, 'offsetWidth', { configurable: true, value: 280 })
  Object.defineProperty(dialog, 'offsetHeight', { configurable: true, value: 160 })
  const opts = { bubbles: true, button: 0, pointerId: 2 }
  titlebar.dispatchEvent(new PointerEvent('pointerdown', { ...opts, clientX: 120, clientY: 90 }))
  titlebar.dispatchEvent(new PointerEvent('pointermove', { ...opts, clientX: 200, clientY: 150 }))
  titlebar.dispatchEvent(new PointerEvent('pointerup', { ...opts, clientX: 200, clientY: 150 }))
  expect(dialog.style.left).toBe('180px')
  expect(dialog.style.top).toBe('140px')
  component.dispose()
  host.remove()
})

it('面板级遮罩从顶栏下方开始，不盖住标题栏', async () => {
  const { promises: fs } = await import('node:fs')
  const path = await import('node:path')
  const cssRaw = await fs.readFile(path.join(__dirname, '../src/styles/advanced-controls.less'), 'utf8')
  expect(cssRaw).toContain(".rdt-panel:has(.rdt-panel__header) > .rdt-dialog-backdrop")
  expect(cssRaw).toContain("top: var(--rdt-header-h)")
})

it('四个对角都有缩放手柄，未定位的左下角停靠会藏起贴边的左边、底边和左下角手柄', async () => {
  const { promises: fs } = await import('node:fs')
  const path = await import('node:path')
  const cssRaw = await fs.readFile(path.join(__dirname, '../src/styles/panel.less'), 'utf8')
  expect(cssRaw).toContain("[data-corner='bottom-left'] .rdt-panel__resize[data-edge='left']")
  expect(cssRaw).toContain("[data-corner='bottom-left'] .rdt-panel__resize[data-edge='bottom']")
  expect(cssRaw).toContain("[data-corner='bottom-left'] .rdt-panel__resize[data-edge='bottom-left']")
  const devtools = mountDevtools({ storagePrefix: 'chrome-resize-handles' })
  devtools.open()
  expect(qa('.rdt-panel__resize').map((el) => el.getAttribute('data-edge'))).toEqual([
    'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'
  ])
})

function stubDialog(dialog: HTMLDialogElement): void {
  Object.defineProperties(dialog, {
    show: { configurable: true, value: () => { dialog.open = true } },
    showModal: { configurable: true, value: () => { dialog.open = true } },
    close: { configurable: true, value: () => { dialog.open = false } }
  })
}

it('打开面板级对话框后放大 / 还原，对话框保持打开', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-panel-dialog-min' })
  devtools.open()
  const panel = q('.rdt-panel')
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '面板级',
    modal: 'panel',
    onClose: closed
  }, panel)
  const dialog = component.el.querySelector('dialog')!
  stubDialog(dialog)
  const trigger = component.el.querySelector('button')!
  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    const backdrop = q('.rdt-dialog-backdrop')
    expect(backdrop).not.toBeNull()
    expect(backdrop.classList.contains('is-page')).toBe(false)
    click(windowButton('放大'))
    expect(panel.dataset.maximized).toBe('true')
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    click(windowButton('还原'))
    expect(panel.dataset.maximized).toBe('false')
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
  } finally {
    component.dispose()
  }
})

it('页面级对话框不用 showModal，打开时仍可放大 / 还原面板且不关闭对话框', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-page-dialog-min' })
  devtools.open()
  const panel = q('.rdt-panel')
  const closed = vi.fn()
  const component = mount(Dialog, {
    label: '打开',
    title: '页面级',
    modal: 'page',
    onClose: closed
  }, panel)
  const dialog = component.el.querySelector('dialog')!
  const show = vi.fn(() => { dialog.open = true })
  const showModal = vi.fn(() => { dialog.open = true })
  Object.defineProperties(dialog, {
    show: { configurable: true, value: show },
    showModal: { configurable: true, value: showModal },
    close: { configurable: true, value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  try {
    trigger.click()
    expect(show).toHaveBeenCalled()
    expect(showModal).not.toHaveBeenCalled()
    expect(dialog.open).toBe(true)
    expect(dialog.classList.contains('is-page')).toBe(true)
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    click(windowButton('放大'))
    expect(panel.dataset.maximized).toBe('true')
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    click(windowButton('还原'))
    expect(dialog.open).toBe(true)
    expect(closed).not.toHaveBeenCalled()
  } finally {
    component.dispose()
  }
})

it('面板级对话框拖拽改为绝对定位，夹在面板内并随面板走', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-panel-dialog-drag' })
  devtools.open()
  const panel = q('.rdt-panel')
  const component = mount(Dialog, { label: '打开', title: '面板级', modal: 'panel' }, panel)
  const dialog = component.el.querySelector('dialog')!
  stubDialog(dialog)
  const trigger = component.el.querySelector('button')!
  try {
    trigger.click()
    const titlebar = dialog.querySelector('.rdt-dialog__titlebar') as HTMLElement
    titlebar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 40, clientY: 20, pointerId: 3 }))
    titlebar.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 80, clientY: 70, pointerId: 3 }))
    titlebar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: 80, clientY: 70, pointerId: 3 }))
    expect(dialog.style.position).toBe('absolute')
    expect(dialog.style.left).not.toBe('')
  } finally {
    component.dispose()
  }
})



it('悬浮球单击只开关面板', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-launcher-toggle' })
  const launcher = q('.rdt-launcher')
  click(launcher)
  expect(devtools.isOpen()).toBe(true)
  click(launcher)
  expect(devtools.isOpen()).toBe(false)
})

it('展开态文档里只有一条标题栏，且位于面板顶部而不是视口原点的幽灵条', () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-single-titlebar' })
  devtools.open()
  const panel = q('.rdt-panel')
  const headers = qa('.rdt-panel__header')
  expect(headers).toHaveLength(1)
  const overlay = document.getElementById('rdt-page-overlays')
  expect(overlay?.shadowRoot?.querySelector('.rdt-panel__header') ?? null).toBeNull()
  const panelBox = panel.getBoundingClientRect()
  const headerBox = headers[0].getBoundingClientRect()
  expect(Math.abs(headerBox.top - panelBox.top)).toBeLessThan(2)
  expect(Math.abs(headerBox.left - panelBox.left)).toBeLessThan(2)
})


function mockBox(el: Element, clientWidth: number, scrollWidth: number): void {
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth })
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth })
}

function mockOffset(el: Element, width: number): void {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width })
}

function sizeName(el: HTMLElement): void {
  const rect = new DOMRect(20, 8, 100, 20)
  vi.spyOn(el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect)
}

function flushFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

it('TitleBar 空间不够时完整收起环境微标，仍不够再截应用名并用官方 Tooltip 出示全名', async () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-brand-overflow' })
  devtools.open()
  const fullName = '默认内置插件 · Rinova'
  const bar = mount(TitleBar, {
    appName: fullName,
    envLabel: 'local',
    envLocal: true,
    pageTitle: '设置'
  }, q<HTMLElement>('.rdt-root'))
  const brand = bar.el.querySelector('.rdt-brand') as HTMLElement
  const name = bar.el.querySelector('.rdt-brand__name') as HTMLElement
  const env = bar.el.querySelector('.rdt-brand__env') as HTMLElement
  const mark = bar.el.querySelector('.rdt-brand__mark') as HTMLElement
  const title = bar.el.querySelector('.rdt-content__title') as HTMLElement
  const actionsEl = bar.el.querySelector('.rdt-title-bar__actions') as HTMLElement

  try {
    mockBox(bar.el, 200, 200)
    mockOffset(actionsEl, 80)
    mockBox(title, 28, 28)
    mockOffset(mark, 18)
    mockOffset(env, 44)
    mockBox(brand, 80, 260)
    mockBox(name, 40, 180)
    bar.setProps({ appName: fullName, envLabel: 'local', envLocal: true, pageTitle: '设置' })
    await flushFrame()
    expect(env.hidden).toBe(true)

    sizeName(name)
    name.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
    const tip = q('[role="tooltip"]')
    expect(tip.textContent).toBe(fullName)

    mockBox(bar.el, 420, 420)
    mockOffset(actionsEl, 84)
    mockBox(title, 28, 28)
    mockOffset(mark, 18)
    mockOffset(env, 44)
    mockBox(brand, 360, 200)
    mockBox(name, 220, 180)
    bar.setProps({ appName: fullName, envLabel: 'local', envLocal: true, pageTitle: '设置' })
    await flushFrame()
    expect(env.hidden).toBe(false)
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
  } finally {
    bar.dispose()
  }
})

it('TitleBar 标题栏并不紧时即使品牌区已被挤窄也完整显示环境微标', async () => {
  const devtools = mountDevtools({ storagePrefix: 'chrome-brand-available', appName: 'React 报价台' })
  devtools.open()
  const shortName = 'React 报价台'
  const bar = mount(TitleBar, {
    appName: shortName,
    envLabel: 'local',
    envLocal: true,
    pageTitle: '设置',
    pageSubtitle: '视图大小、主题与本地数据'
  }, q<HTMLElement>('.rdt-root'))
  const brand = bar.el.querySelector('.rdt-brand') as HTMLElement
  const name = bar.el.querySelector('.rdt-brand__name') as HTMLElement
  const env = bar.el.querySelector('.rdt-brand__env') as HTMLElement
  const mark = bar.el.querySelector('.rdt-brand__mark') as HTMLElement
  const title = bar.el.querySelector('.rdt-content__title') as HTMLElement
  const actionsEl = bar.el.querySelector('.rdt-title-bar__actions') as HTMLElement

  try {
    mockBox(bar.el, 420, 420)
    mockOffset(actionsEl, 84)
    mockBox(title, 28, 28)
    mockOffset(mark, 18)
    mockOffset(env, 44)
    // 品牌区已被 flex 挤窄，但不能只看已经收缩后的宽度
    mockBox(brand, 80, 150)
    mockBox(name, 72, 72)
    bar.setProps({
      appName: shortName,
      envLabel: 'local',
      envLocal: true,
      pageTitle: '设置',
      pageSubtitle: '视图大小、主题与本地数据'
    })
    await flushFrame()
    expect(env.hidden).toBe(false)
  } finally {
    bar.dispose()
  }
})
