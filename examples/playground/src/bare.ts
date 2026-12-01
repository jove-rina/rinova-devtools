import { createDevtools } from '@rinova/devtools'

const devtools = createDevtools({
  appName: '无插件内核',
  storagePrefix: 'bare-demo',
  theme: 'auto',
  builtinPlugins: false
})

devtools.mount()

const text = (id: string, value: string) => {
  document.getElementById(id)!.textContent = value
}

let lastEvent = '-'
for (const event of ['mount', 'plugins:change', 'network:change', 'log:change']) {
  devtools.on(event, () => {
    lastEvent = event
    render()
  })
}

function render() {
  text('s-host', String(document.querySelectorAll('rinova-devtools').length))
  text('s-plugins', String(devtools.listPlugins().length))
  text('s-net', String(devtools.network.entries().length))
  text('s-cap', String(devtools.network.capturing()))
  text('s-global', typeof (window as unknown as Record<string, unknown>).__RINOVA_DEVTOOLS__)
  text('s-event', lastEvent)
}

document.getElementById('open')!.addEventListener('click', () => devtools.open())

document.getElementById('fetch')!.addEventListener('click', async () => {
  await fetch('/api/users').then((r) => r.json())
  render()
})

document.getElementById('log')!.addEventListener('click', () => {
  console.log('[bare] 日志仍被采集，只是没有面板展示', { at: Date.now() })
  render()
})

document.getElementById('stop')!.addEventListener('click', () => {
  devtools.network.setCapturing(false)
  render()
})

render()
