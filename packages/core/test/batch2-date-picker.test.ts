/**
 * 第二批功能验收补测：DatePicker 范围模式与键盘操作。
 * 复审（docs/logs/lead/2026-12-03-第二批复审.md）标注 e2e 只深走了 Vanilla 单日主路径，范围与键盘没有深走。
 */
import { describe, expect, it, vi } from 'vitest'
import { DatePicker, mount } from '../src/index'
import type { DatePickerProps } from '../src/index'
import { mountDevtools, press, q, qa, shadow } from './helpers'

function open(props: DatePickerProps) {
  mountDevtools().open()
  const picker = mount(DatePicker, props, q<HTMLElement>('.rdt-root'))
  const rect = new DOMRect(30, 30, 100, 24)
  vi.spyOn(picker.el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
  vi.spyOn(picker.el, 'getBoundingClientRect').mockReturnValue(rect)
  picker.el.click()
  return picker
}

const day = (date: string) => q<HTMLButtonElement>(`[data-date="${date}"]`)
const expanded = (picker: { el: HTMLElement }) => picker.el.getAttribute('aria-expanded')

describe('DatePicker 范围模式', () => {
  it('同一天连点两次得到单日区间 [d, d] 并关闭', () => {
    const changed = vi.fn()
    const picker = open({ ariaLabel: '范围', range: true, defaultValue: ['2024-02-03', '2024-02-05'], onChange: changed })
    try {
      day('2024-02-10').click()
      expect(day('2024-02-10').classList.contains('is-pending')).toBe(true)
      expect(changed).not.toHaveBeenCalled()
      expect(expanded(picker)).toBe('true')
      day('2024-02-10').click()
      expect(changed).toHaveBeenCalledWith(['2024-02-10', '2024-02-10'])
      expect(expanded(picker)).toBe('false')
    } finally {
      picker.dispose()
    }
  })

  it('选了起点后不提交；Escape 关闭会丢掉起点，重开从头选', () => {
    const changed = vi.fn()
    const picker = open({ ariaLabel: '范围', range: true, defaultValue: ['2024-02-03', '2024-02-05'], onChange: changed })
    try {
      day('2024-02-20').click()
      expect(qa('.is-pending')).toHaveLength(1)
      press('Escape', {}, document)
      expect(expanded(picker)).toBe('false')
      expect(changed).not.toHaveBeenCalled()
      expect(picker.el.textContent).toContain('2024-02-03 – 2024-02-05')
      picker.el.click()
      expect(qa('.is-pending')).toHaveLength(0)
      day('2024-02-07').click()
      day('2024-02-09').click()
      expect(changed).toHaveBeenCalledTimes(1)
      expect(changed).toHaveBeenCalledWith(['2024-02-07', '2024-02-09'])
    } finally {
      picker.dispose()
    }
  })

  it('min / max 之外的日子点不动，起点终点都受限；越界点击不改变待选起点', () => {
    const changed = vi.fn()
    const picker = open({ ariaLabel: '范围', range: true, min: '2024-02-05', max: '2024-02-20', defaultValue: ['2024-02-06', '2024-02-08'], onChange: changed })
    try {
      expect(day('2024-02-04').disabled).toBe(true)
      expect(day('2024-02-21').disabled).toBe(true)
      day('2024-02-04').click()
      expect(qa('.is-pending')).toHaveLength(0)
      day('2024-02-10').click()
      day('2024-02-21').click()
      expect(changed).not.toHaveBeenCalled()
      expect(day('2024-02-10').classList.contains('is-pending')).toBe(true)
      day('2024-02-20').click()
      expect(changed).toHaveBeenCalledWith(['2024-02-10', '2024-02-20'])
    } finally {
      picker.dispose()
    }
  })

  it('受控 range：父级不接受变更时展示值不变，接受后更新并重画区间', () => {
    const changed = vi.fn()
    const picker = open({ ariaLabel: '范围', range: true, value: ['2024-02-03', '2024-02-05'], onChange: changed })
    try {
      day('2024-02-10').click()
      day('2024-02-12').click()
      expect(changed).toHaveBeenCalledWith(['2024-02-10', '2024-02-12'])
      expect(picker.el.textContent).toContain('2024-02-03 – 2024-02-05')
      picker.setProps({ ariaLabel: '范围', range: true, value: ['2024-02-10', '2024-02-12'], onChange: changed })
      expect(picker.el.textContent).toContain('2024-02-10 – 2024-02-12')
      // 提交后日历已关闭；重新打开应以新区间为起点画出区间高亮
      expect(expanded(picker)).toBe('false')
      picker.el.click()
      expect(day('2024-02-10').classList.contains('is-range-start')).toBe(true)
      expect(day('2024-02-12').classList.contains('is-range-end')).toBe(true)
      expect(day('2024-02-11').classList.contains('is-in-range')).toBe(true)
    } finally {
      picker.dispose()
    }
  })

  it('跨月区间：起点在 2 月、终点翻到 3 月，值按时间排序', () => {
    const changed = vi.fn()
    const picker = open({ ariaLabel: '范围', range: true, defaultValue: ['2024-02-03', '2024-02-05'], onChange: changed })
    try {
      day('2024-02-27').click()
      q<HTMLButtonElement>('button[aria-label="下个月"]').click()
      day('2024-03-02').click()
      expect(changed).toHaveBeenCalledWith(['2024-02-27', '2024-03-02'])
      expect(expanded(picker)).toBe('false')
    } finally {
      picker.dispose()
    }
  })

  it('range 的非法 / 单日值被忽略，关闭 range 后单日值生效', () => {
    const picker = open({ ariaLabel: '范围', range: true, defaultValue: '2024-02-03' as never })
    try {
      expect(picker.el.textContent).toContain('开始日期 – 结束日期')
      picker.setProps({ ariaLabel: '日期', value: '2024-02-03' })
      expect(picker.el.textContent).toContain('2024-02-03')
      expect(picker.el.textContent).not.toContain('开始日期')
    } finally {
      picker.dispose()
    }
  })

  it('禁用：不能打开；只读范围：能打开但点选不提交、起点不挂起、清除隐藏', () => {
    mountDevtools().open()
    const changed = vi.fn()
    const disabled = mount(DatePicker, { ariaLabel: '禁用', range: true, disabled: true, defaultValue: ['2024-02-03', '2024-02-05'], onChange: changed }, q<HTMLElement>('.rdt-root'))
    disabled.el.click()
    expect(disabled.el.getAttribute('aria-expanded')).toBe('false')
    expect((disabled.el as HTMLButtonElement).disabled).toBe(true)
    disabled.dispose()

    const picker = open({ ariaLabel: '只读', range: true, readonly: true, clearable: true, defaultValue: ['2024-02-03', '2024-02-05'], onChange: changed })
    try {
      expect(expanded(picker)).toBe('true')
      day('2024-02-10').click()
      day('2024-02-12').click()
      expect(changed).not.toHaveBeenCalled()
      expect(qa('.is-pending')).toHaveLength(0)
      expect(picker.el.querySelector('.rdt-date-clear')?.hasAttribute('hidden')).toBe(true)
      expect(picker.el.textContent).toContain('2024-02-03 – 2024-02-05')
    } finally {
      picker.dispose()
    }
  })
})

describe('DatePicker 键盘操作', () => {
  it('方向键可跨月前进 / 后退，标题跟随翻月，焦点落在对应日期', () => {
    const picker = open({ ariaLabel: '日期', defaultValue: '2024-02-29' })
    try {
      const start = day('2024-02-29')
      start.focus()
      press('ArrowRight', {}, start)
      expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-03-01')
      expect(q('.rdt-calendar__title').textContent).toBe('2024年 3月')
      press('ArrowLeft', {}, shadow().activeElement!)
      expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-02-29')
      expect(q('.rdt-calendar__title').textContent).toBe('2024年 2月')
      press('ArrowDown', {}, shadow().activeElement!)
      expect(shadow().activeElement?.getAttribute('data-date')).toBe('2024-03-07')
    } finally {
      picker.dispose()
    }
  })

  it('只有一枚可 Tab 的日期按钮（roving tabindex），且是当前聚焦日', () => {
    const picker = open({ ariaLabel: '日期', defaultValue: '2024-02-10' })
    try {
      const tabbable = qa<HTMLButtonElement>('[data-date]').filter((button) => button.tabIndex === 0)
      expect(tabbable.map((button) => button.dataset.date)).toEqual(['2024-02-10'])
      press('ArrowRight', {}, day('2024-02-10'))
      const after = qa<HTMLButtonElement>('[data-date]').filter((button) => button.tabIndex === 0)
      expect(after.map((button) => button.dataset.date)).toEqual(['2024-02-11'])
    } finally {
      picker.dispose()
    }
  })

  it('月 / 年视图用标题进入，上一年 / 下一年与年段翻页的 aria-label 随层级变化', () => {
    const picker = open({ ariaLabel: '日期', defaultValue: '2024-02-10' })
    try {
      const title = q<HTMLButtonElement>('.rdt-calendar__title')
      const previous = q<HTMLButtonElement>('.rdt-calendar__heading button:first-child')
      expect(previous.getAttribute('aria-label')).toBe('上个月')
      title.click()
      expect(previous.getAttribute('aria-label')).toBe('上一年')
      previous.click()
      expect(q('.rdt-calendar__title').textContent).toBe('2023年')
      title.click()
      expect(previous.getAttribute('aria-label')).toBe('上一年段')
      expect(title.disabled).toBe(true)
      expect(q('.rdt-calendar__title').textContent).toBe('2016 – 2027')
      previous.click()
      expect(q('.rdt-calendar__title').textContent).toBe('2004 – 2015')
    } finally {
      picker.dispose()
    }
  })

  it('Escape 关闭日历并把焦点还给触发按钮', () => {
    const picker = open({ ariaLabel: '日期', defaultValue: '2024-02-10' })
    try {
      day('2024-02-10').focus()
      press('Escape', {}, document)
      expect(expanded(picker)).toBe('false')
      expect(shadow().activeElement).toBe(picker.el)
    } finally {
      picker.dispose()
    }
  })

  // 已知缺陷 FT-M2-B2-D1：期望的正确行为写在断言里，用 it.fails 暂时标红为「预期失败」。
  // 修复后本用例会变成「意外通过」而报错，届时把 it.fails 改回 it 即可。
  it.fails('方向键走到 max 之后焦点应留在日历内（已知缺陷 FT-M2-B2-D1）', () => {
    const picker = open({ ariaLabel: '日期', defaultValue: '2024-02-10', min: '2024-02-01', max: '2024-02-10' })
    try {
      const last = day('2024-02-10')
      last.focus()
      press('ArrowRight', {}, last)
      const active = shadow().activeElement as HTMLElement | null
      // 现状：目标按钮 disabled，focus() 静默失败，activeElement 掉出日历（为空），之后方向键收不到。
      expect(active).not.toBeNull()
      expect(active!.closest('.rdt-calendar')).not.toBeNull()
    } finally {
      picker.dispose()
    }
  })
})
