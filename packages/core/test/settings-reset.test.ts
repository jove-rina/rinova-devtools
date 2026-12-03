import { afterEach, describe, expect, it, vi } from 'vitest'
import { BUTTON_CONFIRM_MS } from '../src/index'
import { click, mountDevtools, press, q } from './helpers'

afterEach(() => {
  vi.useRealTimers()
})

const resetSelector = '.rdt-setting[data-setting="data"] .rdt-btn'

function visibleLabel(button: HTMLElement): string | undefined {
  return button.querySelector('.rdt-btn__label:not([aria-hidden="true"])')?.textContent?.trim()
}

describe('设置：清除本工具数据统一为 Button.confirm（交互设计 6.5 / 6.8 第 10 条）', () => {
  it('第一次点击只进入确认态（文案「确认清除？」、data-armed），不清除任何数据', () => {
    localStorage.setItem('reset-arm:ui', JSON.stringify({ theme: 'dark', size: 'sm', activePlugin: '' }))
    const devtools = mountDevtools({ storagePrefix: 'reset-arm' })
    devtools.open('settings')
    const button = q<HTMLButtonElement>(resetSelector)
    click(button)
    expect(button.dataset.armed).toBe('true')
    expect(visibleLabel(button)).toBe('确认清除？')
    expect(q('.rdt-panel').dataset.size).toBe('sm')
  })

  it('确认态内第二次点击才真正清除，视图大小回到出厂默认大', () => {
    localStorage.setItem('reset-run:ui', JSON.stringify({ theme: 'dark', size: 'sm', activePlugin: '' }))
    const devtools = mountDevtools({ storagePrefix: 'reset-run' })
    devtools.open('settings')
    const button = q<HTMLButtonElement>(resetSelector)
    click(button)
    click(button)
    expect(q('.rdt-panel').dataset.size).toBe('lg')
    expect(button.dataset.armed).toBe('false')
  })

  it('倒计时统一为 BUTTON_CONFIRM_MS（2600ms），去掉自绘的 3000ms 覆盖，超时后复原且不清除', () => {
    vi.useFakeTimers()
    localStorage.setItem('reset-timeout:ui', JSON.stringify({ theme: 'dark', size: 'sm', activePlugin: '' }))
    const devtools = mountDevtools({ storagePrefix: 'reset-timeout' })
    devtools.open('settings')
    const button = q<HTMLButtonElement>(resetSelector)
    click(button)
    expect(button.style.getPropertyValue('--rdt-confirm-ms')).toBe('')
    expect(BUTTON_CONFIRM_MS).toBe(2600)
    vi.advanceTimersByTime(BUTTON_CONFIRM_MS - 1)
    expect(button.dataset.armed).toBe('true')
    vi.advanceTimersByTime(1)
    expect(button.dataset.armed).toBe('false')
    expect(visibleLabel(button)).toBe('清除本工具数据')
    expect(q('.rdt-panel').dataset.size).toBe('sm')
  })

  it('确认态下焦点在按钮上按 Escape 复原，不清除数据', () => {
    localStorage.setItem('reset-escape:ui', JSON.stringify({ theme: 'dark', size: 'sm', activePlugin: '' }))
    const devtools = mountDevtools({ storagePrefix: 'reset-escape' })
    devtools.open('settings')
    const button = q<HTMLButtonElement>(resetSelector)
    click(button)
    press('Escape', {}, button)
    expect(button.dataset.armed).toBe('false')
    expect(visibleLabel(button)).toBe('清除本工具数据')
    expect(q('.rdt-panel').dataset.size).toBe('sm')
  })
})
