import type { DevtoolsAction } from '../types'
import type { Runtime } from './runtime'

/**
 * 动作执行共享助手（里程碑 4 X1 收口抽取）：快捷操作面板与命令面板走同一执行上下文与错误反馈口径。
 * 两段式确认由各入口自行裁决（面板卡片 armed / 命令面板结果行 armed），到达这里即「真正执行」。
 * `setValue` 统一按 `'program'` 来源写入（与快捷操作面板既有行为一致），失败统一 toast 错误文案并打 console。
 */
export async function runDevtoolsAction(rt: Runtime, action: DevtoolsAction): Promise<void> {
  try {
    await action.run({
      devtools: rt.getInstance(),
      values: rt.config.get(),
      getValue: (key, fallback) => rt.config.getValue(key, fallback),
      setValue: (key, value) => rt.config.set(key, value, 'program'),
      open: (pluginId) => rt.open(pluginId),
      close: () => rt.close(),
      toast: (text, tone) => rt.toast(text, tone),
      copy: (text) => rt.copy(text)
    })
  } catch (error) {
    rt.toast(error instanceof Error ? error.message : String(error), 'error')
    console.error('[rinova-devtools] action failed', error)
  }
}
