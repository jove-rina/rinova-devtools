import {
  ContextMenu, createDevtools, definePlugin, h, JsonView, KeyValue, mount, Popover, Select, Table, Tabs, Tooltip,
  CodeEditor, DatePicker, Dialog, empty, field, input, scrollArea, section, statusBar, toolbar, Splitter
} from '@rinova/devtools'

let count = 0
const counter = document.getElementById('count')!
const renderCount = () => {
  counter.textContent = String(count)
}

const devtools = createDevtools({
  appName: 'Vanilla 页面',
  version: '0.12.0-demo',
  theme: 'auto',
  size: 'sm',
  storagePrefix: 'vanilla-demo',
  exposeGlobal: true,
  config: [
    {
      key: 'apiBase',
      type: 'select',
      label: '接口地址',
      allowCustom: true,
      options: [
        { label: '当前域', value: '' },
        { label: 'MockServer', value: 'http://127.0.0.1:8100' }
      ],
      defaultValue: ''
    },
    {
      key: 'verbose',
      type: 'switch',
      label: '详细日志',
      defaultValue: true,
      description: '开关值会持久化到 localStorage'
    }
  ],
  actions: [
    {
      id: 'reset-count',
      label: '把计数器归零',
      icon: 'rotate-ccw',
      run: () => {
        count = 0
        renderCount()
      }
    }
  ],
  plugins: [
    definePlugin({
      id: 'vanilla-note',
      title: '接入说明',
      icon: 'sparkles',
      order: 5,
      subtitle: '第三方插件同样只用原生 DOM',
      render(container, ctx) {
        const notes = h('div', { style: { padding: '14px', fontSize: '12px', lineHeight: '1.8', color: 'var(--rdt-dim)' } }, [
          h('p', { text: '当前页面没有使用任何框架。' }),
          h('p', {
            text: '核心包只依赖 DOM API，Vue / React / Svelte 适配器都只是薄封装。',
            style: { marginTop: '6px' }
          }),
          h('p', {
            text: `配置值 verbose = ${String(ctx.getValue('verbose', false))}`,
            style: { marginTop: '10px', color: 'var(--rdt-faint)' }
          })
        ])
        container.appendChild(notes)
        const select = mount(Select, {
          ariaLabel: '演示环境',
          defaultValue: 'local',
          options: [
            { value: 'local', label: '本地' },
            { value: 'preview', label: '预览' },
            { value: 'production', label: '生产', disabled: true }
          ]
        }, notes)
        ctx.onDispose(() => select.dispose())
        const overlays = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' } })
        notes.append(overlays)
        const tooltip = mount(Tooltip, {
          label: '提示',
          text: '悬停或聚焦按钮查看说明。'
        }, overlays)
        const popover = mount(Popover, {
          label: '详情',
          content: h('p', { text: '浮层不会离开 DevTools 的 Shadow DOM。' })
        }, overlays)
        const menu = mount(ContextMenu, {
          label: '操作菜单',
          items: [
            { value: 'inspect', label: '查看状态' },
            { divider: true },
            { value: 'clear', label: '清除（演示禁用）', disabled: true }
          ],
          onSelect: () => ctx.toast('已选择查看状态')
        }, overlays)
        ctx.onDispose(() => {
          tooltip.dispose()
          popover.dispose()
          menu.dispose()
        })

        const requests = [{ id: 'users', ms: 65 }, { id: 'status', ms: 12 }]
        const table = mount(Table, {
          ariaLabel: '示例请求',
          columns: [{ key: 'id', title: '请求' }, { key: 'ms', title: '耗时 (ms)', sortable: true }],
          rows: requests,
          selectable: true,
          dense: true,
          maxHeight: 140
        })
        const json = mount(JsonView, { value: { requests } })
        const metadata = mount(KeyValue, {
          items: [{ key: '环境', value: 'local', copyable: true }, { key: '请求数', value: requests.length }]
        })
        const data = h('div', { style: { marginTop: '10px' } })
        notes.append(data)
        const visual = h('div')
        const split = mount(Splitter, {
          first: field('筛选条件', input({ placeholder: '输入关键词' }), '仅演示布局'),
          second: empty('暂无匹配项', { icon: 'search' }),
          defaultSize: ctx.storage.get('layout-size', 50),
          minSize: 30,
          maxSize: 70,
          onResize: (size) => ctx.storage.set('layout-size', size)
        }, visual)
        visual.prepend(toolbar({ title: '列表与详情' }))
        visual.append(statusBar({ status: '可拖动分隔线', detail: '支持方向键' }))
        const layout = section({
          title: '布局示例',
          collapsible: true,
          content: scrollArea({ content: visual, maxHeight: 180 })
        })
        const advanced = h('div')
        const dialogSelect = mount(Select, {
          ariaLabel: '对话框内选择环境',
          searchable: true,
          options: [{ value: 'local', label: '本地' }, { value: 'preview', label: '预览' }]
        })
        const dialog = mount(Dialog, {
          label: '打开确认框',
          title: '确认操作',
          content: dialogSelect.el,
          onClose: (result) => ctx.toast(result === 'confirm' ? '已确认' : '已取消')
        }, advanced)
        const panelDialog = mount(Dialog, {
          label: '打开面板级对话框',
          title: '面板级确认',
          modal: 'panel',
          content: '缩小后面板应收起，对话框保持打开。',
          onClose: (result) => ctx.toast(result === 'confirm' ? '面板级已确认' : '面板级已取消')
        }, advanced)
        const date = mount(DatePicker, { ariaLabel: '选择日期' }, advanced)
        const dateRange = mount(DatePicker, { ariaLabel: '选择日期范围', range: true }, advanced)
        const code = mount(CodeEditor, { language: 'json', code: JSON.stringify(requests, null, 2) }, advanced)
        const tabs = mount(Tabs, {
          ariaLabel: '数据展示示例',
          items: [
            { key: 'table', label: '请求', content: table.el },
            { key: 'json', label: 'JSON', content: json.el },
            { key: 'meta', label: '属性', content: metadata.el },
            { key: 'layout', label: '布局', content: layout },
            { key: 'advanced', label: '复杂控件', content: advanced }
          ]
        }, data)
        ctx.onDispose(() => {
          table.dispose()
          json.dispose()
          metadata.dispose()
          split.dispose()
          dialog.dispose()
          panelDialog.dispose()
          dialogSelect.dispose()
          date.dispose()
          dateRange.dispose()
          code.dispose()
          tabs.dispose()
        })
      }
    })
  ]
})

devtools.mount()

document.getElementById('inc')!.addEventListener('click', () => {
  count += 1
  renderCount()
  console.info('[vanilla] count =', count)
})

document.getElementById('open')!.addEventListener('click', () => devtools.open())

document.getElementById('fetch')!.addEventListener('click', async () => {
  try {
    const response = await fetch('/api/users')
    const data = await response.json()
    console.log('[vanilla] users', data)
    devtools.toast(`加载了 ${data.length} 个用户`, 'success')
  } catch (error) {
    console.error('[vanilla] users failed', error)
  }
})

document.getElementById('log')!.addEventListener('click', () => {
  console.log('[vanilla] 这是一条普通日志', { at: Date.now() })
})

document.getElementById('store')!.addEventListener('click', () => {
  const value = `value-${Date.now()}`
  localStorage.setItem('vanilla-demo-value', value)
  console.log('[vanilla] localStorage 写入', value)
  devtools.toast('已写入 localStorage', 'success')
})

renderCount()
