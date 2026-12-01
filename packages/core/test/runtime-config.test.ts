import { expect, it } from 'vitest'
import { defineConfig, definePlugin } from '../src/index'
import { readValue } from '../src/core/runtime'

it('readValue returns a stored value or the fallback', () => {
  expect(readValue({ count: 7 }, 'count', 0)).toBe(7)
  expect(readValue({ count: 7 }, 'missing', 4)).toBe(4)
  expect(readValue({}, 'count', 9)).toBe(9)
})

it('defineConfig and definePlugin return the same object', () => {
  const fields = [{ type: 'text' as const, key: 'appName', label: '名称' }]
  const plugin = { id: 'p', title: 'P', render() {} }
  expect(defineConfig(fields)).toBe(fields)
  expect(definePlugin(plugin)).toBe(plugin)
})
