import { createApp } from 'vue'
import RequestDiagnostics from './RequestDiagnostics.vue'
import { startGallery } from './page'

startGallery('Vue', (category, container, ctx) => {
  const app = createApp(RequestDiagnostics, { category })
  app.mount(container)
  ctx.onDispose(() => app.unmount())
})
