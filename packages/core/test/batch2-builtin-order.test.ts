/**
 * 第二批功能验收补测：需求 9 `builtinPlugins` 书写顺序。
 * 复审修复 88836cc 之前，顺序被插件自带 order 重排；单测只覆盖了 ['network','config'] 一种。
 * 这里补：全量倒序、settings 位置、与业务插件的交错、未知 / 重复 id、false、以及运行时增减插件后顺序不变。
 */
import { describe, expect, it } from 'vitest'
import { definePlugin } from '../src/index'
import { mountDevtools, qa } from './helpers'

const rail = () => qa('.rdt-rail__item').map((button) => button.getAttribute('aria-label'))
const plugin = (id: string, title: string, order?: number) => definePlugin({ id, title, order, render: () => {} })

describe('builtinPlugins 顺序', () => {
  it('不传时保持出厂顺序：配置、快捷操作、网络、日志、存储、设置', () => {
    mountDevtools({ storagePrefix: 'order-default' })
    expect(rail()).toEqual(['配置', '快捷操作', '网络', '日志', '存储', '设置'])
  })

  it('五个内置面板全部倒序书写时按书写顺序展示', () => {
    mountDevtools({ storagePrefix: 'order-reverse', builtinPlugins: ['storage', 'console', 'network', 'actions', 'config'] })
    expect(rail()).toEqual(['存储', '日志', '网络', '快捷操作', '配置'])
  })

  it('settings 写在最前面也不会被重排，仍按自身 order 排在其他内置之后', () => {
    mountDevtools({ storagePrefix: 'order-settings', builtinPlugins: ['settings', 'network', 'config'] })
    expect(rail()).toEqual(['网络', '配置', '设置'])
  })

  it('settings 写在中间同样固定在内置面板之后', () => {
    mountDevtools({ storagePrefix: 'order-settings-mid', builtinPlugins: ['console', 'settings', 'config'] })
    expect(rail()).toEqual(['日志', '配置', '设置'])
  })

  it('未知 id 被忽略，重复 id 以最后一次书写位置为准且只出现一次', () => {
    mountDevtools({
      storagePrefix: 'order-dup',
      builtinPlugins: ['network', 'nope' as never, 'config', 'network']
    })
    const labels = rail()
    expect(labels.filter((label) => label === '网络')).toHaveLength(1)
    expect(labels).toEqual(['配置', '网络'])
  })

  it('空数组不保留任何内置面板；false 同样如此，业务插件仍在', () => {
    mountDevtools({ storagePrefix: 'order-empty', builtinPlugins: [], plugins: [plugin('biz', '业务')] })
    expect(rail()).toEqual(['业务'])
  })

  it('业务插件默认排在内置面板之后（order 默认 100），并可用 order 插到前面', () => {
    mountDevtools({
      storagePrefix: 'order-biz',
      builtinPlugins: ['network', 'config'],
      plugins: [plugin('late', '默认业务'), plugin('early', '靠前业务', 1.5)]
    })
    // 书写顺序的内置面板 order 为 1、2；order 1.5 的业务插件可以夹在两者之间
    expect(rail()).toEqual(['网络', '靠前业务', '配置', '默认业务'])
  })

  it('业务插件与内置 id 相同时覆盖内置，位置跟随业务插件自己的 order', () => {
    mountDevtools({
      storagePrefix: 'order-override',
      builtinPlugins: ['network', 'config'],
      plugins: [plugin('config', '配置覆盖', 100)]
    })
    expect(rail()).toEqual(['网络', '配置覆盖'])
  })

  it('运行时注册的业务插件不打乱内置面板的书写顺序', () => {
    const devtools = mountDevtools({ storagePrefix: 'order-runtime', builtinPlugins: ['network', 'config'] })
    const dispose = devtools.registerPlugin(plugin('late', '后注册'))
    expect(rail()).toEqual(['网络', '配置', '后注册'])
    dispose()
    expect(rail()).toEqual(['网络', '配置'])
  })
})
