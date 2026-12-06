// 侧栏选中态（交互设计 6.3、设计规范 5.3）：中性竖条，无渐变 / 彩色底 / 按下缩放
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/styles')
const rule = (css: string, selector: string) => {
  const index = css.indexOf(`${selector} {`)
  return index < 0 ? '' : css.slice(index, css.indexOf('}', index) + 1)
}

describe('侧栏选中态 Token 与样式', () => {
  it('定义 --rdt-nav-* Token，--rdt-rail-indicator 保留为别名', async () => {
    const tokens = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    expect(tokens).toContain('--rdt-nav-indicator: var(--rdt-text);')
    expect(tokens).toContain('--rdt-nav-icon-selected: var(--rdt-text);')
    expect(tokens).toContain('--rdt-nav-bg-hover: var(--rdt-hover);')
    expect(tokens).toContain('--rdt-nav-bg-selected: transparent;')
    expect(tokens).toContain('--rdt-nav-radius: var(--rdt-radius-xs);')
    expect(tokens).toContain('--rdt-rail-indicator: var(--rdt-nav-indicator);')
  })

  it('选中无底色、竖条 2px 中性色；悬停只有浅底；无按下缩放与弹簧', async () => {
    const css = await fs.readFile(path.join(stylesDir, 'panel.less'), 'utf8')
    const indicator = rule(css, '.rdt-rail__indicator')
    expect(indicator).toContain('width: 2px')
    expect(indicator).toContain('background: var(--rdt-nav-indicator)')
    expect(indicator).toContain('--rdt-ease-spring-snappy')
    const active = rule(css, '.rdt-rail__item.is-active,\n.rdt-rail__item.is-active:hover')
    expect(active).toContain('background: var(--rdt-nav-bg-selected)')
    expect(active).toContain('color: var(--rdt-nav-icon-selected)')
    expect(rule(css, '.rdt-rail__item:hover')).toContain('background: var(--rdt-nav-bg-hover)')
    expect(css).not.toContain('.rdt-rail__item:active')
    const focus = rule(css, '.rdt-rail__item:focus-visible')
    expect(focus).toContain('outline: 2px solid var(--rdt-accent-border)')
    const railBlock = css.slice(css.indexOf('.rdt-rail {'), css.indexOf('.rdt-rail__badge {'))
    expect(railBlock).not.toMatch(/accent-soft|gradient|box-shadow:\s*0 0 \d/)
  })
})
