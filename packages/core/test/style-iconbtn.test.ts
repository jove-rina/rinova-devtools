import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'
import { mountDevtools, q, tick } from './helpers'

const read = (file: string) => readFileSync(path.join(process.cwd(), 'src/styles', file), 'utf8')

function ruleOf(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`)
  expect(start).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

it('图标按钮宽高使用 --rdt-iconbtn-size', () => {
  const rule = ruleOf(read('widgets.less'), '.rdt-btn--icon-only')
  expect(rule).toContain('width: var(--rdt-iconbtn-size)')
  expect(rule).toContain('height: var(--rdt-iconbtn-size)')
})

it('存储操作列外宽固定 82px，单元格左右内边距 10px，按钮容器不再自带内边距与最小宽度', async () => {
  const css = read('widgets.less')
  expect(ruleOf(css, '.rdt-store-table td:has(> .rdt-store-actions)')).toContain('padding-inline: var(--rdt-space-5)')
  const actions = ruleOf(css, '.rdt-store-actions')
  expect(actions).not.toContain('padding-inline')
  expect(actions).not.toContain('min-width')

  mountDevtools({ storagePrefix: 'store-actions-col' }).open('storage')
  await tick(30)
  expect(q<HTMLElement>('.rdt-store-table col[data-key="actions"]').style.width).toBe('82px')
})
