from pathlib import Path

def patch(path, replacements):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    for old, new in replacements:
        count = text.count(old)
        if count != 1:
            raise SystemExit(f'EXPECTED 1 got {count} in {path}:\n{old[:200]!r}')
        text = text.replace(old, new)
    p.write_text(text, encoding='utf-8', newline='\n')
    print('patched', path)

patch('packages/core/src/create-devtools.ts', [
(
'''  collapsed?: boolean
  collapsedPos?: PanelPosition | null
  panelPos?: PanelPosition | null
  autoTuck?: boolean
''',
'''  collapsed?: boolean
  maximized?: boolean
  railExpanded?: boolean
  collapsedPos?: PanelPosition | null
  panelPos?: PanelPosition | null
  autoTuck?: boolean
'''
),
(
'''    collapsed: typeof persistedUi.collapsed === 'boolean' ? persistedUi.collapsed : false,
    collapsedPos: isPosition(persistedUi.collapsedPos) ? persistedUi.collapsedPos : null,
    panelPos: isPosition(persistedUi.panelPos) ? persistedUi.panelPos : null,
''',
'''    collapsed: typeof persistedUi.collapsed === 'boolean' ? persistedUi.collapsed : false,
    maximized: typeof persistedUi.maximized === 'boolean' ? persistedUi.maximized : false,
    railExpanded: typeof persistedUi.railExpanded === 'boolean' ? persistedUi.railExpanded : false,
    collapsedPos: isPosition(persistedUi.collapsedPos) ? persistedUi.collapsedPos : null,
    panelPos: isPosition(persistedUi.panelPos) ? persistedUi.panelPos : null,
'''
),
(
'''      getCollapsed: () => ui.collapsed,
      getAutoTuck: () => ui.autoTuck,
      getPanelPos: () => ui.panelPos,
''',
'''      getCollapsed: () => ui.collapsed,
      getMaximized: () => ui.maximized,
      getRailExpanded: () => ui.railExpanded,
      getAutoTuck: () => ui.autoTuck,
      getPanelPos: () => ui.panelPos,
'''
),
(
'''      setCollapsed: (collapsed) => {
        if (ui.collapsed === collapsed) return
        ui.collapsed = collapsed
        saveUi({ collapsed })
        bus.emit('ui:collapsed', { collapsed })
      },
      setAutoTuck: (autoTuck) => {
''',
'''      setCollapsed: (collapsed) => {
        if (ui.collapsed === collapsed) return
        ui.collapsed = collapsed
        saveUi({ collapsed })
        bus.emit('ui:collapsed', { collapsed })
      },
      setMaximized: (maximized) => {
        if (ui.maximized === maximized) return
        ui.maximized = maximized
        saveUi({ maximized })
        bus.emit('ui:maximized', { maximized })
      },
      setRailExpanded: (expanded) => {
        if (ui.railExpanded === expanded) return
        ui.railExpanded = expanded
        saveUi({ railExpanded: expanded })
        bus.emit('ui:rail', { expanded })
      },
      setAutoTuck: (autoTuck) => {
'''
),
(
'''        ui.collapsed = false
        ui.collapsedPos = null
        ui.panelPos = null
        ui.autoTuck = defaultAutoTuck
        ui.activePlugin = ''
        ui.launcher = null
        saveUi({})
        bus.emit('ui:theme', { theme: ui.theme })
        bus.emit('ui:size', { size: ui.size, prev: ui.size })
        bus.emit('ui:collapsed', { collapsed: false })
        bus.emit('ui:autotuck', { autoTuck: defaultAutoTuck })
        bus.emit('ui:pos', { pos: null })
        bus.emit('ui:reset', undefined)
''',
'''        ui.collapsed = false
        ui.maximized = false
        ui.railExpanded = false
        ui.collapsedPos = null
        ui.panelPos = null
        ui.autoTuck = defaultAutoTuck
        ui.activePlugin = ''
        ui.launcher = null
        saveUi({})
        bus.emit('ui:theme', { theme: ui.theme })
        bus.emit('ui:size', { size: ui.size, prev: ui.size })
        bus.emit('ui:collapsed', { collapsed: false })
        bus.emit('ui:maximized', { maximized: false })
        bus.emit('ui:rail', { expanded: false })
        bus.emit('ui:autotuck', { autoTuck: defaultAutoTuck })
        bus.emit('ui:pos', { pos: null })
        bus.emit('ui:reset', undefined)
'''
),
])

# ShellUiState
patch('packages/core/src/ui/shell.ts', [
(
'''  /** 是否收起为迷你胶囊 */
  collapsed: boolean
  /** 收起胶囊的自由停放坐标 */
  collapsedPos?: PanelPosition | null
  /** 展开面板的自由拖拽坐标；null 表示默认停靠在右下角悬浮球上方 */
  panelPos: PanelPosition | null
''',
'''  /** 是否收起为迷你胶囊 */
  collapsed: boolean
  /** 是否放大至视口安全区 */
  maximized: boolean
  /** 侧栏是否展开为图标+名称；默认收起。会话内记忆。 */
  railExpanded: boolean
  /** 收起胶囊的自由停放坐标 */
  collapsedPos?: PanelPosition | null
  /** 展开面板的自由拖拽坐标；null 表示停靠在默认角（出厂为左下角）并与悬浮球错开 */
  panelPos: PanelPosition | null
'''
),
])

# settings label split
patch('packages/core/src/plugins/settings.ts', [
(
'''        rows.push(
          setting(
            'position',
            '面板与悬浮球位置',
            '面板顶栏与悬浮球均可任意拖拽；空闲 4 秒悬浮球轻度贴边',
            h('div', { class: 'rdt-setting__range' }, [
              track(
                mount(Switch, {
                  ariaLabel: '悬浮球贴边隐匿',
                  value: autoTuck,
                  onChange: (next) => rt.ui.setAutoTuck(next)
                })
              ).el,
              button('复位位置', {
                icon: 'rotate-ccw',
                onClick: () => {
                  rt.ui.setPanelPos(null)
                  rt.ui.resetLauncher()
                  ctx.toast('面板与悬浮球已复位', 'success')
                }
              })
            ])
          )
        )
''',
'''        rows.push(
          setting(
            'position',
            '面板与悬浮球位置',
            '面板顶栏与悬浮球均可任意拖拽；复位后回到出厂默认角',
            button('复位位置', {
              icon: 'rotate-ccw',
              onClick: () => {
                rt.ui.setMaximized(false)
                rt.ui.setCollapsed(false)
                rt.ui.setPanelPos(null)
                rt.ui.resetLauncher()
                ctx.toast('面板与悬浮球已复位', 'success')
              }
            })
          ),
          setting(
            'autotuck',
            '悬浮球贴边隐匿',
            '空闲 4 秒后悬浮球向吸附边轻度半隐',
            track(
              mount(Switch, {
                ariaLabel: '悬浮球贴边隐匿',
                value: autoTuck,
                onChange: (next) => rt.ui.setAutoTuck(next)
              })
            ).el
          )
        )
'''
),
])

# index exports
patch('packages/core/src/index.ts', [
(
'''export { Dialog } from './ui/dialog'
export type { DialogProps, DialogResult } from './ui/dialog'
''',
'''export { Dialog } from './ui/dialog'
export type { DialogProps, DialogResult } from './ui/dialog'
export { TitleBar, WindowControls, SideNav } from './ui/shell-chrome'
export type { TitleBarProps, WindowControlsProps, SideNavProps } from './ui/shell-chrome'
'''
),
(
'''  DockSide,
  FloatRect,
''',
'''  DefaultCorner,
  DockSide,
  FloatRect,
'''
),
])

print('create-devtools, shell state, settings, index ok')
