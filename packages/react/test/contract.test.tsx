import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import {
  RdtButton, RdtCheckbox, RdtCheckboxGroup, RdtCodeEditor, RdtContextMenu, RdtDatePicker, RdtDialog, RdtEmpty,
  RdtField, RdtInput, RdtJsonView, RdtKeyValue, RdtMascot, RdtMultiSelect, RdtPopover, RdtRadio, RdtRadioGroup, RdtScrollArea,
  RdtSection, RdtSegmented, RdtSegmentedTabs, RdtSelect, RdtSideNav, RdtSplitter, RdtStatusBar, RdtSwitch, RdtTable, RdtTabs, RdtTag, RdtTextarea,
  RdtTitleBar, RdtToolbar, RdtTooltip, RdtWindowControls
} from '../src/index'

let container: HTMLDivElement | null = null
let root: Root | null = null

function render(node: ReactNode): HTMLDivElement {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => { root!.render(node) })
  return container
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  container = null
  root = null
  document.body.innerHTML = ''
})

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]

it('covers official React wrappers with props, slots and events', () => {
  const inputEvents: string[] = []
  const segmentedEvents: string[] = []
  const switchEvents: boolean[] = []
  const node = render(
    <div>
      <RdtButton label="Go" className="probe-btn" />
      <RdtInput placeholder="filter" clearable defaultValue="x" className="probe-input" onInput={(value: string) => inputEvents.push(value)} />
      <RdtTextarea defaultValue="note" rows={3} ariaLabel="备注" />
      <RdtTag text="稳定" tone="ok" />
      <RdtSegmented items={options} defaultValue="a" ariaLabel="视图" onChange={(value: string) => segmentedEvents.push(value)} />
      <RdtSwitch ariaLabel="开关" defaultValue onChange={(value: boolean) => switchEvents.push(value)} />
      <RdtCheckbox label="缓存" />
      <RdtRadio label="标准" name="mode" />
      <RdtRadioGroup label="环境" options={options} defaultValue="a" />
      <RdtCheckboxGroup label="多选环境" options={options} defaultValue={['a']} />
      <RdtSelect ariaLabel="状态" options={options} defaultValue="a" />
      <RdtMultiSelect ariaLabel="多选" options={options} defaultValue={['a']} />
      <RdtTooltip label="提示" text="悬停" />
      <RdtPopover label="属性" content="弹层内容" />
      <RdtContextMenu label="菜单" items={[{ value: 'edit', label: '编辑' }]} />
      <RdtTable ariaLabel="表" columns={[{ key: 'id', title: 'ID' }]} rows={[{ id: 1 }]} />
      <RdtJsonView value={{ a: 1 }} />
      <RdtKeyValue items={[{ key: 'status', value: 200 }]} compact />
      <RdtTabs items={[{ key: 'one', label: 'One', content: '面板' }]} />
      <RdtSegmentedTabs items={[{ key: 'overview', label: '概览', badge: 2 }, { key: 'headers', label: '头信息' }]} defaultActiveKey="overview" />
      <RdtToolbar title="工具">主体</RdtToolbar>
      <RdtSection title="区块">内容</RdtSection>
      <RdtField label="字段"><RdtSwitch ariaLabel="字段开关" /></RdtField>
      <RdtScrollArea ariaLabel="滚动">滚动内容</RdtScrollArea>
      <RdtSplitter height={80} second="右">左</RdtSplitter>
      <RdtStatusBar status="就绪" />
      <RdtTitleBar appName="App" envLabel="本地" />
      <RdtWindowControls maximized={false} />
      {/* @ts-expect-error 缩小已移除（交互设计 6.2），传入 collapsed 应报类型错误 */}
      <RdtWindowControls collapsed={false} />
      <RdtSideNav ariaLabel="导航" />
      <RdtMascot avatar="faye" size={48} shadow />
      <RdtEmpty text="暂无" compact />
      <RdtDialog label="打开" title="标题">正文</RdtDialog>
      <RdtDatePicker ariaLabel="日期" />
      <RdtCodeEditor code={'{"a":1}'} language="json" toolbar={false} />
    </div>
  )

  expect(node.querySelector('.probe-btn')?.classList.contains('rdt-btn')).toBe(true)
  expect(node.querySelector('.rdt-input')).not.toBeNull()
  expect(node.querySelector('textarea.rdt-textarea')).not.toBeNull()
  expect(node.querySelector('.rdt-tag--ok')?.textContent).toBe('稳定')
  expect(node.querySelector('.rdt-segmented')).not.toBeNull()
  expect(node.querySelector('[role="switch"]')).not.toBeNull()
  expect(node.querySelectorAll('fieldset').length).toBeGreaterThanOrEqual(2)
  expect(node.querySelector('.rdt-table')).not.toBeNull()
  expect(node.querySelector('.rdt-json-view')).not.toBeNull()
  expect(node.querySelector('.rdt-key-value')?.classList.contains('is-compact')).toBe(true)
  expect(node.querySelector('.rdt-tabs')).not.toBeNull()
  expect(node.querySelector('.rdt-layout-bar:not(.rdt-layout-bar--status)')).not.toBeNull()
  expect(node.querySelector('.rdt-layout-section')).not.toBeNull()
  expect(node.querySelector('.rdt-field')).not.toBeNull()
  expect(node.querySelector('.rdt-scroll')).not.toBeNull()
  expect(node.querySelector('.rdt-splitter')).not.toBeNull()
  expect(node.querySelector('.rdt-layout-bar--status')?.textContent).toContain('就绪')
  expect(node.querySelector('.rdt-title-bar')).not.toBeNull()
  expect(node.querySelector('.rdt-window-controls')).not.toBeNull()
  expect(node.querySelector('.rdt-rail')).not.toBeNull()
  expect(node.querySelector('.rdt-mascot-host')).not.toBeNull()
  expect(node.querySelector('.rdt-empty--compact')?.textContent).toContain('暂无')
  expect(node.querySelector('.rdt-dialog-trigger')).not.toBeNull()
  expect(node.querySelector('.rdt-code-editor')?.classList.contains('is-bare')).toBe(true)
  expect(node.querySelectorAll('.rdt-select-trigger').length).toBeGreaterThanOrEqual(2)

  const field = node.querySelector<HTMLInputElement>('.probe-input input, .rdt-input-wrap input')!
  act(() => {
    field.value = 'ab'
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(inputEvents).toContain('ab')

  act(() => { node.querySelectorAll<HTMLButtonElement>('.rdt-segmented__item')[1].click() })
  expect(segmentedEvents).toContain('b')

  act(() => { node.querySelectorAll<HTMLElement>('[role="switch"]')[0].click() })
  expect(switchEvents).toContain(false)
})

it('Table 表头可见列设置按钮、右键与表头 Shift+F10 随 React 包装透传，columnSettings=false 关闭全部入口', () => {
  const columns = [{ key: 'a', title: 'A', sortable: true }, { key: 'b', title: 'B' }]
  const rows = [{ id: 1, a: 1, b: 2 }]
  const node = render(
    <div className="rdt-root">
      <RdtTable ariaLabel="表一" columns={columns} rows={rows} />
      <RdtTable ariaLabel="表二" columns={columns} rows={rows} columnSettings={false} />
    </div>
  )
  const tables = [...node.querySelectorAll<HTMLElement>('.rdt-table')]
  expect(tables).toHaveLength(2)
  const [enabled, off] = tables
  ;(enabled as HTMLElement & { getClientRects(): DOMRectList }).getClientRects = () => [new DOMRect(0, 0, 200, 60)] as unknown as DOMRectList
  const menu = () => node.querySelector<HTMLElement>('.rdt-table__column-menu')
  const escape = (target: EventTarget) => target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
  expect(enabled.querySelector<HTMLButtonElement>('.rdt-table__settings-btn[aria-label="列设置"]')?.hidden).toBe(false)
  expect(off.querySelector<HTMLButtonElement>('.rdt-table__settings-btn[aria-label="列设置"]')?.hidden).toBe(true)
  // 右键入口
  const contextOpen = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 })
  act(() => { enabled.querySelector('th[data-key="b"]')!.dispatchEvent(contextOpen) })
  expect(contextOpen.defaultPrevented).toBe(true)
  expect(menu()).not.toBeNull()
  act(() => { escape(document.activeElement!) })
  // 表头整行一个停靠点；方向键到不可排序列后 Shift+F10
  // 右键关闭后焦点回到 b，停靠点随焦点移动，整行仍只有一个停靠点
  expect([...enabled.querySelectorAll('thead th[tabindex="0"]')]).toEqual([enabled.querySelector('th[data-key="b"]')])
  const first = enabled.querySelector<HTMLElement>('th[data-key="a"]')!
  expect(first.getAttribute('aria-description')).toBe('右键或 Shift+F10 打开列设置')
  act(() => {
    first.focus()
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  })
  const second = enabled.querySelector<HTMLElement>('th[data-key="b"]')!
  expect(document.activeElement).toBe(second)
  act(() => { second.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true })) })
  expect(menu()).not.toBeNull()
  expect(document.activeElement).toBe(menu()!.querySelector('input'))
  act(() => { escape(document.activeElement!) })
  expect(menu()).toBeNull()
  expect(document.activeElement).toBe(enabled.querySelector('th[data-key="b"]'))
  // columnSettings=false：右键、快捷键一并关闭
  const contextMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
  off.querySelector('th')!.dispatchEvent(contextMenu)
  expect(contextMenu.defaultPrevented).toBe(false)
  expect(menu()).toBeNull()
  const offHeader = off.querySelector<HTMLElement>('thead th')!
  act(() => {
    offHeader.focus()
    offHeader.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
  })
  expect(menu()).toBeNull()
})

it('Table 虚拟滚动、填充列、不可拖/不可隐藏、行键盘激活与 rowClass 随 React 包装透传', () => {
  const clicks: unknown[] = []
  const rows = Array.from({ length: 300 }, (_, id) => ({ id, url: `/r/${id}`, ok: id % 2 === 0 }))
  const node = render(
    <div className="rdt-root">
      <RdtTable
        ariaLabel="虚拟"
        rows={rows}
        columns={[
          { key: 'id', title: 'ID', width: '56px' },
          { key: 'url', title: '路径', fill: true, minWidth: 120 },
          { key: 'ok', title: '操作', width: '64px', resizable: false, hideable: false }
        ]}
        virtual={{ rowHeight: 24, overscan: 2 }}
        maxHeight={240}
        rowClass={(row) => (row.ok ? undefined : 'is-failed')}
        onRowClick={(key) => clicks.push(key)}
      />
    </div>
  )
  const table = node.querySelector<HTMLElement>('.rdt-table')!
  expect(table.classList.contains('is-virtual')).toBe(true)
  expect(table.querySelectorAll('tbody tr[data-row-key]').length).toBeLessThan(40)
  expect([...table.querySelectorAll<HTMLElement>('.rdt-table__resizer')].map((item) => item.dataset.key)).toEqual(['id', 'url'])
  const row = table.querySelector<HTMLElement>('tbody tr[data-row-key="1"]')!
  expect(row.classList.contains('is-failed')).toBe(true)
  // M4 起数据行为 roving tabindex：首行是唯一 Tab 停靠点，其余行 -1；聚焦行上 Enter 仍触发行点击
  expect(table.querySelector<HTMLElement>('tbody tr[data-row-key="0"]')!.getAttribute('tabindex')).toBe('0')
  expect(row.getAttribute('tabindex')).toBe('-1')
  act(() => { row.focus() })
  act(() => { row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) })
  expect(clicks).toEqual([1])
})

it('N-B JsonView 复制反馈与 N-A 禁用 Switch 状态随 React 包装透传', async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
  const writeText = vi.fn(async (text: string) => { if (text === 'fail') throw new Error('clipboard denied') })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) })
  const copies: Array<{ text: string; ok: boolean }> = []
  try {
    const node = render(
      <div className="rdt-root">
        <RdtJsonView value="test value" onCopy={(result: { text: string; ok: boolean }) => copies.push(result)} />
        <RdtJsonView value="fail" onCopy={(result: { text: string; ok: boolean }) => copies.push(result)} />
        <RdtSwitch ariaLabel="禁用开关（关）" disabled />
        <RdtSwitch ariaLabel="禁用开关（开）" defaultValue disabled />
      </div>
    )
    const views = [...node.querySelectorAll<HTMLElement>('.rdt-json-view')]
    expect(views).toHaveLength(2)
    const shown = (button: HTMLButtonElement) => button.querySelector('.rdt-btn__label:not([aria-hidden="true"])')?.textContent
    const success = views[0].querySelector<HTMLButtonElement>('button[aria-label="复制值"]')!
    const failure = views[1].querySelector<HTMLButtonElement>('button[aria-label="复制值"]')!
    act(() => { success.click() })
    await vi.waitFor(() => {
      expect(shown(success)).toBe('已复制')
      expect(views[0].querySelector('[role="status"]')?.textContent).toBe('已复制值')
    }, { timeout: 2000 })
    expect(success.getAttribute('aria-label')).toBe('复制值')
    expect(success.classList.contains('is-copied')).toBe(true)
    act(() => { failure.click() })
    await vi.waitFor(() => {
      expect(shown(failure)).toBe('复制失败')
      expect(views[1].querySelector('[role="status"]')?.textContent).toBe('复制失败')
    }, { timeout: 2000 })
    expect(failure.classList.contains('is-copy-failed')).toBe(true)
    expect(writeText.mock.calls).toEqual([['test value'], ['fail']])
    expect(copies).toEqual([{ text: 'test value', ok: true }, { text: 'fail', ok: false }])

    const off = node.querySelector<HTMLButtonElement>('button[aria-label="禁用开关（关）"]')!
    const on = node.querySelector<HTMLButtonElement>('button[aria-label="禁用开关（开）"]')!
    expect(off.disabled && on.disabled).toBe(true)
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(on.getAttribute('aria-checked')).toBe('true')
    expect(on.classList.contains('is-readonly')).toBe(false)
    expect(on.getAttribute('aria-readonly')).toBe('false')
    expect(off.matches(':disabled:not([aria-checked="true"])')).toBe(true)
    expect(on.matches(':disabled:not([aria-checked="true"])')).toBe(false)
    act(() => { off.click() })
    act(() => { on.click() })
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(on.getAttribute('aria-checked')).toBe('true')
  } finally {
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
    if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
    else Reflect.deleteProperty(document, 'execCommand')
  }
})
