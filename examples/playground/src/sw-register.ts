/**
 * 静态托管下注册 mock API 的 Service Worker。
 * dev 环境不注册：`vite.config.ts` 的 mockApi 中间件已经在服务端响应。
 */
export async function registerMockServiceWorker(): Promise<void> {
  if (import.meta.env.DEV) return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  if (!location.protocol.startsWith('http')) return
  // e2e 与调试场景显式关闭：mock 由测试自带的服务端提供，不能再被 SW 覆盖
  if (new URLSearchParams(location.search).has('rdt-nosw')) return

  const scope = import.meta.env.BASE_URL
  try {
    await navigator.serviceWorker.register(`${scope}sw.js`, { scope })
    await navigator.serviceWorker.ready
    if (navigator.serviceWorker.controller) return

    // 首次安装：等 clients.claim() 接管当前页面，最多 1.5s，避免首个 /api 请求落到静态托管的 404
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 1500)
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          clearTimeout(timer)
          done()
        },
        { once: true }
      )
    })
  } catch {
    // 注册失败时页面照常可用，仅 /api 演示降级为 404
  }
}
