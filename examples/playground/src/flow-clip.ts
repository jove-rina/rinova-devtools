import { KeyValue, JsonView, button, createDevtools, definePlugin, mount } from '@rinova/devtools'

const error = new Error('network')
error.stack = Array.from({ length: 48 }, (_, index) => `    at frame${index} (module.ts:${index + 1}:1)`).join('\n')

const value: Record<string, unknown> = {
  user: { name: '李婷', ok: true, count: 3, empty: null },
  error,
  map: new Map([['env', 'dev']])
}

const devtools = createDevtools({
  appName: 'U2 壳内裁切夹具',
  size: 'md',
  builtinPlugins: false,
  plugins: [
    definePlugin({
      id: 'flow',
      title: '文档流',
      icon: 'layers',
      render(container) {
        const title = document.createElement('h3')
        title.textContent = 'JsonView 补充'
        const view = mount(JsonView, { value, depth: 2 })
        const refresh = button('刷新并追加新节点', {
          onClick: () => {
            view.setProps({ value: { ...value, extra: { n: 1, note: 'appended' } }, depth: 2 })
          }
        })
        const rows = Array.from({ length: 16 }, (_, index) => ({
          key: `字段 ${index + 1}`,
          value: index === 0 ? '/api/users' : `value-${index}`,
          copyable: index === 0
        }))
        const kv = mount(KeyValue, { compact: true, items: rows })
        container.append(title, view.el, refresh, kv.el)
      }
    })
  ]
})

devtools.mount()
devtools.open('flow')
