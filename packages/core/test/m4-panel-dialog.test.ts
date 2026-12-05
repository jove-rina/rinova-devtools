import { expect, it, vi } from 'vitest'
import { Dialog, mount } from '../src/index'
import { click, mountDevtools, q, qa } from './helpers'

// 里程碑 4 阶段 B：需求 1（对话框页脚按钮同高同宽）与需求 2（放大态缩放方案 B + 边框拖拽动效）

function pointer(target: Element, type: string, x: number, y: number) {
  target.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    composed: true,
    button: 0,
    clientX: x,
    clientY: y,
    pointerId: 9
  }))
}

function geometry() {
  const style = q<HTMLElement>('.rdt-root').style
  const read = (name: string) => Number.parseFloat(style.getPropertyValue(name))
  return { x: read('--rdt-x'), y: read('--rdt-y'), width: read('--rdt-w'), height: read('--rdt-h') }
}

function maximizedPanel(prefix: string) {
  const devtools = mountDevtools({ storagePrefix: prefix })
  devtools.open()
  click(q('button[aria-label="放大"]'))
  const panel = q<HTMLElement>('.rdt-panel')
  expect(panel.dataset.maximized).toBe('true')
  const handle = (edge: string) => qa<HTMLElement>('.rdt-panel__resize').find((el) => el.dataset.edge === edge)!
  return { devtools, panel, handle }
}

function openDialog(props: Record<string, unknown>) {
  const component = mount(Dialog, { label: 'Open', title: 'Confirm', ...props }, q<HTMLElement>('.rdt-root'))
  const dialog = component.el.querySelector('dialog')!
  Object.defineProperties(dialog, {
    showModal: { value: () => { dialog.open = true } },
    show: { value: () => { dialog.open = true } },
    close: { value: () => { dialog.open = false } }
  })
  component.el.querySelector('button')!.click()
  const footer = dialog.querySelector<HTMLElement>('footer')!
  const [cancel, confirm] = [...footer.querySelectorAll<HTMLButtonElement>('button')]
  return { component, dialog, footer, cancel, confirm }
}

it('需求 1：取消与确定走同一条文字按钮路径，取消不再带 icon-only', () => {
  mountDevtools().open()
  const { component, footer, cancel, confirm } = openDialog({ cancelLabel: '取消', confirmLabel: '确定' })
  try {
    expect(footer.classList.contains('rdt-dialog__footer')).toBe(true)
    for (const button of [cancel, confirm]) {
      expect(button.classList.contains('rdt-btn')).toBe(true)
      expect(button.classList.contains('rdt-dialog__action')).toBe(true)
      expect(button.classList.contains('rdt-btn--icon-only')).toBe(false)
      expect(button.querySelector('.rdt-btn__label')).toBeTruthy()
    }
    expect(cancel.textContent).toBe('取消')
    expect(cancel.title).toBe('取消')
    expect(cancel.getAttribute('aria-label')).toBe('取消')
    expect(confirm.title).toBe('确定')
  } finally {
    component.dispose()
  }
})

it('需求 1：异步提交中取消禁用、确定加载，结束后恢复；隐藏取消仍生效', async () => {
  mountDevtools().open()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => { finish = resolve })
  const { component, cancel, confirm } = openDialog({ confirmTone: 'danger', confirmLabel: '删除', onConfirm: () => pending })
  try {
    expect(confirm.classList.contains('rdt-btn--danger')).toBe(true)
    confirm.click()
    expect(confirm.getAttribute('aria-busy')).toBe('true')
    expect(cancel.disabled).toBe(true)
    expect(cancel.classList.contains('rdt-dialog__action')).toBe(true)
    finish()
    await vi.waitFor(() => expect(confirm.getAttribute('aria-busy')).toBeNull())
    expect(cancel.disabled).toBe(false)
    component.patchProps({ hideCancel: true })
    expect(cancel.hidden).toBe(true)
    expect(cancel.classList.contains('rdt-btn--icon-only')).toBe(false)
  } finally {
    component.dispose()
  }
})

it('需求 2：放大态按下缩放手柄但未移动，状态与尺寸都不变', () => {
  const { panel, handle } = maximizedPanel('m4-press')
  const before = geometry()
  const corner = handle('bottom-right')
  pointer(corner, 'pointerdown', before.x + before.width - 2, before.y + before.height - 2)
  expect(panel.dataset.maximized).toBe('true')
  expect(geometry()).toEqual(before)
  // 阈值内的抖动也不算有效移动
  pointer(corner, 'pointermove', before.x + before.width - 4, before.y + before.height - 3)
  expect(panel.dataset.maximized).toBe('true')
  expect(panel.dataset.resizeActive).toBeUndefined()
  pointer(corner, 'pointerup', before.x + before.width - 4, before.y + before.height - 3)
  expect(panel.dataset.maximized).toBe('true')
  expect(geometry()).toEqual(before)
})

it('需求 2：放大态从放大后的矩形起步，拉小后退出放大态并保持拖出的尺寸与位置', () => {
  const { panel, handle } = maximizedPanel('m4-shrink')
  const max = geometry()
  const corner = handle('bottom-right')
  const startX = max.x + max.width - 2
  const startY = max.y + max.height - 2
  pointer(corner, 'pointerdown', startX, startY)
  pointer(corner, 'pointermove', startX - 40, startY - 30)

  expect(panel.dataset.maximized).toBe('false')
  expect(panel.dataset.resizeActive).toBe('true')
  expect(panel.dataset.resizeEdge).toBe('bottom-right')
  expect(panel.classList.contains('is-resizing')).toBe(true)
  expect(geometry()).toEqual({ x: max.x, y: max.y, width: max.width - 40, height: max.height - 30 })

  // 上限是放大后的范围：往外拉不会超过放大矩形
  pointer(corner, 'pointermove', startX + 200, startY + 200)
  expect(geometry()).toEqual(max)
  pointer(corner, 'pointermove', startX - 60, startY - 50)
  pointer(corner, 'pointerup', startX - 60, startY - 50)

  const dragged = { x: max.x, y: max.y, width: max.width - 60, height: max.height - 50 }
  expect(geometry()).toEqual(dragged)
  expect(panel.dataset.resizeActive).toBeUndefined()
  expect(panel.classList.contains('is-resizing')).toBe(false)
  expect(q('button[aria-label="放大"]')).toBeTruthy()

  // 放大前记录作废：再放大、再还原回到刚拖出的尺寸与位置
  click(q('button[aria-label="放大"]'))
  expect(panel.dataset.maximized).toBe('true')
  click(q('button[aria-label="还原"]'))
  expect(panel.dataset.maximized).toBe('false')
  expect(geometry()).toEqual(dragged)
})

it('需求 2：放大态拖左边只改宽度，右边缘固定，高度保持放大后的高度', () => {
  const { panel, handle } = maximizedPanel('m4-left')
  const max = geometry()
  const left = handle('left')
  pointer(left, 'pointerdown', max.x + 1, max.y + 100)
  pointer(left, 'pointermove', max.x + 81, max.y + 100)
  pointer(left, 'pointerup', max.x + 81, max.y + 100)
  expect(panel.dataset.maximized).toBe('false')
  expect(geometry()).toEqual({ x: max.x + 80, y: max.y, width: max.width - 80, height: max.height })
})

it('需求 2：非放大态缩放同样显示边框反馈，松手后淡出', () => {
  const devtools = mountDevtools({ storagePrefix: 'm4-normal' })
  devtools.open()
  const panel = q<HTMLElement>('.rdt-panel')
  expect(panel.querySelector('.rdt-panel__edge-feedback')?.getAttribute('aria-hidden')).toBe('true')
  const right = qa<HTMLElement>('.rdt-panel__resize').find((el) => el.dataset.edge === 'right')!
  pointer(right, 'pointerdown', 500, 300)
  expect(panel.dataset.resizeActive).toBeUndefined()
  pointer(right, 'pointermove', 470, 300)
  expect(panel.dataset.resizeActive).toBe('true')
  expect(panel.dataset.resizeEdge).toBe('right')
  pointer(right, 'pointerup', 470, 300)
  expect(panel.dataset.resizeActive).toBeUndefined()
  expect(panel.dataset.resizeEdge).toBe('right')
})
