import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it, vi } from 'vitest'
import { empty, Empty, field, Field, mount, ScrollArea, Section, StatusBar, Splitter, Toolbar } from '../src/index'
import { press } from './helpers'

it('preserves legacy field and empty signatures and accepts new options', () => {
  expect(field('Name', document.createElement('input'), 'Required').textContent).toContain('Required')
  expect(field('Name', document.createElement('input'), { error: 'Invalid' })
    .querySelector('.rdt-field__error')?.textContent).toBe('Invalid')
  expect(empty('No results', 'search').querySelector('svg')).not.toBeNull()
  const retry = document.createElement('button')
  expect(empty('No results', { action: retry }).querySelector('button')).toBe(retry)
})

it('updates a section without resetting its disclosure or replacing its content', () => {
  const input = document.createElement('input')
  const props = { title: 'Filters', content: input, collapsible: true, defaultOpen: false }
  const section = mount(Section, props)
  const details = section.el.querySelector('details')!
  expect(details.open).toBe(false)
  details.open = true
  input.value = 'query'
  section.setProps({ ...props, title: 'Search' })
  expect(details.open).toBe(true)
  expect(details.querySelector('summary')?.textContent).toBe('Search')
  expect(details.querySelector('input')).toBe(input)
  expect(input.value).toBe('query')
  section.dispose()
})

it('clamps keyboard and pointer resizing and stops an active drag on disposal', () => {
  const onResize = vi.fn()
  const split = mount(Splitter, { defaultSize: 40, minSize: 25, maxSize: 75, onResize }, document.body)
  const handle = split.el.querySelector<HTMLElement>('[role="separator"]')!
  Object.defineProperty(split.el, 'clientWidth', { value: 208 })
  Object.defineProperty(handle, 'offsetWidth', { value: 8 })
  press('End', {}, handle)
  expect(handle.getAttribute('aria-valuenow')).toBe('75')
  press('Home', {}, handle)
  const pointer = (type: string, x: number) => new PointerEvent(type, { button: 0, pointerId: 1, clientX: x, bubbles: true })
  handle.dispatchEvent(pointer('pointerdown', 50))
  window.dispatchEvent(pointer('pointermove', 100))
  expect(onResize).toHaveBeenLastCalledWith(50)
  expect(split.el.style.getPropertyValue('--rdt-split-first')).toBe('50fr')
  split.dispose()
  window.dispatchEvent(pointer('pointermove', 150))
  expect(onResize).toHaveBeenCalledTimes(3)
})

it('labels a field without wrapping a <label>, supports horizontal layout and error state', () => {
  const input = document.createElement('input')
  const extra = document.createElement('button')
  extra.textContent = 'More'
  const group = document.createElement('div')
  group.append(input, extra)
  const el = field('Name', group, { error: 'Invalid', layout: 'horizontal' })
  expect(el.tagName).toBe('DIV')
  expect(el.classList.contains('rdt-field--row')).toBe(true)
  expect(el.classList.contains('is-error')).toBe(true)
  expect(el.querySelector('label')?.htmlFor).toBe(input.id)
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')).toBe(el.querySelector('.rdt-field__error')?.id)
})

it('accepts array toolbar content and shallow-merges patchProps', () => {
  const first = document.createElement('button')
  first.textContent = 'One'
  const second = document.createElement('button')
  second.textContent = 'Two'
  const bar = mount(Toolbar, { title: 'Tools', content: [first, second] })
  try {
    expect([...bar.el.querySelectorAll('button')].map((item) => item.textContent)).toEqual(['One', 'Two'])
    bar.patchProps({ title: 'Updated' })
    expect(bar.el.querySelector('strong')?.textContent).toBe('Updated')
    expect(bar.el.querySelectorAll('button')).toHaveLength(2)
  } finally {
    bar.dispose()
  }
})

it('updates Field, StatusBar, ScrollArea and Empty as components', () => {
  const input = document.createElement('input')
  const field = mount(Field, { label: 'Name', control: input, hint: 'Required' })
  try {
    expect(field.el.tagName).toBe('DIV')
    expect(field.el.classList.contains('rdt-field--row')).toBe(false)
    expect(field.el.querySelector('label')?.htmlFor).toBe(input.id)
    expect(field.el.querySelector('.rdt-field__hint')?.textContent).toBe('Required')
    expect(input.getAttribute('aria-describedby')).toBe(field.el.querySelector('.rdt-field__hint')?.id)
    field.patchProps({ label: 'Name', control: input, hint: 'Required', error: 'Invalid', layout: 'horizontal' })
    expect(field.el.classList.contains('rdt-field--row')).toBe(true)
    expect(field.el.classList.contains('is-error')).toBe(true)
    expect(field.el.querySelector('.rdt-field__text')?.contains(field.el.querySelector('.rdt-field__hint')!)).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(field.el.querySelector('.rdt-field__error')?.id)
  } finally {
    field.dispose()
  }

  const status = mount(StatusBar, { status: ['Ready', '·'], detail: 'meta' })
  try {
    expect(status.el.classList.contains('rdt-layout-bar--status')).toBe(true)
    expect(status.el.textContent).toContain('Ready')
    expect(status.el.textContent).toContain('meta')
    status.patchProps({ status: ['Ready', '·'], detail: 'updated' })
    expect(status.el.textContent).toContain('updated')
    status.patchProps({ status: ['Ready', '·'], detail: 'updated' })
    expect(status.el.textContent).toContain('updated')
  } finally {
    status.dispose()
  }

  const area = mount(ScrollArea, { content: 'Body', ariaLabel: '日志', maxHeight: 120 })
  try {
    expect(area.el.getAttribute('aria-label')).toBe('日志')
    expect(area.el.style.maxHeight).toBe('120px')
    expect(area.el.textContent).toBe('Body')
    area.patchProps({ content: 'Body', maxHeight: 0 })
    expect(area.el.style.maxHeight).toBe('0px')
    area.setProps({ content: 'Next' })
    expect(area.el.style.maxHeight).toBe('')
    expect(area.el.getAttribute('aria-label')).toBe('滚动内容')
  } finally {
    area.dispose()
  }

  const retry = document.createElement('button')
  const vacant = mount(Empty, { text: 'None', icon: 'search', action: retry })
  try {
    expect(vacant.el.textContent).toContain('None')
    expect(vacant.el.querySelector('svg')).not.toBeNull()
    expect(vacant.el.querySelector('button')).toBe(retry)
    vacant.setProps({ text: 'Empty', action: retry })
    expect(vacant.el.textContent).toContain('Empty')
    expect(vacant.el.querySelector('svg')).toBeNull()
  } finally {
    vacant.dispose()
  }
})

it('moves a section body when toggling collapsible', () => {
  const input = document.createElement('input')
  const section = mount(Section, { title: 'Filters', content: input })
  try {
    expect(section.el.querySelector('details')?.hidden).toBe(true)
    expect(section.el.querySelector('h3')?.hidden).toBe(false)
    expect(input.parentElement?.parentElement).toBe(section.el)
    section.setProps({ title: 'Filters', content: input, collapsible: true, defaultOpen: true })
    const details = section.el.querySelector('details')!
    expect(details.hidden).toBe(false)
    expect(section.el.querySelector('h3')?.hidden).toBe(true)
    expect(details.contains(input)).toBe(true)
  } finally {
    section.dispose()
  }
})

it('moves a late-mounted field control id off the wrapper so the label can toggle it', async () => {
  const wrap = document.createElement('span')
  wrap.style.display = 'contents'
  const field = mount(Field, { label: '采集开关', control: wrap })
  try {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('role', 'switch')
    button.setAttribute('aria-checked', 'false')
    button.addEventListener('click', () => {
      button.setAttribute('aria-checked', String(button.getAttribute('aria-checked') !== 'true'))
    })
    wrap.append(button)
    await vi.waitFor(() => {
      expect(button.id).toBeTruthy()
      expect(wrap.id).toBe('')
      expect(field.el.querySelector('label')?.htmlFor).toBe(button.id)
      expect(field.el.querySelectorAll(`#${CSS.escape(button.id)}`)).toHaveLength(1)
    })
    field.el.querySelector('label')!.click()
    expect(button.getAttribute('aria-checked')).toBe('true')
  } finally {
    field.dispose()
  }
})

it('compacts Empty and resets Splitter to the default size on double-click', () => {
  const vacant = mount(Empty, { text: 'None', compact: true })
  expect(vacant.el.classList.contains('rdt-empty--compact')).toBe(true)
  vacant.setProps({ text: 'None', compact: false })
  expect(vacant.el.classList.contains('rdt-empty--compact')).toBe(false)
  vacant.dispose()

  const onResize = vi.fn()
  const split = mount(Splitter, { defaultSize: 40, minSize: 25, maxSize: 75, onResize }, document.body)
  Object.defineProperty(split.el, 'getBoundingClientRect', { configurable: true, value: () => ({ width: 200, height: 100, left: 0, top: 0, right: 200, bottom: 100, x: 0, y: 0, toJSON() {} }) })
  const handle = split.el.querySelector('.rdt-splitter__handle') as HTMLElement
  split.patchProps({ size: 60 })
  handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  expect(onResize).toHaveBeenCalledWith(40)
  split.dispose()
})

it('keeps Empty compact rules after the base block so padding and min-height are not overwritten', () => {
  const css = readFileSync(path.join(process.cwd(), 'src/styles/widgets.less'), 'utf8')
  const base = css.indexOf('.rdt-empty {')
  const compact = css.indexOf('.rdt-empty.rdt-empty--compact')
  expect(base).toBeGreaterThan(-1)
  expect(compact).toBeGreaterThan(base)
  const baseBlock = css.slice(base, compact)
  expect(baseBlock).toMatch(/height:\s*auto/)
  expect(baseBlock).not.toMatch(/height:\s*100%/)
  expect(css.slice(compact, compact + 280)).toMatch(/min-height:\s*0/)
})

it('lays the panel out as a header / main / status grid so the plugin view cannot extend under the footer', () => {
  const css = readFileSync(path.join(process.cwd(), 'src/styles/panel.less'), 'utf8')
  expect(css).toMatch(/\.rdt-panel \{[\s\S]*?grid-template-rows:\s*auto minmax\(0, 1fr\) auto/)
  expect(css).toMatch(/\.rdt-main \{[\s\S]*?overflow:\s*hidden/)
  expect(css).toMatch(/\.rdt-statusbar \{[\s\S]*?grid-row:\s*3/)
  expect(css).toMatch(/\.rdt-panel__resize\[data-edge='bottom'\] \{[\s\S]*?z-index:\s*4/)
})

it('covers vertical splitter arrows, controlled size, empty span, and a mid-drag direction change', () => {
  const onResize = vi.fn()
  const split = mount(Splitter, { direction: 'vertical', defaultSize: 40, minSize: 20, maxSize: 80, height: 200, onResize }, document.body)
  const handle = split.el.querySelector<HTMLElement>('[role="separator"]')!
  try {
    expect(split.el.classList.contains('is-vertical')).toBe(true)
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal')
    expect(split.el.style.height).toBe('200px')
    Object.defineProperty(split.el, 'clientHeight', { configurable: true, value: 208 })
    Object.defineProperty(handle, 'offsetHeight', { configurable: true, value: 8 })
    press('ArrowDown', {}, handle)
    expect(onResize).toHaveBeenLastCalledWith(42)
    press('ArrowUp', { shiftKey: true }, handle)
    expect(onResize).toHaveBeenLastCalledWith(32)
    press('ArrowLeft', {}, handle)
    expect(onResize).toHaveBeenCalledTimes(2)
    split.setProps({ direction: 'vertical', size: 32, minSize: 20, maxSize: 80, height: 200, onResize })
    press('ArrowDown', {}, handle)
    expect(onResize).toHaveBeenLastCalledWith(34)
    expect(handle.getAttribute('aria-valuenow')).toBe('32')

    const blocked = mount(Splitter, { defaultSize: 50, onResize }, document.body)
    const blockedHandle = blocked.el.querySelector<HTMLElement>('[role="separator"]')!
    Object.defineProperty(blocked.el, 'clientWidth', { configurable: true, value: 8 })
    Object.defineProperty(blockedHandle, 'offsetWidth', { configurable: true, value: 8 })
    const calls = onResize.mock.calls.length
    blockedHandle.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 10, bubbles: true }))
    expect(onResize).toHaveBeenCalledTimes(calls)
    blocked.dispose()

    const capturing = mount(Splitter, { defaultSize: 40, onResize }, document.body)
    const capHandle = capturing.el.querySelector<HTMLElement>('[role="separator"]')!
    Object.defineProperty(capturing.el, 'clientWidth', { configurable: true, value: 208 })
    Object.defineProperty(capHandle, 'offsetWidth', { configurable: true, value: 8 })
    capHandle.setPointerCapture = () => { throw new Error('no capture') }
    capHandle.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 7, clientX: 20, bubbles: true }))
    window.dispatchEvent(new PointerEvent('pointermove', { button: 0, pointerId: 8, clientX: 80, bubbles: true }))
    window.dispatchEvent(new PointerEvent('pointermove', { button: 0, pointerId: 7, clientX: 80, bubbles: true }))
    capturing.setProps({ direction: 'vertical', defaultSize: 40, height: 200, onResize })
    window.dispatchEvent(new PointerEvent('pointermove', { button: 0, pointerId: 7, clientX: 120, bubbles: true }))
    capturing.dispose()
  } finally {
    split.dispose()
  }
})

it('lets document-flow JsonView and action buttons size to content so the plugin view scrolls', () => {
  const panel = readFileSync(path.join(process.cwd(), 'src/styles/panel.less'), 'utf8')
  const data = readFileSync(path.join(process.cwd(), 'src/styles/data-components.less'), 'utf8')
  const layout = readFileSync(path.join(process.cwd(), 'src/styles/layout.less'), 'utf8')
  expect(data).toMatch(/\.rdt-json-view \{[\s\S]*?overflow:\s*auto/)
  expect(panel).toMatch(/\.rdt-plugin-view > \.rdt-json-view,\s*\.rdt-plugin-view > \.rdt-layout-section \.rdt-json-view \{[\s\S]*?flex:\s*0 0 auto[\s\S]*?overflow:\s*visible/)
  expect(panel).toMatch(/\.rdt-plugin-view \.rdt-splitter__pane \.rdt-json-view,\s*\.rdt-plugin-view \.rdt-layout-scroll \.rdt-json-view \{[\s\S]*?overflow:\s*auto[\s\S]*?min-height:\s*0/)
  expect(panel).toMatch(/\.rdt-plugin-view > \.rdt-btn \{[\s\S]*?min-height:\s*var\(--rdt-control-h\)/)
  expect(layout).toMatch(/\.rdt-plugin-view > \.rdt-layout-section:has\(\.rdt-json-view\):not\(:has\(\.rdt-splitter, \.rdt-layout-scroll, \.rdt-tabs\)\) \{[\s\S]*?overflow:\s*visible/)
})

it('applies uniform 4-side padding to plugin views by default and honors data-padding="false"', () => {
  const tokens = readFileSync(path.join(process.cwd(), 'src/styles/tokens.less'), 'utf8')
  const panel = readFileSync(path.join(process.cwd(), 'src/styles/panel.less'), 'utf8')
  const layout = readFileSync(path.join(process.cwd(), 'src/styles/layout.less'), 'utf8')
  const widgets = readFileSync(path.join(process.cwd(), 'src/styles/widgets.less'), 'utf8')
  expect(tokens).toMatch(/--rdt-panel-pad-x:\s*8px;\s*--rdt-panel-pad-y:\s*8px;/)
  expect(tokens).toMatch(/\.rdt-root\[data-size='sm'\] \{[\s\S]*?--rdt-panel-pad-x:\s*6px;\s*--rdt-panel-pad-y:\s*6px;/)
  expect(tokens).toMatch(/\.rdt-root\[data-size='lg'\] \{[\s\S]*?--rdt-panel-pad-x:\s*10px;\s*--rdt-panel-pad-y:\s*10px;/)
  expect(panel).toMatch(/\.rdt-plugin-view \{[\s\S]*?padding:\s*var\(--rdt-panel-pad-y\)\s+var\(--rdt-panel-pad-x\)/)
  expect(panel).toMatch(/\.rdt-plugin-view\[data-padding='false'\] \{\s*padding:\s*0;\s*\}/)
  expect(layout).toMatch(/\.rdt-layout-section:first-child \{\s*margin-top:\s*0;\s*\}/)
  expect(layout).toMatch(/\.rdt-layout-section__title \{[\s\S]*?margin:\s*0;/)
  expect(layout).toMatch(/\.rdt-layout-section__title\[hidden\] \{\s*display:\s*none;\s*\}/)
  expect(widgets).toMatch(/\.rdt-config \{[\s\S]*?padding:\s*var\(--rdt-panel-pad-y\)\s+var\(--rdt-panel-pad-x\);/)
  expect(widgets).toMatch(/\.rdt-config__footer \{[\s\S]*?margin-top:\s*0;\s*padding:\s*0 0 var\(--rdt-panel-pad-y\);/)
  expect(widgets).toMatch(/\.rdt-layout-section\.rdt-group \{[\s\S]*?margin-top:\s*0;/)
  expect(widgets).toMatch(/\.rdt-layout-section\.rdt-group:first-child[\s\S]*?margin-top:\s*0;/)
  expect(widgets).toMatch(/\.rdt-layout-section\.rdt-group > \.rdt-layout-section__title\.rdt-group__title \{[\s\S]*?margin:\s*0;/)
  expect(widgets).toMatch(/\.rdt-settings \{[\s\S]*?padding:\s*var\(--rdt-panel-pad-y\)\s+var\(--rdt-panel-pad-x\);/)
  expect(widgets).toMatch(/\.rdt-toolbar \{[\s\S]*?padding:\s*5px\s+var\(--rdt-panel-pad-x\)/)
})

