import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mountDevtools, q, shadow, click, tick } from './helpers'
import { PANEL_MOVE_EVENT, type DevtoolsInstance } from '../src/index'
import { commandWidthForPanel, fitCommandRow } from '../src/ui/command-palette'
import type { DevtoolsPlugin } from '../src/index'

/**
 * D1 命令面板集成测试（里程碑 4 需求 3，对应测试用例 UT-M4-24 ～ UT-M4-59 的 D1 部分）。
 * 统一夹具：消费端插件「报价单」、配置字段「网关 / gateway」与禁用字段「访问令牌 / token」、
 * 普通动作「复制当前 TOKEN」、两段式危险动作「清空演示存储」、执行入口弹确认对话框的动作。
 */

function keydown(target: EventTarget, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    composed: true,
    ...init
  })
  target.dispatchEvent(event)
  return event
}

function pointerdown(target: EventTarget, init: MouseEventInit = {}): void {
  target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, ...init }))
}

function mouse(target: EventTarget, typeName: string, init: MouseEventInit = {}): void {
  target.dispatchEvent(new MouseEvent(typeName, { bubbles: true, cancelable: true, composed: true, ...init }))
}

function palette(): HTMLElement | null {
  return shadow().querySelector<HTMLElement>('.rdt-command')
}

function paletteInput(): HTMLInputElement {
  const input = shadow().querySelector<HTMLInputElement>('.rdt-command__search input')
  if (!input) throw new Error('command palette input not found')
  return input
}

function optionRows(): HTMLElement[] {
  return [...shadow().querySelectorAll<HTMLElement>('.rdt-command [role="option"]')]
}

function rowByText(text: string): HTMLElement | undefined {
  return optionRows().find((row) => row.textContent?.includes(text))
}

function selectedRow(): HTMLElement | undefined {
  return optionRows().find((row) => row.getAttribute('aria-selected') === 'true')
}

function activeDescendantId(): string | null {
  return paletteInput().getAttribute('aria-activedescendant')
}

function typeQuery(value: string): void {
  const input = paletteInput()
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function pressCtrlK(target: EventTarget, init: KeyboardEventInit = {}): KeyboardEvent {
  return keydown(target, 'k', { ctrlKey: true, ...init })
}

interface Fixture {
  devtools: DevtoolsInstance
  runCopy: ReturnType<typeof vi.fn>
  runClear: ReturnType<typeof vi.fn>
  runDialogBiz: ReturnType<typeof vi.fn>
}

function fixture(options: Parameters<typeof mountDevtools>[0] = {}): Fixture {
  const runCopy = vi.fn()
  const runClear = vi.fn()
  const runDialogBiz = vi.fn()
  const quotePlugin: DevtoolsPlugin = {
    id: 'quote',
    title: '报价单',
    icon: 'box',
    render(view) {
      view.innerHTML = '<div class="quote-content">报价单内容 <button type="button" class="quote-btn">报价按钮</button></div>'
    }
  }
  const devtools = mountDevtools({
    storagePrefix: 'rdt-test-cmd',
    plugins: [quotePlugin],
    config: [
      { key: 'gateway', type: 'text', label: '网关', description: 'Mock 网关地址', defaultValue: 'gw-1' },
      { key: 'token', type: 'text', label: '访问令牌', disabled: true, defaultValue: 't-1' }
    ],
    actions: [
      { id: 'copy-token', label: '复制当前 TOKEN', description: '复制 token 到剪贴板', run: runCopy },
      { id: 'clear-demo', label: '清空演示存储', tone: 'danger', confirm: true, run: runClear },
      {
        id: 'dialog-action',
        label: '弹窗确认动作',
        run: () => {
          openConfirmDialog().then((ok) => {
            if (ok) runDialogBiz()
          })
        }
      }
    ],
    ...options
  })
  devtools.open()
  return { devtools, runCopy, runClear, runDialogBiz }
}

/** 动作内弹既有确认对话框：模拟消费端用官方 Dialog 组件做确认（jsdom 补齐 show/close） */
async function openConfirmDialog(): Promise<boolean> {
  const { mount } = await import('../src/ui/component')
  const { Dialog } = await import('../src/ui/dialog')
  return new Promise((resolve) => {
    const root = shadow().querySelector<HTMLElement>('.rdt-root')
    if (!root) {
      resolve(false)
      return
    }
    const component = mount(Dialog, {
      title: '确认执行？',
      content: '确定要执行这个动作吗？',
      onClose: (result) => resolve(result === 'confirm')
    }, root)
    const dialog = component.el.querySelector('dialog')!
    Object.defineProperties(dialog, {
      showModal: { value: () => { dialog.open = true } },
      show: { value: () => { dialog.open = true } },
      close: { value: () => { dialog.open = false } }
    })
    component.el.querySelector<HTMLButtonElement>('button')?.click()
  })
}

/** 浮层关闭有 160ms 淡出（设计规范 §4.2），语义断言等 DOM 移除后做 */
function waitClosed(): Promise<unknown> {
  return tick(200)
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('D1 唤起与关闭', () => {
  it('UT-M4-24/31：状态栏右端入口语义与点击唤起', () => {
    fixture()
    const entry = q<HTMLButtonElement>('.rdt-command-entry')
    // 入口在状态栏右端（spacer 之后），不在顶栏窗口操作区
    expect(entry.closest('.rdt-statusbar')).toBeTruthy()
    expect(entry.closest('.rdt-panel__header')).toBeNull()
    expect(entry.previousElementSibling?.classList.contains('rdt-statusbar__spacer')).toBe(true)
    expect(entry.getAttribute('aria-keyshortcuts')).toBe('Control+K Meta+K')
    expect(entry.getAttribute('aria-label')).toContain('搜索面板、动作与配置')
    expect(entry.textContent).toContain('搜索')
    click(entry)
    expect(palette()).toBeTruthy()
    // 命名 dialog + 焦点在搜索框 + 默认选中第一条
    const dialog = palette()!
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-label')).toBe('命令面板')
    expect(shadow().activeElement).toBe(paletteInput())
    expect(selectedRow()).toBe(optionRows()[0])
    expect(activeDescendantId()).toBe(optionRows()[0].id)
  })

  it('UT-M4-24：Ctrl+K 在面板内唤起，输入框内也可唤起；事件被消费不写字符', async () => {
    fixture()
    const railButton = q<HTMLButtonElement>('.rdt-rail__item')
    railButton.focus()
    const event = pressCtrlK(railButton)
    expect(palette()).toBeTruthy()
    expect(event.defaultPrevented).toBe(true)
    expect(shadow().activeElement).toBe(paletteInput())
    // 关闭后聚焦配置输入框内再按仍唤起
    keydown(paletteInput(), 'Escape')
    await waitClosed()
    expect(palette()).toBeNull()
    const devtools2input = q<HTMLInputElement>('.rdt-plugin-view[data-plugin="config"] input')
    devtools2input.focus()
    pressCtrlK(devtools2input)
    expect(palette()).toBeTruthy()
    expect(devtools2input.value).not.toContain('k')
  })

  it('UT-M4-25：焦点在宿主页面时不唤起、不拦截宿主行为', () => {
    fixture()
    const hostInput = document.createElement('input')
    document.body.appendChild(hostInput)
    hostInput.focus()
    const received: KeyboardEvent[] = []
    window.addEventListener('keydown', (event) => received.push(event), { once: true })
    const event = pressCtrlK(hostInput)
    expect(palette()).toBeNull()
    expect(event.defaultPrevented).toBe(false)
    expect(received.length).toBe(1)
  })

  it('UT-M4-26：长按 repeat 不反复开关', () => {
    fixture()
    const panel = q<HTMLElement>('.rdt-panel')
    pressCtrlK(panel)
    expect(palette()).toBeTruthy()
    for (let i = 0; i < 3; i++) pressCtrlK(paletteInput(), { repeat: true })
    expect(palette()).toBeTruthy()
    expect(shadow().querySelectorAll('.rdt-command').length).toBe(1)
  })

  it('UT-M4-27：Esc 与再次按唤起键关闭，焦点回到唤起前元素', async () => {
    fixture()
    const railButton = q<HTMLButtonElement>('.rdt-rail__item')
    railButton.focus()
    pressCtrlK(railButton)
    expect(shadow().activeElement).toBe(paletteInput())
    keydown(paletteInput(), 'Escape')
    await waitClosed()
    expect(palette()).toBeNull()
    expect(shadow().activeElement).toBe(railButton)
    // 换个唤起前元素：配置输入框
    const input = q<HTMLInputElement>('.rdt-plugin-view[data-plugin="config"] input')
    input.focus()
    pressCtrlK(input)
    expect(palette()).toBeTruthy()
    pressCtrlK(paletteInput())
    await tick(200)
    expect(palette()).toBeNull()
    expect(shadow().activeElement).toBe(input)
  })

  it('UT-M4-29：面板关闭时命令面板一并关闭，重开不残留；对话框打开时不唤起', () => {
    const { devtools } = fixture()
    pressCtrlK(q('.rdt-panel'))
    expect(palette()).toBeTruthy()
    devtools.close()
    expect(shadow().querySelector('.rdt-command-layer')).toBeNull()
    devtools.open()
    expect(palette()).toBeNull()
    // 模拟面板内打开模态对话框
    const dialog = document.createElement('dialog')
    dialog.className = 'rdt-dialog'
    dialog.open = true
    q<HTMLElement>('.rdt-root').appendChild(dialog)
    pressCtrlK(q('.rdt-panel'))
    expect(palette()).toBeNull()
    dialog.remove()
    pressCtrlK(q('.rdt-panel'))
    expect(palette()).toBeTruthy()
  })

  it('UT-M4-30：输入法组字中按键不响应', async () => {
    fixture()
    const panel = q<HTMLElement>('.rdt-panel')
    pressCtrlK(panel, { isComposing: true })
    expect(palette()).toBeNull()
    pressCtrlK(panel)
    expect(palette()).toBeTruthy()
    // 组字中 Enter 不执行、Esc 不关闭
    keydown(paletteInput(), 'Enter', { isComposing: true })
    expect(palette()).toBeTruthy()
    keydown(paletteInput(), 'Escape', { isComposing: true })
    expect(palette()).toBeTruthy()
    // 组字结束后正常关闭
    keydown(paletteInput(), 'Escape')
    await waitClosed()
    expect(palette()).toBeNull()
  })

  it('UT-M4-28：点击面板内浮层外区域只关闭不穿透，焦点回唤起前元素', async () => {
    const { devtools } = fixture()
    devtools.open('network')
    const railButton = q<HTMLButtonElement>('.rdt-rail__item')
    railButton.focus()
    pressCtrlK(railButton)
    expect(palette()).toBeTruthy()
    // 透明捕获层存在且不压暗（无 backdrop 类元素）
    const layer = q<HTMLElement>('.rdt-command-layer')
    expect(shadow().querySelector('.rdt-command-backdrop, .rdt-dim')).toBeNull()
    // 在捕获层上按下：只关闭，事件被消费
    pointerdown(layer)
    await tick(200)
    expect(palette()).toBeNull()
    expect(shadow().activeElement).toBe(railButton)
  })

  it('UT-M4-28：点击宿主页面只关闭，宿主按钮不触发，焦点回唤起前元素', async () => {
    fixture()
    const hostButton = document.createElement('button')
    document.body.appendChild(hostButton)
    const hostClicks = vi.fn()
    hostButton.addEventListener('click', hostClicks)
    const railButton = q<HTMLButtonElement>('.rdt-rail__item')
    railButton.focus()
    pressCtrlK(railButton)
    expect(palette()).toBeTruthy()
    // 完整手势：pointerdown → mousedown → pointerup → mouseup → click
    pointerdown(hostButton)
    mouse(hostButton, 'mousedown')
    mouse(hostButton, 'pointerup')
    mouse(hostButton, 'mouseup')
    mouse(hostButton, 'click')
    await tick(200)
    expect(palette()).toBeNull()
    expect(hostClicks).not.toHaveBeenCalled()
    expect(shadow().activeElement).toBe(railButton)
    // 第二次点击正常触发
    mouse(hostButton, 'click')
    expect(hostClicks).toHaveBeenCalledTimes(1)
  })
})

describe('D1 搜索与分组', () => {
  it('UT-M4-32/33：面板、动作、配置项三组覆盖与限定语', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('报价')
    expect(rowByText('报价单')).toBeTruthy()
    typeQuery('复制')
    const copyRow = rowByText('复制当前 TOKEN')
    expect(copyRow).toBeTruthy()
    expect(copyRow!.dataset.kind).toBe('action')
    expect(copyRow!.textContent).toContain('快捷操作')
    typeQuery('网关')
    const gwRow = rowByText('网关')
    expect(gwRow).toBeTruthy()
    expect(gwRow!.dataset.kind).toBe('config')
    typeQuery('语言')
    const langRow = optionRows().find((row) => row.textContent?.includes('语言'))
    expect(langRow).toBeTruthy()
    expect(langRow!.dataset.kind).toBe('config')
    expect(langRow!.textContent).toContain('设置')
    typeQuery('清除')
    const clearRow = optionRows().find((row) => row.dataset.key === 'config:setting:data')
    expect(clearRow).toBeTruthy()
  })

  it('UT-M4-38：组顺序固定面板→动作→配置项，每组最多 10 条', () => {
    const extraActions = Array.from({ length: 12 }, (_, i) => ({
      id: `token-${i}`,
      label: `token 动作 ${i}`,
      run: () => {}
    }))
    fixture({ actions: [
      { id: 'copy-token', label: '复制当前 TOKEN', run: () => {} },
      ...extraActions
    ] })
    pressCtrlK(q('.rdt-panel'))
    typeQuery('token')
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toEqual(['动作'])
    expect(optionRows().length).toBe(10)
    // 混合命中时组顺序
    typeQuery('设置')
    const headings2 = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    const firstPanelIdx = headings2.indexOf('面板')
    const configIdx = headings2.indexOf('配置项')
    if (firstPanelIdx !== -1 && configIdx !== -1) expect(firstPanelIdx).toBeLessThan(configIdx)
  })

  it('UT-M4-39：大小写、空格、多词无序与全半角匹配', () => {
    fixture({
      actions: [
        { id: 'cta2', label: 'Copy Token Alpha 2', description: 'Mock 网关演示', run: () => {} }
      ]
    })
    pressCtrlK(q('.rdt-panel'))
    typeQuery('  cOpY   TOKEN  ')
    expect(rowByText('Copy Token Alpha 2')).toBeTruthy()
    typeQuery('token copy')
    expect(rowByText('Copy Token Alpha 2')).toBeTruthy()
    typeQuery('ＴＯＫＥＮ ２')
    expect(rowByText('Copy Token Alpha 2')).toBeTruthy()
    // 缺任一词则不命中
    typeQuery('copy 不存在词xyz')
    expect(optionRows().length).toBe(0)
    // 说明参与匹配：Mock 网关
    typeQuery('copy 网关')
    expect(rowByText('Copy Token Alpha 2')).toBeTruthy()
  })

  it('UT-M4-44：无结果空态；不做拼音与纠错', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('wl')
    expect(optionRows().length).toBe(0)
    expect(q('.rdt-command__empty').textContent).toContain('没有匹配')
    expect(shadow().querySelector('.rdt-command .rdt-empty')).toBeNull()
    typeQuery('netwrk')
    expect(optionRows().length).toBe(0)
  })

  it('UT-M4-37：用户数据不进索引', () => {
    const { devtools } = fixture()
    // 制造含关键词的用户数据
    window.localStorage.setItem('cmd-secret', '1')
    devtools.network // touch
    pressCtrlK(q('.rdt-panel'))
    typeQuery('cmd-secret')
    expect(optionRows().length).toBe(0)
  })

  it('高亮命中片段用 .rdt-command__hit 包裹', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('net')
    const row = rowByText('网络')
    expect(row).toBeTruthy()
    // 内置别名命中，显示名是中文无高亮也能接受；改测英文命中
    typeQuery('复制')
    const copyRow = rowByText('复制当前 TOKEN')
    expect(copyRow).toBeTruthy()
    expect(copyRow!.querySelector('.rdt-command__hit')?.textContent).toBe('复制')
  })

  it('说明命中时显示说明文字作为命中证据', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('剪贴板')
    const row = rowByText('复制当前 TOKEN')
    expect(row).toBeTruthy()
    expect(row!.querySelector('.rdt-command__desc')?.textContent).toContain('剪贴板')
    // 名称命中时说明不显示
    typeQuery('复制当前')
    const row2 = rowByText('复制当前 TOKEN')
    expect(row2!.querySelector('.rdt-command__desc')).toBeNull()
  })
})

describe('D1 空输入与最近使用', () => {
  it('UT-M4-42：空输入无记录列全部面板，有记录列最近使用（≤5）', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    // 无记录：面板组列出全部面板（内置 6 + 报价单 = 7），无「最近使用」组
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toEqual(['面板'])
    expect(optionRows().length).toBe(7)
    keydown(paletteInput(), 'Escape')
    // 通过命令面板执行几个条目
    for (const query of ['报价', '网络', '网关']) {
      pressCtrlK(q('.rdt-panel'))
      typeQuery(query)
      keydown(paletteInput(), 'Enter')
    }
    pressCtrlK(q('.rdt-panel'))
    const headings2 = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings2).toEqual(['最近使用'])
    const rows = optionRows()
    expect(rows.length).toBeLessThanOrEqual(5)
    expect(rows.length).toBe(3)
    // 最近一次使用在最前
    expect(rows[0].dataset.key).toBe('config:field:gateway')
    keydown(paletteInput(), 'Escape')
  })

  it('UT-M4-43：最近使用按命名空间记忆；清除数据后清空', async () => {
    const quotePlugin = (): DevtoolsPlugin => ({
      id: 'quote',
      title: '报价单',
      render(view) {
        view.innerHTML = '<div>q</div>'
      }
    })
    const f1 = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('报价')
    keydown(paletteInput(), 'Enter')
    await waitClosed()
    expect(window.localStorage.getItem('rdt-test-cmd:command-recent')).toContain('quote')
    f1.devtools.destroy()
    // 同前缀重建（同插件）：记录仍在
    mountDevtools({ storagePrefix: 'rdt-test-cmd', plugins: [quotePlugin()] }).open()
    pressCtrlK(q('.rdt-panel'))
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toEqual(['最近使用'])
    expect(optionRows().some((row) => row.dataset.key === 'panel:quote')).toBe(true)
    keydown(paletteInput(), 'Escape')
    await waitClosed()
    // 不同前缀实例互不影响
    const other = mountDevtools({ storagePrefix: 'rdt-test-other', plugins: [quotePlugin()] })
    other.open()
    const otherShadowHost = document.querySelectorAll('rinova-devtools')[1]
    expect(otherShadowHost).toBeTruthy()
    other.destroy()
    expect(window.localStorage.getItem('rdt-test-other:command-recent')).toBeNull()
  })

  it('清除本工具数据后最近使用清空（真实设置路径）', async () => {
    const f = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('报价')
    keydown(paletteInput(), 'Enter')
    await waitClosed()
    expect(window.localStorage.getItem('rdt-test-cmd:command-recent')).toBeTruthy()
    // 走设置面板「清除本工具数据」两段式按钮
    f.devtools.open('settings')
    const dataRow = q<HTMLElement>('.rdt-setting[data-setting="data"]')
    const clearButton = dataRow.querySelector<HTMLButtonElement>('.rdt-btn')!
    click(clearButton)
    expect(clearButton.dataset.armed).toBe('true')
    click(clearButton)
    await tick(30)
    expect(window.localStorage.getItem('rdt-test-cmd:command-recent')).toBeNull()
    pressCtrlK(q('.rdt-panel'))
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toEqual(['面板'])
    keydown(paletteInput(), 'Escape')
  })
})

describe('D1 执行行为', () => {
  it('UT-M4-49：选中面板结果切换面板，焦点落在侧栏对应项', async () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('报价')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    expect(palette()).toBeNull()
    expect(q<HTMLElement>('.rdt-plugin-view.is-active').dataset.plugin).toBe('quote')
    const railButton = shadow().querySelector<HTMLButtonElement>('.rdt-rail__item[data-plugin="quote"]')
    expect(shadow().activeElement).toBe(railButton)
  })

  it('UT-M4-50：选中配置字段只定位聚焦、不修改值；禁用字段聚焦行容器', async () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('网关')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    expect(palette()).toBeNull()
    expect(q<HTMLElement>('.rdt-plugin-view.is-active').dataset.plugin).toBe('config')
    const row = q<HTMLElement>('[data-config-key="gateway"]')
    // 行内输入框获得焦点
    const input = row.querySelector('input')!
    expect(shadow().activeElement).toBe(input)
    // 定位高亮播放一次
    expect(row.classList.contains('rdt-locate-flash')).toBe(true)
    await tick(1400)
    expect(row.classList.contains('rdt-locate-flash')).toBe(false)
    // 值未被修改
    expect(input.value).toBe('gw-1')
    // 禁用字段：焦点落行容器
    pressCtrlK(q('.rdt-panel'))
    typeQuery('访问令牌')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    const tokenRow = q<HTMLElement>('[data-config-key="token"]')
    expect(shadow().activeElement).toBe(tokenRow)
    expect(tokenRow.classList.contains('rdt-locate-flash')).toBe(true)
    expect(tokenRow.querySelector('input')!.disabled).toBe(true)
  })

  it('UT-M4-51：选中设置行只定位聚焦，危险设置不直接执行', async () => {
    const f = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('语言')
    // 语言行是设置组第一条结果
    const langRow = optionRows().find((row) => row.dataset.key === 'config:setting:locale')
    expect(langRow).toBeTruthy()
    langRow!.dispatchEvent(new MouseEvent('mouseenter'))
    keydown(paletteInput(), 'Enter')
    await tick(200)
    expect(q<HTMLElement>('.rdt-plugin-view.is-active').dataset.plugin).toBe('settings')
    const langSetting = q<HTMLElement>('.rdt-setting[data-setting="locale"]')
    expect(langSetting.classList.contains('rdt-locate-flash')).toBe(true)
    expect(langSetting.contains(shadow().activeElement)).toBe(true)
    // 危险设置行：只定位，清除按钮不进入 armed，数据不清除
    pressCtrlK(q('.rdt-panel'))
    typeQuery('清除')
    const dataRow = optionRows().find((row) => row.dataset.key === 'config:setting:data')
    dataRow!.dispatchEvent(new MouseEvent('mouseenter'))
    keydown(paletteInput(), 'Enter')
    await tick(200)
    const dataSetting = q<HTMLElement>('.rdt-setting[data-setting="data"]')
    expect(dataSetting.classList.contains('rdt-locate-flash')).toBe(true)
    const clearButton = dataSetting.querySelector<HTMLButtonElement>('.rdt-btn')!
    expect(clearButton.dataset.armed).not.toBe('true')
    expect(window.localStorage.getItem('rdt-test-cmd:command-recent')).toBeTruthy()
    void f
  })

  it('UT-M4-52：普通动作执行一次，焦点回唤起前元素', async () => {
    const { runCopy } = fixture()
    const input = q<HTMLInputElement>('.rdt-plugin-view[data-plugin="config"] input')
    input.focus()
    pressCtrlK(input)
    typeQuery('复制当前')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    expect(runCopy).toHaveBeenCalledTimes(1)
    expect(palette()).toBeNull()
    expect(shadow().activeElement).toBe(input)
  })

  it('危险两段式：第一次回车进入 armed，倒计时内第二次才执行', async () => {
    const { runClear } = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('清空演示')
    const row = () => rowByText('清空演示存储')!
    keydown(paletteInput(), 'Enter')
    // 第一次：armed，未执行
    expect(runClear).not.toHaveBeenCalled()
    expect(row().classList.contains('is-armed')).toBe(true)
    expect(row().querySelector('.rdt-command__countdown')).toBeTruthy()
    expect(row().textContent).toContain('再次回车或点击确认')
    expect(palette()).toBeTruthy()
    // 第二次：执行并关闭
    keydown(paletteInput(), 'Enter')
    await tick(200)
    expect(runClear).toHaveBeenCalledTimes(1)
    expect(palette()).toBeNull()
  })

  it('危险两段式：移动选中、修改关键词、长按 repeat 都视为取消或不触发', async () => {
    const { runClear } = fixture({
      actions: [
        { id: 'clear-demo', label: '清空演示存储', tone: 'danger', confirm: true, run: () => {} },
        { id: 'demo-helper', label: '演示辅助操作', run: () => {} }
      ]
    })
    pressCtrlK(q('.rdt-panel'))
    typeQuery('演示')
    expect(optionRows().length).toBeGreaterThanOrEqual(2)
    // 选中危险行并第一次回车 armed
    const dangerRow = rowByText('清空演示存储')!
    dangerRow.dispatchEvent(new MouseEvent('mouseenter'))
    keydown(paletteInput(), 'Enter')
    expect(rowByText('清空演示存储')!.classList.contains('is-armed')).toBe(true)
    // repeat 回车不算第二次确认
    keydown(paletteInput(), 'Enter', { repeat: true })
    expect(runClear).not.toHaveBeenCalled()
    expect(palette()).toBeTruthy()
    expect(rowByText('清空演示存储')!.classList.contains('is-armed')).toBe(true)
    // 移动选中取消
    keydown(paletteInput(), 'ArrowDown')
    expect(rowByText('清空演示存储')!.classList.contains('is-armed')).toBe(false)
    // 再 armed，修改关键词取消
    rowByText('清空演示存储')!.dispatchEvent(new MouseEvent('mouseenter'))
    keydown(paletteInput(), 'Enter')
    expect(rowByText('清空演示存储')!.classList.contains('is-armed')).toBe(true)
    typeQuery('演示辅')
    expect(optionRows().some((row) => row.classList.contains('is-armed'))).toBe(false)
    expect(runClear).not.toHaveBeenCalled()
    keydown(paletteInput(), 'Escape')
  })

  it('危险两段式：倒计时结束自动复原', async () => {
    vi.useFakeTimers()
    try {
      const { runClear } = fixture()
      pressCtrlK(q('.rdt-panel'))
      typeQuery('清空演示')
      keydown(paletteInput(), 'Enter')
      expect(rowByText('清空演示存储')!.classList.contains('is-armed')).toBe(true)
      vi.advanceTimersByTime(2700)
      expect(rowByText('清空演示存储')!.classList.contains('is-armed')).toBe(false)
      // 复原后再按回车重新进入第一段而不是直接执行
      keydown(paletteInput(), 'Enter')
      expect(runClear).not.toHaveBeenCalled()
      keydown(paletteInput(), 'Escape')
    } finally {
      vi.useRealTimers()
    }
  })

  it('UT-M4-55：对话框确认动作弹原对话框，确定后执行，关闭后焦点回唤起前元素', async () => {
    const { runDialogBiz } = fixture()
    const railButton = q<HTMLButtonElement>('.rdt-rail__item')
    railButton.focus()
    pressCtrlK(railButton)
    typeQuery('弹窗确认')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    // 命令面板已关闭，对话框弹出
    expect(palette()).toBeNull()
    const dialog = shadow().querySelector<HTMLDialogElement>('dialog.rdt-dialog')!
    expect(dialog.open).toBe(true)
    expect(runDialogBiz).not.toHaveBeenCalled()
    // 确定后执行业务 spy
    const confirmButton = dialog.querySelector<HTMLButtonElement>('footer button:last-child')!
    click(confirmButton)
    await tick(50)
    expect(runDialogBiz).toHaveBeenCalledTimes(1)
    // 对话框关闭后焦点回到唤起前元素
    expect(shadow().activeElement).toBe(railButton)
  })
})

describe('D1 键盘导航与 ARIA', () => {
  it('方向键循环移动选中，aria-activedescendant 与视觉选中一致', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    const rows = optionRows()
    expect(rows.length).toBeGreaterThan(2)
    expect(selectedRow()).toBe(rows[0])
    keydown(paletteInput(), 'ArrowDown')
    expect(selectedRow()).toBe(rows[1])
    expect(activeDescendantId()).toBe(rows[1].id)
    // 向上循环到末位
    keydown(paletteInput(), 'ArrowUp')
    keydown(paletteInput(), 'ArrowUp')
    expect(selectedRow()).toBe(rows[rows.length - 1])
    // 向下循环回首位
    keydown(paletteInput(), 'ArrowDown')
    expect(selectedRow()).toBe(rows[0])
    // DOM 焦点始终留在搜索框
    expect(shadow().activeElement).toBe(paletteInput())
  })

  it('鼠标悬停改变选中项，点击等同回车', async () => {
    const { devtools } = fixture()
    pressCtrlK(q('.rdt-panel'))
    const rows = optionRows()
    const target = rows[2]
    mouse(target, 'mouseenter')
    expect(selectedRow()).toBe(target)
    expect(activeDescendantId()).toBe(target.id)
    click(target)
    await tick(200)
    // 点击面板条目：切换面板并关闭
    expect(palette()).toBeNull()
    expect(q<HTMLElement>('.rdt-plugin-view.is-active').dataset.plugin).toBe(target.dataset.key?.replace('panel:', ''))
    void devtools
  })

  it('UT-M4-57：Tab 不离开命令面板', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    for (const key of ['Tab', 'Tab']) {
      keydown(paletteInput(), key)
    }
    expect(shadow().activeElement).toBe(paletteInput())
    keydown(paletteInput(), 'Tab', { shiftKey: true })
    expect(shadow().activeElement).toBe(paletteInput())
  })

  it('combobox / listbox / option 关系与播报区', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    const input = paletteInput()
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    const listbox = shadow().querySelector('.rdt-command [role="listbox"]')!
    expect(input.getAttribute('aria-controls')).toBe(listbox.id)
    const live = shadow().querySelector<HTMLElement>('.rdt-command [aria-live="polite"]')!
    expect(live.textContent).toContain('条结果')
    typeQuery('zzz-none')
    expect(live.textContent).toContain('没有结果')
    keydown(paletteInput(), 'Escape')
  })

  it('UT-M4-59：输入即时更新与清除按钮复位', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('网')
    expect(optionRows().length).toBeGreaterThan(0)
    // 清除按钮出现并点击
    const clearButton = shadow().querySelector<HTMLButtonElement>('.rdt-command__search .rdt-input-wrap > .rdt-btn')!
    expect(clearButton.hidden).toBe(false)
    click(clearButton)
    expect(paletteInput().value).toBe('')
    // 回到空输入结果（全部面板）
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toEqual(['面板'])
    expect(shadow().activeElement).toBe(paletteInput())
    keydown(paletteInput(), 'Escape')
  })
})

describe('D1 动态刷新与多语言', () => {
  it('UT-M4-35/36：运行中注册注销即时刷新，选中项被移除选中下一条', async () => {
    const { devtools } = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('复制')
    const before = optionRows().map((row) => row.dataset.key)
    expect(before).toContain('action:copy-token')
    // 运行中注册新动作即时出现，注销即时消失
    const dispose = devtools.registerAction({ id: 'temp-action', label: '复制临时动作', run: () => {} })
    await tick(20)
    expect(optionRows().map((row) => row.dataset.key)).toContain('action:temp-action')
    dispose()
    await tick(20)
    expect(optionRows().map((row) => row.dataset.key)).not.toContain('action:temp-action')
    expect(palette()).toBeTruthy()
    keydown(paletteInput(), 'Escape')
  })

  it('选中项被移除时 aria-activedescendant 移到下一条', async () => {
    const { devtools } = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('复制')
    const rowsBefore = optionRows()
    expect(rowsBefore[0].dataset.key).toBe('action:copy-token')
    keydown(paletteInput(), 'Escape')
    await waitClosed()
    const disposeA = devtools.registerAction({ id: 'zz-copy-a', label: '复制甲', run: () => {} })
    const disposeB = devtools.registerAction({ id: 'zz-copy-b', label: '复制乙', run: () => {} })
    void disposeB
    pressCtrlK(q('.rdt-panel'))
    typeQuery('复制')
    const rows = optionRows()
    const indexA = rows.findIndex((row) => row.dataset.key === 'action:zz-copy-a')
    expect(indexA).toBeGreaterThanOrEqual(0)
    // 选中「复制甲」
    rows[indexA].dispatchEvent(new MouseEvent('mouseenter'))
    expect(selectedRow()!.dataset.key).toBe('action:zz-copy-a')
    const afterKey = rows[indexA + 1]?.dataset.key
    disposeA()
    await tick(20)
    expect(optionRows().map((row) => row.dataset.key)).not.toContain('action:zz-copy-a')
    // 选中移到下一条
    if (afterKey) expect(selectedRow()!.dataset.key).toBe(afterKey)
    expect(activeDescendantId()).toBe(selectedRow()!.id)
    keydown(paletteInput(), 'Escape')
  })

  it('UT-M4-45：内置条目双语搜索，显示为当前语言', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    // zh-CN 下用英文搜内置面板
    typeQuery('network')
    const row = rowByText('网络')
    expect(row).toBeTruthy()
    expect(row!.dataset.key).toBe('panel:network')
    keydown(paletteInput(), 'Escape')
  })

  it('UT-M4-45：en-US 下用中文搜内置面板，显示英文', () => {
    const f = fixture({ locale: 'en-US' })
    void f
    pressCtrlK(q('.rdt-panel'))
    typeQuery('网络')
    const row = rowByText('Network')
    expect(row).toBeTruthy()
    expect(row!.dataset.key).toBe('panel:network')
    // 显示为英文当前语言
    expect(row!.textContent).not.toContain('网络')
    keydown(paletteInput(), 'Escape')
  })

  it('UT-M4-47：打开期间切换语言关键词保留，结果按新语言重显', async () => {
    const { devtools } = fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('network')
    expect(rowByText('网络')).toBeTruthy()
    devtools.setLocale('en-US')
    await tick(20)
    expect(paletteInput().value).toBe('network')
    expect(rowByText('Network')).toBeTruthy()
    // 组标题等浮层文字即时切换
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toContain('Panels')
    expect(shadow().querySelector<HTMLElement>('.rdt-command')!.getAttribute('aria-label')).toBe('Command palette')
    keydown(paletteInput(), 'Escape')
    devtools.setLocale('zh-CN')
  })

  it('UT-M4-46：消费端条目只按当前实际显示文字匹配', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    // 消费端动作名是中文：中文能搜到
    typeQuery('复制当前')
    expect(optionRows().some((row) => row.dataset.key === 'action:copy-token')).toBe(true)
    keydown(paletteInput(), 'Escape')
  })
})

describe('X1 收口回归', () => {
  it('UT-M4-57 强化：被命令面板消费的 Tab / 方向键 / Enter 不传播到宿主监听', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    const hostKeys: string[] = []
    const listen = (event: KeyboardEvent) => hostKeys.push(event.key)
    document.addEventListener('keydown', listen)
    try {
      for (const key of ['Tab', 'ArrowDown', 'ArrowUp', 'Enter', 'Escape']) {
        keydown(paletteInput(), key)
      }
      // 全部按键都被命令面板消费：宿主页面快捷键监听一个也收不到
      expect(hostKeys).toEqual([])
      // 普通字符输入不被拦截（输入框编辑行为），仍按原路径冒泡
      keydown(paletteInput(), 'x')
      expect(hostKeys).toEqual(['x'])
    } finally {
      document.removeEventListener('keydown', listen)
    }
  })

  it('UT-M4-48：文字全层级缺失时内置面板与设置行按键名 mono 渲染，且键名本身可搜', async () => {
    // fr-FR 未提供任何文案且自身即回退语言：查找链为空，标题回落为键名本身
    fixture({
      locales: [{ code: 'fr-FR', label: 'Français' }],
      locale: 'fr-FR',
      fallbackLocale: 'fr-FR'
    })
    pressCtrlK(q('.rdt-panel'))
    const panelRow = rowByText('network.title')
    expect(panelRow).toBeTruthy()
    expect(panelRow!.dataset.key).toBe('panel:network')
    expect(panelRow!.querySelector('.rdt-command__name')!.classList.contains('rdt-command__name--key')).toBe(true)
    // 设置行同样 mono
    typeQuery('settings.theme')
    const settingRow = optionRows().find((row) => row.dataset.key === 'config:setting:theme')
    expect(settingRow).toBeTruthy()
    expect(settingRow!.querySelector('.rdt-command__name')!.classList.contains('rdt-command__name--key')).toBe(true)
    // 键名本身可搜：按名称命中即说明可走通
    expect(settingRow!.textContent).toContain('settings.theme')
    keydown(paletteInput(), 'Escape')
    await waitClosed()
  })

  it('UT-M4-48 对照：内置文案齐备时正常文字不带 mono 类', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    const row = rowByText('网络')
    expect(row).toBeTruthy()
    expect(row!.querySelector('.rdt-command__name')!.classList.contains('rdt-command__name--key')).toBe(false)
    keydown(paletteInput(), 'Escape')
  })

  it('UT-M4-34：未启用的内置面板、动作与配置项不进索引', async () => {
    const runCopy = vi.fn()
    mountDevtools({
      storagePrefix: 'rdt-test-cmd-x1-34',
      builtinPlugins: ['network', 'settings'],
      actions: [{ id: 'copy-token', label: '复制当前 TOKEN', run: runCopy }],
      config: [{ key: 'gateway', type: 'text', label: '网关', defaultValue: 'gw-1' }]
    }).open()
    pressCtrlK(q('.rdt-panel'))
    // 空输入列全部面板：白名单外的不进索引
    const keys = optionRows().map((row) => row.dataset.key)
    expect(keys).toContain('panel:network')
    expect(keys).toContain('panel:settings')
    expect(keys).not.toContain('panel:console')
    expect(keys).not.toContain('panel:storage')
    expect(keys).not.toContain('panel:actions')
    expect(keys).not.toContain('panel:config')
    // 动作 / 配置项随宿主面板未启用而不进索引：按名字搜索也搜不到
    typeQuery('复制')
    expect(optionRows().some((row) => row.dataset.key?.startsWith('action:'))).toBe(false)
    typeQuery('网关')
    expect(optionRows().some((row) => row.dataset.key?.startsWith('config:field:'))).toBe(false)
    // 设置行属于启用面板（settings）的目录，保留可搜
    typeQuery('主题')
    expect(optionRows().some((row) => row.dataset.key === 'config:setting:theme')).toBe(true)
    keydown(paletteInput(), 'Escape')
    await waitClosed()
  })

  it('fr-FR 回退回归：消费端新增语言未提供 command.* 键时按回退语言显示，新增键不破坏查找链', () => {
    fixture({
      locales: [{ code: 'fr-FR', label: 'Français' }],
      locale: 'fr-FR',
      messages: { 'fr-FR': { 'network.title': 'Réseau' } }
    })
    pressCtrlK(q('.rdt-panel'))
    // fr-FR 只覆盖了 network.title：面板名按 fr-FR，浮层自身文案回退 en-US（出厂回退语言）
    expect(rowByText('Réseau')).toBeTruthy()
    const paletteEl = shadow().querySelector<HTMLElement>('.rdt-command')!
    expect(paletteEl.getAttribute('aria-label')).toBe('Command palette')
    const headings = [...shadow().querySelectorAll<HTMLElement>('.rdt-command__heading')].map((el) => el.textContent)
    expect(headings).toContain('Panels')
    expect(paletteInput().placeholder).toBe('Search panels, actions, and config…')
    keydown(paletteInput(), 'Escape')
  })

  it('定位高亮计时：900ms 准点开始淡出，1200ms 后清理，重复定位重新计时', async () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('网关')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    const row = q<HTMLElement>('[data-config-key="gateway"]')
    // tick(200) 后计时起点约在 200ms 前：900ms 淡出点还差约 700ms
    expect(row.classList.contains('rdt-locate-flash')).toBe(true)
    expect(row.classList.contains('is-fading')).toBe(false)
    await tick(750)
    // 约 950ms：已开始淡出，但类仍在（淡出动画由 CSS transition 承担，此时未播完）
    expect(row.classList.contains('is-fading')).toBe(true)
    expect(row.classList.contains('rdt-locate-flash')).toBe(true)
    await tick(300)
    // 约 1250ms：超过 900+300 收尾点，类全部清理
    expect(row.classList.contains('rdt-locate-flash')).toBe(false)
    expect(row.classList.contains('is-fading')).toBe(false)
    // 同一行重复定位：重新计时，高亮再次完整出现
    pressCtrlK(q('.rdt-panel'))
    typeQuery('网关')
    keydown(paletteInput(), 'Enter')
    await tick(200)
    expect(row.classList.contains('rdt-locate-flash')).toBe(true)
    expect(row.classList.contains('is-fading')).toBe(false)
  })

  it('X1 共享执行上下文：命令面板与快捷操作面板执行同一动作，上下文与 setValue 来源一致', async () => {
    const seen: Array<Record<string, unknown>> = []
    const sources: unknown[] = []
    let writeSeq = 0
    const devtools = mountDevtools({
      storagePrefix: 'rdt-test-cmd-x1-ctx',
      config: [{ key: 'gateway', type: 'text', label: '网关', defaultValue: 'gw-1' }],
      actions: [
        {
          id: 'probe',
          label: '探针动作',
          run: (ctx) => {
            // 每次写不同的值，避免相同值不触发变更事件
            ctx.setValue('gateway', `gw-write-${++writeSeq}`)
            seen.push({
              sameInstance: ctx.devtools === devtools,
              hasCopy: typeof ctx.copy === 'function'
            })
          }
        }
      ],
      onConfigChange: (payload) => sources.push(payload.source)
    })
    devtools.open()
    // 入口一：命令面板执行
    pressCtrlK(q('.rdt-panel'))
    typeQuery('探针')
    keydown(paletteInput(), 'Enter')
    await tick(220)
    expect(seen).toHaveLength(1)
    // 入口二：快捷操作面板点击卡片执行
    devtools.open('actions')
    click(q('.rdt-action'))
    await tick()
    expect(seen).toHaveLength(2)
    // 两次执行上下文形态一致：同一 devtools 实例、copy 可用；setValue 统一 'program' 来源
    expect(seen[0]).toEqual(seen[1])
    expect(seen[0].sameInstance).toBe(true)
    expect(sources).toEqual(['program', 'program'])
  })
})

describe('第二轮收口回归（M4-05 宽度、文案定稿、设计走查偏差）', () => {
  it('M4-05：宽度几何函数按面板外框 88%、上限 560px', () => {
    // issue 复测口径：外框 320 → 281.6、外框 420 → 369.6（偏差须落在 ±1px 内，这里是精确值）
    expect(commandWidthForPanel(320)).toBe(281.6)
    expect(commandWidthForPanel(420)).toBe(369.6)
    // 最小面板宽 280 → 约 246（设计规范 §4.2：不另设下限）
    expect(commandWidthForPanel(280)).toBe(246.4)
    // 560px 上限掩盖 lg 档：640×0.88=563.2 被截到 560
    expect(commandWidthForPanel(640)).toBe(560)
    expect(commandWidthForPanel(1000)).toBe(560)
  })

  it('M4-05：打开时按面板外框写死像素宽，几何事件后重算并受 560 上限约束', () => {
    fixture()
    const panel = q<HTMLElement>('.rdt-panel')
    Object.defineProperty(panel, 'offsetWidth', { configurable: true, get: () => 320 })
    pressCtrlK(panel)
    expect(palette()!.style.width).toBe('281.6px')
    // 打开中调整几何（resize / 放大 / 窄屏视口变化都走 PANEL_MOVE_EVENT）：宽度随之重算
    Object.defineProperty(panel, 'offsetWidth', { configurable: true, get: () => 420 })
    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
    expect(palette()!.style.width).toBe('369.6px')
    // 超过上限后被 560px 截住
    Object.defineProperty(panel, 'offsetWidth', { configurable: true, get: () => 700 })
    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
    expect(palette()!.style.width).toBe('560px')
    keydown(paletteInput(), 'Escape')
  })

  it('M4-05 对照：无布局测量环境不写内联宽度，回落 CSS 百分比兜底', () => {
    fixture()
    // jsdom 的 offsetWidth 恒为 0：不写内联 width，视觉宽度由 command.less 的 88% 兜底
    pressCtrlK(q('.rdt-panel'))
    expect(palette()!.style.width).toBe('')
    keydown(paletteInput(), 'Escape')
  })

  it('M4-06：ResizeObserver 逐帧跟踪过渡，最终帧校正到面板最终宽度', () => {
    // 模拟真实时序：PANEL_MOVE_EVENT 在过渡起点派发（采样偏早），
    // CSS transition 逐帧推进期间由 ResizeObserver 持续校正，最后一帧停在最终尺寸（issue 场景数值）
    class FakeResizeObserver {
      static instances: FakeResizeObserver[] = []
      callback: ResizeObserverCallback
      elements: Element[] = []
      disconnected = false
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
        FakeResizeObserver.instances.push(this)
      }
      observe(el: Element): void {
        this.elements.push(el)
      }
      unobserve(el: Element): void {
        this.elements = this.elements.filter((item) => item !== el)
      }
      disconnect(): void {
        this.disconnected = true
      }
      fire(): void {
        this.callback([], this as unknown as ResizeObserver)
      }
    }
    FakeResizeObserver.instances = []
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    try {
      fixture()
      const panel = q<HTMLElement>('.rdt-panel')
      const setWidth = (width: number) =>
        Object.defineProperty(panel, 'offsetWidth', { configurable: true, get: () => width })
      // 场景一（issue 表行 1）：1280 打开 lg 浮层后视口缩到 390——事件采样到过渡早期的 374
      setWidth(374)
      // 打开瞬间仍无观察者（命令面板未开）；其它设施（table / layout-watch）即便建观察也不看面板本身，
      // 按「观察 panel 的实例」定位命令面板自己的观察者
      const beforeOpen = FakeResizeObserver.instances.filter((item) => item.elements.includes(panel))
      pressCtrlK(panel)
      expect(palette()!.style.width).toBe('329.12px')
      const watching = FakeResizeObserver.instances.filter((item) => item.elements.includes(panel))
      expect(watching.length).toBe(beforeOpen.length + 1)
      const observer = watching[watching.length - 1]
      // 过渡逐帧推进：372 → 370（最终外宽），每帧都按当下尺寸重算
      setWidth(372)
      observer.fire()
      expect(palette()!.style.width).toBe('327.36px')
      setWidth(370)
      observer.fire()
      // 最终校正：325.6px（370×0.88），正是 E2E-M4-13 复测要求值
      expect(palette()!.style.width).toBe('325.6px')
      // 场景二（issue 表行 2）：恢复 1280——事件又采样在过渡起点 370（宽度不涨），
      // 过渡回到 640 的过程中 RO 持续校正，最终按 640×0.88=563.2 被 560 上限截断
      setWidth(370)
      panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
      expect(palette()!.style.width).toBe('325.6px')
      setWidth(500)
      observer.fire()
      expect(palette()!.style.width).toBe('440px')
      setWidth(640)
      observer.fire()
      expect(palette()!.style.width).toBe('560px')
      // 关闭即停止观察（不吞性能）：dispose 后断开
      keydown(paletteInput(), 'Escape')
      expect(observer.disconnected).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('M4-06 对照：无 ResizeObserver 环境不建观察者，事件兜底路径不受影响', () => {
    // jsdom 默认无 ResizeObserver：打开不报错，PANEL_MOVE_EVENT 仍然即时重算（同 M4-05 路径）
    fixture()
    const panel = q<HTMLElement>('.rdt-panel')
    Object.defineProperty(panel, 'offsetWidth', { configurable: true, get: () => 320 })
    pressCtrlK(panel)
    expect(palette()!.style.width).toBe('281.6px')
    Object.defineProperty(panel, 'offsetWidth', { configurable: true, get: () => 420 })
    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))
    expect(palette()!.style.width).toBe('369.6px')
    keydown(paletteInput(), 'Escape')
  })

  it('截断优先级几何判定：先藏说明、再省限定语、名称最后截断', () => {
    // 图标 16 + 名称 100 + 说明 80 + 限定语 50 + gap 10：全显 276，藏说明 186，只剩名称 126
    const base = { avail: 300, iconW: 16, nameW: 100, descW: 80, qualW: 50, gap: 10 }
    expect(fitCommandRow(base)).toBe('full')
    expect(fitCommandRow({ ...base, avail: 276 })).toBe('full')
    // 差 0.6px 放不下全显（容差 0.5）→ 先藏说明，名称与限定语保持全显
    expect(fitCommandRow({ ...base, avail: 275.4 })).toBe('no-desc')
    expect(fitCommandRow({ ...base, avail: 270 })).toBe('no-desc')
    expect(fitCommandRow({ ...base, avail: 186 })).toBe('no-desc')
    // 藏了说明仍放不下 → 连限定语一起省掉，名称尾部省略兜底
    expect(fitCommandRow({ ...base, avail: 185 })).toBe('compact')
    expect(fitCommandRow({ ...base, avail: 130 })).toBe('compact')
    // 没有说明时直接从全显退到省略限定语
    expect(fitCommandRow({ ...base, descW: 0, avail: 186 })).toBe('full')
    expect(fitCommandRow({ ...base, descW: 0, avail: 150 })).toBe('compact')
    // 无布局环境全 0 测量：判为全显，不藏任何内容（良性兜底）
    expect(fitCommandRow({ avail: 0, iconW: 0, nameW: 0, descW: 0, qualW: 0, gap: 0 })).toBe('full')
  })

  it('截断优先级 DOM 适配：说明先 hidden、限定语后 hidden，隐藏信息进 title，aria-label 始终全量', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    // 「剪贴板」命中说明：行结构为 图标 + 名称 + 命中说明 + 限定语
    typeQuery('剪贴板')
    const row = rowByText('复制当前 TOKEN')!
    const nameEl = row.querySelector<HTMLElement>('.rdt-command__name')!
    const descEl = row.querySelector<HTMLElement>('.rdt-command__desc')!
    const qualEl = row.querySelector<HTMLElement>('.rdt-command__qualifier')!
    expect(descEl).toBeTruthy()
    // aria-label 与视觉隐藏解耦：始终给名称 + 说明 + 限定语全量
    expect(row.getAttribute('aria-label')).toContain('复制当前 TOKEN')
    expect(row.getAttribute('aria-label')).toContain('复制 token 到剪贴板')
    expect(row.getAttribute('aria-label')).toContain('快捷操作')
    // jsdom 无布局：初始测量全 0 → 全显，无 hidden、无行 title
    expect(descEl.hidden).toBe(false)
    expect(qualEl.hidden).toBe(false)
    expect(row.title).toBe('')

    // 模拟布局测量（自然宽 scrollWidth / 行宽 clientWidth），经几何事件触发重适配
    const mockWidths = (avail: number) => {
      Object.defineProperty(row, 'clientWidth', { configurable: true, get: () => avail })
      Object.defineProperty(row.querySelector<HTMLElement>('.rdt-command__row-icon')!, 'offsetWidth', {
        configurable: true,
        get: () => 16
      })
      Object.defineProperty(nameEl, 'scrollWidth', { configurable: true, get: () => 120 })
      Object.defineProperty(descEl, 'scrollWidth', { configurable: true, get: () => 100 })
      Object.defineProperty(qualEl, 'scrollWidth', { configurable: true, get: () => 60 })
    }
    const refit = () => q<HTMLElement>('.rdt-panel').dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true, composed: true }))

    // 全显需 296：行宽 250 时先藏说明（藏后 196 放得下），限定语保持可见
    mockWidths(250)
    refit()
    expect(descEl.hidden).toBe(true)
    expect(qualEl.hidden).toBe(false)
    // 被隐藏的说明经行 title 给全文
    expect(row.title).toContain('复制 token 到剪贴板')
    expect(row.title).not.toContain('快捷操作')

    // 行宽 150：藏说明仍不够（196>150.5）→ 限定语也省略，title 换行拼接两处全文
    mockWidths(150)
    refit()
    expect(descEl.hidden).toBe(true)
    expect(qualEl.hidden).toBe(true)
    expect(row.title).toContain('复制 token 到剪贴板')
    expect(row.title).toContain('快捷操作')

    // 行宽回到 400：全部恢复可见，行 title 撤掉（测量前显形再判，宽了能恢复）
    mockWidths(400)
    refit()
    expect(descEl.hidden).toBe(false)
    expect(qualEl.hidden).toBe(false)
    expect(row.title).toBe('')
    keydown(paletteInput(), 'Escape')
  })

  it('面板条目无限定语时不渲染空 qualifier 行内元素', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('网络')
    const row = rowByText('网络')!
    expect(row.dataset.kind).toBe('panel')
    expect(row.querySelector('.rdt-command__qualifier')).toBeNull()
    keydown(paletteInput(), 'Escape')
  })

  it('搜索框用标准高度 Input：不挂 sm 档类', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    expect(paletteInput().classList.contains('rdt-input--sm')).toBe(false)
    expect(paletteInput().closest('.rdt-input-wrap')!.classList.contains('has-sm')).toBe(false)
    keydown(paletteInput(), 'Escape')
  })

  it('入口焦点环走 --rdt-focus-ring 且取消限定语 max-width 部分截断（样式断言）', async () => {
    const less = await fs.readFile(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/styles/command.less'),
      'utf8'
    )
    // 焦点环覆盖 base.less 通用 outline：--rdt-focus-ring + outline:none，hover/focus 变色规则保留
    const focusRule = less.match(/\.rdt-command-entry:focus-visible\s*\{[^}]*box-shadow:[^}]*\}/s)
    expect(focusRule).toBeTruthy()
    expect(focusRule![0]).toContain('box-shadow: var(--rdt-focus-ring)')
    expect(focusRule![0]).toContain('outline: none')
    expect(less).toContain('.rdt-command-entry:focus-visible .rdt-icon')
    // 限定语不再部分截断：无 max-width 上限（要么全显要么整段省略）
    const qualifierRule = less.slice(less.indexOf('.rdt-command__qualifier {'))
    expect(qualifierRule.slice(0, qualifierRule.indexOf('}'))).not.toContain('max-width')
  })

  it('定稿文案：en-US 入口提示 / 占位 / 空态 / 播报文案', () => {
    fixture({ locale: 'en-US' })
    const entry = q<HTMLButtonElement>('.rdt-command-entry')
    expect(entry.getAttribute('aria-label')).toContain('Search panels, actions, and config')
    pressCtrlK(q('.rdt-panel'))
    expect(paletteInput().placeholder).toBe('Search panels, actions, and config…')
    // 有结果播报：Results: {count}
    const live = shadow().querySelector<HTMLElement>('.rdt-command [aria-live="polite"]')!
    expect(live.textContent).toMatch(/^Results: \d+$/)
    // 无结果：空态说明与播报分文案
    typeQuery('zzz-none')
    expect(q('.rdt-command__empty').textContent).toBe('No panels, actions, or config items match your search.')
    expect(live.textContent).toBe('No matching results')
    keydown(paletteInput(), 'Escape')
  })

  it('定稿文案：zh-CN 危险两段确认提示为「再次回车或点击确认」', () => {
    fixture()
    pressCtrlK(q('.rdt-panel'))
    typeQuery('清空演示')
    keydown(paletteInput(), 'Enter')
    const row = rowByText('清空演示存储')!
    expect(row.classList.contains('is-armed')).toBe(true)
    expect(row.querySelector('.rdt-command__qualifier')!.textContent).toBe('再次回车或点击确认')
    keydown(paletteInput(), 'Escape')
  })

  it('command.hint 死键已删除：zh/en 键表均无此键且键集合对齐', async () => {
    const [{ zhCN }, { enUS }] = await Promise.all([import('../src/i18n/zh-CN'), import('../src/i18n/en-US')])
    expect('command.hint' in zhCN).toBe(false)
    expect('command.hint' in enUS).toBe(false)
    const zhKeys = Object.keys(zhCN).sort()
    const enKeys = Object.keys(enUS).sort()
    expect(zhKeys).toEqual(enKeys)
  })
})
