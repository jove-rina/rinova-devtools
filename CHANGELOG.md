# Changelog

English | [简体中文](./CHANGELOG.zh-CN.md)

All notable changes to this project are documented here. The three packages
(`@rinova/devtools`, `@rinova/devtools-vue`, `@rinova/devtools-react`) are versioned together.

## Unreleased

### Added

- Playground published to GitHub Pages: <https://jove-rina.github.io/rinova-devtools/>. Every push to `master` is built and deployed by `.github/workflows/deploy-playground.yml`. Deep links work and survive reload under the sub-path deployment (`404.html` fallback), and the `/api/*` endpoints missing from a static host are served by a Service Worker with the same status codes, delays and upload summaries as `pnpm dev`.

## 1.0.1 - 2026-12-06

### Changed

- Package READMEs load the panel showcase from <https://devtools.jove-rina.top/panel-showcase.en-US.svg>, and link documentation to <https://devtools.jove-rina.top>.

## 1.0.0 - 2026-12-06

First stable release. `@rinova/devtools`, `@rinova/devtools-vue` and `@rinova/devtools-react` move together from `0.12.5` to `1.0.0`. This version ships the internationalization and in-panel keyboard experience, and the visual redesign, that had been listed under Unreleased.

### Breaking changes

- Removed inactive `@deprecated` options (`dock`, `density`, `width`, `minWidth`, `maxWidth`) from `DevtoolsOptions`, removed unused types `DockSide`, `DevtoolsDensity`, and `DevtoolsBuiltinTheme`, and pruned dead CSS rules and unused i18n keys.

### Added

- `DevtoolsPlugin.padding?: boolean` (defaults to `true`): `.rdt-plugin-view` now provides uniform 4-side padding (`var(--rdt-panel-pad-y) var(--rdt-panel-pad-x)`) by default, while built-in full-bleed / self-scrolling panels and custom plugins can set `padding: false` to control their own insets; Config (`.rdt-config`) and shared toolbars (`.rdt-toolbar`) are also aligned to `--rdt-panel-pad-x`.
- New default pixel avatar `'bot'` (Hover Probe) with theme-linked `--rdt-mascot-led` across all 5 built-in themes and Dark/Light modes (total 5 avatars: `bot`, `faye`, `prince`, `princess`, `cat`), plus public `Mascot` / `RdtMascot`, `createMascot`, `mascotOf`, `MASCOT_AVATARS`, `MASCOT_MOODS`, and `MASCOT_REACTIONS` exports.
- `SegmentedTabs` / `RdtSegmentedTabs`: single-line capsule-rail tab strip with optional badges and panels.
- `Table` high-density engineering grid enhancements: `filterable` / `filter` / `defaultFilter` / `filterPredicate` / `onFilterChange`, `densityToggle` / `onDenseChange` (34px standard / 28px dense), `batchActions`, `footer`, `columnSettingsButton` (visible header icon button alongside right-click and `Shift+F10`), live pixel width ruler tooltip during column resizing, and exported `renderDurationBar()` helper.
- Redesigned consumer-facing interactive Playground (`examples/playground`): 50/50 split documentation & live workbench covering Overview, Guides, all 36 built-in components, Built-in & Custom Plugins, API Sandbox, and Live Showcase Recipes with bilingual switch, 5-theme × Dark/Light sync, `⌘K` global search, and opening brand logo animation.
- Command palette: press `Ctrl`/`⌘+K` while focus is inside the panel (or click the "Search" entry at the right end of the status bar) to open it; pressing again or `Esc` closes it and restores the pre-open focus. It indexes four kinds of entries: registered panels (switch panel), quick actions (including two-stage confirm, sharing the same confirm-and-run chain as the actions panel), config fields and settings rows (locate and focus only — never modifying values or executing dangerous operations directly); user data such as network, logs and storage is not indexed. Matching is case-insensitive, word-order-free and width-normalized; built-in entries can always be found by both their Chinese and English built-in names. With empty input all panels are listed; with usage history a "Recent" group appears (up to 5, deduplicated, most-recent-first, persisted under `<prefix>:command-recent` and cleared by clear-data). `↑`/`↓` cycles the selection across groups, hovering selects, clicking equals Enter, and `Tab` never leaves the overlay; switching locale while open keeps the query and repaints results in place. Registering or unregistering panels, actions and config fields refreshes the index live. This round does not open custom commands, key rebinding, or a hidden/disabled API for actions.
- List keyboard navigation: the network, storage, console and actions lists share one set of keys — each list is a single Tab stop (roving tabindex), `↑`/`↓` moves row by row (clamped at the ends), `Home`/`End` jumps to the first/last row, `PageUp`/`PageDown` moves by a page; `Enter` opens the detail or executes the action (no-op on log rows); with a split detail open, moving the row makes the detail follow, and `Esc` closes the detail back onto the original row; in the narrow replacement layout, opening a detail with `Enter` moves focus into the back control. Inline buttons stay naturally tabbable and do not capture arrow keys.
- `Table` adds `onRowFocus` (fired after keyboard focus moves between rows) and `rowAriaLabel` (row-level accessible name); clickable data rows support full row keyboard navigation (keys as above, visual order after sorting, full-data order under virtual scrolling with automatic reveal, focus migrating to a neighbour row when the focused row is removed or filtered out). Vue `RdtTable` and React `RdtTable` support both props as well.
- I18N: built-in `zh-CN` and `en-US` messages for every panel, plugin and component string. New options `locale` (default `zh-CN`), `fallbackLocale` (default `en-US`), `locales` and `messages`; instance methods `setLocale`, `getLocale`, `listLocales`, `registerLocale`, `registerMessages` and `t`; event `ui:locale`; plugin context `t` and `getLocale`. Lookup order: consumer override for the current locale, built-in current locale, consumer override for the fallback locale, built-in fallback, then the key; empty strings count as missing. The chosen locale persists in `ui.locale` and is cleared by clear-data.
- Settings adds a language row at the top of Appearance (label fixed as “语言 · Language”); switching updates text in place without rebuilding plugins or closing the panel, and the panel root `lang` follows the locale.
- Vue and React `useDevtools()` return `locale`, `setLocale` and `t`.

### Changed

- Visual design overhaul (v2 Design Tokens): deeper surface elevation tiers, `1px` optical top highlights (`--rdt-highlight-top`), glass border (`--rdt-border-glass`), unified dual-ring focus (`--rdt-focus-ring`), `6px` theme-aware scrollbars across all components, latching hardware `Toggle` (embedded micro-switch / LED slot), unified dashed read-only state across form controls, layout-stable CSS Grid `Button` confirm state, and fixed-height `JsonView` pagination.
- Network detail redesigned as a 3-section 5-tab card layout (`Overview`, `Headers`, `Payload`, `Response`, `Replay`) using `SegmentedTabs`, `CodeEditor`, and inline replay send, removing redundant top back/replay buttons.
- Settings redesigned as a grouped-card layout (`Appearance & Theme`, `Launcher & Mascot`, `Layout & Data`) with a top live bilingual search filter and `Empty` state.
- Actions card semantics: the whole card is now the single row-level executable control — clicking anywhere on the card or pressing `Enter` / `Space` while focused runs the same confirm-and-execute chain; the "Run" affordance on the right is no longer an independently focusable and clickable button, it only carries visual emphasis and the confirm state (the confirm label and countdown bar are unchanged). A card occupies a single Tab stop and arrow keys move linearly in registration order (including the two-column layout at the large size).
- Dialog footer: cancel and confirm now share one height (`--rdt-control-h`) and one width, the wider label clamped by the new `--rdt-dialog-action-min-w` / `--rdt-dialog-action-max-w` tokens (72–112 / 84–128 / 96–144px for sm / md / lg). Labels stay on one line and truncate with an ellipsis, with the full text in `title`. While loading, the label is hidden but keeps its space and the spinner is centered, so the width does not change. The cancel button no longer keeps the icon-only size, and it is disabled while an async confirm is pending; a danger confirm is drawn solid. The dialog minimum width follows the size tier (`--rdt-dialog-min-w`: 240 / 280 / 320px).
- Resizing a maximized panel starts from the maximized rectangle. Pressing a handle without moving changes nothing; the first move exits the maximized state and keeps the dragged size and position, and the pre-maximize snapshot is dropped, so the next maximize / restore returns to the dragged geometry. Dragging the title bar still restores first.
- Resizing shows border feedback: a 2px accent line with a soft glow on the dragged edge (both edges and the accent corner marker for corner handles), from the first move until it fades out on release; static under `prefers-reduced-motion: reduce`.
- `--rdt-font-sans` adds `"Segoe UI"` after `"SF Pro Text"`, before the Chinese fonts.
- When the launcher shares the panel's anchor corner, the maximized panel no longer covers it: a bottom-corner panel stops 8px above the launcher, a top-corner panel starts 8px below it, width still fills the viewport, and outward resizing uses the same limit.
- When the launcher sits on a viewport edge (not a corner), the maximized panel leaves that edge's strip free and stops 8px from the launcher; if that would go below the minimum size it yields on the other axis instead.
- While the launcher is being dragged, the maximized panel avoids the position it will snap to on release, and recomputes after the snap.

## 0.12.5 - 2026-12-04

### Added

- `CODE_EDITOR_HIGHLIGHT_MAX_CHARS` (50 000) export: `CodeEditor` content longer than this also falls back to plain text, so one huge minified line no longer produces tens of thousands of highlight nodes.

### Changed

- Network details and replay: request body and Params are split into two tabs with a count badge on Params; request headers stay in their own section. Params is parsed from the URL and keeps duplicate keys. The replay editor's Params tab is two-way synced with the URL field, and sending and「cURL」use the URL.
- Network details: the request-body and response-body title rows no longer have a separate copy button; copy through the「复制代码」button in the text box toolbar, which copies the displayed (pretty-printed for JSON) text.
- Replay editor: the send button is labelled「发送请求」.
- Status bar: the capture state reads「采集」/「暂停」 instead of "capturing" / "paused".
- Maximized panel: dragging the header or a resize handle now restores the panel first and then drags or resizes it. A single or double click on the header still toggles maximize / restore.
- `CodeEditor` performance on large content: plain-text (downgraded) documents now render only the lines near the viewport and swap them while scrolling; search runs on in-memory strings across the whole document, and highlight-mode search only touches the lines whose hits changed. At ~1.2 MB / 47k lines a search keystroke drops from ~1.5 s to ~10–30 ms and mounting from ~5 s to ~0.2 s. Lines longer than 1024 characters are rendered in chunks, at most 1000 hits are marked per text segment, and the「格式化」JSON check only runs when the button is visible. Hit counts and previous / next navigation apply to the content on screen.
- Because downgraded content is windowed, the browser's own find-in-page no longer sees lines outside the window; use the editor search. The editable textarea still holds the full text.

- Read-only `CodeEditor` content longer than `CODE_EDITOR_PREVIEW_CHARS` (20 000) shows only a preview ending with `… [truncated N chars]`; the「复制代码」button still copies the full text, editable mode always shows the full text, and search covers the preview.

### Fixed

- Repeated `CodeEditor` searches no longer fragment highlighted lines into ever more text nodes.

## 0.12.0 - 2026-12-04

Milestone 3 (plugin ordering and panel enhancements): `pluginOrder` mixes built-in and business plugins in one flat id sequence, and the side nav can be reordered by drag or keyboard with persistence; theming becomes "theme id × dark/light mode" with 5 built-in themes that each ship dark and light token sets; a new button-style `Toggle` component; network and storage details now show `pathname + query` only, offer a text / JSON-tree switch, an IMG preview, and an editable replay; fixes for console object arguments degrading to `[object Object]` and the panel's own ResizeObserver loop errors. Component APIs and usage are documented in `docs/API与使用说明.md`.

### Breaking changes

- `DevtoolsThemeDefinition` structure: single `base` + `tokens` is replaced by `{ id, label, preview?, dark?, light? }` — two incremental token sets, at least one of `dark` / `light` required; undeclared tokens fall back to the same side of the built-in `default` theme. The legacy `{ base, tokens }` format still registers but is deprecated: it is treated as providing only the `base` side, and the other side renders with the `default` theme (the theme stays selected).
- `options.theme` semantics: it is now a **theme id** (built-in `'default' | 'emerald' | 'violet' | 'amber' | 'slate'` or a registered custom theme id), factory default `'default'`. The legacy values `'dark' | 'light' | 'auto'` are still accepted but no longer name a theme — they map to the default theme plus the corresponding dark/light mode.
- Migration: use the new `themeMode` option (`DevtoolsThemeMode`) for a fixed dark / light / system-following mode; passing `'dark' | 'light' | 'auto'` to `rt.ui.setTheme` or a persisted `ui.theme` also only switches the mode, not the selected theme, and the three words cannot be registered as theme ids. Persisted `ui.theme` values migrate automatically (`'dark' | 'light' | 'auto'` → default theme + matching mode; a legacy custom id → that theme + the mode from its `base`). `DevtoolsBuiltinTheme` remains as a deprecated alias of `DevtoolsThemeMode`.

### Added

- `pluginOrder?: string[]` (`DevtoolsOptions`): a flat id sequence covering built-in and business plugins; the writing order is the rail order. It only orders, it does not decide presence: `builtinPlugins` stays the built-in whitelist, unregistered ids in the sequence take no slot and do not error, and registered plugins not in the sequence are appended by `order` (default 100) + `title`. `'settings'` in the sequence is ignored and always pinned to the bottom.
- Side-nav reordering: press and move a rail icon to drag — siblings shift aside and an accent drop indicator marks the gap; releasing inserts at the nearest gap, while Escape or releasing outside the rail cancels. Keyboard: with a rail item focused, `Ctrl`/`⌘` + `↑`/`↓` (or `←`/`→` on the small tier's top icon bar) moves it one position; rail items declare `aria-keyshortcuts` and moves are announced through a `role="status"` region. The result persists as `ui.pluginOrder` and **takes precedence over code configuration**; `settings`, the theme button, and the version badge cannot be dragged or dropped on; the launcher quick pill follows the same order. Settings gains a "面板顺序" row with "恢复默认顺序" (disabled without a memory); "清除本工具数据" clears it too.
- Theming: new `themeMode` option and `ui.themeMode` persistence, new `DevtoolsThemeMode` and `DevtoolsBuiltinThemeId` types, and `BUILTIN_THEMES` / `BUILTIN_THEME_IDS` exports. The 5 built-in themes (default / emerald / violet / amber / slate) each carry dark and light palettes. Settings shows "主题" as a swatch radiogroup (including registered custom themes) and "深浅模式" as a separate Segmented; the rail sun/moon button only flips the mode (from `auto` it picks the explicit opposite), and its name/Tooltip reads "主题：{name} · {mode}". New `ui:theme-mode`, `ui:themes`, and `ui:plugin-order` events.
- `Toggle` component (core `Toggle` / `toggle()` / `ToggleProps`; Vue / React `RdtToggle`): a button-style switch that stays pressed and exposes state via `aria-pressed`; props `label` / `icon` / `value` / `defaultValue` / `size` / `disabled` / `readonly` / `loading` / `ariaLabel` / `title` / `onChange`; `ariaLabel` is required for icon-only usage; Vue supports `v-model`. No `type: 'toggle'` config field is provided. The official component count is now 33.
- Editable replay: `network.replay(id, overrides?)` accepts `ReplayOverrides` (`method` / `url` / `headers` / `body`; missing fields fall back to the recorded request). The network detail title bar offers `cURL` and `重放`: clicking 重放 enters an edit form prefilled with the recorded request's method (GET / POST / PUT / PATCH / DELETE / HEAD / OPTIONS), URL, headers (add/remove/edit; empty-key rows are skipped on send), and body (disabled for GET / HEAD); inside edit mode "复制 cURL" and "发送" use the current draft, and "返回" goes back to the current entry's detail; the new entry produced by sending is selected automatically.
- Network detail "请求体" / "响应体" and the storage detail "Value": content that parses as JSON is shown as pretty-printed formatted text, non-JSON as raw text — no tree view; the storage Value still edits and saves the text value.
- `kind: 'img'` details gain a "预览" section: renders the image straight from the entry URL, labels the natural size "宽 × 高 px" on success, and opens the original in a new tab via the image or the icon button; on failure it shows a text note instead of a broken image.
- Avatars: `avatar?: DevtoolsAvatar` (`DevtoolsOptions`) picks the factory pixel avatar for the launcher and brand mark — `'faye'` (Faye, default, a cool, elegant cyber girl with glowing headphones whose hair follows the theme accent), `'prince'` (王子), `'princess'` (公主) or `'cat'` (肥猫). Faye moves sparingly and with restraint: her eyes follow the pointer sideways, she smiles with curved "^ ^" eyes on open, flicks her hair with a diamond glint on success, keeps a calm face on errors (only the headphone light flickers), and her headphone light breathes idle, flashes red when alert and goes dark asleep. On mount and when switched to, Faye plays a futuristic entrance: a scan line materializes her from the bottom, pixel motes converge, a ring pulses under her feet and the headphone light boots up. The prince slashes, salutes and parries with his sword (which glints when idle); the princess makes a finger heart, twirls, sings and shows a breaking heart on errors (and winks when idle); the fat cat beckons like a lucky cat, jiggles its belly, puffs up and keeps swishing its tail. Settings gains a "形象" radiogroup with live previews; the choice persists as `ui.avatar`, emits `ui:avatar`, and "清除本工具数据" restores the option value. `TitleBar` gains an `avatar` prop (Vue `RdtTitleBar` included).
- `CodeEditor` gains a「格式化」toolbar button in editable mode: valid JSON content is pretty-printed as a whole (2-space indent, number and string literals untouched); otherwise the button is disabled. The result is reported through `onChange`.

### Changed

- The network list "路径" column and the detail title bar now uniformly show `pathname + query` only (same for same-origin and cross-origin, no host; the hover Tooltip still shows the full URL); the first row of the detail info section is the full URL (copyable), and unparseable URLs fall back to the raw text everywhere.
- The `builtinPlugins` array is now only the built-in whitelist (its writing order participates via `order`); the unified order of all plugins is configured by `pluginOrder`, and without it the previous behavior stands.
- The persisted `ui` object gains `themeMode` and `pluginOrder`; `theme` now stores the theme id (legacy values migrate as described above).
- The `components.html` playground demo now covers all 33 official components (`Toggle` added).
- Replay bodies and storage `Value`s are compressed on send / save: JSON content is minified (whitespace outside string literals removed, no re-serialization, so big integers and key order are kept); non-JSON is sent / saved as-is and the editor draft is not rewritten. The pretty-print used for display also no longer goes through `JSON.parse` / `JSON.stringify`.
- The launcher is now a borderless 16×16 pixel character (no background, border, shadow or blur — only a ground shadow at its feet; the status dot and error count stay), and the panel's top-left brand mark uses the same character. Its expression follows the runtime state (dragging > unread errors > hover or panel open > capture paused or dozing > idle), it breathes, blinks and glances around when idle, dozes after about 45 seconds without activity, and plays a one-shot reaction for every DevTools operation and new message: nod on panel clicks and panel switches, wave with a heart when the panel opens, cheer with a sparkle on success toasts and theme / mode / size / avatar changes, talk with a speech bubble on new logs, perk up on new requests, and jolt with a "!" on new errors; it honors `prefers-reduced-motion`. New tokens: `--rdt-launcher-mascot-size` (32px), `--rdt-launcher-mascot-shadow`, `--rdt-launcher-ground`, `--rdt-launcher-ground-open` and `--rdt-mascot-*` bubble colors; `--rdt-brand-mark-size` is now `24px` (`16px` compact, `32px` comfortable). The launcher no longer uses `--rdt-launcher-bg` / `-border` / `-border-hover` / `-glow` or `--rdt-shadow-launcher*`.

### Fixed

- Console capture no longer degrades object arguments to `[object Object]`: when `JSON.stringify` fails it falls back to a per-property safe preview (throwing getters / `toJSON`, throwing Proxies, and revoked Proxies never throw), `Error` / `Map` / `Set` and empty-enumerable special objects keep a type label; one bad argument does not break the row and the host console call is never interrupted.
- The panel no longer produces ResizeObserver loop errors that pollute the log: `watchLayout`'s `onChange` is wrapped in try/catch inside the rAF so it no longer reaches the host `window.onerror`; `window` `error` / `unhandledrejection` capture notifications are deferred and coalesced to the next task so subscribers no longer write layout synchronously inside the event dispatch. Genuine host-page RO errors are still recorded (one task later).

## 0.11.0 - 2026-12-03

Milestone 2 (panel experience and component polish): the whole panel shell now uses the official components, with in-place maximize, an icon-only side nav with instant Tooltips, an official `Splitter` list/detail layout for network and storage, and two-step confirm on every destructive button. Component APIs and usage are documented in `docs/API与使用说明.md`.

### Breaking changes

- Panel minimize (capsule) and side-nav expand / collapse are removed on Native, Vue, and React at the same time; passing a removed prop is a type error:
  - `WindowControls` / `RdtWindowControls`: `collapsed`, `onMinimize`, `onExpand`, and the minimize / expand button are removed; only maximize / restore and close remain.
  - `TitleBar` / `RdtTitleBar`: `collapsed` and `data-collapsed` are removed.
  - `SideNav` / `RdtSideNav`: `expanded`, `expandable`, `onToggleExpand`, the expand button, and the name labels (`.rdt-rail__toggle`, `.rdt-rail__label`, `.rdt-rail__theme-label`, `.is-expanded`) are removed.
  - Runtime `rt.ui` drops `getCollapsed`, `setCollapsed`, `getRailExpanded`, and `setRailExpanded`; the bus no longer emits `ui:collapsed` or `ui:rail`.
  - Tokens `--rdt-panel-collapsed-w` and `--rdt-rail-w-expanded` are removed; `PANEL_SIZE_SPECS` drops `collapsedWidth` / `collapsedHeight`.
  - The `collapsed`, `collapsedPos`, and `railExpanded` fields in `{storagePrefix}:ui` are no longer read: old data is ignored without errors, the panel shows expanded in place with an icon-width rail, and the fields are dropped on the next write.
- Migration: remove these props, events, and method calls; consumers that need minimize-like behavior implement it themselves (for example with `devtools.close()`). Remove selectors that rely on `aria-label="缩小"`, `"展开"`, or `"展开导航"`; the stable `data-rdt-*` selectors are unchanged.

### Added

- Official shell wrappers `TitleBar`, `WindowControls`, and `SideNav` (Vue / React: `RdtTitleBar`, `RdtWindowControls`, `RdtSideNav`). The title bar shows the probe, app name, and env chip on the left, the current page name in the middle, and only maximize (restore) / close on the right. Theme stays out of the window-control group.
- `createDevtools({ defaultCorner })` defaults to `'bottom-left'` and also controls the initial expanded dock, launcher position, and the “复位位置” target.
- `Dialog` adds `mask` (default `true`, independent of `modal` and `closeOnBackdrop`) and can be dragged by its own title bar. Panel-level dialogs close when the panel closes and follow it while dragging; page-level dialogs stay anchored on the page and do not close with the panel.
- Settings splits “复位位置” from a visible “悬浮球贴边隐匿” Field + Switch whose label matches the accessible name. The settings and config scroll areas stay between the header and status bar so the first screen and bottom actions (including config’s “恢复默认”) are not clipped. When the side nav is collapsed, the theme control uses the same delay-0 official Tooltip as the rail items, not the native `title`. Unpositioned docks expose the free-corner resize handles (including top-right for the default bottom-left dock) and hide the edges that sit on the default corner.
- Overlay and modal components (`Tooltip`, `Popover`, `ContextMenu`, `Dialog`) accept a custom `trigger` and controlled `open` / `onOpenChange`. Vue exposes a `#trigger` slot. In React, `Tooltip` / `ContextMenu` may use `children` as the trigger; `Popover` / `Dialog` still treat `children` as content.
- `Dialog` adds `confirmTone`, `confirmDisabled`, `hideCancel`, async `onConfirm` (reuses the button `loading` state), and `modal: 'page' | 'panel'`.
- `Table` adds `activeRowKey`, `onRowClick`, controlled `selectedKeys`, header select-all / mixed state, and three-state sorting. The RequestDiagnostics playground examples keep the detail pane in sync with the active row.
- Vue form and navigation components support `v-model`. React `RdtToolbar.actions` and `RdtStatusBar.detail` accept `ReactNode`. `class` / `className` / `style` are applied to the real root node. Vue `RdtTable` has `#cell-{key}` slots; React column `render` may return React nodes.
- `DatePicker` adds `placeholder`, `clearable`, a calendar icon, and range highlighting. `Field` supports `layout: 'horizontal'`.
- `ComponentHandle.patchProps()` shallow-merges props. Layout slots accept a node, a string, or an array of either.
- Added L2 / wrapped components `Textarea` (`RdtTextarea`), `Tag` (`RdtTag`), and controlled `Segmented` (`RdtSegmented`).
- `Input` adds `clearable`, `mono`, `prefixIcon`, and `size`. `type="search"` hides the user-agent cancel button.
- `JsonView` uses `--rdt-syn-*` for keys and value types, can render `Error` / `Map` / `Set` / `Date` / `RegExp`, offers copy-value and copy-path on hover, and preserves expanded paths when the value refreshes.
- `CodeEditor` highlighting uses `--rdt-syn-*`, with optional `toolbar` / `searchable`, cross-line comments, in-line search hits, and `flashCopied` on copy.
- `KeyValue` adds a `compact` row layout; copy uses an icon, `flashCopied`, and the full value.
- `Splitter` uses a 1px visual line, an 8px hit area, a micro-grip, and double-click to reset to `defaultSize`.
- `Empty` adds a `compact` size.
- Added the component API cheatsheet `docs/API与使用说明.md`.
- `createPopup` and `Dialog` now track anchors with `scroll` (capture), `resize`, `visualViewport`, `ResizeObserver`, and the `rdt-panel-move` panel event (`PANEL_MOVE_EVENT`), coalescing with a one-shot rAF instead of a resident per-frame loop. Light-DOM mounts fall back to an open `dialog.rdt-dialog[open]`, the nearest `.rdt-root`, a ShadowRoot, or a style-bearing page overlay host (`#rdt-page-overlays`), not a bare `document.body`. `watchLayout()` is also exported.
- `JsonView` paginates arrays longer than `JSON_VIEW_PAGE_SIZE` (100) with previous/next controls and restores the current page when the value refreshes. Plain objects are not paged.
- `CodeEditor` skips syntax highlighting when the document exceeds `CODE_EDITOR_HIGHLIGHT_MAX_LINES` (500), rendering plain text and line numbers with an `is-plain` class on the root. The notice sits at the end of the toolbar and moves to the next line when it does not fit. It remains a read-only viewer: search and copy still work after the downgrade.
- Built-in panels (config, actions, network, console, storage, settings) now compose official L2 components (`Field`, `Input`, `Textarea`, `Switch`, `Select`, `Segmented`, `Tag`, `Toolbar`, `ScrollArea`, `Section`, `Empty`). Config `select + allowCustom` still uses the existing combo field, because official `Select` has no free-text entry.
- Network capture also records `<img>` loads (via `PerformanceObserver`; `NetworkEntry.kind: 'img'`, `GET`, size from `transferSize` / `encodedBodySize`, status from `responseStatus` when available, otherwise treated as successful) and WebSocket handshakes (wrapped `WebSocket`; `kind: 'socket'`, method `WS`, status `101` on open, error or close before the handshake marks it failed; message frames are not captured). The network filter bar reads 全部 / Fetch/XHR / 异常 / IMG / Socket. IMG and Socket details do not show “复制 cURL” / “重放”; those buttons moved to the right of the detail title bar on the URL row, and long header notices became short title labels with the full text on hover.
- `createPopup` gains `closeOnAnchorPress`: pointer-down on the anchor closes the popup instead of toggling it; the Table column-settings popup enables it.
- The playground adds `components.html`, a demo of all 32 official components grouped into four plugins (form controls, data display, layout & shell, overlays), linked from the home page; plus image / image-404 / socket / socket-failure demo buttons backed by `/api/image`, `/api/image-missing`, `/api/ws`, and `/api/ws-refused` mock endpoints.

### Changed

- The side-nav selected state is now a neutral bar: a 2px primary-text bar on the left edge, a primary-text icon, and no background; hover only adds a neutral tint. The accent background, spring motion, and press scale are gone, and focus uses an inset outline. New tokens "--rdt-nav-indicator", "--rdt-nav-icon", "--rdt-nav-icon-hover", "--rdt-nav-icon-selected", "--rdt-nav-bg-hover", "--rdt-nav-bg-selected", and "--rdt-nav-radius". "--rdt-rail-indicator" becomes a deprecated alias of "--rdt-nav-indicator" for one release.
- Component scrollbars share the ScrollArea theme tokens. Native controls and fallback scrollbars also follow the panel color scheme.
- Readonly form controls use a dashed outline with unchanged text color. Selection and date popups show a readonly notice. Disabled Segmented groups use 0.55 opacity without dimming their options twice.
- In light themes, disabled switches in the off position have a more visible outline and thumb. Overall opacity stays at 0.55.
- Disabled DatePicker triggers use 0.55 opacity, including when also readonly. Disabled regular and icon buttons keep 0.45 opacity.
- `DatePicker` now selects a single day by default (click to close) and supports year / month jumping, plus `min` / `max` and `readonly`.
- `Table` adds a column-settings menu with no visible button: right-click any data-column header, or press Shift+F10 / the menu key on a header cell. The header row is a single tab stop (roving tabindex): every data-column header is focusable, Left / Right / Home / End move between them, and Enter / Space still toggle sorting on sortable columns. Header cells carry `aria-description="右键或 Shift+F10 打开列设置"`. Escape dismisses the popup and returns focus to the header cell that opened it. At least one column stays visible; `columnSettings: false` disables all entry points. The header settings gear that existed earlier in this unreleased cycle is removed, along with its sticky slot and the last header's reserved padding. Consumers who want a visible button can place their own and control `hiddenKeys`.
- `Table` column edges show an always-visible 1px grip that thickens to 2px and turns accent on grip hover or while dragging, themed by the new tokens `--rdt-table-grip`, `--rdt-table-grip-hover`, and `--rdt-table-grip-active`; the grip has an 11px hit area, is not focusable, and the last column's grip stays inside the table. Widths are controlled with `hiddenKeys` / `columnWidths` and related callbacks; the minimum is 64px unless a column declares a smaller `width` or an explicit `minWidth`. Key columns such as title / path default to at least 160px.
- `Table` adds `virtual` (`true` or `{ rowHeight, overscan }`) for fixed-height virtual scrolling that renders only visible rows plus overscan and reuses rendered rows when data is appended; column options `fill`, `minWidth`, `resizable: false`, and `hideable: false`; a `rowClass` callback; and keyboard activation of clickable rows (Enter / Space). Clicks and keys on interactive controls inside a cell no longer trigger the row. Vue `RdtTable` accepts the `virtual` shorthand. Same behavior on Native, Vue, and React.
- JsonView shows and announces successful and failed copies. Feedback keeps the buttons visible at a fixed width, resets after 1200ms, and restarts when the same button is clicked again.
- `JsonView` labels copy-value and copy-path as distinct text buttons, keeps the pagination footer fixed across pages and scrolls the tree back to the top on each page change, marks `Error` / `Map` / `Set` with a weak badge, renders `Date` as a readable UTC timestamp, and folds long text by default.
- Official `Button` adds two-step `confirm` (default label “确认执行？”, timeout `BUTTON_CONFIRM_MS`); the button width follows the currently visible label instead of reserving space for the wider one.
- Icon-only `Button` confirm (no visible label) keeps its icon and size: the confirm state only changes tone, the accessible name, and the tooltip, and no longer swaps in text. Pressing Escape while armed cancels the confirm without running the action and does not bubble to the enclosing panel or dialog. The countdown is `BUTTON_CONFIRM_MS` (2600ms) for every confirm button.
- The product name is written `Rinova DevTools` (capital D and T) in the settings “关于” text, the playground pages, and the README / docs titles; it was `Rinova Devtools`. Package names, code identifiers, the `window.__RINOVA_DEVTOOLS__` global, and the default storage prefix are unchanged.
- Settings “清除本工具数据” uses the official `Button` two-step `confirm` (label “确认清除？”, 2600ms countdown, Escape cancels) instead of its own 3000ms countdown.
- The settings view-size options read 小 / 中 / 大 (previously 小 / 默认 / 大), and the factory default is now 大 (`size: 'lg'`, previously 默认 / `'md'`). Users who already chose a size keep their saved choice. The settings “关于” section now has two lines only: `Rinova DevTools v{version}` and the storage namespace.
- `createDevtools({ builtinPlugins })` uses the array’s writing order for built-in plugin order; unlisted built-ins are hidden, and business plugins still come after.
- `Select` / `MultiSelect` / `DatePicker` / `Segmented` / `Switch` / `Checkbox` / `Radio` and the choice groups now share consistent `disabled` / `readonly` behavior on Native, Vue, and React: readonly can be inspected but not changed, and is not dimmed.
- `CodeEditor` shows “内容较大，已用纯文本展示” after the highlight downgrade, uses the official medium `Input` for search, and keeps toolbar controls the same height. Official e2e coverage follows section 4 of the interaction draft for this batch.
- The network and storage lists use the official `Table` (virtual scrolling for network). After a row is selected, a plugin area at least 584px wide splits into list and detail with the official `Splitter` (list 67% by default, drag range derived from per-side minimums — network list ≥314px, storage list ≥376px, detail ≥176px — clamped to 50%–75%; double-click resets to 67%); narrower areas replace the list with the detail. The split ratio is stored per plugin in the UI preferences as `splitNetwork` / `splitStorage` and cleared by “清除本工具数据”. The detail header is sticky with “返回” first. Scripts that used the old row selectors (`.rdt-netrow`, `.rdt-netlist`, `.rdt-store-row`) should switch to `.rdt-table tbody tr[data-row-key]`.
- Network “清空记录”, console “清空日志”, storage row delete, and storage detail delete (labeled “删除”, “确认删除” when armed, including the Cookie detail) use the official two-step `Button` confirm (2600ms). The storage toolbar adds “清空”, which clears only the current tab, is disabled when the tab is empty, and reports the count in a toast.
- Maximize now grows in place instead of filling the viewport: the panel corner at the anchor stays put and the other two edges grow to the 8px safe margin. A docked panel anchors at the default corner; a dragged panel anchors at the viewport corner nearest its center. The panel never shrinks, an out-of-bounds anchor is clamped back first, the minimum size is 280×220 when space is short, growth stops 8px short of the launcher, and viewport changes recompute from the same anchor. Restore returns to the exact pre-maximize position and size; maximizing never rewrites the saved position.
- `Table` cells align via a `data-align` attribute and the stylesheet instead of inline `text-align`. Passing a new `rowClass` function no longer rebuilds every row; the header and column settings are not rebuilt when the structure is unchanged, and the column-settings checkboxes are built on first open.
- `Table` columns are sortable by default (`sortable !== false`); the storage “操作” column opts out. Sort indicators are lucide icons (`arrow-up` / `arrow-down` / `arrow-up-down`) that take real width instead of reserved-width pseudo-elements, cell horizontal padding is 10px, and headers get proper weight, secondary color, hover, and sorted highlighting.
- Network list default columns are now 路径、方法、状态、耗时、大小 (path first, size visible). Sort and column widths persist per plugin through `ctx.storage` and are restored on reload (cleared by “清除本工具数据”); column visibility is not persisted.
- Storage detail shows a copy-value icon button at the right of the title; the delete confirm copy is “确认删除” and the Cookie detail button reads “删除”.
- Console log rows give the time column 12.5ch so `HH:mm:ss.SSS` always fits.
- Field rows are tighter: vertical padding and row gap are now 2px (`horizontal` layout padding 3px).

### Fixed

- Network list and detail batch `ResizeObserver` callbacks through `requestAnimationFrame`, removing “ResizeObserver loop completed” errors.
- Fetch entries now set `NetworkEntry.ok` for any 2xx / 3xx status, matching XHR (previously `response.ok`, 2xx only), so visible 3xx responses are no longer shown as failed rows or counted by the “异常” filter and error badge.
- Rail plugin icons and the theme button pass `dismiss: 'immediate'` to their Tooltips, so the name hides as soon as the pointer or focus leaves; other Tooltips keep the default 120ms delay.
- The rail theme button's accessible name and Tooltip now state the current mode (“主题：深色” / “主题：浅色”, “主题：跟随系统（深色）” when following the system, or the custom theme's `label`) instead of the switch target; clicking still toggles.
- Network panel: closing the detail returns focus to the original row even when it has scrolled out of the virtual window; the table reveals it first, and only falls back to the list region when the row is filtered out.
- Storage panel: the list, tab counts, the Clear button's disabled state, and the empty state all use user keys only (this tool's own `{storagePrefix}:` keys are excluded), so after clearing, a tab with only tool keys shows 0, a disabled Clear button, and the empty state. Deleting a Cookie is verified: when it lives on another path or domain and cannot be removed from this page, an error toast says so instead of reporting success (Clear reports how many could not be removed). Opening “新增” no longer highlights the previously viewed row.
- `Table` header keyboard: with `selectable`, the select-all column joins the header's single roving tab stop (its checkbox is no longer a separate native Tab stop; Space / Enter on the cell toggles select-all). Right-click on the select column is no longer intercepted; only data-column headers open column settings. Arrow / Home / End moving to an off-screen header scrolls it into view horizontally.
- Escape closes the Network / Storage detail from anywhere inside the plugin (toolbar, tabs, list, detail), after inner controls such as an armed confirm button have had their turn; focus returns to the original row, or to the list region when that row is filtered out or the detail was a new item. With no detail open Escape does nothing (there is still no global Escape-to-close). The window close button's `title` is now “关闭” (the misleading “(Esc)” hint is removed).
- In-place maximize locks the anchor corner, base rectangle, and view size when entering the maximized state: viewport resizes only recompute the grown rectangle (the anchor no longer jumps to another corner), switching view size while maximized no longer clears the size/position memory, and restore returns to the pre-maximize size. Restore clamping is persisted. On tiny viewports the panel keeps its 280×220 minimum (CSS `max-width` / `max-height` no longer undercut it) and sticks to the anchor-side safe gap; `maximizedRect()` narrows an oversized base the same way the shell does.
- `network.replay(id)` now returns the entry created by that replay instead of the newest list entry. Concurrent captures are no longer mistaken for the replay result, and when capturing is paused (or the URL is ignored) it returns `undefined`, so the Network panel reports “重放失败” instead of selecting an old entry.
- At the default width, the current page name stays fully visible first. If space is tight, the subtitle collapses or truncates before the page name; a truncated page name immediately shows its full text in an official Tooltip. When the title bar is tight, the environment chip is fully hidden with no residual placeholder (padding, border, or dot), giving that space to the app name; if still tight, the app name ellipsizes and an official Tooltip shows the full name. `.rdt-brand { max-width: 42% }` is removed in favor of `flex: 0 1 auto`. Whether the chip fits is decided from the space the brand area can actually get in the title bar, not from the already-shrunk brand width, so a short app name on a title bar that is not tight keeps the environment chip visible.
- The Vanilla-only ghost title bar that appeared at the viewport origin while the panel was expanded is gone; the expanded state keeps a single title bar inside the panel.
- A page-level Dialog mask cutout tightly wraps the real, clickable title bar, and is cleared when the panel closes so the mask is full again.
- Side-nav Tooltips show only one at a time; leaving the current item immediately dismisses the previous tip.
- Dialogs have a reasonable minimum width, so short copy no longer shrinks into a narrow strip.
- The Settings first screen no longer cuts the “hide the launcher when docked” hint mid-sentence.
- Playground and root docs/README.md copy now says the launcher is in the lower-left corner, not the lower-right.
- Panel-level Dialog backdrops now cover only the content area below the title bar, so maximize / close still act on the panel; page-level dialogs no longer use `showModal()`, so window chrome stays usable while the dialog remains open. Panel-level dragging is clamped inside the panel and follows it.

- Official `Section` no longer clips a document-flow `JsonView` to 0 height; a JsonView inside a plugin-view Section sizes to content. Inside a definite-height Splitter or ScrollArea, `JsonView` still scrolls internally.
- Dragging the panel title bar no longer dismisses an anchored popup as an outside click. The popup follows `rdt-panel-move` during the drag and stays open after release.
- Page-level `createPopup` / `Popover` mounts into a fixed, official-styled overlay host (`#rdt-page-overlays`) instead of bare `document.body`, so opening no longer shoves the page or collapses the popup into an unthemed full-width bar.
- Closing the panel now dispatches `rdt-panel-move`, so `createPopup` and Dialog still dismiss when the panel closes after the resident rAF loop was removed, instead of leaving a dropdown in the DOM.
- In a document-flow plugin, `JsonView` no longer shrinks to 0 height because of `overflow: auto`, and action buttons keep a clickable height; the plugin view is the scroll container. Inside a definite-height Splitter or ScrollArea, `JsonView` still scrolls internally.
- The panel is a header / main / status grid, so in-flow plugin content scrolls inside the main area and no longer paints onto the status bar or the bottom corner radius. The bottom resize handle stacks above the status bar.
- `Empty` compact sizing is no longer overwritten by the later `.rdt-empty` rule. The default height is `auto` instead of `100%`, so stacked empties in normal flow are not stretched to the parent height.
- Panel plugin views clip above the status bar (`z-index` raised). A `Table` inside a Splitter pane is the scroll container, so sticky headers stay put.

- Vue boolean attribute shorthand (for example `<RdtInput disabled />`, `<RdtJsonView collapsed />`, `<RdtSwitch defaultValue />`) is honored without forcing omitted optional booleans to `false`.
- Storage panel tab classes no longer collide with the public `Tabs` styles.
- Button `loading` and small icon-only sizing, Dialog / CodeEditor / Tooltip Design Tokens, `segmented()` keyboard behavior (radiogroup, arrow keys, Home / End), and Settings panel focus restoration after a rebuild.
- Dialog `::backdrop` uses `var(--rdt-overlay)` with a fallback.
- Controlled `ContextMenu` now records the pointer position in `pendingPoint` and opens at that point when `open` becomes `true`.
- `Dialog` no longer moves an already-mounted custom trigger into its wrapper, and does not remove that trigger on dispose.
- Vue string `style` values are recorded and rolled back on the next update instead of being appended repeatedly.
- The Vue adapter creates teleport hosts before the first mount, so a custom `#trigger` slot is used instead of the default button.
- The React adapter mounts with projected props, so table column `render` results that are React nodes are no longer passed to the core as DOM nodes.
- Reopening a dialog after a successful async confirm no longer leaves the confirm button in a loading state.
- A rejected async `onConfirm` now shows a short error in the dialog and can be retried.
- `hideCancel` hides the cancel button both visually and from the accessibility tree (`.rdt-btn[hidden]` is no longer overridden by `display: inline-flex`).
- Dialogs with `modal: 'panel'` close on Escape, matching page-level dialogs.
- Table cells and sortable headers no longer wrap; long paths and sort labels are truncated with an ellipsis.
- Clicking a Field label in Vue / React now toggles the inner Switch: `label[for]` points at the focusable control instead of sharing an id with a `display: contents` wrapper, and the binding is refreshed if the control mounts later.
- Small button height now uses `var(--rdt-control-h-sm)`.
- Sortable table headers use reserved-width indicators instead of `↑` / `↓` in the title; header cells have a `z-index`, and the last row no longer draws a double border.
- The `KeyValue` empty state no longer hardcodes a “状态” label.
- Clearing a `Select` also fires `onChange(null)`. Non-contiguous option groups are merged. A `MultiSelect` with more than one value shows “已选 N 项”.
- `Field` is a `div` with `<label for>` pointing at the first focusable control; `error` sets `aria-invalid` and highlights the control.
- Clicking another item in a read-only `Radio` / `RadioGroup` no longer unchecks the original selection or leaves the group with nothing selected: while read-only, the native check change is blocked at the `click` stage, the control stays focusable (it is not `disabled`), and `onChange` is not fired. Read-only `Checkbox` / `CheckboxGroup` stay untouched too. Native, Vue and React behave the same.
- In `DatePicker`, pressing an arrow key past the `min` / `max` boundary keeps focus on the current day instead of dropping it to `body` because the target button is `disabled`; arrow keys and Escape keep working afterwards.
- `Input` / `Textarea` now look clearly disabled when `disabled`: opacity matches `Select` / `Switch` (0.55) and the cursor is `not-allowed`; `readonly` keeps its readable look and is no longer dimmer than disabled.
- A paged `JsonView` placed in an auto-height container such as `ScrollArea` (`.rdt-layout-scroll`) no longer loses its 20rem cap to `max-height: 100%` (which grew it to thousands of pixels and pushed the pager out of view); definite-height containers such as Splitter panes still use 100%. Official e2e now asserts this.
- Unified readonly / disabled looks: a read-only `Input` is no longer dimmer than `Textarea` (both keep the normal text color), and disabled `Select`, `DatePicker`, `Switch`, `Checkbox`, `Radio` and `Segmented` now use the `not-allowed` cursor (previously pointer for `Switch`, default for `Select` / `Checkbox` / `Radio`). Official e2e asserts each control separately on all three entries.

### Verification

- Vue and React packages now have official `test:coverage` scripts; the root `pnpm test:coverage` runs all three packages.
- `pnpm typecheck` passes for core, vue, react, and playground.
- `pnpm test`: core 211, vue 19, react 19.
- `pnpm test:e2e`: all 27 browser assertions pass, including the three component example pages.
- `pnpm test:coverage` passes the package thresholds. Core `layout.ts` is at 94.64% statements / 81.25% branches; `overlays.ts` is at 75% branches; React `form-controls.ts` is at 65.09% branches.

## 0.10.0 - 2026-12-01

The version jumps from `0.2.0` straight to `0.10.0`. This release contains the UX/UI redesign of the
panel and launcher, a theme system built on Design Tokens, and fixes that make the release checks run
on Windows.

### Added

- **Three panel sizes**: `size: 'sm' | 'md' | 'lg'` (default `'md'`). Each size drives font size, row
  height and layout; `lg` uses a two-column layout. The size can also be changed in the Settings panel and
  is persisted.
- **Free-drag panel**: the panel can be dragged anywhere, in both the expanded and the collapsed state.
  Switching size or expanding clamps the panel into the viewport.
- **Collapsed strip**: the panel can be collapsed into a draggable mini strip that keeps only the brand
  name, the current title, and the expand/close buttons.
- **Launcher redesign**: a draggable launcher that snaps to screen edges. With `launcher: { autoTuck: true }`
  (default) it half-hides against the snapped edge after 4 seconds of inactivity.
- **Theme system**:
  - `themes` option and runtime `registerTheme()` / `listThemes()` for custom themes.
  - A theme declares `id`, `label`, `base` (`'dark' | 'light'`) and incremental `tokens`; tokens it does not
    declare fall back to the base theme.
  - `theme` now accepts any registered theme id in addition to `'dark' | 'light' | 'auto'`.
  - Registered themes appear as presets in the Settings panel.
  - Full Design Tokens (colors, typography, spacing, radius, shadow, motion, z-index) are documented in
    `docs/设计规范.md`.
- New exported types: `DevtoolsBuiltinTheme`, `DevtoolsThemeDefinition`, `PanelSize`, `PanelPosition`,
  `LauncherOptions`, `FloatRect`.
- New icons for the redesigned shell.
- Design documents `09` (product design), `10` (UX/UI redesign) and `11` (Design Tokens), plus a `bare.html`
  demo page in the playground.
- Changelog and README in English and Simplified Chinese.

### Changed

- **Toast notifications now follow the panel** instead of always appearing in the bottom-right corner. When
  the panel is open they appear at the bottom center of the panel; when it is collapsed they appear just
  below the strip; when only the launcher is visible they fall back to the bottom-right corner. The
  position is computed when a toast appears and does not follow a panel that is dragged while the toast is
  visible.
- All built-in panels (Config, Network, Storage, Console, Actions, Settings) were made more compact and
  restyled with the new Design Tokens.
- The panel header was merged into a single draggable row; view size is configured only in the Settings
  panel.
- Type exports: `DevtoolsTheme` is now `DevtoolsBuiltinTheme | (string & {})`.

### Deprecated

These options still type-check but no longer have an effect. Use `size` instead.

- `DockSide` and the dock-related options: the right/left/bottom dock switch was removed in favor of free
  dragging.
- `DevtoolsDensity` and `density`.
- The panel width and height options.

### Fixed

- Release scripts now run on Windows:
  - `pnpm` is invoked through a shell (`spawn pnpm ENOENT`).
  - `tar` extraction uses relative paths, because GNU tar treated `D:` as a remote host.
  - `tsc` is run through `node` instead of the `.bin` shim.
  - Chrome / Edge are auto-detected on Windows and Linux, and the executable path is normalized. A
    forward-slash executable path made Chrome exit immediately with code 21.

### Verification

- Unit tests: 188 (core 172, vue 5, react 11).
- `pnpm test:isolation`, `pnpm test:pack`, `pnpm test:csp` and `pnpm test:e2e` (19 browser assertions on
  Chrome 158) pass.

## 0.2.0

- React adapter `@rinova/devtools-react`, API-aligned with the Vue adapter.
- Network list virtualization: 1000 entries.
- Panel width and bottom height are persisted; the shortcut key is configurable.
- Config fields support `persist: false`, so sensitive values never reach localStorage.
- Strict CSP support through `styleNonce`; build target fixed to `chrome111` (Chromium only).
- Distribution through the root `prepare` script and per-package `prepack`; `scripts/check-packages.mjs`
  validates version consistency, tarball contents, `workspace:` rewriting and ESM imports.

## 0.1.0

- Initial release: framework-agnostic core with Shadow DOM UI, six built-in panels (Config, Network,
  Storage, Console, Actions, Settings), the plugin system, and the Vue 3 adapter.
