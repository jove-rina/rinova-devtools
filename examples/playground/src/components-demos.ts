import {
  Button,
  Checkbox,
  CheckboxGroup,
  CodeEditor,
  ContextMenu,
  DatePicker,
  defineTable,
  Dialog,
  Empty,
  Field,
  Grid,
  GridItem,
  h,
  icon,
  Input,
  JsonView,
  KeyValue,
  Mascot,
  MASCOT_AVATARS,
  MASCOT_MOODS,
  MASCOT_REACTIONS,
  mascotOf,
  mount,
  MultiSelect,
  Popover,
  Radio,
  RadioGroup,
  renderDurationBar,
  ScrollArea,
  Section,
  Segmented,
  SegmentedTabs,
  Select,
  SideNav,
  Splitter,
  StatusBar,
  Switch,
  Table,
  Tabs,
  Tag,
  Textarea,
  TitleBar,
  Toggle,
  Toolbar,
  Tooltip,
  WindowControls,
  type ComponentHandle,
  type DevtoolsAvatar,
  type MascotMood,
  type MascotReaction
} from '@rinova/devtools'
import type { FrameworkTab } from './state'
import { el } from './utils/ui-helpers'

export type DisposerList = Array<() => void>

export interface ComponentScenario {
  title: string
  desc: string
  render(stage: HTMLElement, disposers: DisposerList): void
}

export interface ComponentDemoSpec {
  mountLive(opts: {
    stage: HTMLElement
    inspector: HTMLElement
    eventBadge: HTMLElement
    isEn: boolean
    onCodeUpdate: (codes: Record<FrameworkTab, string>) => void
    disposers: DisposerList
  }): void
  scenarios: ComponentScenario[]
}

function trackHandle<P, E, El extends HTMLElement>(
  handle: ComponentHandle<P, E, El>,
  disposers: DisposerList
): ComponentHandle<P, E, El> {
  disposers.push(() => handle.dispose())
  return handle
}

function shortControlLabel(label: string): string {
  return label.replace(/\s*\([^)]*\)/g, '').trim()
}

function addBoolControl(
  inspector: HTMLElement,
  label: string,
  initial: boolean,
  onToggle: (val: boolean) => void
): void {
  let cur = initial
  const clean = shortControlLabel(label)
  const btn = el('button', {
    type: 'button',
    className: 'pg-inline-pill',
    'aria-pressed': String(cur),
    title: label,
    text: cur ? `${clean} ✓` : clean,
    onClick: () => {
      cur = !cur
      btn.setAttribute('aria-pressed', String(cur))
      btn.textContent = cur ? `${clean} ✓` : clean
      onToggle(cur)
    }
  })
  inspector.appendChild(btn)
}

function addChoiceControl<T extends string>(
  inspector: HTMLElement,
  label: string,
  options: readonly T[],
  initial: T,
  onChange: (val: T) => void,
  formatOption?: (val: T) => string,
  groupLabel?: string
): void {
  let current = initial
  const group = el('div', { className: 'prop-choice-group', role: 'group', 'aria-label': label })
  if (groupLabel) {
    group.appendChild(el('span', { className: 'prop-group-label', text: groupLabel }))
  }
  const btns: HTMLButtonElement[] = []
  for (const opt of options) {
    const btn = el('button', {
      type: 'button',
      className: 'prop-pill',
      'aria-pressed': String(opt === current),
      title: `${label}: ${opt}`,
      text: formatOption ? formatOption(opt) : opt,
      onClick: () => {
        if (current === opt) return
        current = opt
        btns.forEach((b, idx) => b.setAttribute('aria-pressed', String(options[idx] === current)))
        onChange(opt)
      }
    })
    btns.push(btn)
    group.appendChild(btn)
  }
  inspector.appendChild(group)
}

function addActionPills<T extends string>(
  inspector: HTMLElement,
  groupLabel: string,
  items: readonly T[],
  onTrigger: (val: T) => void
): void {
  const group = el('div', { className: 'prop-choice-group', role: 'group', 'aria-label': groupLabel }, [
    el('span', { className: 'prop-group-label', text: groupLabel })
  ])
  for (const item of items) {
    group.appendChild(
      el('button', {
        type: 'button',
        className: 'prop-pill',
        title: `${groupLabel}: ${item}`,
        text: item,
        onClick: () => onTrigger(item)
      })
    )
  }
  inspector.appendChild(group)
}

function addHintControl(inspector: HTMLElement, text: string): void {
  inspector.appendChild(
    el('span', { text, style: 'font-size:11px;color:var(--rdt-text-tertiary);' })
  )
}

function getDemoSelectOptions(isEn: boolean) {
  return isEn
    ? [
        { value: 'dev', label: 'DEV Environment', group: 'Common Environments' },
        { value: 'gray', label: 'GRAY Canary', group: 'Common Environments' },
        { value: 'prod-mirror', label: 'PROD Read-Only Mirror', group: 'Protected Environments' },
        { value: 'sandbox', label: 'Sandbox (Disabled)', group: 'Protected Environments', disabled: true }
      ]
    : [
        { value: 'dev', label: 'DEV 开发环境', group: '常用环境' },
        { value: 'gray', label: 'GRAY 灰度环境', group: '常用环境' },
        { value: 'prod-mirror', label: 'PROD 只读镜像', group: '保护环境' },
        { value: 'sandbox', label: 'Sandbox 沙箱（禁用）', group: '保护环境', disabled: true }
      ]
}

interface DemoTableRow {
  id: string
  method: string
  path: string
  status: number
  duration: number
  size: string
  time: string
}

const DEMO_TABLE_ROWS: DemoTableRow[] = [
  { id: '1', method: 'POST', path: '/api/orders/checkout', status: 500, duration: 186, size: '312 B', time: '14:21:10.318' },
  { id: '2', method: 'GET', path: '/api/inventory/check?sku=LK-PRO-01', status: 429, duration: 142, size: '198 B', time: '14:21:09.840' },
  { id: '3', method: 'PUT', path: '/api/cart/items/99182', status: 200, duration: 64, size: '840 B', time: '14:21:08.112' },
  { id: '4', method: 'GET', path: '/api/user/profile', status: 200, duration: 38, size: '1420 B', time: '14:21:06.004' },
  { id: '5', method: 'DELETE', path: '/api/sessions/legacy', status: 204, duration: 29, size: '0 B', time: '14:20:59.401' }
]

const DEMO_TABLE_MAX_DUR = Math.max(...DEMO_TABLE_ROWS.map((r) => r.duration))

function getDemoTableColumns(isEn: boolean) {
  return [
    {
      key: 'method',
      title: isEn ? 'Method' : '方法',
      width: '86px',
      sortable: true,
      render: (_v: unknown, row: DemoTableRow) =>
        h('span', { class: 'rdt-net-method', text: row.method, dataset: { method: row.method } })
    },
    {
      key: 'path',
      title: isEn ? 'Endpoint Path' : '请求路径',
      fill: true,
      minWidth: 160,
      render: (_v: unknown, row: DemoTableRow) => h('span', { class: 'rdt-net-url', text: row.path, title: row.path })
    },
    {
      key: 'status',
      title: isEn ? 'Status' : '状态',
      width: '74px',
      sortable: true,
      render: (_v: unknown, row: DemoTableRow) =>
        h('span', {
          class: 'rdt-net-status',
          text: String(row.status),
          style: row.status >= 500
            ? 'font-weight:700;color:var(--rdt-error);'
            : row.status >= 400
              ? 'font-weight:700;color:var(--rdt-warn);'
              : 'font-weight:700;'
        })
    },
    {
      key: 'duration',
      title: isEn ? 'Duration' : '耗时',
      width: '132px',
      align: 'right' as const,
      sortable: true,
      render: (_v: unknown, row: DemoTableRow) => renderDurationBar(row.duration, DEMO_TABLE_MAX_DUR, `${row.duration} ms`)
    },
    { key: 'size', title: isEn ? 'Size' : '大小', width: '76px', align: 'right' as const, sortable: true },
    { key: 'time', title: isEn ? 'Timestamp' : '时间', width: '112px', sortable: false }
  ]
}

function demoTableRowClass(row: DemoTableRow): string | undefined {
  if (row.status >= 500) return 'is-failed'
  if (row.status >= 400) return 'is-warn'
  return undefined
}

export function getComponentDemo(id: string): ComponentDemoSpec {
  switch (id) {
    case 'button':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let tone: 'default' | 'primary' | 'danger' | 'ghost' = 'primary'
          let disabled = false
          let loading = false
          let confirm = false
          let clicks = 0

          const wrap = el('div', { style: 'display:flex;gap:8px;align-items:center;' })
          stage.appendChild(wrap)

          const btn = trackHandle(
            mount(
              Button,
              {
                label: isEn ? 'Submit Changes' : '提交变更',
                tone,
                confirm,
                onClick: () => {
                  clicks += 1
                  eventBadge.textContent = isEn ? `onClick fired #${clicks}` : `onClick 触发 #${clicks}`
                }
              },
              wrap
            ),
            disposers
          )
          // Neighbour button to showcase zero layout shift on confirm
          trackHandle(mount(Button, { label: isEn ? 'Cancel' : '取消', tone: 'default' }, wrap), disposers)

          const sync = () => {
            const label = confirm ? (isEn ? 'Delete Env' : '删除环境') : (isEn ? 'Submit Changes' : '提交变更')
            const confirmText = isEn ? 'Confirm delete?' : '确认删除？'
            btn.patchProps({ label, tone, disabled, loading, confirm })
            onCodeUpdate({
              native: `mount(Button, { label: '${label}', tone: '${tone}'${confirm ? `, confirm: '${confirmText}'` : ''}${disabled ? ', disabled: true' : ''}${loading ? ', loading: true' : ''} })`,
              vue: `<RdtButton label="${label}" tone="${tone}"${confirm ? ` confirm="${confirmText}"` : ''}${disabled ? ' disabled' : ''}${loading ? ' loading' : ''} />`,
              react: `<RdtButton label="${label}" tone="${tone}"${confirm ? ` confirm="${confirmText}"` : ''}${disabled ? ' disabled' : ''}${loading ? ' loading' : ''} />`
            })
          }
          addChoiceControl(inspector, 'tone', ['default', 'primary', 'danger', 'ghost'], tone, (v) => {
            tone = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'confirm (Zero-shift confirm)' : 'confirm (二次确认防跳变)', confirm, (v) => {
            confirm = v
            if (v) tone = 'danger'
            sync()
          })
          addBoolControl(inspector, 'loading', loading, (v) => {
            loading = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '四种语义语气与 sm 尺寸',
            desc: 'Primary 顶部含 1px 微高光，Danger 专用于不可逆危险动作。',
            render(stage, disposers) {
              for (const tone of ['default', 'primary', 'danger', 'ghost'] as const) {
                trackHandle(mount(Button, { label: tone, tone, size: 'sm' }, stage), disposers)
              }
            }
          },
          {
            title: '两段式确认防跳变',
            desc: '点击「危险操作」切换至「确认执行？」，按钮总宽锁定不挤动右侧邻近按钮。',
            render(stage, disposers) {
              trackHandle(
                mount(Button, { label: '危险操作', tone: 'danger', confirm: '确认执行？' }, stage),
                disposers
              )
              trackHandle(mount(Button, { label: '相邻基准按钮', tone: 'default' }, stage), disposers)
            }
          }
        ]
      }

    case 'toggle':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let value = true
          let iconOnly = false
          let readonly = false
          let loading = false
          let disabled = false
          const lbl = isEn ? 'Record Network' : '录制网络'

          const tgl = trackHandle(
            mount(
              Toggle,
              {
                label: lbl,
                icon: 'activity',
                value,
                onChange: (next) => {
                  value = next
                  eventBadge.textContent = `onChange -> ${String(next)}`
                  sync()
                }
              },
              stage
            ),
            disposers
          )

          const sync = () => {
            tgl.patchProps({
              label: iconOnly ? undefined : lbl,
              ariaLabel: iconOnly ? lbl : undefined,
              icon: 'activity',
              value,
              readonly,
              loading,
              disabled
            })
            onCodeUpdate({
              native: `mount(Toggle, { ${iconOnly ? `ariaLabel: '${lbl}'` : `label: '${lbl}'`}, icon: 'activity', value: ${value}${readonly ? ', readonly: true' : ''}${loading ? ', loading: true' : ''}${disabled ? ', disabled: true' : ''} })`,
              vue: `<RdtToggle ${iconOnly ? `aria-label="${lbl}"` : `label="${lbl}"`} icon="activity" v-model="recording"${readonly ? ' readonly' : ''}${loading ? ' loading' : ''}${disabled ? ' disabled' : ''} />`,
              react: `<RdtToggle ${iconOnly ? `ariaLabel="${lbl}"` : `label="${lbl}"`} icon="activity" value={${value}} onChange={setRecording}${readonly ? ' readonly' : ''}${loading ? ' loading' : ''}${disabled ? ' disabled' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'icon-only (LED slot)' : '仅图标 LED 灯槽', iconOnly, (v) => {
            iconOnly = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly (Dashed lock)' : 'readonly (只读虚线框)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'loading (Locked thumb)' : 'loading (滑块锁位)', loading, (v) => {
            loading = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '带文案微拨动轨 vs Primary Button',
            desc: '开态使用锁存浅底 + 右端通电白滑块，直观区别于实心 Primary Button。',
            render(stage, disposers) {
              trackHandle(mount(Toggle, { label: '录制中', icon: 'activity', defaultValue: true }, stage), disposers)
              trackHandle(mount(Toggle, { label: '保留日志', defaultValue: false }, stage), disposers)
              trackHandle(mount(Button, { label: '发送请求', tone: 'primary' }, stage), disposers)
            }
          },
          {
            title: '仅图标 LED 灯槽与只读锁定态',
            desc: '紧凑方形键帽底部内嵌独立发光灯槽；只读态沿用 1px 虚线框且滑块锁定不动。',
            render(stage, disposers) {
              trackHandle(mount(Toggle, { ariaLabel: '开启抓包', icon: 'radar', defaultValue: true }, stage), disposers)
              trackHandle(mount(Toggle, { ariaLabel: '过滤错误', icon: 'filter', defaultValue: false }, stage), disposers)
              trackHandle(mount(Toggle, { label: '只读锁定', defaultValue: true, readonly: true }, stage), disposers)
            }
          }
        ]
      }

    case 'input':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let val = '/api/orders'
          let type: 'text' | 'search' | 'password' = 'search'
          let clearable = true
          let mono = true
          let readonly = false
          let disabled = false
          const ph = isEn ? 'Filter URL / keyword…' : '过滤 URL / 关键字…'
          const aria = isEn ? 'Sample input' : '示例输入框'

          const wrap = el('div', { style: 'width:min(320px, 100%);' })
          stage.appendChild(wrap)

          const inp = trackHandle(
            mount(
              Input,
              {
                value: val,
                type,
                clearable,
                mono,
                prefixIcon: 'search',
                placeholder: ph,
                ariaLabel: aria,
                onInput: (v) => {
                  val = v
                  eventBadge.textContent = `onInput -> "${v}"`
                }
              },
              wrap
            ),
            disposers
          )

          const sync = () => {
            inp.patchProps({
              value: val,
              type,
              clearable,
              mono,
              readonly,
              disabled,
              prefixIcon: type === 'search' ? 'search' : undefined,
              placeholder: ph,
              ariaLabel: aria
            })
            onCodeUpdate({
              native: `mount(Input, { type: '${type}', value: '${val}', clearable: ${clearable}, mono: ${mono}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtInput v-model="query" type="${type}" clearable="${clearable}"${readonly ? ' readonly' : ''} />`,
              react: `<RdtInput value={query} type="${type}" clearable={${clearable}} onInput={setQuery}${readonly ? ' readonly' : ''} />`
            })
          }
          addChoiceControl(inspector, 'type', ['search', 'text', 'password'], type, (v) => {
            type = v
            sync()
          })
          addBoolControl(inspector, 'clearable', clearable, (v) => {
            clearable = v
            sync()
          })
          addBoolControl(inspector, 'mono', mono, (v) => {
            mono = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '只读态 vs 禁用态对比',
            desc: '只读态保持高对比文本与文本光标（可拖选复制）+ 虚线框；禁用态整体降淡。',
            render(stage, disposers) {
              const r = el('div', { style: 'width:220px;' })
              const d = el('div', { style: 'width:220px;' })
              stage.append(r, d)
              trackHandle(mount(Input, { value: 'https://gray.api.rinova.dev', readonly: true, mono: true, ariaLabel: '只读网关' }, r), disposers)
              trackHandle(mount(Input, { value: '已禁用字段', disabled: true, ariaLabel: '禁用字段' }, d), disposers)
            }
          }
        ]
      }

    case 'textarea':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let mono = true
          let readonly = false
          let disabled = false
          const aria = isEn ? 'Request payload' : '请求载荷'
          const wrap = el('div', { style: 'width:min(340px, 100%);' })
          stage.appendChild(wrap)

          const ta = trackHandle(
            mount(
              Textarea,
              {
                defaultValue: '{\n  "gateway": "gray",\n  "timeoutMs": 3000\n}',
                rows: 4,
                mono,
                ariaLabel: aria,
                onInput: (v) => {
                  eventBadge.textContent = isEn ? `${v.length} chars` : `长度 ${v.length} 字符`
                }
              },
              wrap
            ),
            disposers
          )

          const sync = () => {
            ta.patchProps({
              defaultValue: '{\n  "gateway": "gray",\n  "timeoutMs": 3000\n}',
              rows: 4,
              mono,
              readonly,
              disabled,
              ariaLabel: aria
            })
            onCodeUpdate({
              native: `mount(Textarea, { rows: 4, mono: ${mono}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtTextarea v-model="body" :rows="4"${mono ? ' mono' : ''}${readonly ? ' readonly' : ''} />`,
              react: `<RdtTextarea value={body} rows={4}${mono ? ' mono' : ''}${readonly ? ' readonly' : ''} onInput={setBody} />`
            })
          }
          addBoolControl(inspector, isEn ? 'mono (Monospace)' : 'mono 等宽字体', mono, (v) => {
            mono = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '只读长文本与主题化细滚动条',
            desc: '超出设定行数时自动显示主题化 6px 细滑块滚动条，只读态仍可全选复制。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;max-width:340px;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(
                  Textarea,
                  {
                    rows: 3,
                    mono: true,
                    readonly: true,
                    value: 'Line 1: trace-id=tr-882a\nLine 2: gateway=gray\nLine 3: retry=false\nLine 4: region=cn-east',
                    ariaLabel: '只读多行'
                  },
                  wrap
                ),
                disposers
              )
            }
          }
        ]
      }

    case 'tag':
      return {
        mountLive({ stage, inspector, onCodeUpdate, disposers }) {
          let tone: 'neutral' | 'ok' | 'warn' | 'error' | 'info' = 'ok'
          const t = trackHandle(mount(Tag, { text: '200 OK', tone }, stage), disposers)
          const sync = () => {
            const txt = tone === 'error' ? '500 ERROR' : tone === 'warn' ? '1.8s SLOW' : tone === 'info' ? 'DEV' : tone === 'ok' ? '200 OK' : 'NEUTRAL'
            t.patchProps({ text: txt, tone })
            onCodeUpdate({
              native: `mount(Tag, { text: '${txt}', tone: '${tone}' })`,
              vue: `<RdtTag text="${txt}" tone="${tone}" />`,
              react: `<RdtTag text="${txt}" tone="${tone}" />`
            })
          }
          addChoiceControl(inspector, 'tone', ['neutral', 'ok', 'warn', 'error', 'info'], tone, (v) => {
            tone = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '五种语义色调矩阵',
            desc: '保持紧凑高度与柔和 1px 语义边框，适配 Dark 与 Light 双模式对比度。',
            render(stage, disposers) {
              for (const [text, tone] of [
                ['DEFAULT', 'neutral'],
                ['200 OK', 'ok'],
                ['SLOW 1.2s', 'warn'],
                ['500 ERR', 'error'],
                ['DEV', 'info']
              ] as const) {
                trackHandle(mount(Tag, { text, tone }, stage), disposers)
              }
            }
          }
        ]
      }

    case 'segmented':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let val = 'all'
          let readonly = false
          let disabled = false
          const aria = isEn ? 'Request filter' : '请求过滤'
          const items = isEn
            ? [
                { value: 'all', label: 'All' },
                { value: 'fail', label: 'Failed' },
                { value: 'slow', label: 'Slow' }
              ]
            : [
                { value: 'all', label: '全部' },
                { value: 'fail', label: '失败' },
                { value: 'slow', label: '慢请求' }
              ]
          const seg = trackHandle(
            mount(
              Segmented,
              {
                items,
                value: val,
                ariaLabel: aria,
                onChange: (next) => {
                  val = next
                  eventBadge.textContent = `onChange -> "${next}"`
                  sync()
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            seg.patchProps({ items, value: val, readonly, disabled, ariaLabel: aria })
            onCodeUpdate({
              native: `mount(Segmented, { items, value: '${val}'${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtSegmented v-model="filter" :items="items"${readonly ? ' readonly' : ''} />`,
              react: `<RdtSegmented items={items} value="${val}" onChange={setFilter}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '只读锁定 vs 单项禁用',
            desc: '只读态下维持当前选中胶囊可见，整槽呈虚线边界不可切换。',
            render(stage, disposers) {
              trackHandle(
                mount(Segmented, {
                  items: [
                    { value: 'dark', label: '深色' },
                    { value: 'light', label: '浅色' },
                    { value: 'auto', label: '跟随' }
                  ],
                  defaultValue: 'dark'
                }, stage),
                disposers
              )
              trackHandle(
                mount(Segmented, {
                  items: [
                    { value: 'dev', label: 'DEV' },
                    { value: 'gray', label: 'GRAY' }
                  ],
                  defaultValue: 'gray',
                  readonly: true
                }, stage),
                disposers
              )
            }
          }
        ]
      }

    case 'switch':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let val = true
          let readonly = false
          let disabled = false
          const aria = isEn ? 'Enable mock response' : '启用 Mock 响应'
          const sw = trackHandle(
            mount(
              Switch,
              {
                ariaLabel: aria,
                value: val,
                onChange: (next) => {
                  val = next
                  eventBadge.textContent = `onChange -> ${String(next)}`
                  sync()
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            sw.patchProps({ ariaLabel: aria, value: val, readonly, disabled })
            onCodeUpdate({
              native: `mount(Switch, { ariaLabel: '${aria}', value: ${val}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtSwitch v-model="mock" aria-label="${aria}"${readonly ? ' readonly' : ''} />`,
              react: `<RdtSwitch ariaLabel="${aria}" value={${val}} onChange={setMock}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '禁用态开/关辨识 & 只读外环',
            desc: '禁用状态下依然可以一眼分辨处于开态还是关态。',
            render(stage, disposers) {
              trackHandle(mount(Switch, { ariaLabel: '禁用开', value: true, disabled: true }, stage), disposers)
              trackHandle(mount(Switch, { ariaLabel: '禁用关', value: false, disabled: true }, stage), disposers)
              trackHandle(mount(Switch, { ariaLabel: '只读开', value: true, readonly: true }, stage), disposers)
            }
          }
        ]
      }

    case 'checkbox':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let checked = true
          let indeterminate = false
          let readonly = false
          let disabled = false
          const lbl = isEn ? 'Auto-redact Authorization headers' : '自动脱敏 Authorization 请求头'
          const shortLbl = isEn ? 'Auto-redact headers' : '自动脱敏请求头'
          const cb = trackHandle(
            mount(
              Checkbox,
              {
                label: lbl,
                checked,
                indeterminate,
                onChange: (next) => {
                  checked = next
                  indeterminate = false
                  eventBadge.textContent = `onChange -> ${String(next)}`
                  sync()
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            cb.patchProps({ label: lbl, checked, indeterminate, readonly, disabled })
            onCodeUpdate({
              native: `mount(Checkbox, { label: '${shortLbl}', checked: ${checked}, indeterminate: ${indeterminate}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtCheckbox v-model="redact" label="${shortLbl}"${indeterminate ? ' indeterminate' : ''}${readonly ? ' readonly' : ''} />`,
              react: `<RdtCheckbox label="${shortLbl}" checked={${checked}} indeterminate={${indeterminate}} onChange={setRedact}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'indeterminate' : 'indeterminate (半选)', indeterminate, (v) => {
            indeterminate = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '四态矩阵（未选 / 半选 / 选中 / 只读）',
            desc: '支持整行标签点击，只读态维持原字色与虚线框。',
            render(stage, disposers) {
              trackHandle(mount(Checkbox, { label: '未选', defaultChecked: false }, stage), disposers)
              trackHandle(mount(Checkbox, { label: '半选', indeterminate: true }, stage), disposers)
              trackHandle(mount(Checkbox, { label: '只读已选', checked: true, readonly: true }, stage), disposers)
            }
          }
        ]
      }

    case 'radio':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let selected = 'right'
          let readonly = false
          let disabled = false
          const lblRight = isEn ? 'Dock Right' : '右侧停靠'
          const lblBottom = isEn ? 'Dock Bottom' : '底部停靠'
          const wrap = el('div', { style: 'display:flex;gap:14px;flex-wrap:wrap;' })
          stage.appendChild(wrap)
          const r1 = trackHandle(
            mount(Radio, { name: 'live-position', label: lblRight, checked: selected === 'right', onChange: () => { selected = 'right'; eventBadge.textContent = isEn ? 'Selected: right' : '选中：right'; sync() } }, wrap),
            disposers
          )
          const r2 = trackHandle(
            mount(Radio, { name: 'live-position', label: lblBottom, checked: selected === 'bottom', onChange: () => { selected = 'bottom'; eventBadge.textContent = isEn ? 'Selected: bottom' : '选中：bottom'; sync() } }, wrap),
            disposers
          )
          const sync = () => {
            r1.patchProps({ name: 'live-position', label: lblRight, checked: selected === 'right', readonly, disabled })
            r2.patchProps({ name: 'live-position', label: lblBottom, checked: selected === 'bottom', readonly, disabled })
            onCodeUpdate({
              native: `mount(Radio, { name: 'position', label: '${lblRight}', checked: ${selected === 'right'}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtRadio name="position" label="${lblRight}" :checked="position === 'right'"${readonly ? ' readonly' : ''} />`,
              react: `<RdtRadio name="position" label="${lblRight}" checked={position === 'right'}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '只读与禁用单选框',
            desc: '只读态保留高可读与选中状态标识。',
            render(stage, disposers) {
              trackHandle(mount(Radio, { name: 's-ro', label: '只读已选', checked: true, readonly: true }, stage), disposers)
              trackHandle(mount(Radio, { name: 's-dis', label: '禁用未选', checked: false, disabled: true }, stage), disposers)
            }
          }
        ]
      }

    case 'checkbox-group':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let orientation: 'horizontal' | 'vertical' = 'horizontal'
          let readonly = false
          let disabled = false
          let values = ['fetch', 'xhr']
          const grpLbl = isEn ? 'Network Protocols' : '网络采集协议'
          const options = [
            { value: 'fetch', label: 'Fetch' },
            { value: 'xhr', label: 'XMLHttpRequest' },
            { value: 'socket', label: 'WebSocket' }
          ]
          const cg = trackHandle(
            mount(
              CheckboxGroup,
              {
                label: grpLbl,
                options,
                value: values,
                orientation,
                onChange: (next) => {
                  values = [...next]
                  eventBadge.textContent = isEn ? `Selected [${values.join(', ')}]` : `已选 [${values.join(', ')}]`
                  sync()
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            cg.patchProps({ label: grpLbl, options, value: values, orientation, readonly, disabled })
            onCodeUpdate({
              native: `mount(CheckboxGroup, { label: '${grpLbl}', orientation: '${orientation}', value: ${JSON.stringify(values)} })`,
              vue: `<RdtCheckboxGroup v-model="protocols" label="${grpLbl}" orientation="${orientation}" :options="options" />`,
              react: `<RdtCheckboxGroup label="${grpLbl}" orientation="${orientation}" options={options} value={protocols} onChange={setProtocols} />`
            })
          }
          addChoiceControl(inspector, 'orientation', ['horizontal', 'vertical'], orientation, (v) => {
            orientation = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly (Group)' : 'readonly (组只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'disabled (Group)' : 'disabled (组禁用)', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '垂直排列与单项禁用',
            desc: '支持单项配置 disabled，水平排列在窄屏自动换行不裁切。',
            render(stage, disposers) {
              trackHandle(
                mount(CheckboxGroup, {
                  label: '日志导出字段',
                  orientation: 'vertical',
                  defaultValue: ['time', 'msg'],
                  options: [
                    { value: 'time', label: '时间戳' },
                    { value: 'msg', label: '日志正文' },
                    { value: 'stack', label: '源码堆栈（需 Sourcemap）', disabled: true }
                  ]
                }, stage),
                disposers
              )
            }
          }
        ]
      }

    case 'radio-group':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let orientation: 'horizontal' | 'vertical' = 'horizontal'
          let readonly = false
          let disabled = false
          let value: string | null = 'bot'
          const grpLbl = isEn ? 'Launcher Pixel Mascot' : '悬浮球像素形象'
          const options = isEn
            ? [
                { value: 'bot', label: 'BOT' },
                { value: 'faye', label: 'Faye' },
                { value: 'prince', label: 'Prince' },
                { value: 'cat', label: 'Cat' }
              ]
            : [
                { value: 'bot', label: '未来' },
                { value: 'faye', label: 'Faye' },
                { value: 'prince', label: '王子' },
                { value: 'cat', label: '肥猫' }
              ]
          const rg = trackHandle(
            mount(
              RadioGroup,
              {
                label: grpLbl,
                options,
                value,
                orientation,
                onChange: (next) => {
                  value = next
                  eventBadge.textContent = isEn ? `Selected -> ${String(next)}` : `选中 -> ${String(next)}`
                  sync()
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            rg.patchProps({ label: grpLbl, options, value, orientation, readonly, disabled })
            onCodeUpdate({
              native: `mount(RadioGroup, { label: '${grpLbl}', orientation: '${orientation}', value: '${value}' })`,
              vue: `<RdtRadioGroup v-model="avatar" label="${grpLbl}" orientation="${orientation}" :options="options" />`,
              react: `<RdtRadioGroup label="${grpLbl}" orientation="${orientation}" options={options} value={avatar} onChange={setAvatar} />`
            })
          }
          addChoiceControl(inspector, 'orientation', ['horizontal', 'vertical'], orientation, (v) => {
            orientation = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '组级只读保持当前选定项',
            desc: '只读态下允许键盘聚焦查看但不能改选或清空。',
            render(stage, disposers) {
              trackHandle(
                mount(RadioGroup, {
                  label: '停靠位置（只读）',
                  value: 'right',
                  readonly: true,
                  options: [
                    { value: 'left', label: '左侧' },
                    { value: 'right', label: '右侧' },
                    { value: 'bottom', label: '底部' }
                  ]
                }, stage),
                disposers
              )
            }
          }
        ]
      }

    case 'select':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let value: string | null = 'dev'
          let searchable = true
          let clearable = true
          let readonly = false
          let disabled = false
          const aria = isEn ? 'Select debug gateway' : '选择联调网关'
          const opts = getDemoSelectOptions(isEn)
          const wrap = el('div', { style: 'width:min(280px, 100%);' })
          stage.appendChild(wrap)

          const sel = trackHandle(
            mount(
              Select,
              {
                ariaLabel: aria,
                options: opts,
                value,
                searchable,
                clearable,
                onChange: (next) => {
                  value = next
                  eventBadge.textContent = `onChange -> ${String(next)}`
                  sync()
                }
              },
              wrap
            ),
            disposers
          )

          const sync = () => {
            sel.patchProps({
              ariaLabel: aria,
              options: opts,
              value,
              searchable,
              clearable,
              readonly,
              disabled
            })
            onCodeUpdate({
              native: `mount(Select, { ariaLabel: '${aria}', options, value: ${JSON.stringify(value)}, searchable: ${searchable}, clearable: ${clearable}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtSelect v-model="gateway" aria-label="${aria}" :options="options"${searchable ? ' searchable' : ''}${clearable ? ' clearable' : ''}${readonly ? ' readonly' : ''} />`,
              react: `<RdtSelect ariaLabel="${aria}" options={options} value={gateway} onChange={setGateway}${searchable ? ' searchable' : ''}${clearable ? ' clearable' : ''}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, 'searchable', searchable, (v) => {
            searchable = v
            sync()
          })
          addBoolControl(inspector, 'clearable', clearable, (v) => {
            clearable = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly (Inspectable)' : 'readonly (只读可展开查看)', readonly, (v) => {
            readonly = v
            sync()
          })
          addBoolControl(inspector, 'disabled', disabled, (v) => {
            disabled = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '只读展开查看（顶部显示「只读」角标）',
            desc: '只读态下允许点击展开查看全部候选列表，隐藏清除按钮且不可改选。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:260px;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(Select, { ariaLabel: '只读网关', options: getDemoSelectOptions(false), value: 'gray', readonly: true, clearable: true }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'multi-select':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let value = ['dev', 'gray']
          let searchable = true
          let clearable = true
          let readonly = false
          const aria = isEn ? 'Active environments' : '多选生效环境'
          const opts = getDemoSelectOptions(isEn)
          const wrap = el('div', { style: 'width:min(300px, 100%);' })
          stage.appendChild(wrap)
          const ms = trackHandle(
            mount(
              MultiSelect,
              {
                ariaLabel: aria,
                options: opts,
                value,
                searchable,
                clearable,
                onChange: (next) => {
                  value = [...next]
                  eventBadge.textContent = isEn ? `${value.length} selected` : `已选 ${value.length} 项`
                  sync()
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            ms.patchProps({ ariaLabel: aria, options: opts, value, searchable, clearable, readonly })
            onCodeUpdate({
              native: `mount(MultiSelect, { ariaLabel: '${aria}', options, value: ${JSON.stringify(value)}, searchable: ${searchable}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtMultiSelect v-model="envs" aria-label="${aria}" :options="options"${searchable ? ' searchable' : ''}${readonly ? ' readonly' : ''} />`,
              react: `<RdtMultiSelect ariaLabel="${aria}" options={options} value={envs} onChange={setEnvs}${searchable ? ' searchable' : ''}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, 'searchable', searchable, (v) => {
            searchable = v
            sync()
          })
          addBoolControl(inspector, 'clearable', clearable, (v) => {
            clearable = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '连续勾选不关闭浮层 & 摘要截断',
            desc: '多选时在菜单内连续复选不关闭弹层，触发器超长自动摘要计数。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:260px;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(MultiSelect, { ariaLabel: '只读多选', options: getDemoSelectOptions(false), value: ['dev', 'gray', 'prod-mirror'], readonly: true }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'date-picker':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let range = false
          let readonly = false
          let clearable = true
          const aria = isEn ? 'Log filter date' : '日志筛选日期'
          const shortAria = isEn ? 'Filter date' : '筛选日期'
          const wrap = el('div', { style: 'width:min(280px, 100%);' })
          stage.appendChild(wrap)
          const dp = trackHandle(
            mount(
              DatePicker,
              {
                ariaLabel: aria,
                defaultValue: '2026-12-05',
                range,
                clearable,
                onChange: (val) => {
                  eventBadge.textContent = `onChange -> ${JSON.stringify(val)}`
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            dp.patchProps({
              ariaLabel: aria,
              defaultValue: range ? (['2026-12-01', '2026-12-05'] as const) : '2026-12-05',
              range,
              readonly,
              clearable
            })
            onCodeUpdate({
              native: `mount(DatePicker, { ariaLabel: '${shortAria}', range: ${range}, clearable: ${clearable}${readonly ? ', readonly: true' : ''} })`,
              vue: `<RdtDatePicker v-model="date" aria-label="${shortAria}"${range ? ' range' : ''}${readonly ? ' readonly' : ''} />`,
              react: `<RdtDatePicker ariaLabel="${shortAria}" value={date} onChange={setDate}${range ? ' range' : ''}${readonly ? ' readonly' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'range (Date range)' : 'range (区间选择)', range, (v) => {
            range = v
            sync()
          })
          addBoolControl(inspector, 'clearable', clearable, (v) => {
            clearable = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'readonly' : 'readonly (只读)', readonly, (v) => {
            readonly = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '区间模式与只读日历查看',
            desc: '只读态可打开日历翻阅月份查看日期，顶部带「只读」标识。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:260px;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(DatePicker, { ariaLabel: '只读日期', range: true, value: ['2026-12-01', '2026-12-05'] as const, readonly: true }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'field':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          let layout: 'vertical' | 'horizontal' = 'vertical'
          let hasError = false
          const lbl = isEn ? 'Gateway URL' : '网关地址'
          const hint = isEn ? 'Supports local or canary domains' : '支持本地或灰度域名'
          const errMsg = isEn ? 'Enter a valid URL starting with https://' : '请输入以 https:// 开头的有效地址'
          const shortErr = isEn ? 'Invalid URL' : '地址无效'
          const wrap = el('div', { style: 'width:min(360px, 100%);' })
          stage.appendChild(wrap)
          const ctrl = trackHandle(mount(Input, { defaultValue: 'https://dev.api.rinova.dev', mono: true, ariaLabel: lbl }), disposers)
          const fld = trackHandle(
            mount(Field, { label: lbl, layout, hint, control: ctrl.el }, wrap),
            disposers
          )
          const sync = () => {
            fld.patchProps({
              label: lbl,
              layout,
              hint,
              error: hasError ? errMsg : undefined,
              control: ctrl.el
            })
            onCodeUpdate({
              native: `mount(Field, { label: '${lbl}', layout: '${layout}', ${hasError ? `error: '${shortErr}'` : `hint: '${hint}'`}, control: input.el })`,
              vue: `<RdtField label="${lbl}" layout="${layout}"${hasError ? ` error="${shortErr}"` : ` hint="${hint}"`}>\n  <RdtInput v-model="url" />\n</RdtField>`,
              react: `<RdtField label="${lbl}" layout="${layout}"${hasError ? ` error="${shortErr}"` : ` hint="${hint}"`}>\n  <RdtInput value={url} onInput={setUrl} />\n</RdtField>`
            })
          }
          addChoiceControl(inspector, 'layout', ['vertical', 'horizontal'], layout, (v) => {
            layout = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'error (Validation)' : '显示校验错误 error', hasError, (v) => {
            hasError = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '水平布局表单行',
            desc: '适合设置面板与紧凑配置栏，自动关联 aria-describedby。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;max-width:360px;' })
              stage.appendChild(wrap)
              const sw = trackHandle(mount(Switch, { ariaLabel: '保留日志', defaultValue: true }), disposers)
              trackHandle(mount(Field, { label: '刷新后保留请求', layout: 'horizontal', hint: '最多保留 500 条', control: sw.el }, wrap), disposers)
            }
          }
        ]
      }

    // ---------- 数据展示 (6) ----------
    case 'table':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let dense = false
          let columnSettings = true
          let selectable = true
          let filterable = true
          let densityToggle = true
          let activeKey: string | null = '3'
          const cols = getDemoTableColumns(isEn)
          const aria = isEn ? 'Network requests table' : '网络请求列表'
          const filterPh = isEn ? 'Filter Path / Status...' : '过滤 Path / Status...'
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const DemoTable = defineTable<DemoTableRow>()
          const batchActions = [
            {
              key: 'copy-urls',
              label: isEn ? 'Copy URLs' : '批量复制 URL',
              onClick: (_keys: Array<string | number>, rows: DemoTableRow[]) => {
                const text = rows.map((r) => r.path).join('\n')
                void navigator.clipboard?.writeText(text).catch(() => {})
                eventBadge.textContent = isEn
                  ? `Copied ${rows.length} URLs`
                  : `已批量复制 ${rows.length} 条请求 URL`
              }
            }
          ]
          const tbl = trackHandle(
            mount(
              DemoTable,
              {
                ariaLabel: aria,
                columns: cols,
                rows: DEMO_TABLE_ROWS,
                rowKey: 'id',
                activeRowKey: activeKey,
                columnSettings,
                selectable,
                filterable,
                filterPlaceholder: filterPh,
                densityToggle,
                batchActions,
                dense,
                maxHeight: 280,
                rowClass: demoTableRowClass,
                footer: (ctx) => ({
                  left: isEn
                    ? `${ctx.filtered} requests · ${DEMO_TABLE_ROWS.filter((r) => r.status >= 500).length} error · max ${DEMO_TABLE_MAX_DUR} ms`
                    : `${ctx.filtered} 条请求 · ${DEMO_TABLE_ROWS.filter((r) => r.status >= 500).length} 个异常 · 最慢 ${DEMO_TABLE_MAX_DUR} ms`,
                  right: ctx.activeRow ? (isEn ? `Selected: ${ctx.activeRow.path}` : `已选：${ctx.activeRow.path}`) : undefined
                }),
                onDenseChange: (next) => {
                  dense = next
                  eventBadge.textContent = isEn
                    ? next
                      ? 'Dense row 28px'
                      : 'Default row 34px'
                    : next
                      ? '高密行高 28px'
                      : '标准行高 34px'
                  sync()
                },
                onRowClick: (_key, row) => {
                  activeKey = row.id
                  eventBadge.textContent = isEn ? `Active: ${row.path}` : `激活行 ${row.path}`
                  sync()
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            tbl.patchProps({
              ariaLabel: aria,
              columns: cols,
              rows: DEMO_TABLE_ROWS,
              rowKey: 'id',
              activeRowKey: activeKey,
              columnSettings,
              selectable,
              filterable,
              filterPlaceholder: filterPh,
              densityToggle,
              batchActions,
              dense,
              maxHeight: 280,
              rowClass: demoTableRowClass
            })
            onCodeUpdate({
              native: `mount(Table, { columns, rows, rowKey: 'id', selectable: ${selectable}, filterable: ${filterable}, densityToggle: ${densityToggle}, columnSettings: ${columnSettings}, dense: ${dense}, maxHeight: 280 })`,
              vue: `<RdtTable :columns="columns" :rows="rows" row-key="id"${selectable ? ' selectable' : ''}${filterable ? ' filterable' : ''}${densityToggle ? ' density-toggle' : ''} :column-settings="${columnSettings}"${dense ? ' dense' : ''} :max-height="280" />`,
              react: `<RdtTable columns={columns} rows={rows} rowKey="id"${selectable ? ' selectable' : ''}${filterable ? ' filterable' : ''}${densityToggle ? ' densityToggle' : ''} columnSettings={${columnSettings}}${dense ? ' dense' : ''} maxHeight={280} />`
            })
          }
          addBoolControl(inspector, 'selectable', selectable, (v) => {
            selectable = v
            sync()
          })
          addBoolControl(inspector, 'filterable', filterable, (v) => {
            filterable = v
            sync()
          })
          addBoolControl(inspector, 'densityToggle', densityToggle, (v) => {
            densityToggle = v
            sync()
          })
          addBoolControl(inspector, 'columnSettings', columnSettings, (v) => {
            columnSettings = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '拖拽宽度标尺 + 内嵌耗时条 + 3px 状态竖条',
            desc: '拖动列边界实时显示像素标尺，点击表头齿轮/右键/Shift+F10 调整显隐列。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              const DemoTable = defineTable<DemoTableRow>()
              trackHandle(
                mount(DemoTable, {
                  ariaLabel: '列设置示例表',
                  columns: getDemoTableColumns(false),
                  rows: DEMO_TABLE_ROWS,
                  rowKey: 'id',
                  columnSettings: true,
                  rowClass: demoTableRowClass,
                  maxHeight: 190
                }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'json-view':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let depth = 1
          let large = false
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const smallData = {
            code: '200',
            traceId: 'tr-20261205-882a',
            createdAt: new Date('2026-12-05T08:00:00Z'),
            payload: { gateway: 'gray', items: ['ORD-01', 'ORD-02'] }
          }
          const largeList = Array.from({ length: 105 }, (_, i) => ({ id: i + 1, sku: `RNV-${1000 + i}`, ok: i % 5 !== 0 }))
          const jv = trackHandle(
            mount(
              JsonView,
              {
                value: smallData,
                depth,
                onCopy: (res) => {
                  eventBadge.textContent = isEn ? `Copied: ${res.text.slice(0, 28)}` : `已复制：${res.text.slice(0, 28)}`
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            jv.patchProps({ value: large ? largeList : smallData, depth })
            onCodeUpdate({
              native: `mount(JsonView, { value: data, depth: ${depth} })`,
              vue: `<RdtJsonView :value="data" :depth="${depth}" />`,
              react: `<RdtJsonView value={data} depth={${depth}} />`
            })
          }
          addBoolControl(inspector, isEn ? 'Large array pagination (105 items)' : '大数组自动分页定高 (105项)', large, (v) => {
            large = v
            sync()
          })
          addChoiceControl(inspector, 'depth', ['0', '1', '2'], String(depth), (v) => {
            depth = Number(v)
            sync()
          }, (v) => `depth:${v}`)
          sync()
        },
        scenarios: [
          {
            title: '大数组分页定高与末页不跳高',
            desc: '超过 100 项数组自动分页并锁定树区高度，翻到第 2 页（仅 5 项）时底部分页条位置纹丝不动。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(JsonView, { value: Array.from({ length: 103 }, (_, i) => ({ idx: i + 1, status: 'ok' })), depth: 0 }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'key-value':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let columns = 2
          let compact = false
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const items = isEn
            ? [
                { key: 'Method', value: 'POST' },
                { key: 'Status', value: '500 Internal Error' },
                { key: 'TraceId', value: 'tr-20261205-882a', copyable: true },
                { key: 'Request URL', value: 'https://gray.api.rinova.dev/api/orders/checkout', copyable: true }
              ]
            : [
                { key: '请求方法', value: 'POST' },
                { key: '状态码', value: '500 Internal Error' },
                { key: 'TraceId', value: 'tr-20261205-882a', copyable: true },
                { key: '请求 URL', value: 'https://gray.api.rinova.dev/api/orders/checkout', copyable: true }
              ]
          const kv = trackHandle(
            mount(
              KeyValue,
              {
                items,
                columns,
                compact,
                onCopy: (res) => {
                  eventBadge.textContent = isEn ? `Copied: ${res.text}` : `已复制：${res.text}`
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            kv.patchProps({ items, columns, compact })
            onCodeUpdate({
              native: `mount(KeyValue, { items, columns: ${columns}, compact: ${compact} })`,
              vue: `<RdtKeyValue :items="items" :columns="${columns}"${compact ? ' compact' : ''} />`,
              react: `<RdtKeyValue items={items} columns={${columns}}${compact ? ' compact' : ''} />`
            })
          }
          addChoiceControl(inspector, 'columns', ['1', '2'], String(columns), (v) => {
            columns = Number(v)
            sync()
          }, (v) => (isEn ? `${v} col${v === '1' ? '' : 's'}` : `${v}列`))
          addBoolControl(inspector, 'compact', compact, (v) => {
            compact = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '长值截断与完整值复制',
            desc: '超长 URL 自动单行省略，点击行尾复制按钮仍写入完整值。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(KeyValue, {
                  columns: 1,
                  compact: true,
                  items: [{ key: 'Authorization', value: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo.payload', copyable: true }]
                }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'code-editor':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let editable = false
          let lineNumbers = true
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const sample = `{\n  "gateway": "gray",\n  "mockEnabled": true,\n  "redact": ["authorization", "token"]\n}`
          const ce = trackHandle(
            mount(
              CodeEditor,
              {
                code: sample,
                language: 'json',
                editable,
                lineNumbers,
                onChange: (next) => {
                  eventBadge.textContent = isEn ? `Edited (${next.length} chars)` : `已编辑 (${next.length} 字符)`
                },
                onCopy: () => {
                  eventBadge.textContent = isEn ? 'Copied full code' : '已复制代码全文'
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            ce.patchProps({ code: sample, language: 'json', editable, lineNumbers, toolbar: true, searchable: true })
            onCodeUpdate({
              native: `mount(CodeEditor, { code, language: 'json', editable: ${editable}, lineNumbers: ${lineNumbers} })`,
              vue: `<RdtCodeEditor :code="code" language="json"${editable ? ' editable' : ''} />`,
              react: `<RdtCodeEditor code={code} language="json"${editable ? ' editable' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'editable (Format JSON)' : 'editable (含格式化按钮)', editable, (v) => {
            editable = v
            sync()
          })
          addBoolControl(inspector, 'lineNumbers', lineNumbers, (v) => {
            lineNumbers = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '只读预览 vs 可编辑 JSON 格式化',
            desc: '开启 editable 后工具栏自动出现「格式化」按钮，支持内置搜索上/下跳转。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(CodeEditor, { code: '{"a":1,"b":[2,3]}', language: 'json', editable: true, lineNumbers: true }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'tabs':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let placement: 'top' | 'left' = 'top'
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const items = isEn
            ? [
                { key: 'headers', label: 'Headers', badge: 6, content: h('div', { style: 'padding:10px;font-size:12px;', text: 'Content-Type: application/json' }) },
                { key: 'body', label: 'Response', content: h('div', { style: 'padding:10px;font-size:12px;', text: '{ "code": "200", "ok": true }' }) },
                { key: 'timing', label: 'Timing (Disabled)', disabled: true, content: 'Unavailable' }
              ]
            : [
                { key: 'headers', label: '请求头', badge: 6, content: h('div', { style: 'padding:10px;font-size:12px;', text: 'Content-Type: application/json' }) },
                { key: 'body', label: '响应体', content: h('div', { style: 'padding:10px;font-size:12px;', text: '{ "code": "200", "ok": true }' }) },
                { key: 'timing', label: '耗时（禁用）', disabled: true, content: '不可用' }
              ]
          const tb = trackHandle(
            mount(
              Tabs,
              {
                items,
                placement,
                defaultActiveKey: 'headers',
                onChange: (key) => {
                  eventBadge.textContent = isEn ? `Switched to ${key}` : `切换至 ${key}`
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            tb.patchProps({ items, placement, defaultActiveKey: 'headers' })
            onCodeUpdate({
              native: `mount(Tabs, { items, placement: '${placement}', defaultActiveKey: 'headers' })`,
              vue: `<RdtTabs :items="items" placement="${placement}" default-active-key="headers" />`,
              react: `<RdtTabs items={items} placement="${placement}" defaultActiveKey="headers" />`
            })
          }
          addChoiceControl(inspector, 'placement', ['top', 'left'], placement, (v) => {
            placement = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '左侧纵向 Tabs（适合设置/详情分栏）',
            desc: '支持方向键切换并自动跳过禁用标签页。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(Tabs, {
                  placement: 'left',
                  items: [
                    { key: 'ls', label: 'localStorage', badge: 4, content: h('div', { style: 'padding:10px;font-size:12px;', text: '4 个本地键' }) },
                    { key: 'ss', label: 'sessionStorage', badge: 1, content: h('div', { style: 'padding:10px;font-size:12px;', text: '1 个会话键' }) }
                  ]
                }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'segmented-tabs':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let showBadge = true
          const aria = isEn ? 'Detail tabs' : '详情页签'
          const wrap = el('div', { style: 'width:100%;max-width:480px;' })
          stage.appendChild(wrap)
          const buildItems = () =>
            isEn
              ? [
                  { key: 'overview', label: 'Overview', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: 'Request URL, status code, and duration summary' }) },
                  { key: 'headers', label: 'Headers', badge: showBadge ? 5 : undefined, content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: 'Grouped response and request headers' }) },
                  { key: 'payload', label: 'Payload', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: 'Query parameters and request body inspector' }) },
                  { key: 'response', label: 'Response', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: 'Syntax-highlighted response body with search' }) },
                  { key: 'replay', label: 'Replay', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: 'Edit method, URL, and headers to resend' }) }
                ]
              : [
                  { key: 'overview', label: '概览', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: '请求地址、状态码与耗时分解概览' }) },
                  { key: 'headers', label: '头信息', badge: showBadge ? 5 : undefined, content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: '响应头与请求头分组列表' }) },
                  { key: 'payload', label: '载荷', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: '查询参数与请求体检查' }) },
                  { key: 'response', label: '响应', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: '响应体语法高亮与检索' }) },
                  { key: 'replay', label: '重放', content: h('div', { style: 'padding:10px 4px;font-size:12px;', text: '修改方法、路径与头重发请求' }) }
                ]
          const st = trackHandle(
            mount(
              SegmentedTabs,
              {
                ariaLabel: aria,
                items: buildItems(),
                defaultActiveKey: 'overview',
                onChange: (key) => {
                  eventBadge.textContent = isEn ? `Switched to ${key}` : `切换至 ${key}`
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            st.patchProps({ ariaLabel: aria, items: buildItems(), defaultActiveKey: 'overview' })
            onCodeUpdate({
              native: `mount(SegmentedTabs, { items, defaultActiveKey: 'overview' })`,
              vue: `<RdtSegmentedTabs :items="items" default-active-key="overview" />`,
              react: `<RdtSegmentedTabs items={items} defaultActiveKey="overview" />`
            })
          }
          addBoolControl(inspector, isEn ? 'Show badge' : '显示角标', showBadge, (v) => {
            showBadge = v
            sync()
          })
          sync()
        },
        scenarios: []
      }

    case 'empty':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let compact = false
          let withAction = true
          const emptyText = isEn ? 'No matching network requests' : '当前筛选条件下没有网络请求'
          const shortEmpty = isEn ? 'No data' : '暂无数据'
          const resetLbl = isEn ? 'Reset Filters' : '重置过滤'
          const em = trackHandle(
            mount(
              Empty,
              {
                text: emptyText,
                icon: 'radar',
                compact,
                action: mount(Button, { label: resetLbl, size: 'sm', onClick: () => { eventBadge.textContent = isEn ? 'Reset triggered' : '触发重置动作' } }).el
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            const act = withAction
              ? trackHandle(mount(Button, { label: resetLbl, size: 'sm', onClick: () => { eventBadge.textContent = isEn ? 'Reset triggered' : '触发重置动作' } }), disposers).el
              : undefined
            em.patchProps({ text: emptyText, icon: 'radar', compact, action: act })
            onCodeUpdate({
              native: `mount(Empty, { text: '${shortEmpty}', icon: 'radar', compact: ${compact} })`,
              vue: `<RdtEmpty text="${shortEmpty}" icon="radar"${compact ? ' compact' : ''} />`,
              react: `<RdtEmpty text="${shortEmpty}" icon="radar"${compact ? ' compact' : ''} />`
            })
          }
          addBoolControl(inspector, isEn ? 'compact' : 'compact 紧凑态', compact, (v) => {
            compact = v
            sync()
          })
          addBoolControl(inspector, isEn ? 'Show action button' : '显示恢复动作按钮', withAction, (v) => {
            withAction = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '标准空状态 vs compact 紧凑态',
            desc: 'compact 模式减少上下留白，适合嵌入窄侧栏或弹层列表。',
            render(stage, disposers) {
              trackHandle(mount(Empty, { text: '暂无日志记录', icon: 'terminal', compact: true }, stage), disposers)
            }
          }
        ]
      }

    case 'mascot':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let avatar: DevtoolsAvatar = 'bot'
          let mood: MascotMood = 'idle'
          let lastReaction: MascotReaction | null = null
          let shadow = true
          let active = true
          const host = el('div', { style: 'display:flex;align-items:center;justify-content:center;padding:8px;' })
          stage.appendChild(host)
          const mascot = trackHandle(
            mount(
              Mascot,
              {
                avatar,
                mood,
                size: 72,
                shadow,
                active,
                interactive: true,
                onClick: () => {
                  lastReaction = 'cheer'
                  eventBadge.textContent = `onClick -> ${avatar} (${mood})`
                  sync()
                }
              },
              host
            ),
            disposers
          )
          const sync = () => {
            mascot.patchProps({ avatar, mood, shadow, active })
            const reactStr = lastReaction ? `, reaction: '${lastReaction}'` : ''
            const reactAttr = lastReaction ? ` reaction="${lastReaction}"` : ''
            onCodeUpdate({
              native: `mount(Mascot, { avatar: '${avatar}', mood: '${mood}'${reactStr}, shadow: ${shadow}, active: ${active}, interactive: true })`,
              vue: `<RdtMascot avatar="${avatar}" mood="${mood}"${reactAttr}${shadow ? ' shadow' : ''}${active ? ' active' : ''} interactive />`,
              react: `<RdtMascot avatar="${avatar}" mood="${mood}"${reactAttr}${shadow ? ' shadow' : ''}${active ? ' active' : ''} interactive />`
            })
          }
          addChoiceControl(
            inspector,
            'avatar',
            MASCOT_AVATARS,
            avatar,
            (v) => {
              avatar = v
              lastReaction = v === 'bot' || v === 'faye' ? 'enter' : 'wave'
              if (v === 'bot' || v === 'faye') mascotOf(mascot.el)?.enter()
              else mascotOf(mascot.el)?.react('wave')
              sync()
            },
            undefined,
            'avatar'
          )
          addChoiceControl(
            inspector,
            'mood',
            MASCOT_MOODS,
            mood,
            (v) => {
              mood = v
              lastReaction = null
              eventBadge.textContent = `mood -> ${v}`
              sync()
            },
            undefined,
            'mood'
          )
          addActionPills(inspector, 'reaction', MASCOT_REACTIONS, (r) => {
            lastReaction = r
            const inst = mascotOf(mascot.el)
            if (r === 'enter') {
              inst?.enter()
              eventBadge.textContent =
                avatar === 'bot' || avatar === 'faye'
                  ? `reaction -> enter`
                  : isEn
                    ? `enter (bot / faye only)`
                    : `enter (仅 bot / faye 支持)`
            } else {
              inst?.react(r)
              eventBadge.textContent = `reaction -> ${r}`
            }
            sync()
          })
          addBoolControl(inspector, 'shadow', shadow, (v) => {
            shadow = v
            sync()
          })
          addBoolControl(inspector, 'active', active, (v) => {
            active = v
            sync()
          })
          sync()
        },
        scenarios: []
      }

    // ---------- 布局 (9) ----------
    case 'toolbar':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const recLbl = isEn ? 'Record' : '录制'
          const clrLbl = isEn ? 'Clear' : '清空'
          const search = trackHandle(
            mount(Input, { type: 'search', placeholder: isEn ? 'Filter path…' : '过滤路径…', prefixIcon: 'search', ariaLabel: isEn ? 'Filter' : '过滤' }),
            disposers
          )
          const tgl = trackHandle(mount(Toggle, { label: recLbl, icon: 'activity', defaultValue: true, size: 'sm' }), disposers)
          const clr = trackHandle(mount(Button, { label: clrLbl, icon: 'trash', size: 'sm' }), disposers)
          trackHandle(mount(Toolbar, { content: search.el, actions: [tgl.el, clr.el] }, wrap), disposers)
          addHintControl(
            inspector,
            isEn ? 'Single-row Toolbar: left filters + right-aligned actions' : '单行 Toolbar：左侧筛选区 + 右对齐动作区'
          )
          onCodeUpdate({
            native: `mount(Toolbar, { content: search.el, actions: [recordToggle.el, clearBtn.el] })`,
            vue: `<RdtToolbar>\n  <template #default><RdtInput type="search" /></template>\n  <template #actions><RdtToggle label="${recLbl}" /><RdtButton label="${clrLbl}" /></template>\n</RdtToolbar>`,
            react: `<RdtToolbar content={<RdtInput type="search" />} actions={<><RdtToggle label="${recLbl}" /><RdtButton label="${clrLbl}" /></>} />`
          })
        },
        scenarios: [
          {
            title: '带标题的紧凑工具栏',
            desc: '支持传 title 与多组控件，保持统一工具条高度。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              const b = trackHandle(mount(Button, { label: '刷新', icon: 'refresh-cw', size: 'sm' }), disposers)
              trackHandle(mount(Toolbar, { title: '存储键列表', actions: b.el }, wrap), disposers)
            }
          }
        ]
      }

    case 'status-bar':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const statusText = isEn ? '12 requests · 2 errors' : '12 条请求 · 2 个异常'
          const status = h('span', { text: `● ${statusText}` })
          const detail = h('span', { text: 'Search ⌘K' })
          trackHandle(mount(StatusBar, { status, detail }, wrap), disposers)
          addHintControl(
            inspector,
            isEn ? 'Slim bottom bar: live metrics left, shortcuts right' : '面板底部轻薄信息栏：左侧实时计数，右侧快捷键提示'
          )
          onCodeUpdate({
            native: `mount(StatusBar, { status: '${statusText}', detail: 'Search ⌘K' })`,
            vue: `<RdtStatusBar status="${statusText}" detail="Search ⌘K" />`,
            react: `<RdtStatusBar status="${statusText}" detail="Search ⌘K" />`
          })
        },
        scenarios: [
          {
            title: '多状态节点拼装',
            desc: '可传入自定义 Tag 与键帽按钮元素组合。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              const t = trackHandle(mount(Tag, { text: '已暂停采集', tone: 'warn' }), disposers)
              trackHandle(mount(StatusBar, { status: t.el, detail: '⌘K 命令面板' }, wrap), disposers)
            }
          }
        ]
      }

    case 'title-bar':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          let avatar: DevtoolsAvatar = 'bot'
          let maximized = false
          const pageTitle = isEn ? 'Network' : '网络 · Network'
          const wrap = el('div', { style: 'width:100%;border:1px solid var(--rdt-border);border-radius:8px;overflow:hidden;' })
          stage.appendChild(wrap)
          const wc = trackHandle(mount(WindowControls, { maximized }), disposers)
          const tb = trackHandle(
            mount(TitleBar, { appName: 'Rinova Store', envLabel: 'DEV', envLocal: true, pageTitle, avatar, actions: wc.el }, wrap),
            disposers
          )
          const sync = () => {
            wc.patchProps({ maximized })
            tb.patchProps({ appName: 'Rinova Store', envLabel: 'DEV', envLocal: true, pageTitle, avatar, actions: wc.el })
            onCodeUpdate({
              native: `mount(TitleBar, { appName: 'Rinova Store', envLabel: 'DEV', pageTitle: '${pageTitle}', avatar: '${avatar}' })`,
              vue: `<RdtTitleBar app-name="Rinova Store" env-label="DEV" page-title="${pageTitle}" avatar="${avatar}" />`,
              react: `<RdtTitleBar appName="Rinova Store" envLabel="DEV" pageTitle="${pageTitle}" avatar="${avatar}" />`
            })
          }
          addChoiceControl(inspector, 'avatar', ['bot', 'faye', 'prince', 'princess', 'cat'], avatar, (v) => {
            avatar = v
            sync()
          })
          addBoolControl(inspector, 'maximized', maximized, (v) => {
            maximized = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '远程环境标示区分',
            desc: 'envLocal=false 时微标呈现远程提示色，醒目提醒当前非本机环境。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;border:1px solid var(--rdt-border);border-radius:8px;overflow:hidden;' })
              stage.appendChild(wrap)
              trackHandle(mount(TitleBar, { appName: 'Order Admin', envLabel: 'GRAY', envLocal: false, pageTitle: '配置' }, wrap), disposers)
            }
          }
        ]
      }

    case 'window-controls':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let maximized = false
          const wc = trackHandle(
            mount(
              WindowControls,
              {
                maximized,
                onToggleMaximize: () => {
                  maximized = !maximized
                  eventBadge.textContent = isEn
                    ? maximized
                      ? 'Maximized'
                      : 'Restored'
                    : maximized
                      ? '切换为放大态'
                      : '切换为还原态'
                  sync()
                },
                onClose: () => {
                  eventBadge.textContent = isEn ? 'onClose triggered' : '触发关闭面板回调'
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            wc.patchProps({
              maximized,
              onToggleMaximize: () => {
                maximized = !maximized
                eventBadge.textContent = isEn
                  ? maximized
                    ? 'Maximized'
                    : 'Restored'
                  : maximized
                    ? '切换为放大态'
                    : '切换为还原态'
                sync()
              },
              onClose: () => {
                eventBadge.textContent = isEn ? 'onClose triggered' : '触发关闭面板回调'
              }
            })
            onCodeUpdate({
              native: `mount(WindowControls, { maximized: ${maximized}, onToggleMaximize, onClose })`,
              vue: `<RdtWindowControls :maximized="${maximized}" @toggle-maximize="toggle" @close="close" />`,
              react: `<RdtWindowControls maximized={${maximized}} onToggleMaximize={toggle} onClose={close} />`
            })
          }
          addBoolControl(inspector, 'maximized', maximized, (v) => {
            maximized = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '窗口控制示例',
            desc: '仅保留「放大/还原」与「关闭」两枚按钮，关闭按钮悬停时切换警示红。',
            render(stage, disposers) {
              trackHandle(mount(WindowControls, { maximized: true }, stage), disposers)
            }
          }
        ]
      }

    case 'side-nav':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          const aria = isEn ? 'Sample sidebar' : '示例侧栏'
          const codeAria = isEn ? 'Panel navigation' : '面板导航'
          const items = (['sliders-horizontal', 'globe', 'database', 'terminal'] as const).map((ic, idx) =>
            h('button', {
              type: 'button',
              className: idx === 1 ? 'rdt-rail__item is-active' : 'rdt-rail__item',
              'aria-label': ic,
              onclick: () => {
                eventBadge.textContent = isEn ? `Active item: ${ic}` : `激活导航项：${ic}`
              }
            }, icon(ic, 15, 1.8))
          )
          const footer = [
            h('button', { type: 'button', className: 'rdt-rail__item', 'aria-label': 'settings' }, icon('settings', 15, 1.8))
          ]
          trackHandle(mount(SideNav, { ariaLabel: aria, items, footer }, stage), disposers)
          addHintControl(
            inspector,
            isEn ? 'Icon Rail: primary nav items + pinned footer utilities' : 'Icon Rail 结构：主导航区 + 吸底工具区'
          )
          onCodeUpdate({
            native: `mount(SideNav, { ariaLabel: '${codeAria}', items, footer })`,
            vue: `<RdtSideNav aria-label="${codeAria}" :items="items" :footer="footer" />`,
            react: `<RdtSideNav ariaLabel="${codeAria}" items={items} footer={footer} />`
          })
        },
        scenarios: [
          {
            title: '中性激活竖条与吸底设置钮',
            desc: '聚焦与激活通过左侧 2px 中性竖条区分，底部固定放置外观/设置入口。',
            render(stage, disposers) {
              const items = [
                h('button', { type: 'button', className: 'rdt-rail__item is-active', 'aria-label': '配置' }, icon('sliders-horizontal', 15, 1.8)),
                h('button', { type: 'button', className: 'rdt-rail__item', 'aria-label': '快捷操作' }, icon('zap', 15, 1.8))
              ]
              trackHandle(mount(SideNav, { ariaLabel: '精简侧栏', items }, stage), disposers)
            }
          }
        ]
      }

    case 'section':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          let collapsible = true
          let defaultOpen = true
          const secTitle = isEn ? 'Environment Config Group' : '环境配置分组'
          const secBody = isEn
            ? 'Hosts any form controls, KeyValue grids, or Table components.'
            : '内部可容纳任意表单控件、KeyValue 或 Table 组件。'
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const sec = trackHandle(
            mount(
              Section,
              {
                title: secTitle,
                collapsible,
                defaultOpen,
                content: h('div', { style: 'font-size:12.5px;color:var(--rdt-text-secondary);', text: secBody })
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            sec.patchProps({
              title: secTitle,
              collapsible,
              defaultOpen,
              content: h('div', { style: 'font-size:12.5px;color:var(--rdt-text-secondary);', text: secBody })
            })
            onCodeUpdate({
              native: `mount(Section, { title: '${secTitle}', collapsible: ${collapsible}, defaultOpen: ${defaultOpen}, content })`,
              vue: `<RdtSection title="${secTitle}"${collapsible ? ' collapsible' : ''}${defaultOpen ? ' default-open' : ''}>\n  ...\n</RdtSection>`,
              react: `<RdtSection title="${secTitle}"${collapsible ? ' collapsible' : ''}${defaultOpen ? ' defaultOpen' : ''}>\n  ...\n</RdtSection>`
            })
          }
          addBoolControl(inspector, 'collapsible', collapsible, (v) => {
            collapsible = v
            sync()
          })
          addBoolControl(inspector, 'defaultOpen', defaultOpen, (v) => {
            defaultOpen = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '静态分组卡片（不可折叠）',
            desc: '用于设置页与详情页中的固定模块分区，自带 1px 顶部微高光。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              trackHandle(mount(Section, { title: '静态卡片标题', content: '卡片内容区域' }, wrap), disposers)
            }
          }
        ]
      }

    case 'scroll-area':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          const maxHeight = 140
          const wrap = el('div', { style: 'width:100%;border:1px solid var(--rdt-border);border-radius:8px;background:var(--rdt-surface);padding:6px;' })
          stage.appendChild(wrap)
          const rows = Array.from({ length: 14 }, (_, i) =>
            h('div', {
              style: 'padding:6px 10px;border-bottom:1px solid var(--rdt-border-subtle);font-size:12px;',
              text: isEn ? `Log #${i + 1} · GET /api/orders -> 200 OK` : `日志行 #${i + 1} · GET /api/orders -> 200 OK`
            })
          )
          trackHandle(mount(ScrollArea, { content: rows, maxHeight, ariaLabel: isEn ? 'Sample scroll area' : '示例滚动区' }, wrap), disposers)
          onCodeUpdate({
            native: `mount(ScrollArea, { maxHeight: 140, content: rows })`,
            vue: `<RdtScrollArea :max-height="140">...</RdtScrollArea>`,
            react: `<RdtScrollArea maxHeight={140}>...</RdtScrollArea>`
          })
          addHintControl(
            inspector,
            isEn ? '6px themed thin thumb (transparent track + hover highlight)' : '6px 主题化细滑块（透明轨道 + 悬停提亮）'
          )
        },
        scenarios: [
          {
            title: '主题化细滑块滚动条',
            desc: '透明轨道 + 低饱和滑块（悬停提亮），消除原生亮白滚动条。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;border:1px solid var(--rdt-border);border-radius:6px;padding:4px;' })
              stage.appendChild(wrap)
              const rows = Array.from({ length: 8 }, (_, i) => h('div', { style: 'padding:5px 8px;font-size:11.5px;', text: `Item ${i + 1}` }))
              trackHandle(mount(ScrollArea, { maxHeight: 110, content: rows }, wrap), disposers)
            }
          }
        ]
      }

    case 'splitter':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let direction: 'horizontal' | 'vertical' = 'horizontal'
          const wrap = el('div', { style: 'width:100%;border:1px solid var(--rdt-border);border-radius:8px;overflow:hidden;' })
          stage.appendChild(wrap)
          const first = h('div', {
            style: 'padding:12px;font-size:12px;',
            text: isEn ? 'Primary pane (drag handle or use arrow keys)' : '主列表区（拖拽中间分割线或键盘方向键调整）'
          })
          const second = h('div', {
            style: 'padding:12px;font-size:12px;color:var(--rdt-text-secondary);',
            text: isEn ? 'Detail pane (double-click divider to reset)' : '详情检视区（双击分割线复位）'
          })
          const sp = trackHandle(
            mount(
              Splitter,
              {
                direction,
                height: 160,
                defaultSize: 220,
                minSize: 100,
                maxSize: 360,
                first,
                second,
                onResize: (sz) => {
                  eventBadge.textContent = isEn ? `Size ${Math.round(sz)}px` : `当前尺寸 ${Math.round(sz)}px`
                }
              },
              wrap
            ),
            disposers
          )
          const sync = () => {
            sp.patchProps({
              direction,
              height: 160,
              defaultSize: direction === 'horizontal' ? 220 : 80,
              minSize: 60,
              maxSize: 360,
              first,
              second
            })
            onCodeUpdate({
              native: `mount(Splitter, { direction: '${direction}', height: 240, defaultSize: 220, first, second })`,
              vue: `<RdtSplitter direction="${direction}" :height="240" :default-size="220" />`,
              react: `<RdtSplitter direction="${direction}" height={240} defaultSize={220} first={list} second={detail} />`
            })
          }
          addChoiceControl(inspector, 'direction', ['horizontal', 'vertical'], direction, (v) => {
            direction = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '上下分栏模式 (vertical)',
            desc: '适用于底部停靠面板或请求/响应体上下对照。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;border:1px solid var(--rdt-border);border-radius:8px;overflow:hidden;' })
              stage.appendChild(wrap)
              trackHandle(
                mount(Splitter, { direction: 'vertical', height: 140, defaultSize: 68, minSize: 40, first: h('div', { style: 'padding:8px;font-size:12px;', text: '上栏' }), second: h('div', { style: 'padding:8px;font-size:12px;', text: '下栏' }) }, wrap),
                disposers
              )
            }
          }
        ]
      }

    case 'grid':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          let columns = 2
          const wrap = el('div', { style: 'width:100%;' })
          stage.appendChild(wrap)
          const card = (txt: string) =>
            h('div', { style: 'padding:10px;border-radius:6px;background:var(--rdt-surface);border:1px solid var(--rdt-border);font-size:12px;', text: txt })
          const c1 = trackHandle(mount(GridItem, { content: card(isEn ? 'Action A · Refresh List' : '动作 A · 刷新列表') }), disposers)
          const c2 = trackHandle(mount(GridItem, { content: card(isEn ? 'Action B · Clear Cache' : '动作 B · 清空缓存') }), disposers)
          const c3 = trackHandle(mount(GridItem, { colSpan: 'full', content: card(isEn ? 'GridItem (colSpan: "full") · Full-Width Action' : 'GridItem (colSpan: "full") · 跨满整行动作') }), disposers)
          const gr = trackHandle(mount(Grid, { columns, gap: 'sm', content: [c1.el, c2.el, c3.el] }, wrap), disposers)
          const sync = () => {
            gr.patchProps({ columns, gap: 'sm', content: [c1.el, c2.el, c3.el] })
            onCodeUpdate({
              native: `mount(Grid, { columns: ${columns}, gap: 'sm', content: [item1.el, item2.el, fullItem.el] })`,
              vue: `<RdtGrid :columns="${columns}" gap="sm">\n  <RdtGridItem col-span="full">...</RdtGridItem>\n</RdtGrid>`,
              react: `<RdtGrid columns={${columns}} gap="sm">\n  <RdtGridItem colSpan="full">...</RdtGridItem>\n</RdtGrid>`
            })
          }
          addChoiceControl(inspector, 'columns', ['1', '2', '3'], String(columns), (v) => {
            columns = Number(v)
            sync()
          }, (v) => (isEn ? `${v} col${v === '1' ? '' : 's'}` : `${v}列`))
          sync()
        },
        scenarios: [
          {
            title: 'minColumnWidth 自动响应式列数',
            desc: '随面板或容器宽度变化自动增减列数，无需手写媒体查询。',
            render(stage, disposers) {
              const wrap = el('div', { style: 'width:100%;' })
              stage.appendChild(wrap)
              const boxes = ['卡片 1', '卡片 2', '卡片 3'].map((t) =>
                h('div', { style: 'padding:10px;border-radius:6px;background:var(--rdt-surface);border:1px solid var(--rdt-border);font-size:12px;', text: t })
              )
              trackHandle(mount(Grid, { minColumnWidth: 120, gap: 'sm', content: boxes }, wrap), disposers)
            }
          }
        ]
      }

    // ---------- 浮层 (4) ----------
    case 'tooltip':
      return {
        mountLive({ stage, inspector, isEn, onCodeUpdate, disposers }) {
          let placement: 'top' | 'bottom' | 'left' | 'right' = 'top'
          const triggerLbl = isEn ? 'Hover or Focus for Tooltip' : '悬停或聚焦查看 Tooltip'
          const tipText = isEn ? 'Open Command Palette · Shortcut ⌘K' : '打开命令面板 · 快捷键 ⌘K'
          const shortTip = isEn ? 'Shortcut ⌘K' : '快捷键 ⌘K'
          const shortBtn = isEn ? 'Hover me' : '悬停触发'
          const trigger = trackHandle(mount(Button, { label: triggerLbl, tone: 'default' }), disposers).el
          const tip = trackHandle(
            mount(Tooltip, { text: tipText, placement, trigger }, stage),
            disposers
          )
          const sync = () => {
            tip.patchProps({ text: tipText, placement, trigger })
            onCodeUpdate({
              native: `mount(Tooltip, { text: '${shortTip}', placement: '${placement}', trigger })`,
              vue: `<RdtTooltip text="${shortTip}" placement="${placement}">\n  <RdtButton label="${shortBtn}" />\n</RdtTooltip>`,
              react: `<RdtTooltip text="${shortTip}" placement="${placement}">\n  <RdtButton label="${shortBtn}" />\n</RdtTooltip>`
            })
          }
          addChoiceControl(inspector, 'placement', ['top', 'bottom', 'left', 'right'], placement, (v) => {
            placement = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '四向定位与焦点触发',
            desc: '鼠标悬停与键盘 Tab 聚焦均可唤出提示，Esc 立即收起。',
            render(stage, disposers) {
              for (const p of ['top', 'bottom'] as const) {
                const btn = trackHandle(mount(Button, { label: `方向 ${p}`, size: 'sm' }), disposers).el
                trackHandle(mount(Tooltip, { text: `弹出方向：${p}`, placement: p, trigger: btn }, stage), disposers)
              }
            }
          }
        ]
      }

    case 'popover':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let placement: 'bottom' | 'top' | 'right' = 'bottom'
          const popTitle = isEn ? 'Quick Env Switcher' : '快捷环境切换'
          const btnExpand = isEn ? 'Open Popover' : '点击展开 Popover'
          const shortOpen = isEn ? 'Open' : '展开'
          const shortBody = isEn ? 'Popover content' : '气泡内容'
          const trigger = trackHandle(mount(Button, { label: btnExpand, tone: 'primary' }), disposers).el
          const body = h('div', {
            style: 'font-size:12px;color:var(--rdt-text-secondary);line-height:1.5;',
            text: isEn
              ? 'Supports embedded forms, filters, or actions; press Esc to close and restore focus.'
              : '支持内嵌表单、筛选条件或确认按钮，按 Esc 自动关闭并归还焦点。'
          })
          const pop = trackHandle(
            mount(
              Popover,
              {
                title: popTitle,
                placement,
                trigger,
                content: body,
                onOpen: () => { eventBadge.textContent = isEn ? 'Popover opened' : 'Popover 已打开' },
                onClose: (r) => { eventBadge.textContent = isEn ? `Popover closed (${r})` : `Popover 已关闭 (${r})` }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            pop.patchProps({ title: popTitle, placement, trigger, content: body })
            onCodeUpdate({
              native: `mount(Popover, { title: '${popTitle}', placement: '${placement}', trigger, content })`,
              vue: `<RdtPopover title="${popTitle}" placement="${placement}">\n  <template #trigger><RdtButton label="${shortOpen}" /></template>\n  <div>${shortBody}</div>\n</RdtPopover>`,
              react: `<RdtPopover title="${popTitle}" placement="${placement}" trigger={<RdtButton label="${shortOpen}" />} content={<div>${shortBody}</div>} />`
            })
          }
          addChoiceControl(inspector, 'placement', ['bottom', 'top', 'right'], placement, (v) => {
            placement = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '1px 顶部微高光与边界自动翻转',
            desc: '靠近视口边缘时自动翻转方向，避免浮层被裁切。',
            render(stage, disposers) {
              const btn = trackHandle(mount(Button, { label: '查看说明气泡', size: 'sm' }), disposers).el
              trackHandle(mount(Popover, { trigger: btn, content: h('div', { style: 'padding:10px;font-size:12px;', text: '点击外部或按 Esc 即可关闭' }) }, stage), disposers)
            }
          }
        ]
      }

    case 'context-menu':
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          const area = h(
            'div',
            {
              tabIndex: 0,
              style: 'padding:18px 24px;border-radius:8px;border:1px dashed var(--rdt-border-strong);background:var(--rdt-surface);font-size:12.5px;cursor:context-menu;'
            },
            isEn
              ? 'Right-click here (or focus and press Shift+F10) to open menu'
              : '在此区域点击鼠标右键（或聚焦后按 Shift+F10）唤起菜单'
          )
          const items = isEn
            ? [
                { value: 'replay', label: 'Replay Request', icon: 'refresh-cw' as const },
                { value: 'copy-curl', label: 'Copy as cURL', icon: 'copy' as const },
                { divider: true as const },
                { value: 'delete', label: 'Delete Entry', icon: 'trash' as const, danger: true }
              ]
            : [
                { value: 'replay', label: '重放请求', icon: 'refresh-cw' as const },
                { value: 'copy-curl', label: '复制为 cURL', icon: 'copy' as const },
                { divider: true as const },
                { value: 'delete', label: '删除此记录', icon: 'trash' as const, danger: true }
              ]
          const triggerZoneText = isEn ? 'Right-click target' : '右键触发区'
          trackHandle(
            mount(
              ContextMenu,
              {
                items,
                trigger: area,
                onSelect: (val) => {
                  eventBadge.textContent = isEn ? `Selected: ${val}` : `选中菜单项：${val}`
                }
              },
              stage
            ),
            disposers
          )
          addHintControl(
            inspector,
            isEn ? 'Supports mouse right-click and Shift+F10 keyboard trigger' : '支持鼠标右键与键盘 Shift+F10 双入口'
          )
          onCodeUpdate({
            native: `mount(ContextMenu, { items, trigger, onSelect: (v) => console.log(v) })`,
            vue: `<RdtContextMenu :items="items" @select="onSelect">\n  <div>${triggerZoneText}</div>\n</RdtContextMenu>`,
            react: `<RdtContextMenu items={items} onSelect={onSelect} trigger={<div>${triggerZoneText}</div>} />`
          })
        },
        scenarios: [
          {
            title: '图标 + 分割线 + 危险操作项',
            desc: '支持 ↑/↓ 方向键移动焦点与 Esc 关闭，自动跳过 divider 与禁用项。',
            render(stage, disposers) {
              const btn = trackHandle(mount(Button, { label: '聚焦按 Shift+F10 或右键', size: 'sm' }), disposers).el
              trackHandle(
                mount(ContextMenu, {
                  trigger: btn,
                  items: [
                    { value: 'copy', label: '复制键名', icon: 'copy' },
                    { divider: true },
                    { value: 'remove', label: '清除', icon: 'trash', danger: true }
                  ]
                }, stage),
                disposers
              )
            }
          }
        ]
      }

    case 'dialog':
    default:
      return {
        mountLive({ stage, inspector, eventBadge, isEn, onCodeUpdate, disposers }) {
          let confirmTone: 'primary' | 'danger' = 'primary'
          let modal: 'page' | 'panel' = 'page'
          const trigger = trackHandle(mount(Button, { label: isEn ? 'Open Modal Dialog' : '打开模态对话框', tone: 'primary' }), disposers).el
          const dlg = trackHandle(
            mount(
              Dialog,
              {
                title: isEn ? 'Export Environment Preset?' : '确认导出环境配置预设',
                content: h('div', {
                  style: 'font-size:13px;color:var(--rdt-text-secondary);',
                  text: isEn
                    ? 'Exported JSON automatically omits non-persistent secrets (e.g. debugToken).'
                    : '导出的 JSON 将自动剔除 persist: false 的敏感字段（如 debugToken）。'
                }),
                confirmLabel: isEn ? 'Export' : '确认导出',
                cancelLabel: isEn ? 'Cancel' : '取消',
                confirmTone,
                modal,
                trigger,
                onClose: (res) => {
                  eventBadge.textContent = isEn ? `Dialog result: ${JSON.stringify(res)}` : `Dialog 关闭结果：${JSON.stringify(res)}`
                }
              },
              stage
            ),
            disposers
          )
          const sync = () => {
            const codeTitle = isEn ? 'Confirm Action' : '确认操作'
            dlg.patchProps({
              title:
                confirmTone === 'danger'
                  ? isEn
                    ? 'Clear all local debug data?'
                    : '确认清空全部本地调试数据？'
                  : isEn
                    ? 'Export Environment Preset?'
                    : '确认导出环境配置预设',
              content: h('div', {
                style: 'font-size:13px;color:var(--rdt-text-secondary);',
                text: isEn
                  ? 'Footer primary/cancel buttons match width and height; Esc closes and restores focus.'
                  : '页脚主次按钮等宽同高对齐，按 Esc 自动关闭并归还触发焦点。'
              }),
              confirmLabel:
                confirmTone === 'danger'
                  ? isEn
                    ? 'Clear All'
                    : '确认清空'
                  : isEn
                    ? 'Export'
                    : '确认导出',
              cancelLabel: isEn ? 'Cancel' : '取消',
              confirmTone,
              modal,
              trigger
            })
            onCodeUpdate({
              native: `mount(Dialog, { title: '${codeTitle}', confirmTone: '${confirmTone}', modal: '${modal}', trigger })`,
              vue: `<RdtDialog title="${codeTitle}" confirm-tone="${confirmTone}" modal="${modal}" v-model:open="open">...</RdtDialog>`,
              react: `<RdtDialog title="${codeTitle}" confirmTone="${confirmTone}" modal="${modal}" open={open} onOpenChange={setOpen}>...</RdtDialog>`
            })
          }
          addChoiceControl(inspector, 'confirmTone', ['primary', 'danger'], confirmTone, (v) => {
            confirmTone = v
            sync()
          })
          addChoiceControl(inspector, 'modal', ['page', 'panel'], modal, (v) => {
            modal = v
            sync()
          })
          sync()
        },
        scenarios: [
          {
            title: '异步确认（自动 Loading 防重复提交）',
            desc: 'onConfirm 返回 Promise 时，确认按钮自动进入加载状态，完成后关闭弹窗。',
            render(stage, disposers) {
              const btn = trackHandle(mount(Button, { label: '打开异步确认弹窗', size: 'sm' }), disposers).el
              trackHandle(
                mount(Dialog, {
                  title: '异步提交示例',
                  content: '点击确定后模拟 800ms 异步等待。',
                  trigger: btn,
                  onConfirm: () => new Promise<void>((r) => setTimeout(r, 800))
                }, stage),
                disposers
              )
            }
          }
        ]
      }
  }
}
