import { expect, it } from 'vitest'
import { click, mountDevtools, q, qa } from './helpers'

function pointer(target: Element, type: string, x: number, y: number) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, button: 0, clientX: x, clientY: y, pointerId: 7 }))
}

it('放大态下拖动标题栏：先还原，面板跟随指针移动', () => {
  const devtools = mountDevtools({ storagePrefix: 'max-drag' })
  devtools.open()
  click(q('button[aria-label="放大"]'))
  const panel = q('.rdt-panel')
  expect(panel.dataset.maximized).toBe('true')
  const header = q('.rdt-panel__header')

  pointer(header, 'pointerdown', 200, 100)
  pointer(header, 'pointermove', 260, 160)
  pointer(header, 'pointerup', 260, 160)

  expect(panel.dataset.maximized).toBe('false')
  expect(panel.dataset.positioned).toBe('true')
  expect(devtools.isOpen()).toBe(true)
})

it('放大态下缩放手柄仍然可用：首次有效移动后退出放大态', () => {
  const devtools = mountDevtools({ storagePrefix: 'max-resize' })
  devtools.open()
  click(q('button[aria-label="放大"]'))
  const panel = q('.rdt-panel')
  const handle = qa<HTMLElement>('.rdt-panel__resize').find((el) => el.getAttribute('data-edge') === 'bottom-right')!
  expect(handle).toBeTruthy()

  pointer(handle, 'pointerdown', 500, 500)
  pointer(handle, 'pointermove', 480, 470)
  pointer(handle, 'pointerup', 480, 470)

  expect(panel.dataset.maximized).toBe('false')
})

it('单击与双击标题栏仍只切换放大 / 还原，不因按下而先还原', () => {
  const devtools = mountDevtools({ storagePrefix: 'max-dblclick' })
  devtools.open()
  const header = q('.rdt-panel__header')
  const panel = q('.rdt-panel')

  header.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  expect(panel.dataset.maximized).toBe('true')
  pointer(header, 'pointerdown', 200, 100)
  pointer(header, 'pointerup', 200, 100)
  expect(panel.dataset.maximized).toBe('true')

  header.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  expect(panel.dataset.maximized).toBe('false')
})
