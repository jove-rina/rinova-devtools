import { afterEach, expect, it, vi } from 'vitest'
import { mountReplayEditor } from '../src/plugins/replay-edit'
import { mountDevtools, q, shadow } from './helpers'
import { queryEntries, withQuery } from '../src/utils/format'
import type { NetworkEntry } from '../src/types'

type Handle = ReturnType<typeof mountReplayEditor>
const handles: Handle[] = []
afterEach(() => {
  for (const handle of handles.splice(0)) handle.dispose()
})

function openEditor(url: string) {
  const send = vi.fn(async () => undefined)
  const entry = { id: 'e1', url, method: 'GET', kind: 'fetch', requestHeaders: {}, startAt: 0 } as unknown as NetworkEntry
  const handle = mountReplayEditor({ entry, send, copy: vi.fn(async () => true), toast: vi.fn(), onSent: vi.fn() })
  handles.push(handle)
  return { el: handle.el, send, sendButton: handle.titleActions[0] }
}

const urlInput = (el: HTMLElement) => el.querySelector<HTMLInputElement>('input[aria-label="URL"]')!
const queryNames = (el: HTMLElement) => [...el.querySelectorAll<HTMLInputElement>('input[aria-label="参数名"]')].map((input) => input.value)
const type = (input: HTMLInputElement, value: string) => {
  input.value = value
  input.dispatchEvent(new Event('input'))
}
const clickButton = (el: HTMLElement, label: string) => [...el.querySelectorAll('button')].find((button) => button.textContent === label)!.click()

it('解析查询串时保留顺序与重复键，无法解析时返回 undefined', () => {
  expect(queryEntries('https://a.test/p?a=1&a=2&b=')).toEqual([['a', '1'], ['a', '2'], ['b', '']])
  expect(queryEntries('http://[bad')).toBeUndefined()
})

it('替换查询串时保留基础地址与片段，参数为空时去掉问号', () => {
  expect(withQuery('https://a.test/p?x=1#top', [['k', 'v w']])).toBe('https://a.test/p?k=v+w#top')
  expect(withQuery('/p?x=1', [])).toBe('/p')
  expect(withQuery('/p', [['x', '1']])).toBe('/p?x=1')
})

it('参数行改动回写 URL，重放时 URL 与草稿一致', () => {
  const { el } = openEditor('https://a.test/p?x=1')
  expect(queryNames(el)).toEqual(['x'])
  type(el.querySelector<HTMLInputElement>('input[aria-label="参数值"]')!, '9')
  expect(urlInput(el).value).toBe('https://a.test/p?x=9')
})

it('手改 URL 后回填 参数行', () => {
  const { el } = openEditor('https://a.test/p?x=1')
  type(urlInput(el), 'https://a.test/p?a=1&b=2')
  expect(queryNames(el)).toEqual(['a', 'b'])
})

it('新增 参数行并填写后进入 URL，发送时带上该参数', () => {
  const { el, send, sendButton } = openEditor('https://a.test/p')
  clickButton(el, '+ 添加参数')
  const [key] = el.querySelectorAll<HTMLInputElement>('input[aria-label="参数名"]')
  const value = el.querySelectorAll<HTMLInputElement>('input[aria-label="参数值"]')[0]
  type(key, 'page')
  type(value, '2')
  expect(urlInput(el).value).toBe('https://a.test/p?page=2')
  sendButton.click()
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://a.test/p?page=2' }))
})

it('删除 参数行后参数从 URL 中移除', () => {
  const { el } = openEditor('https://a.test/p?a=1&b=2')
  el.querySelector<HTMLButtonElement>('button[aria-label="删除参数"]')!.click()
  expect(urlInput(el).value).toBe('https://a.test/p?b=2')
  expect(queryNames(el)).toEqual(['b'])
})

it('请求体与参数两个 Tab 的数量徽标随 参数行数变化；请求头不在 Tab 内', () => {
  const { el } = openEditor('https://a.test/p?a=1&b=2')
  const tabs = () => [...el.querySelectorAll('.rdt-tabs__list [role="tab"]')].map((tab) => tab.textContent)
  expect(tabs()).toEqual(['请求体', '参数2'])
  clickButton(el, '+ 添加参数')
  expect(tabs()).toEqual(['请求体', '参数3'])
  clickButton(el, '+ 添加请求头')
  expect(tabs()).toEqual(['请求体', '参数3'])
})

it('切换请求方法后，方法下拉框的触发器文字同步变化', () => {
  // 弹层挂在 DevTools 的 shadow root 里，与内核其他 Select 测试一样挂进 .rdt-root 再查选项
  const devtools = mountDevtools({ storagePrefix: 'method-select-sync' })
  devtools.open()
  const { el } = mountReplayEditor({ entry: { id: 'e1', url: 'https://a.test/p', method: 'GET', kind: 'fetch', requestHeaders: {}, startAt: 0 } as unknown as NetworkEntry, send: vi.fn(async () => undefined), copy: vi.fn(async () => true), toast: vi.fn(), onSent: vi.fn() })
  q('.rdt-root').append(el)
  const trigger = el.querySelector<HTMLButtonElement>('.rdt-select-trigger')!
  expect(trigger.textContent).toContain('GET')
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(trigger, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(rect)
  trigger.click()
  const option = [...shadow().querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent?.trim() === 'DELETE')!
  option.click()
  expect(trigger.textContent).toContain('DELETE')
})
