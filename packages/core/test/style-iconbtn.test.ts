import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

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

it('存储操作列为两枚按钮留出最小宽度与内边距', () => {
  const rule = ruleOf(read('widgets.less'), '.rdt-store-actions')
  expect(rule).toContain('padding-inline: var(--rdt-space-5)')
  expect(rule).toContain('min-width: calc(var(--rdt-iconbtn-size) * 2')
})
