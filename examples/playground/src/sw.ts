import { buildUploadPayload, resolveMock, type UploadPartSummary } from '../mock/mock-api'

/**
 * 线上 playground 的 mock API。
 *
 * `pnpm dev` 由 `vite.config.ts` 的 mockApi 插件响应 `/api/*`；构建成静态站后插件不存在，
 * 这里用 Service Worker 在浏览器侧复刻同一套响应（数据见 `mock/mock-api.ts`）。
 * 只拦截 `/api/*`，其余请求原样走网络，不缓存任何资源。
 */

/** playground 的 tsconfig 不含 WebWorker lib，这里只声明用到的成员 */
interface ServiceWorkerScope {
  location: { origin: string }
  registration: { scope: string }
  clients: { claim(): Promise<void> }
  skipWaiting(): Promise<void>
  addEventListener(type: 'install' | 'activate', listener: (event: { waitUntil(promise: Promise<unknown>): void }) => void): void
  addEventListener(type: 'fetch', listener: (event: { request: Request; respondWith(response: Response | Promise<Response>): void }) => void): void
}

const sw = globalThis as unknown as ServiceWorkerScope

/** 站点 base（项目页是 /rinova-devtools），去掉结尾斜杠 */
const BASE_PATH = new URL(sw.registration.scope).pathname.replace(/\/+$/, '')
const API_PREFIX = `${BASE_PATH}/api/`

sw.addEventListener('install', (event) => {
  event.waitUntil(sw.skipWaiting())
})

sw.addEventListener('activate', (event) => {
  event.waitUntil(sw.clients.claim())
})

sw.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== sw.location.origin) return
  if (!url.pathname.startsWith(API_PREFIX)) return

  const pathname = url.pathname.slice(BASE_PATH.length)
  if (pathname === '/api/upload') {
    event.respondWith(handleUpload(request))
    return
  }

  const reply = resolveMock(pathname, url.searchParams)
  if (!reply) return
  event.respondWith(
    (async () => {
      if (reply.delay > 0) await new Promise((done) => setTimeout(done, reply.delay))
      return new Response(reply.body, {
        status: reply.status,
        headers: {
          'content-type': reply.contentType,
          'cache-control': 'no-store'
        }
      })
    })()
  )
})

async function handleUpload(request: Request): Promise<Response> {
  const forForm = request.clone()
  const forBytes = request.clone()
  const bytesReceived = (await forBytes.arrayBuffer()).byteLength
  const contentType = request.headers.get('content-type') ?? ''
  const fields: Record<string, string> = {}
  const files: UploadPartSummary[] = []

  try {
    const form = await forForm.formData()
    form.forEach((value, key) => {
      if (typeof value === 'string') {
        fields[key] = value
        return
      }
      files.push({
        field: key,
        filename: value.name,
        contentType: value.type || 'application/octet-stream',
        size: value.size
      })
    })
  } catch {
    // 非 multipart 请求：仍回报字节数与 content-type
  }

  return new Response(buildUploadPayload({ bytesReceived, contentType, fields, files }), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  })
}
