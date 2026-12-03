import { afterEach, describe, expect, it, vi } from 'vitest'
import { BUTTON_CONFIRM_MS, Button, mount } from '../src/index'
import { press } from './helpers'

afterEach(() => {
  vi.useRealTimers()
})

const iconProps = {
  label: '',
  icon: 'trash' as const,
  tone: 'ghost' as const,
  ariaLabel: '清空记录',
  title: '清空记录',
  confirm: '再次点击确认清空'
}

describe('Button 图标按钮确认态（交互设计 6.5 / 组件说明 3）', () => {
  it('进入确认态时保持图标与图标按钮尺寸类，不换成文字', () => {
    const clicked = vi.fn()
    const button = mount(Button, { ...iconProps, onClick: clicked })
    try {
      const idle = button.el.className
      button.el.click()
      expect(clicked).not.toHaveBeenCalled()
      expect(button.el.dataset.armed).toBe('true')
      expect(button.el.className).toContain('rdt-btn--icon-only')
      expect(button.el.className).toContain('rdt-btn--danger')
      expect(button.el.querySelector('.rdt-btn__label')).toBeNull()
      expect(button.el.textContent).toBe('')
      expect(button.el.querySelector('svg')).not.toBeNull()
      expect(idle).toContain('rdt-btn--icon-only')
    } finally {
      button.dispose()
    }
  })

  it('无障碍名称与 Tooltip 在确认态切换为确认文案，复原后改回原名称', () => {
    const button = mount(Button, { ...iconProps, onClick: vi.fn() })
    try {
      button.el.click()
      expect(button.el.getAttribute('aria-label')).toBe('再次点击确认清空')
      expect(button.el.title).toBe('再次点击确认清空')
      press('Escape', {}, button.el)
      expect(button.el.getAttribute('aria-label')).toBe('清空记录')
      expect(button.el.title).toBe('清空记录')
    } finally {
      button.dispose()
    }
  })

  it('确认态下焦点在按钮上按 Escape 立即复原且不执行', () => {
    const clicked = vi.fn()
    const button = mount(Button, { ...iconProps, onClick: clicked })
    try {
      const idle = button.el.className
      button.el.click()
      press('Escape', {}, button.el)
      expect(clicked).not.toHaveBeenCalled()
      expect(button.el.dataset.armed).toBe('false')
      expect(button.el.className).toBe(idle)
      button.el.click()
      expect(clicked).not.toHaveBeenCalled()
      expect(button.el.dataset.armed).toBe('true')
    } finally {
      button.dispose()
    }
  })

  it('确认态的 Escape 被按钮消费，不冒泡到外层（例如面板或对话框）', () => {
    const button = mount(Button, { ...iconProps, onClick: vi.fn() })
    const outer = document.createElement('div')
    const onKey = vi.fn()
    outer.addEventListener('keydown', onKey)
    outer.append(button.el)
    try {
      button.el.click()
      press('Escape', {}, button.el)
      expect(onKey).not.toHaveBeenCalled()
    } finally {
      button.dispose()
    }
  })

  it('未进入确认态时 Escape 不被按钮拦截', () => {
    const button = mount(Button, { ...iconProps, onClick: vi.fn() })
    const outer = document.createElement('div')
    const onKey = vi.fn()
    outer.addEventListener('keydown', onKey)
    outer.append(button.el)
    try {
      press('Escape', {}, button.el)
      expect(onKey).toHaveBeenCalledTimes(1)
    } finally {
      button.dispose()
    }
  })

  it('文字按钮确认态同样支持 Escape 复原', () => {
    const clicked = vi.fn()
    const button = mount(Button, { label: '删除', confirm: true, onClick: clicked })
    try {
      button.el.click()
      expect(button.el.dataset.armed).toBe('true')
      press('Escape', {}, button.el)
      expect(button.el.dataset.armed).toBe('false')
      expect(button.el.getAttribute('aria-label')).toBe('删除')
      expect(clicked).not.toHaveBeenCalled()
    } finally {
      button.dispose()
    }
  })

  it('确认倒计时统一为 2600ms，到点自动复原', () => {
    vi.useFakeTimers()
    expect(BUTTON_CONFIRM_MS).toBe(2600)
    const button = mount(Button, { ...iconProps, onClick: vi.fn() })
    try {
      button.el.click()
      vi.advanceTimersByTime(BUTTON_CONFIRM_MS - 1)
      expect(button.el.dataset.armed).toBe('true')
      vi.advanceTimersByTime(1)
      expect(button.el.dataset.armed).toBe('false')
      expect(button.el.getAttribute('aria-label')).toBe('清空记录')
    } finally {
      button.dispose()
    }
  })
})
