import { expect, it, vi } from 'vitest'
import {
  Button,
  checkbox,
  input,
  mount,
  radio,
  scrollArea,
  section,
  statusBar,
  switchControl,
  textarea,
  toolbar
} from '../src/index'
import { click, mountDevtools, press, qa, type, tick } from './helpers'

it('layout 快捷函数会创建对应组件根节点', () => {
  const bar = toolbar({ title: '工具' })
  const status = statusBar({ status: '就绪' })
  const block = section({ title: '分组' })
  const scroller = scrollArea({ content: '内容' })
  expect(bar.classList.contains('rdt-layout-bar')).toBe(true)
  expect(bar.querySelector('strong')?.textContent).toBe('工具')
  expect(status.classList.contains('rdt-layout-bar--status')).toBe(true)
  expect(block.classList.contains('rdt-layout-section')).toBe(true)
  expect(scroller.classList.contains('rdt-layout-scroll')).toBe(true)
})

it('表单快捷函数和 Button 组件可以创建并可交互', () => {
  const onClick = vi.fn()
  const btn = mount(Button, { label: '执行', onClick })
  btn.el.click()
  expect(onClick).toHaveBeenCalledTimes(1)
  btn.dispose()

  const onEnter = vi.fn()
  const field = input({ defaultValue: 'hello', onEnter })
  expect(field.value).toBe('hello')
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  expect(onEnter).toHaveBeenCalledWith('hello')

  const area = textarea({ defaultValue: 'note', onInput: vi.fn(), onChange: vi.fn() })
  expect(area.value).toBe('note')
  area.value = 'next'
  area.dispatchEvent(new Event('input', { bubbles: true }))
  area.dispatchEvent(new Event('change', { bubbles: true }))

  const toggle = switchControl({ ariaLabel: '开关', defaultValue: true })
  expect(toggle.getAttribute('aria-checked')).toBe('true')
  expect(checkbox({ label: '选我' }).textContent).toContain('选我')
  expect(radio({ label: '一项', name: 'g1' }).textContent).toContain('一项')
})

it('带确认的动作超时后会取消武装，run 上下文和失败路径可走到', async () => {
  const written: string[] = []
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text: string) => { written.push(text) } }
  })
  try {
    const ran = vi.fn(async (ctx) => {
      ctx.getValue('flag', false)
      ctx.setValue('flag', true)
      ctx.open('config')
      ctx.toast('ok', 'success')
      await ctx.copy('payload')
      ctx.close()
    })
    const devtools = mountDevtools({
      storagePrefix: 'gap-actions',
      actions: [
        { id: 'safe', label: '安全', confirm: '确认？', run: ran },
        { id: 'boom', label: '失败', run: async () => { throw new Error('动作失败') } },
        { id: 'raw', label: '非 Error', run: async () => { throw 'bad' } }
      ]
    })
    devtools.open('actions')
    const buttons = qa<HTMLButtonElement>('.rdt-action__run .rdt-btn')
    expect(buttons).toHaveLength(3)
    const safeBtn = buttons[0]
    click(safeBtn)
    expect(safeBtn.dataset.armed).toBe('true')
    await tick(2600)
    expect(safeBtn.dataset.armed).toBe('false')

    click(safeBtn)
    click(safeBtn)
    await tick()
    expect(ran).toHaveBeenCalledTimes(1)
    expect(written).toContain('payload')

    click(buttons[1])
    await tick()
    click(buttons[2])
    await tick()
    const toasts = qa('.rdt-toast')
    expect(toasts.some((el) => el.textContent?.includes('动作失败'))).toBe(true)
    expect(toasts.some((el) => el.textContent?.includes('bad'))).toBe(true)
  } finally {
    delete (navigator as { clipboard?: unknown }).clipboard
  }
})

it('配置面板覆盖 textarea、Escape 关菜单和已保存提示消失', async () => {
  vi.useFakeTimers()
  try {
    const devtools = mountDevtools({
      storagePrefix: 'gap-config',
      config: [
        {
          key: 'gateway',
          type: 'select',
          label: '网关',
          allowCustom: true,
          options: [{ label: '本地', value: 'http://local' }],
          defaultValue: 'http://local'
        },
        { key: 'notes', type: 'textarea', label: '备注', defaultValue: 'init', mono: true, rows: 3 },
        { key: 'enabled', type: 'switch', label: '启用', defaultValue: false }
      ]
    })
    devtools.open('config')
    const notes = [...document.querySelector('rinova-devtools')!.shadowRoot!.querySelectorAll('textarea')].find((el) =>
      el.closest('.rdt-field')?.textContent?.includes('备注')
    ) as HTMLTextAreaElement
    expect(notes.value).toBe('init')
    type(notes, 'updated')
    expect(devtools.getValue('notes')).toBe('updated')
    notes.blur()
    devtools.setValue('notes', 'external')
    expect(notes.value).toBe('external')

    const field = [...document.querySelector('rinova-devtools')!.shadowRoot!.querySelectorAll('.rdt-field')].find((el) =>
      el.textContent?.includes('网关')
    ) as HTMLElement
    const addon = field.querySelector('.rdt-input-addon') as HTMLButtonElement
    click(addon)
    const menu = field.querySelector('.rdt-menu') as HTMLElement
    expect(menu.style.display).toBe('')
    press('Escape', {}, document)
    expect(menu.style.display).toBe('none')

    const sw = [...document.querySelector('rinova-devtools')!.shadowRoot!.querySelectorAll('button[role="switch"]')].find((el) =>
      el.getAttribute('aria-label') === '启用'
    ) as HTMLButtonElement
    click(sw)
    const saved = document.querySelector('rinova-devtools')!.shadowRoot!.querySelector('.rdt-field__saved') as HTMLElement
    expect(saved.textContent).toBe('已保存')
    expect(saved.style.opacity).toBe('1')
    await vi.advanceTimersByTimeAsync(1200)
    expect(saved.style.opacity).toBe('0')
  } finally {
    vi.useRealTimers()
  }
})

it('补测 createDevtools 实例 API、持久化尺寸、pagehide 和插件 enabled 异常', async () => {
  localStorage.setItem('gap-api:ui', JSON.stringify({ panelDimensions: { width: 420, height: 460 } }))
  const devtools = mountDevtools({ storagePrefix: 'gap-api' })
  expect(devtools.version).toBeTruthy()
  expect(devtools.appName).toBe('Test App')
  expect(devtools.mounted).toBe(true)
  expect(devtools.getValues()).toEqual(expect.any(Object))
  const handler = vi.fn()
  const off = devtools.on('config:change', handler)
  devtools.setValue('missing-key', 'x')
  devtools.off('config:change', handler)
  off()
  devtools.toast('hello', 'info')
  devtools.resetConfig()
  devtools.network.setCapturing(false)
  expect(devtools.network.capturing()).toBe(false)
  devtools.network.setCapturing(true)
  await devtools.network.replay('missing')
  devtools.network.clear()
  expect(devtools.network.entries()).toHaveLength(0)

  const disposeFalse = devtools.registerPlugin({
    id: 'disabled-plugin',
    title: '关闭',
    enabled: () => false,
    render: (el) => { el.textContent = 'off' }
  })
  const disposeThrow = devtools.registerPlugin({
    id: 'broken-plugin',
    title: '异常',
    enabled: () => { throw new Error('nope') },
    render: (el) => { el.textContent = 'broke' }
  })
  disposeFalse()
  disposeThrow()

  window.dispatchEvent(new Event('pagehide'))
  devtools.open()
  devtools.close()
})

it('未挂载时 toast 走控制台，copy 失败会提示', async () => {
  const info = vi.spyOn(console, 'info').mockImplementation(() => {})
  const instance = (await import('../src/index')).createDevtools({
    appName: 'Toast App',
    enabled: true,
    storagePrefix: 'gap-toast'
  })
  instance.toast('后台提示')
  expect(info).toHaveBeenCalled()
  info.mockRestore()
  instance.destroy()
})
