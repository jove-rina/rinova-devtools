import { expect, it, vi } from 'vitest'
import { CodeEditor, DatePicker, Dialog, mount } from '../src/index'
import { mountDevtools, q, shadow } from './helpers'

it('confirms and cancels a native dialog, restoring focus without closing DevTools', () => {
  const devtools = mountDevtools()
  devtools.open()
  const closed = vi.fn()
  const component = mount(Dialog, { label: 'Open', title: 'Confirm', onClose: closed }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  // jsdom does not implement the native modal methods.
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  const trigger = component.el.querySelector('button')!
  try {
    trigger.click()
    expect(dialog.open).toBe(true)
    dialog.querySelector<HTMLButtonElement>('footer button:last-child')!.click()
    expect(closed).toHaveBeenLastCalledWith('confirm')
    trigger.click()
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(closed).toHaveBeenLastCalledWith('cancel')
    expect(shadow().activeElement).toBe(trigger)
    expect(devtools.isOpen()).toBe(true)
  } finally {
    component.dispose()
  }
})

it('selects a date range in chronological order regardless of click order', () => {
  mountDevtools().open()
  const changed = vi.fn()
  const picker = mount(DatePicker, {
    ariaLabel: 'Range', range: true, defaultValue: ['2024-02-02', '2024-02-08'], onChange: changed
  }, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  try {
    picker.el.click()
    q<HTMLButtonElement>('[data-date="2024-02-29"]').click()
    expect(changed).not.toHaveBeenCalled()
    q<HTMLButtonElement>('[data-date="2024-02-03"]').click()
    expect(changed).toHaveBeenCalledWith(['2024-02-03', '2024-02-29'])
    expect(picker.el.getAttribute('aria-expanded')).toBe('false')
  } finally {
    picker.dispose()
  }
})

it('highlights escaped code and advances through matching lines', () => {
  const editor = mount(CodeEditor, {
    language: 'html', code: '<img src="demo">\nplain\n<strong>demo</strong>'
  })
  const search = editor.el.querySelector('input')!
  expect(editor.el.querySelector('img')).toBeNull()
  expect(editor.el.querySelector('[data-line="1"]')?.textContent).toBe('<img src="demo">')
  expect(editor.el.querySelector('.rdt-code-token--keyword')).not.toBeNull()
  search.value = 'demo'
  search.dispatchEvent(new Event('input'))
  expect(editor.el.querySelectorAll('.is-match')).toHaveLength(2)
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  expect(editor.el.querySelector('.is-current')?.getAttribute('data-line')).toBe('3')
  editor.dispose()
})
