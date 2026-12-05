import { expect, it } from 'vitest'
import { mount } from '../src/ui/component'
import { ToolbarSearch } from '../src/ui/toolbar-search'

it('工具栏搜索默认收起；空内容失焦或 Esc 收起，有内容保持展开', async () => {
  const parent = document.createElement('div')
  document.body.append(parent)
  const values: string[] = []
  const search = mount(ToolbarSearch, {
    ariaLabel: '过滤请求',
    placeholder: '过滤',
    onInput: (value) => values.push(value)
  }, parent)
  const toggle = search.el.querySelector('button')!
  const input = search.el.querySelector('input')!
  try {
    expect(search.el.classList.contains('is-open')).toBe(false)
    expect(input.tabIndex).toBe(-1)

    toggle.click()
    expect(search.el.classList.contains('is-open')).toBe(true)
    expect(document.activeElement).toBe(input)

    input.blur()
    await Promise.resolve()
    expect(search.el.classList.contains('is-open')).toBe(false)

    toggle.click()
    input.value = 'api'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(values).toEqual(['api'])
    input.blur()
    await Promise.resolve()
    expect(search.el.classList.contains('is-open')).toBe(true)

    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(search.el.classList.contains('is-open')).toBe(true)

    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(search.el.classList.contains('is-open')).toBe(false)
    expect(document.activeElement).toBe(toggle)
  } finally {
    search.dispose()
    parent.remove()
  }
})
