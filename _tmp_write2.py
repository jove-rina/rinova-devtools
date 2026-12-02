from pathlib import Path

def patch(path, replacements, once=True):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    for old, new in replacements:
        count = text.count(old)
        if count == 0:
            raise SystemExit(f'NOT FOUND in {path}:\n{old[:180]!r}')
        if once and count != 1:
            raise SystemExit(f'EXPECTED 1 got {count} in {path}:\n{old[:180]!r}')
        text = text.replace(old, new) if once else text.replace(old, new)
    p.write_text(text, encoding='utf-8', newline='\n')
    print('patched', path)

# --- types.ts ---
patch('packages/core/src/types.ts', [
(
'''export interface PanelPosition {
''',
'''/** 面板与悬浮球的出厂默认角，同时约束首次展开、缩小落点、悬浮球初始位置和复位位置 */
export type DefaultCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export interface PanelPosition {
'''
),
(
'''  /** 面板视图大小档位：'sm'（小）| 'md'（默认）| 'lg'（大），默认 'md' */
  size?: PanelSize
''',
'''  /** 面板视图大小档位：'sm'（小）| 'md'（默认）| 'lg'（大），默认 'md' */
  size?: PanelSize
  /**
   * 面板与悬浮球的出厂默认角，默认 `'bottom-left'`。
   * 同一取值同时约束：无拖拽记忆时的首次展开停靠、悬浮球初始位置、缩小落点和「复位位置」。
   * 用户拖拽后的本地记忆优先，直到复位。
   */
  defaultCorner?: DefaultCorner
'''
),
])

# --- runtime.ts ---
patch('packages/core/src/core/runtime.ts', [
(
'''  getCollapsed(): boolean
  getAutoTuck(): boolean
  getPanelPos(): PanelPosition | null
  setTheme(theme: DevtoolsTheme): void
  setSize(size: PanelSize): void
  setCollapsed(collapsed: boolean): void
  setAutoTuck(autoTuck: boolean): void
  setPanelPos(pos: PanelPosition | null): void
''',
'''  getCollapsed(): boolean
  getMaximized(): boolean
  getRailExpanded(): boolean
  getAutoTuck(): boolean
  getPanelPos(): PanelPosition | null
  setTheme(theme: DevtoolsTheme): void
  setSize(size: PanelSize): void
  setCollapsed(collapsed: boolean): void
  setMaximized(maximized: boolean): void
  setRailExpanded(expanded: boolean): void
  setAutoTuck(autoTuck: boolean): void
  setPanelPos(pos: PanelPosition | null): void
'''
),
])

print('types + runtime ok')
