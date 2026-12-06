import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, renderDurationBar, Table, defineTable } from '../src/index'
import { click, mountDevtools, q } from './helpers'

const stylesDir = path.resolve(process.cwd(), 'src/styles')

afterEach(() => {
  document.body.innerHTML = ''
})

describe('M5 Table 方案 B（瑞士高密度工程网格风）', () => {
  it('拖拽列宽时显示实时像素标尺气泡 (+10px, -24px)，松手后隐藏并提交列宽', () => {
    const onWidth = vi.fn()
    const table = mount(Table, {
      rows: [{ id: '1', path: '/api/orders', cost: 42 }],
      columns: [
        { key: 'path', title: 'Endpoint Path', width: '240px' },
        { key: 'cost', title: 'Duration', width: '120px' }
      ],
      onColumnWidthChange: onWidth
    }, document.body)

    try {
      const tip = table.el.querySelector<HTMLElement>('.rdt-table__width-tip')!
      expect(tip).not.toBeNull()
      expect(tip.hidden).toBe(true)

      const resizer = table.el.querySelector<HTMLElement>('.rdt-table__resizer[data-key="path"]')!
      resizer.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 200, clientY: 160 }))
      expect(tip.hidden).toBe(false)
      expect(tip.textContent).toBe('240px')

      window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 344, clientY: 160 }))
      expect(tip.textContent).toBe('384px')
      expect(tip.style.left).toBe('354px')
      expect(tip.style.top).toBe('136px')

      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 344, clientY: 160 }))
      expect(tip.hidden).toBe(true)
      expect(onWidth).toHaveBeenLastCalledWith({ path: 384, cost: 120 })
    } finally {
      table.dispose()
    }
  })

  it('集成过滤输入框、多选批量操作胶囊、标准 34px/高密 28px 切换与底部摘要栏正常联动', () => {
    const onBatch = vi.fn()
    const onDense = vi.fn()
    interface Row { id: string; method: string; path: string }
    const TypedTable = defineTable<Row>()
    const table = mount(TypedTable, {
      rows: [
        { id: '1', method: 'POST', path: '/api/orders/checkout' },
        { id: '2', method: 'GET', path: '/api/user/profile' }
      ],
      columns: [
        { key: 'method', title: 'Method' },
        { key: 'path', title: 'Endpoint Path' }
      ],
      selectable: true,
      filterable: true,
      densityToggle: true,
      activeRowKey: '1',
      batchActions: [{ key: 'copy', label: '批量复制 URL', onClick: onBatch }],
      footer: (ctx) => ({
        left: `${ctx.filtered} requests · ${ctx.selectedCount} selected`,
        right: ctx.activeRow ? `Selected: ${ctx.activeRow.path}` : undefined
      }),
      onDenseChange: onDense
    }, document.body)

    try {
      const toolbar = table.el.querySelector<HTMLElement>('.rdt-table__toolbar')!
      const batch = table.el.querySelector<HTMLElement>('.rdt-table__batch')!
      const filterInput = table.el.querySelector<HTMLInputElement>('.rdt-table__filter')!
      const footerLeft = table.el.querySelector<HTMLElement>('.rdt-table__footer-left')!
      const footerRight = table.el.querySelector<HTMLElement>('.rdt-table__footer-right')!

      expect(toolbar.hidden).toBe(false)
      expect(batch.hidden).toBe(true)
      expect(footerLeft.textContent).toBe('2 requests · 0 selected')
      expect(footerRight.textContent).toBe('Selected: /api/orders/checkout')

      const firstBox = table.el.querySelector<HTMLInputElement>('tbody tr[data-row-key="1"] input[type="checkbox"]')!
      click(firstBox)
      expect(batch.hidden).toBe(false)
      expect(table.el.querySelector('.rdt-table__batch-count')?.textContent).toBe('已选 1 项')

      const batchBtn = table.el.querySelector<HTMLButtonElement>('.rdt-table__batch-btn')!
      click(batchBtn)
      expect(onBatch).toHaveBeenCalledWith(['1'], [{ id: '1', method: 'POST', path: '/api/orders/checkout' }])

      filterInput.value = 'profile'
      filterInput.dispatchEvent(new Event('input', { bubbles: true }))
      expect(table.el.querySelectorAll('tbody tr[data-row-key]')).toHaveLength(1)
      expect(footerLeft.textContent).toBe('1 requests · 1 selected')

      const denseBtn = table.el.querySelector<HTMLButtonElement>('.rdt-table__density-btn[data-density="dense"]')!
      click(denseBtn)
      expect(table.el.classList.contains('is-dense')).toBe(true)
      expect(onDense).toHaveBeenCalledWith(true)
    } finally {
      table.dispose()
    }
  })

  it('renderDurationBar 按最大耗时归一化且最小保留 6%，按 >150ms / >100ms / ≤100ms 阈值着色', () => {
    const slow = renderDurationBar(186, 186, '186 ms')
    const warn = renderDurationBar(142, 186, '142 ms')
    const tiny = renderDurationBar(2, 1000, '2 ms')

    const fill = (el: HTMLElement) => el.querySelector<HTMLElement>('.rdt-table-dur__fill')!
    expect(fill(slow).dataset.tone).toBe('danger')
    expect(fill(slow).style.width).toBe('100%')
    expect(fill(warn).dataset.tone).toBe('warn')
    expect(fill(warn).style.width).toBe('76%')
    expect(fill(tiny).dataset.tone).toBe('accent')
    expect(fill(tiny).style.width).toBe('6%')
  })

  it('Network 面板渲染 Duration 内嵌耗时条与 4xx (is-warn) / 5xx (is-failed) 行语义类', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/500')) return new Response('err', { status: 500 })
      if (url.includes('/429')) return new Response('rate', { status: 429 })
      return new Response('ok', { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const dt = mountDevtools({ storagePrefix: 'm5-table-net' })
    dt.open('network')
    try {
      await window.fetch('/api/500')
      await window.fetch('/api/429')
      await window.fetch('/api/200')
      await new Promise((r) => setTimeout(r, 20))

      const rows = [...q('.rdt-net__list').querySelectorAll<HTMLElement>('tbody tr[data-row-key]')]
      expect(rows).toHaveLength(3)
      expect(rows.some((r) => r.classList.contains('is-failed'))).toBe(true)
      expect(rows.some((r) => r.classList.contains('is-warn'))).toBe(true)
      expect(q('.rdt-net__list').querySelectorAll('.rdt-table-dur__fill')).toHaveLength(3)
      expect(q('.rdt-net__list').querySelectorAll('.rdt-net-method')).toHaveLength(3)
    } finally {
      dt.destroy()
      vi.unstubAllGlobals()
    }
  })

  it('Network 与 Storage 表格隐藏右上角可见列设置按钮，同时保留右键列设置并消除选择列省略号裁切', async () => {
    const dt = mountDevtools({ storagePrefix: 'm5-table-hide-btn' })
    dt.open('network')
    try {
      const netTable = q('.rdt-net__list .rdt-table')
      expect(netTable.querySelector<HTMLButtonElement>('.rdt-table__settings-btn')?.hidden).toBe(true)
      expect(netTable.classList.contains('has-column-settings')).toBe(false)
      dt.open('storage')
      const storeTable = q('.rdt-store__list .rdt-table')
      expect(storeTable.querySelector<HTMLButtonElement>('.rdt-table__settings-btn')?.hidden).toBe(true)
      expect(storeTable.classList.contains('has-column-settings')).toBe(false)
    } finally {
      dt.destroy()
    }
    const data = await fs.readFile(path.join(stylesDir, 'data-components.less'), 'utf8')
    expect(data).toMatch(/\.rdt-table :is\(th, td\)\.rdt-table__select[\s\S]*text-overflow:\s*clip/)
  })

  it('tokens.less 与 data-components.less / widgets.less 落地瑞士高密度工程网格规则', async () => {
    const tokens = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    const data = await fs.readFile(path.join(stylesDir, 'data-components.less'), 'utf8')
    const widgets = await fs.readFile(path.join(stylesDir, 'widgets.less'), 'utf8')

    expect(tokens).toContain('--rdt-table-head-row-h: 32px;')
    expect(tokens).toContain('--rdt-table-row-h: 34px;')
    expect(tokens).toContain('--rdt-table-row-h-dense: 28px;')
    expect(data).toContain('.rdt-table__width-tip')
    expect(data).toContain('.rdt-table-dur__track')
    expect(data).toContain('font-variant-numeric: tabular-nums;')
    expect(widgets).toContain('inset 3px 0 0 var(--rdt-error)')
    expect(widgets).toContain('inset 3px 0 0 var(--rdt-warn)')
  })
})
