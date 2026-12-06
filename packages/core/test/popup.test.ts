import { expect, it, vi } from 'vitest'
import { ContextMenu, createPopup, definePlugin, mount, MultiSelect, PANEL_MOVE_EVENT, Popover, Select, Tooltip } from '../src/index'
import { PAGE_OVERLAY_HOST_ID } from '../src/ui/page-layer'
import officialStyles from '../src/styles/index.less?inline'
import { click, mountDevtools, press, q, shadow, tick } from './helpers'

function sizeAnchor(anchor: HTMLElement, y = 100) {
  const rect = new DOMRect(20, y, 100, 24)
  vi.spyOn(anchor, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect)
}

it('flips above the anchor and only dismisses the topmost popup', () => {
  const devtools = mountDevtools()
  devtools.open()
  const root = q('.rdt-root')
  const anchor = document.createElement('button')
  root.append(anchor)
  sizeAnchor(anchor, window.innerHeight - 36)
  const first = document.createElement('div')
  const second = document.createElement('div')
  Object.defineProperty(first, 'offsetHeight', { value: 48 })
  const popup1 = createPopup(anchor, first, { matchAnchorWidth: true })
  const popup2 = createPopup(anchor, second)
  try {
    expect(popup1.open()).toBe(true)
    expect(first.parentElement).toBe(root)
    expect(first.dataset.placement).toBe('top')
    expect(first.style.minWidth).toBe('100px')
    expect(popup2.open()).toBe(true)
    second.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    expect(popup2.isOpen()).toBe(true)
    press('Escape', { composed: true }, anchor)
    expect(popup2.isOpen()).toBe(false)
    expect(popup1.isOpen()).toBe(true)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    expect(popup1.isOpen()).toBe(false)
    expect(devtools.isOpen()).toBe(true)
  } finally {
    popup2.dispose()
    popup1.dispose()
  }
})

it('select skips disabled options and clears its detached list on plugin removal', () => {
  const change = vi.fn()
  const devtools = mountDevtools({
    builtinPlugins: false,
    plugins: [definePlugin({
      id: 'select-test',
      title: 'Select test',
      render(container, ctx) {
        const select = mount(Select, {
          ariaLabel: 'Environment',
          value: 'a',
          options: [
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B', disabled: true },
            { value: 'c', label: 'C' }
          ],
          onChange(value) {
            change(value)
            select.setProps({
              ariaLabel: 'Environment',
              value,
              options: [{ value: 'c', label: 'C' }]
            })
          }
        }, container)
        sizeAnchor(select.el)
        ctx.onDispose(() => select.dispose())
      }
    })]
  })
  const trigger = q<HTMLButtonElement>('[role="combobox"]')
  click(trigger)
  expect(shadow().querySelector('[role="listbox"]')).toBeNull()
  devtools.open()
  press('ArrowDown', { composed: true }, trigger)
  const list = q('[role="listbox"]')
  click(list.children[1])
  expect(change).not.toHaveBeenCalled()
  press('ArrowDown', { composed: true }, trigger)
  expect(trigger.getAttribute('aria-activedescendant')).toBe(list.children[2].id)
  press('Enter', { composed: true }, trigger)
  expect(change).toHaveBeenCalledWith('c')
  expect(trigger.textContent).toBe('C')
  expect(list.isConnected).toBe(false)
  click(trigger)
  expect(list.isConnected).toBe(true)
  devtools.removePlugin('select-test')
  expect(list.isConnected).toBe(false)
})

it('filters grouped options and toggles multiple values without closing the list', () => {
  mountDevtools().open()
  const change = vi.fn()
  const select = mount(MultiSelect, {
    ariaLabel: 'Services', searchable: true, clearable: true, onChange: change,
    defaultValue: ['api'],
    options: [
      { value: 'api', label: 'API', group: 'Backend' },
      { value: 'worker', label: 'Worker', group: 'Backend' },
      { value: 'web', label: 'Web', group: 'Frontend' }
    ]
  }, q<HTMLElement>('.rdt-root'))
  sizeAnchor(select.el)
  try {
    select.el.click()
    const search = q<HTMLInputElement>('.rdt-select-search')
    expect(shadow().activeElement).toBe(search)
    expect(q('[role="listbox"]').getAttribute('aria-multiselectable')).toBe('true')
    search.value = 'WORK'
    search.dispatchEvent(new Event('input'))
    expect(shadow().querySelector('[aria-label="Frontend"]')).toBeNull()
    expect(q('.rdt-select-popup [role="group"]').getAttribute('aria-label')).toBe('Backend')
    press('Enter', { composed: true }, search)
    expect(change).toHaveBeenLastCalledWith(['api', 'worker'])
    expect(q('[role="option"]').getAttribute('aria-selected')).toBe('true')
    q<HTMLButtonElement>('.rdt-select-clear').click()
    expect(change).toHaveBeenLastCalledWith([])
    expect(shadow().activeElement).toBe(select.el)
    expect(select.el.getAttribute('aria-expanded')).toBe('false')
  } finally {
    select.dispose()
  }
})

it('clears a controlled single select via a distinct event', () => {
  mountDevtools().open()
  const change = vi.fn()
  const clear = vi.fn()
  const props = {
    ariaLabel: 'Service', clearable: true, value: 'api',
    options: [{ value: 'api', label: 'API' }], onClear: clear, onChange: change
  }
  const select = mount(Select, props, q<HTMLElement>('.rdt-root'))
  try {
    press('Delete', { composed: true }, select.el)
    expect(clear).toHaveBeenCalledOnce()
    expect(change).toHaveBeenCalledWith(null)
    expect(select.el.textContent).toBe('API')
    select.setProps({ ...props, value: null })
    expect(select.el.textContent).toBe('—')
  } finally {
    select.dispose()
  }
})

it('tooltip shows on focus, associates its description and dismisses with Escape', () => {
  const devtools = mountDevtools()
  devtools.open()
  const tooltip = mount(Tooltip, { label: 'Help', text: 'Filter by status' }, q<HTMLElement>('.rdt-root'))
  sizeAnchor(tooltip.el)
  try {
    tooltip.el.focus()
    const content = q('[role="tooltip"]')
    expect(content.textContent).toBe('Filter by status')
    expect(tooltip.el.getAttribute('aria-describedby')).toBe(content.id)
    press('Escape', { composed: true }, tooltip.el)
    expect(content.isConnected).toBe(false)
    expect(tooltip.el.hasAttribute('aria-describedby')).toBe(false)
    expect(devtools.isOpen()).toBe(true)
  } finally {
    tooltip.dispose()
  }
})

it('popover retains its interactive content and returns focus after Escape', () => {
  mountDevtools().open()
  const input = document.createElement('input')
  const popover = mount(Popover, { label: 'Filter', content: input, closeOnOutside: false }, q<HTMLElement>('.rdt-root'))
  sizeAnchor(popover.el)
  try {
    click(popover.el)
    input.focus()
    input.value = 'draft'
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    expect(shadow().activeElement).toBe(input)
    press('Escape', { composed: true }, input)
    expect(shadow().activeElement).toBe(popover.el)
    expect(input.isConnected).toBe(false)
    click(popover.el)
    expect(q('.rdt-popover input')).toBe(input)
    expect(input.value).toBe('draft')
    expect(q('.rdt-popover').classList.contains('has-title')).toBe(false)
    popover.patchProps({ title: 'Filter Settings' })
    expect(q('.rdt-popover').classList.contains('has-title')).toBe(true)
    expect(q('.rdt-popover__head .rdt-popover__title').textContent).toBe('Filter Settings')
    expect(q('.rdt-popover__head button')).not.toBeNull()
  } finally {
    popover.dispose()
  }
})

it('positions context menus at the cursor and skips disabled items during keyboard navigation', () => {
  mountDevtools().open()
  const select = vi.fn()
  const menu = mount(ContextMenu, {
    label: 'Actions',
    items: [
      { value: 'copy', label: 'Copy' },
      { divider: true },
      { value: 'disabled', label: 'Disabled', disabled: true },
      { value: 'clear', label: 'Clear', danger: true }
    ],
    onSelect: select
  }, q<HTMLElement>('.rdt-root'))
  sizeAnchor(menu.el)
  try {
    menu.el.dispatchEvent(new MouseEvent('contextmenu', {
      clientX: 210, clientY: 140, bubbles: true, cancelable: true
    }))
    const popup = q<HTMLElement>('[role="menu"]')
    const first = q<HTMLButtonElement>('[data-value="copy"]')
    const last = q<HTMLButtonElement>('[data-value="clear"]')
    expect(popup.style.left).toBe('210px')
    expect(shadow().activeElement).toBe(first)
    press('ArrowDown', { composed: true }, first)
    expect(shadow().activeElement).toBe(last)
    last.click()
    expect(select).toHaveBeenCalledWith('clear')
    expect(popup.isConnected).toBe(false)
    expect(shadow().activeElement).toBe(menu.el)
  } finally {
    menu.dispose()
  }
})

it('merges non-contiguous option groups and collapses multi-select overflow', () => {
  mountDevtools().open()
  const select = mount(MultiSelect, {
    ariaLabel: 'Services',
    defaultValue: ['api', 'web', 'worker'],
    options: [
      { value: 'api', label: 'API', group: 'Backend' },
      { value: 'web', label: 'Web', group: 'Frontend' },
      { value: 'worker', label: 'Worker', group: 'Backend' }
    ]
  }, q<HTMLElement>('.rdt-root'))
  sizeAnchor(select.el)
  try {
    expect(select.el.textContent).toContain('已选 3 项')
    select.el.click()
    const groups = [...shadow().querySelectorAll('.rdt-select-popup [role="group"]')]
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual(['Backend', 'Frontend'])
    expect(groups[0].querySelectorAll('[role="option"]')).toHaveLength(2)
  } finally {
    select.dispose()
  }
})

it('opens overlays from a custom trigger and honors controlled open state', () => {
  const opened = vi.fn()
  mountDevtools().open()
  const trigger = document.createElement('button')
  trigger.textContent = 'Custom'
  q<HTMLElement>('.rdt-root').append(trigger)
  sizeAnchor(trigger)
  const tooltip = mount(Tooltip, { trigger, text: 'Hint', open: false, onOpenChange: opened }, q<HTMLElement>('.rdt-root'))
  try {
    trigger.dispatchEvent(new FocusEvent('focus', { bubbles: true }))
    expect(opened).toHaveBeenCalledWith(true)
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
    tooltip.patchProps({ open: true })
    expect(q('[role="tooltip"]').textContent).toBe('Hint')
    expect(trigger.getAttribute('aria-describedby')).toBeTruthy()
    expect(trigger.textContent).toBe('Custom')
  } finally {
    tooltip.dispose()
  }
})

it('attaches a context menu to a wrapped region without moving it', () => {
  mountDevtools().open()
  const select = vi.fn()
  const row = document.createElement('div')
  row.textContent = 'Row'
  const root = q<HTMLElement>('.rdt-root')
  root.append(row)
  sizeAnchor(row)
  const menu = mount(ContextMenu, { trigger: row, items: [{ value: 'copy', label: 'Copy' }], onSelect: select }, root)
  try {
    expect(row.parentElement).toBe(root)
    expect(menu.el).toBe(row)
    row.dispatchEvent(new MouseEvent('contextmenu', { clientX: 180, clientY: 90, bubbles: true, cancelable: true }))
    expect(q('[role="menu"]')).toBeTruthy()
    q<HTMLButtonElement>('[data-value="copy"]').click()
    expect(select).toHaveBeenCalledWith('copy')
    menu.dispose()
    expect(row.isConnected).toBe(true)
    expect(row.parentElement).toBe(root)
  } finally {
    row.remove()
  }
})

it('opens a controlled context menu at the remembered pointer position', () => {
  const opened = vi.fn()
  mountDevtools().open()
  const row = document.createElement('div')
  row.textContent = 'Row'
  const root = q<HTMLElement>('.rdt-root')
  root.append(row)
  sizeAnchor(row)
  const menu = mount(ContextMenu, {
    trigger: row,
    items: [{ value: 'copy', label: 'Copy' }],
    open: false,
    onOpenChange: opened
  }, root)
  try {
    row.dispatchEvent(new MouseEvent('contextmenu', {
      clientX: 210, clientY: 140, bubbles: true, cancelable: true
    }))
    expect(opened).toHaveBeenCalledWith(true)
    expect(shadow().querySelector('[role="menu"]')).toBeNull()
    menu.patchProps({ open: true })
    const popup = q<HTMLElement>('[role="menu"]')
    expect(popup.style.left).toBe('210px')
  } finally {
    menu.dispose()
    row.remove()
  }
})

it('wraps a non-element trigger and labels it, and keeps hover tooltips on a delay', () => {
  vi.useFakeTimers()
  mountDevtools().open()
  const root = q<HTMLElement>('.rdt-root')
  const text = document.createTextNode('Hint host')
  const holder = document.createElement('span')
  holder.append(text)
  root.append(holder)
  const tooltip = mount(Tooltip, { trigger: text, text: 'Delayed', label: 'Help', delay: 300 }, root)
  sizeAnchor(tooltip.el)
  try {
    expect(tooltip.el.classList.contains('rdt-overlay-trigger')).toBe(true)
    expect(tooltip.el.textContent).toContain('Hint host')
    expect(tooltip.el.getAttribute('aria-label')).toBe('Help')
    tooltip.el.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'touch' }))
    vi.advanceTimersByTime(400)
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
    tooltip.el.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
    vi.advanceTimersByTime(300)
    const content = q('[role="tooltip"]')
    expect(content.textContent).toBe('Delayed')
    content.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }))
    tooltip.el.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
    vi.advanceTimersByTime(200)
    expect(content.isConnected).toBe(true)
    content.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
    vi.advanceTimersByTime(120)
    expect(content.isConnected).toBe(false)
    tooltip.patchProps({ text: '' })
    tooltip.el.dispatchEvent(new FocusEvent('focus', { bubbles: true }))
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
  } finally {
    tooltip.dispose()
    holder.remove()
    vi.useRealTimers()
  }
})

it('侧栏图标 Tooltip（dismiss: immediate）离开指针即刻收起，默认 Tooltip 仍保留 120ms', () => {
  vi.useFakeTimers()
  mountDevtools().open()
  const root = q<HTMLElement>('.rdt-root')
  const icon = document.createElement('button')
  icon.textContent = '网络'
  root.append(icon)
  sizeAnchor(icon)
  const rail = mount(Tooltip, { trigger: icon, text: '网络', delay: 0, placement: 'right', dismiss: 'immediate' } as any, root)
  try {
    icon.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
    expect(q('[role="tooltip"]').textContent).toBe('网络')
    icon.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
  } finally {
    rail.dispose()
    icon.remove()
    vi.useRealTimers()
  }
})

it('侧栏图标 Tooltip（immediate）指针穿过图标与提示层之间的连接区时保持显示，完全离开才收起', () => {
  mountDevtools().open()
  const root = q<HTMLElement>('.rdt-root')
  const icon = document.createElement('button')
  icon.textContent = '网络'
  root.append(icon)
  sizeAnchor(icon)
  const rail = mount(Tooltip, { trigger: icon, text: '网络', delay: 0, placement: 'right', dismiss: 'immediate' } as any, root)
  try {
    icon.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
    const tip = q('[role="tooltip"]')
    // 图标右缘 x=120，提示层左缘 x=124：中间 4px 为连接区
    vi.spyOn(tip, 'getBoundingClientRect').mockReturnValue(new DOMRect(124, 100, 80, 24))
    icon.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, clientX: 122, clientY: 112 }))
    expect(shadow().querySelector('[role="tooltip"]')).not.toBeNull()
    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 150, clientY: 112 }))
    expect(shadow().querySelector('[role="tooltip"]')).not.toBeNull()
    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 300 }))
    expect(shadow().querySelector('[role="tooltip"]')).toBeNull()
  } finally {
    rail.dispose()
    icon.remove()
  }
})

it('侧栏式 Tooltip 同时只保留一条，指针进入下一项时立刻收起上一条', () => {
  mountDevtools().open()
  const root = q<HTMLElement>('.rdt-root')
  const first = document.createElement('button')
  first.textContent = '网络'
  const second = document.createElement('button')
  second.textContent = '日志'
  root.append(first, second)
  const tipA = mount(Tooltip, { trigger: first, text: '网络', delay: 0, placement: 'right' }, root)
  const tipB = mount(Tooltip, { trigger: second, text: '日志', delay: 0, placement: 'right' }, root)
  sizeAnchor(first)
  sizeAnchor(second, 140)
  try {
    first.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
    expect(q('[role="tooltip"]').textContent).toBe('网络')
    first.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
    second.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
    const tips = [...shadow().querySelectorAll('[role="tooltip"]')]
    expect(tips).toHaveLength(1)
    expect(tips[0].textContent).toBe('日志')
  } finally {
    tipA.dispose()
    tipB.dispose()
    first.remove()
    second.remove()
  }
})

it('opens a default context menu from click and keyboard, and ignores disabled items', () => {
  const select = vi.fn()
  mountDevtools().open()
  const menu = mount(ContextMenu, {
    label: 'Actions',
    items: [
      { value: 'copy', label: 'Copy' },
      { value: 'disabled', label: 'Disabled', disabled: true },
      { value: 'clear', label: 'Clear' }
    ],
    onSelect: select
  }, q<HTMLElement>('.rdt-root'))
  sizeAnchor(menu.el)
  try {
    menu.el.click()
    expect(q('[role="menu"]')).toBeTruthy()
    expect(shadow().activeElement).toBe(q('[data-value="copy"]'))
    q<HTMLButtonElement>('[data-value="disabled"]').click()
    expect(select).not.toHaveBeenCalled()
    expect(q('[role="menu"]')).toBeTruthy()
    press('End', { composed: true }, q('[role="menu"]'))
    expect(shadow().activeElement).toBe(q('[data-value="clear"]'))
    press('Home', { composed: true }, q('[role="menu"]'))
    expect(shadow().activeElement).toBe(q('[data-value="copy"]'))
    press('Tab', { composed: true }, q('[role="menu"]'))
    expect(shadow().querySelector('[role="menu"]')).toBeNull()
    expect(shadow().activeElement).toBe(menu.el)
    press('ArrowUp', {}, menu.el)
    expect(shadow().activeElement).toBe(q('[data-value="clear"]'))
    press('Escape', { composed: true }, q('[role="menu"]'))
    press('F10', { shiftKey: true }, menu.el)
    expect(q('[role="menu"]')).toBeTruthy()
    press('Escape', { composed: true }, q('[role="menu"]'))
    menu.el.dispatchEvent(new MouseEvent('contextmenu', {
      clientX: 0, clientY: 0, bubbles: true, cancelable: true
    }))
    expect(q('[role="menu"]')).toBeTruthy()
  } finally {
    menu.dispose()
  }
})

it('mounts a popup on a light-DOM root or the official page overlay, and tracks layout without a resident rAF loop', async () => {
  const root = document.createElement('div')
  root.className = 'rdt-root'
  const panel = document.createElement('div')
  panel.className = 'rdt-panel is-open'
  const anchor = document.createElement('button')
  panel.append(anchor)
  root.append(panel)
  document.body.append(root)
  sizeAnchor(anchor)
  const content = document.createElement('div')
  const popup = createPopup(anchor, content)
  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  try {
    expect(popup.open()).toBe(true)
    expect(content.parentElement).toBe(root)
    expect(queued).toHaveLength(0)
    await tick(16)
    expect(queued).toHaveLength(0)

    document.dispatchEvent(new Event('scroll'))
    expect(queued).toHaveLength(1)
    queued.shift()!(0)
    expect(popup.isOpen()).toBe(true)
    expect(queued).toHaveLength(0)

    panel.dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true }))
    expect(queued).toHaveLength(1)
    queued.shift()!(0)
    expect(queued).toHaveLength(0)

    popup.close()
    const loose = document.createElement('button')
    document.body.append(loose)
    sizeAnchor(loose)
    const bodyContent = document.createElement('div')
    const bodyPopup = createPopup(loose, bodyContent)
    expect(bodyPopup.open()).toBe(true)
    const pageHost = document.getElementById(PAGE_OVERLAY_HOST_ID)
    expect(pageHost?.shadowRoot).toBeTruthy()
    expect(bodyContent.parentElement).toBe(pageHost!.shadowRoot!.querySelector('.rdt-root'))
    expect(bodyContent.classList.contains('rdt-popup')).toBe(true)
    expect(pageHost!.shadowRoot!.querySelector('style')?.textContent).toBe(officialStyles)
    expect(getComputedStyle(pageHost!).position).toBe('fixed')
    expect(getComputedStyle(pageHost!).pointerEvents).toBe('none')
    bodyPopup.dispose()
    loose.remove()

    const dialog = document.createElement('dialog')
    dialog.className = 'rdt-dialog'
    dialog.open = true
    const dialogAnchor = document.createElement('button')
    dialog.append(dialogAnchor)
    document.body.append(dialog)
    sizeAnchor(dialogAnchor)
    const dialogContent = document.createElement('div')
    const dialogPopup = createPopup(dialogAnchor, dialogContent)
    expect(dialogPopup.open()).toBe(true)
    expect(dialogContent.parentElement).toBe(dialog)
    dialogPopup.dispose()
    dialog.remove()
  } finally {
    popup.dispose()
    raf.mockRestore()
    root.remove()
  }
})


it('closes an open popup when the DevTools panel closes', () => {
  const devtools = mountDevtools({ storagePrefix: 'popup-close-with-panel' })
  devtools.open()
  const select = mount(Select, {
    ariaLabel: '演示环境',
    defaultValue: 'local',
    options: [
      { value: 'local', label: '本地' },
      { value: 'preview', label: '预览' }
    ]
  }, q<HTMLElement>('.rdt-panel'))
  sizeAnchor(select.el)
  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  try {
    select.el.click()
    expect(q('[role="listbox"]')).toBeTruthy()
    devtools.close()
    expect(devtools.isOpen()).toBe(false)
    expect(queued.length).toBeGreaterThan(0)
    while (queued.length) queued.shift()!(0)
    expect(shadow().querySelector('[role="listbox"]')).toBeNull()
  } finally {
    raf.mockRestore()
    select.dispose()
  }
})

it('keeps an anchored popup open and tracking while the panel header is dragged', () => {
  const devtools = mountDevtools({ storagePrefix: 'popup-follow-header-drag' })
  devtools.open()
  const select = mount(Select, {
    ariaLabel: '演示环境',
    defaultValue: 'local',
    options: [
      { value: 'local', label: '本地' },
      { value: 'preview', label: '预览' }
    ]
  }, q<HTMLElement>('.rdt-panel'))
  sizeAnchor(select.el)
  const queued: FrameRequestCallback[] = []
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb)
    return queued.length
  })
  try {
    select.el.click()
    expect(q('[role="listbox"]')).toBeTruthy()
    const header = q<HTMLElement>('.rdt-panel__header')
    header.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0, clientX: 24, clientY: 12 }))
    expect(shadow().querySelector('[role="listbox"]')).not.toBeNull()
    q<HTMLElement>('.rdt-panel').dispatchEvent(new Event(PANEL_MOVE_EVENT, { bubbles: true }))
    expect(queued.length).toBeGreaterThan(0)
    while (queued.length) queued.shift()!(0)
    expect(shadow().querySelector('[role="listbox"]')).not.toBeNull()
    header.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0, clientX: 80, clientY: 16 }))
    expect(shadow().querySelector('[role="listbox"]')).not.toBeNull()
  } finally {
    raf.mockRestore()
    select.dispose()
    devtools.destroy()
  }
})
