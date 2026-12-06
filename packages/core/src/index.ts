import { createDevtools } from './create-devtools'
import type { ConfigField, DevtoolsPlugin } from './types'

export { createDevtools }
export { VERSION } from './version'
export { BUILTIN_LOCALES, DEFAULT_FALLBACK_LOCALE, DEFAULT_LOCALE, formatMessage } from './i18n'
export type { BuiltinMessageKey, DevtoolsLocaleDefinition, DevtoolsMessages, MessageParams } from './i18n'
export { h, icon, button, field, empty, tag, segmented } from './ui/dom'
export type { ButtonOptions } from './ui/dom'
export type { EmptyOptions, FieldOptions } from './ui/dom'
export { Empty, Field, Grid, GridItem, ScrollArea, Section, StatusBar, Toolbar, grid, gridItem, scrollArea, section, statusBar, toolbar } from './ui/layout'
export type { EmptyProps, FieldProps, GridAlign, GridGap, GridGapToken, GridItemProps, GridProps, ScrollAreaProps, SectionProps, StatusBarProps, ToolbarProps } from './ui/layout'
export { Splitter } from './ui/splitter'
export type { SplitterProps } from './ui/splitter'
export { Dialog } from './ui/dialog'
export type { DialogProps, DialogResult } from './ui/dialog'
export { TitleBar, WindowControls, SideNav } from './ui/shell-chrome'
export type { TitleBarProps, WindowControlsProps, SideNavProps } from './ui/shell-chrome'
export { Mascot, MASCOT_AVATARS, MASCOT_MOODS, MASCOT_REACTIONS, createMascot, mascotOf } from './ui/mascot'
export type { MascotBubble, MascotInstance, MascotMood, MascotOptions, MascotProps, MascotReaction } from './ui/mascot'
export { DatePicker } from './ui/date-picker'
export type { DatePickerProps, DatePickerValue, DateRange } from './ui/date-picker'
export { CodeEditor, CODE_EDITOR_HIGHLIGHT_MAX_CHARS, CODE_EDITOR_HIGHLIGHT_MAX_LINES, CODE_EDITOR_PREVIEW_CHARS } from './ui/code-editor'
export type { CodeEditorProps } from './ui/code-editor'
export { defineComponent, mount } from './ui/component'
export type { ComponentDef, ComponentHandle, ComponentView } from './ui/component'
export { Button, BUTTON_CONFIRM_MS, Input, Textarea, Tag, Segmented, input, textarea, switchControl, toggle, checkbox, radio, Switch, Toggle, Checkbox, Radio } from './ui/form-controls'
export type { ButtonProps, InputProps, TextareaProps, TagProps, SegmentedItem, SegmentedProps, SwitchProps, ToggleProps, CheckboxProps, RadioProps } from './ui/form-controls'
export { CheckboxGroup, RadioGroup, checkboxGroup, radioGroup } from './ui/choice-groups'
export type { CheckboxGroupProps, RadioGroupProps, ChoiceGroupOption } from './ui/choice-groups'
export { createPopup } from './ui/popup'
export { PANEL_MOVE_EVENT, watchLayout } from './ui/layout-watch'
export type { PopupCloseReason, PopupHandle, PopupOptions, PopupPlacement, PopupPoint } from './ui/popup'
export { ContextMenu, Popover, Tooltip } from './ui/overlays'
export type { ContextMenuItem, ContextMenuProps, PopoverProps, TooltipProps } from './ui/overlays'
export { MultiSelect, Select } from './ui/select'
export type { MultiSelectProps, SelectOption, SelectProps } from './ui/select'
export { defineTable, renderDurationBar, Table } from './ui/table'
export type { TableBatchAction, TableColumn, TableFooterContext, TableFooterValue, TableProps, TableRowKey, TableSort } from './ui/table'
export { JsonView, KeyValue, JSON_VIEW_PAGE_SIZE } from './ui/inspectors'
export type { CopyResult, JsonViewProps, KeyValueItem, KeyValueProps } from './ui/inspectors'
export { Tabs, SegmentedTabs } from './ui/tabs'
export type { TabItem, TabsProps, SegmentedTabItem, SegmentedTabsProps } from './ui/tabs'
export { formatBytes, formatDuration, formatClock, formatDateTime, formatTimestamp, previewValue, prettyJSON } from './utils/format'
export { toCurl } from './utils/curl'
export type {
  ActionTone,
  BuiltinPluginId,
  ConfigChangePayload,
  ConfigField,
  ConfigGroup,
  ConfigOption,
  ConfigValue,
  DevtoolsAction,
  DevtoolsActionContext,
  DevtoolsBuiltinThemeId,
  DevtoolsInstance,
  DevtoolsOptions,
  DevtoolsPlugin,
  DevtoolsTheme,
  DevtoolsThemeDefinition,
  DevtoolsThemeMode,
  DevtoolsAvatar,
  DefaultCorner,
  FloatRect,
  IconName,
  LauncherOptions,
  LogEntry,
  LogLevel,
  NetworkApi,
  NetworkCaptureOptions,
  NetworkEntry,
  PanelPosition,
  PanelSize,
  PluginContext,
  ReplayOverrides,
  ToastTone,
  ValueMap
} from './types'

export { BUILTIN_THEMES, BUILTIN_THEME_IDS } from './themes'

/** 仅用于获得类型推断，运行时原样返回 */
export function definePlugin(plugin: DevtoolsPlugin): DevtoolsPlugin {
  return plugin
}

/** 仅用于获得类型推断，运行时原样返回 */
export function defineConfig(fields: ConfigField[]): ConfigField[] {
  return fields
}
