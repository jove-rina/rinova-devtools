from pathlib import Path

def patch(path, replacements):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    for old, new in replacements:
        count = text.count(old)
        if count != 1:
            raise SystemExit(f'EXPECTED 1 got {count} in {path}:\n{old[:220]!r}')
        text = text.replace(old, new)
    p.write_text(text, encoding='utf-8', newline='\n')
    print('patched', path)

# tokens
patch('packages/core/src/styles/tokens.less', [
('  --rdt-rail-item-size: 30px;\n', '  --rdt-rail-item-size: 30px;\n  --rdt-rail-w-expanded: 128px;\n'),
('  --rdt-rail-item-size: 24px;\n', '  --rdt-rail-item-size: 24px;\n  --rdt-rail-w-expanded: 108px;\n'),
('  --rdt-rail-item-size: 34px;\n', '  --rdt-rail-item-size: 34px;\n  --rdt-rail-w-expanded: 148px;\n'),
])

patch('packages/core/src/styles/panel.less', [
(
'''  /* Use the expanded width for the dock offset so collapsing keeps the left edge fixed. */
  left: calc(100% - var(--rdt-panel-gap) - var(--rdt-w, var(--rdt-panel-w)));
  bottom: 56px;
''',
'''  /* 出厂默认停靠在左下角，并与悬浮球在垂直方向错开 */
  left: var(--rdt-panel-gap);
  right: auto;
  top: auto;
  bottom: 56px;
'''
),
(
'''.rdt-panel.is-open {
  opacity: 1;
  pointer-events: auto;
  transform: translate3d(0, 0, 0) scale(1);
''',
'''.rdt-panel[data-corner='bottom-right']:not([data-positioned='true']) {
  left: calc(100% - var(--rdt-panel-gap) - var(--rdt-w, var(--rdt-panel-w)));
  right: auto;
  top: auto;
  bottom: 56px;
}

.rdt-panel[data-corner='bottom-left']:not([data-positioned='true']) {
  left: var(--rdt-panel-gap);
  right: auto;
  top: auto;
  bottom: 56px;
}

.rdt-panel[data-corner='top-left']:not([data-positioned='true']) {
  left: var(--rdt-panel-gap);
  right: auto;
  top: 56px;
  bottom: auto;
}

.rdt-panel[data-corner='top-right']:not([data-positioned='true']) {
  left: calc(100% - var(--rdt-panel-gap) - var(--rdt-w, var(--rdt-panel-w)));
  right: auto;
  top: 56px;
  bottom: auto;
}

.rdt-panel.is-open {
  opacity: 1;
  pointer-events: auto;
  transform: translate3d(0, 0, 0) scale(1);
'''
),
(
'''.rdt-panel:not([data-positioned='true']) .rdt-panel__resize[data-edge='right'],
.rdt-panel:not([data-positioned='true']) .rdt-panel__resize[data-edge='bottom'],
.rdt-panel[data-collapsed='true'] .rdt-panel__resize {
  display: none;
}
''',
'''.rdt-panel:not([data-positioned='true'])[data-corner='bottom-left'] .rdt-panel__resize[data-edge='left'],
.rdt-panel:not([data-positioned='true'])[data-corner='bottom-left'] .rdt-panel__resize[data-edge='bottom'],
.rdt-panel:not([data-positioned='true'])[data-corner='bottom-right'] .rdt-panel__resize[data-edge='right'],
.rdt-panel:not([data-positioned='true'])[data-corner='bottom-right'] .rdt-panel__resize[data-edge='bottom'],
.rdt-panel:not([data-positioned='true'])[data-corner='top-left'] .rdt-panel__resize[data-edge='left'],
.rdt-panel:not([data-positioned='true'])[data-corner='top-left'] .rdt-panel__resize[data-edge='top'],
.rdt-panel:not([data-positioned='true'])[data-corner='top-right'] .rdt-panel__resize[data-edge='right'],
.rdt-panel:not([data-positioned='true'])[data-corner='top-right'] .rdt-panel__resize[data-edge='top'],
.rdt-panel[data-collapsed='true'] .rdt-panel__resize,
.rdt-panel[data-maximized='true'] .rdt-panel__resize {
  display: none;
}
'''
),
(
'''.rdt-content__title {
  margin: 0;
  flex: none;
  font-size: var(--rdt-text-sm);
  font-weight: var(--rdt-weight-semibold);
  color: var(--rdt-text);
  letter-spacing: var(--rdt-tracking-tight);
  white-space: nowrap;
}
''',
'''.rdt-content__title {
  margin: 0;
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--rdt-text-sm);
  font-weight: var(--rdt-weight-semibold);
  color: var(--rdt-text);
  letter-spacing: var(--rdt-tracking-tight);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
'''
),
(
'''.rdt-plugin-view > .rdt-btn {
  flex: 0 0 auto;
  min-height: var(--rdt-control-h);
}
''',
'''.rdt-plugin-view > .rdt-btn {
  flex: 0 0 auto;
  min-height: var(--rdt-control-h);
}

/* 设置等配置页：只在标题栏与状态栏之间滚动，底部留白避免首屏裁切到底 */
.rdt-plugin-view[data-plugin='settings'] {
  overflow: hidden;
}

.rdt-plugin-view[data-plugin='settings'] .rdt-settings,
.rdt-plugin-view[data-plugin='settings'] .rdt-layout-scroll {
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
}

.rdt-plugin-view[data-plugin='settings'] .rdt-layout-scroll__content,
.rdt-settings .rdt-layout-scroll__content {
  padding-bottom: var(--rdt-space-8);
}
'''
),
])

# rail expanded + sm theme + header context — append after .rdt-rail__item rules
# Find a unique insertion point after .rdt-rail__version block / before sm
text = Path('packages/core/src/styles/panel.less').read_text(encoding='utf-8')
needle = "/* 小视图 (sm: 320×360 · 12px 基准字号) 专项重设计：取消左侧垂直栏，转为 28px 顶部紧凑图标条，释放 100% 横向宽度 */"
if needle not in text:
    raise SystemExit('sm comment not found')
insert = '''/* 侧栏展开：图标 + 名称；收起仅图标，Tooltip 立即出现 */
.rdt-header__context {
  min-width: 0;
  flex: 1 1 auto;
}

.rdt-rail.is-expanded {
  width: var(--rdt-rail-w-expanded);
}

.rdt-rail__items,
.rdt-rail__footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: inherit;
  width: 100%;
}

.rdt-rail.is-expanded .rdt-rail__items,
.rdt-rail.is-expanded .rdt-rail__footer {
  align-items: stretch;
}

.rdt-rail__label {
  display: none;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--rdt-text-2xs);
}

.rdt-rail.is-expanded .rdt-rail__item,
.rdt-rail.is-expanded .rdt-rail__theme {
  width: auto;
  justify-content: flex-start;
  gap: var(--rdt-space-2);
  padding-inline: var(--rdt-space-2);
}

.rdt-rail.is-expanded .rdt-rail__label,
.rdt-rail.is-expanded .rdt-rail__theme-label {
  display: inline-block;
}

.rdt-rail__theme {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rdt-rail__theme-label {
  display: none;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--rdt-text-2xs);
}

.rdt-rail__toggle {
  margin: var(--rdt-space-1) 0;
  flex: none;
}

.rdt-rail__indicator-host {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

''' + needle
text = text.replace(needle, insert, 1)

# sm: show theme in top bar, hide toggle and labels
old_sm = """.rdt-root[data-size='sm'] .rdt-rail__indicator,
.rdt-root[data-size='sm'] .rdt-rail__version,
.rdt-root[data-size='sm'] .rdt-brand__env,
.rdt-root[data-size='sm'] .rdt-content__subtitle,
.rdt-root[data-size='sm'] .rdt-header__theme-btn {
  display: none !important;
}"""
new_sm = """.rdt-root[data-size='sm'] .rdt-rail__indicator,
.rdt-root[data-size='sm'] .rdt-rail__indicator-host,
.rdt-root[data-size='sm'] .rdt-rail__version,
.rdt-root[data-size='sm'] .rdt-rail__toggle,
.rdt-root[data-size='sm'] .rdt-rail__spacer,
.rdt-root[data-size='sm'] .rdt-rail__label,
.rdt-root[data-size='sm'] .rdt-rail__theme-label,
.rdt-root[data-size='sm'] .rdt-brand__env,
.rdt-root[data-size='sm'] .rdt-content__subtitle,
.rdt-root[data-size='sm'] .rdt-header__theme-btn {
  display: none !important;
}

.rdt-root[data-size='sm'] .rdt-rail,
.rdt-root[data-size='sm'] .rdt-rail__items,
.rdt-root[data-size='sm'] .rdt-rail__footer {
  flex-direction: row;
  align-items: center;
  width: auto;
}

.rdt-root[data-size='sm'] .rdt-rail__footer {
  margin-left: auto;
}"""
if old_sm not in text:
    raise SystemExit('sm hide block not found')
text = text.replace(old_sm, new_sm, 1)
Path('packages/core/src/styles/panel.less').write_text(text, encoding='utf-8', newline='\n')
print('panel.less rail/sm ok')
