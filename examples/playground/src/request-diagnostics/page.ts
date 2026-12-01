import { createDevtools, definePlugin, type DevtoolsPlugin } from '@rinova/devtools'

const categories = [
  { key: 'diagnostics', title: '数据与布局', icon: 'layers' },
  { key: 'form', title: '表单控件', icon: 'settings' },
  { key: 'overlays', title: '浮层与其他', icon: 'terminal' }
] as const satisfies ReadonlyArray<{ key: string; title: string; icon: DevtoolsPlugin['icon'] }>

export type GalleryCategory = typeof categories[number]['key']

export function startGallery(framework: string, render: (category: GalleryCategory, ...args: Parameters<DevtoolsPlugin['render']>) => void) {
  const devtools = createDevtools({
    appName: `${framework} · 内置组件示例`,
    size: 'lg',
    storagePrefix: `component-gallery-${framework.toLowerCase()}`,
    builtinPlugins: false,
    plugins: categories.map(({ key, title, icon }, order) => definePlugin({
      id: `components-${key}`,
      title,
      icon,
      order,
      render: (container, ctx) => render(key, container, ctx)
    }))
  })
  devtools.mount()
  devtools.open(`components-${categories[0].key}`)
  import.meta.hot?.dispose(() => devtools.destroy())
}
