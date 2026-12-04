/**
 * 里程碑 3 需求 1、2：pluginOrder 统一序列 + 侧栏拖拽 / 键盘排序持久化。
 * 覆盖：混排内置与业务插件、未列入项追加、白名单交互、settings 吸底、
 * 拖拽记忆优先、恢复默认、动态注册落位、键盘替代与播报、悬浮球快捷胶囊一致。
 */
import { describe, expect, it } from 'vitest'
import { definePlugin } from '../src/index'
import { mountDevtools, q, qa, click, shadow } from './helpers'

const rail = () => qa<HTMLButtonElement>('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))
const pill = () => qa<HTMLButtonElement>('.rdt-launcher-pill__btn').map((button) => button.getAttribute('aria-label'))
const plugin = (id: string, title: string, order?: number) =>
  definePlugin({ id, title, order, render: () => {} })
const uiJson = (prefix: string) => JSON.parse(localStorage.getItem(`${prefix}:ui`) ?? '{}')
const railButton = (label: string) => {
  const btn = qa<HTMLButtonElement>('.rdt-rail__item').find((el) => el.getAttribute('aria-label') === label)
  if (!btn) throw new Error(`rail item not found: ${label}`)
  return btn
}
const pressRail = (label: string, key: string, init: KeyboardEventInit = { ctrlKey: true }) =>
  railButton(label).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
const live = () => q('.rdt-sr-only[role="status"]').textContent ?? ''

describe('pluginOrder 统一序列（需求 1）', () => {
  it('扁平 id 序列混排内置与业务插件；未列入项按 order + title 追加在后', () => {
    mountDevtools({
      storagePrefix: 'm3-order-mix',
      plugins: [plugin('biz', '业务')],
      pluginOrder: ['network', 'biz', 'config']
    })
    // biz(100) 未列入者按 order+title 追加：快捷操作 20、日志 50、存储 60
    expect(rail()).toEqual(['网络', '业务', '配置', '快捷操作', '日志', '存储', '设置'])
  })

  it('pluginOrder 只决定顺序不决定出现与否：白名单外的内置不出现，序列里未注册的 id 不占位', () => {
    mountDevtools({
      storagePrefix: 'm3-order-whitelist',
      builtinPlugins: ['config', 'network'],
      pluginOrder: ['ghost', 'network', 'config']
    })
    expect(rail()).toEqual(['网络', '配置'])
  })

  it('settings 写入 pluginOrder 不生效不报错，始终吸底', () => {
    mountDevtools({
      storagePrefix: 'm3-order-settings',
      builtinPlugins: ['settings', 'network', 'config'],
      pluginOrder: ['settings', 'config', 'network']
    })
    expect(rail()).toEqual(['配置', '网络', '设置'])
    // 设置按钮不在可排序项容器里，而在 footer
    expect(q('.rdt-rail__footer .rdt-rail__item').getAttribute('aria-label')).toBe('设置')
  })

  it('不传 pluginOrder 时保持现状：builtinPlugins 书写顺序优先于 order', () => {
    mountDevtools({ storagePrefix: 'm3-order-default', builtinPlugins: ['network', 'config'] })
    expect(rail()).toEqual(['网络', '配置'])
  })
})

describe('侧栏排序记忆（需求 2）', () => {
  it('Ctrl+↑/↓ 移动聚焦项、写入 ui.pluginOrder 并播报，焦点跟随被移项', () => {
    mountDevtools({ storagePrefix: 'm3-key-order' })
    pressRail('网络', 'ArrowUp')
    expect(rail()).toEqual(['配置', '网络', '快捷操作', '日志', '存储', '设置'])
    expect(uiJson('m3-key-order').pluginOrder).toEqual(['config', 'network', 'actions', 'console', 'storage'])
    expect(live()).toBe('网络已移到第 2 位，共 5 个面板')
    expect(shadow().activeElement).toBe(railButton('网络'))
    pressRail('网络', 'ArrowDown', { metaKey: true })
    expect(rail()).toEqual(['配置', '快捷操作', '网络', '日志', '存储', '设置'])
    expect(live()).toBe('网络已移到第 3 位，共 5 个面板')
  })

  it('边界处按键不越界；settings 无排序快捷键', () => {
    mountDevtools({ storagePrefix: 'm3-key-edge' })
    pressRail('配置', 'ArrowUp')
    expect(rail()).toEqual(['配置', '快捷操作', '网络', '日志', '存储', '设置'])
    expect(uiJson('m3-key-edge').pluginOrder).toBeNull()
    expect(railButton('设置').getAttribute('aria-keyshortcuts')).toBeNull()
    expect(railButton('网络').getAttribute('aria-keyshortcuts')).toContain('Control+ArrowDown')
  })

  it('拖拽超过阈值换位并写记忆；不足阈值仍是点击切换', () => {
    mountDevtools({ storagePrefix: 'm3-drag' })
    const target = railButton('网络')
    const pointer = (type: string, y: number, node: EventTarget = target) =>
      node.dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 20, clientY: y })
      )
    // 不足阈值：点击切换到网络面板
    pointer('pointerdown', 100)
    pointer('pointerup', 104, shadow())
    click(target)
    expect(q('.rdt-content__title').textContent).toBe('网络')
    expect(uiJson('m3-drag').pluginOrder).toBeNull()
    // 超过阈值拖拽：网络下移一位（jsdom 无布局，项距按兜底 32px）
    pointer('pointerdown', 100)
    pointer('pointermove', 140, shadow())
    expect(target.classList.contains('is-dragging')).toBe(true)
    expect(qa('.rdt-rail__drop-indicator')).toHaveLength(1)
    pointer('pointerup', 140, shadow())
    expect(rail()).toEqual(['配置', '快捷操作', '日志', '网络', '存储', '设置'])
    expect(uiJson('m3-drag').pluginOrder).toEqual(['config', 'actions', 'console', 'network', 'storage'])
    expect(qa('.rdt-rail__drop-indicator')).toHaveLength(0)
  })

  it('拖拽中 Escape 取消：回到原位、不写记忆', () => {
    mountDevtools({ storagePrefix: 'm3-drag-cancel' })
    const target = railButton('网络')
    target.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 20, clientY: 100 })
    )
    shadow().dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: 20, clientY: 160 })
    )
    expect(target.classList.contains('is-dragging')).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(rail()).toEqual(['配置', '快捷操作', '网络', '日志', '存储', '设置'])
    expect(uiJson('m3-drag-cancel').pluginOrder).toBeNull()
    expect(qa('.rdt-rail__drop-indicator')).toHaveLength(0)
  })

  it('拖拽记忆优先于代码配置顺序（已确认口径）', () => {
    localStorage.setItem('m3-mem:ui', JSON.stringify({ pluginOrder: ['console', 'network'] }))
    mountDevtools({ storagePrefix: 'm3-mem', pluginOrder: ['config', 'actions'] })
    // 记忆两项在前，未记忆项按代码顺序追加：config 在 pluginOrder 里先于 actions，其余 order+title
    expect(rail()).toEqual(['日志', '网络', '配置', '快捷操作', '存储', '设置'])
    expect(pill()).toEqual(['打开日志', '打开网络', '打开配置', '打开快捷操作', '打开存储'])
  })

  it('动态注册插件追加在记忆序列之后，不按其 order 插队', () => {
    localStorage.setItem('m3-dyn:ui', JSON.stringify({ pluginOrder: ['console', 'network'] }))
    const devtools = mountDevtools({ storagePrefix: 'm3-dyn' })
    devtools.registerPlugin(plugin('biz', '业务', 1))
    // 追加在记忆序列之后；追加段内仍按代码顺序（order + title）
    expect(rail()).toEqual(['日志', '网络', '业务', '配置', '快捷操作', '存储', '设置'])
  })

  it('设置「面板顺序」行：无记忆时按钮禁用，恢复后回到代码顺序并播报', () => {
    localStorage.setItem('m3-reset:ui', JSON.stringify({ pluginOrder: ['console', 'network'] }))
    const devtools = mountDevtools({
      storagePrefix: 'm3-reset',
      pluginOrder: ['config', 'network', 'actions']
    })
    expect(rail()).toEqual(['日志', '网络', '配置', '快捷操作', '存储', '设置'])
    devtools.open('settings')
    const resetBtn = qa<HTMLButtonElement>('.rdt-setting[data-setting="plugin-order"] .rdt-btn')[0]
    expect(resetBtn).toBeTruthy()
    expect(resetBtn.disabled).toBe(false)
    click(resetBtn)
    expect(rail()).toEqual(['配置', '网络', '快捷操作', '日志', '存储', '设置'])
    expect(uiJson('m3-reset').pluginOrder).toBeNull()
    expect(live()).toBe('已恢复默认顺序')
    // 恢复后按钮重新禁用（设置面板随 ui:plugin-order 重渲染）
    expect(qa<HTMLButtonElement>('.rdt-setting[data-setting="plugin-order"] .rdt-btn')[0].disabled).toBe(true)
  })

  it('「清除本工具数据」一并清除排序记忆', () => {
    localStorage.setItem('m3-clear:ui', JSON.stringify({ pluginOrder: ['console', 'network'] }))
    const devtools = mountDevtools({ storagePrefix: 'm3-clear' })
    devtools.open('settings')
    const resetBtn = qa<HTMLButtonElement>('.rdt-setting[data-setting="data"] .rdt-btn')[0]
    click(resetBtn)
    click(resetBtn)
    expect(rail()).toEqual(['配置', '快捷操作', '网络', '日志', '存储', '设置'])
    expect(uiJson('m3-clear').pluginOrder).toBeNull()
  })
})
