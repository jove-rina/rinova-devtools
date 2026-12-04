import { createHash } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const CRLF = String.fromCharCode(13, 10)

/** 大响应：形态接近真实审批 / 报价接口，格式化后约 1.2 MB、数万行，首次请求时生成并缓存 */
let largePayload: unknown
function buildLargePayload(): unknown {
  largePayload ??= {
    code: '200',
    msg: 'success',
    data: {
      records: Array.from({ length: 4000 }, (_, index) => ({
        id: 417 - index,
        code: `PR26120301${String(index).padStart(4, '0')}`,
        custCode: 'CN26090100397',
        item: `F2026120${index % 10}`,
        status: index % 3 ? 3 : 0,
        extValues: { 'creator.name': '超级管理员', 'custCode.name': 'APG-SC', 'prdTypeCode.name': '背带裤', 'verifystate.name': '审批中' },
        bomList: Array.from({ length: 4 }, (_, j) => ({
          id: index * 10 + j,
          mtrType: '面料',
          mtrCode: 'BF261132700002',
          part: `面料${j}`,
          col: ['咖啡色', '湖蓝'],
          nestingConsp: 0,
          purUnit: 'MI',
          commonLossRate: 3,
          isDeleted: 0,
          createTime: '2026-12-03T17:59:53.000+08:00'
        })),
        qtyColList: Array.from({ length: 3 }, (_, j) => ({
          id: j,
          gcChina: '奶白',
          gcEng: 'white',
          prdQty: 20000,
          qtyMdls: [{ mdl: '40', prdQty: 10000 }, { mdl: '42', prdQty: 10000 }]
        }))
      }))
    }
  }
  return largePayload
}

/** 演示用 API：真实 fetch 请求，便于 DevTools 网络面板采集 */
function mockApi(): Plugin {
  const routes: Record<string, (body: string) => { status?: number; json: unknown; delay?: number }> = {
    '/api/large': () => ({ delay: 300, json: buildLargePayload() }),
    '/api/summary': () => ({
      json: {
        quotes: 42,
        amount: 1286400,
        pending: 6,
        margin: 18.6
      }
    }),
    '/api/quotes': () => ({
      json: [
        { id: 'PM-2411-042', customer: '远洋建设', amount: 386000, status: 'draft', owner: '李婷' },
        { id: 'PM-2411-041', customer: '恒基物流', amount: 128400, status: 'quoted', owner: '王锐' },
        { id: 'PM-2411-038', customer: '南岸置地', amount: 642000, status: 'won', owner: '陈默' },
        { id: 'PM-2411-036', customer: '同益钢构', amount: 130000, status: 'lost', owner: '周敏' }
      ]
    }),
    '/api/slow': () => ({
      delay: 1200,
      json: { ok: true, message: '慢请求完成', cost: 1200 }
    }),
    '/api/error': () => ({
      status: 500,
      json: { code: 'QUOTE_LOCKED', message: '报价单已被其他用户锁定' }
    }),
    '/api/users': () => ({
      json: [
        { id: 'U-1001', name: '李婷', role: 'superadmin' },
        { id: 'U-1002', name: '王锐', role: 'admin' },
        { id: 'U-1003', name: '陈默', role: 'employee' }
      ]
    })
  }

  return {
    name: 'rinova-playground-mock-api',
    configureServer(server) {
      server.httpServer?.on('upgrade', (req, socket) => {
        const { pathname } = new URL(req.url ?? '/', 'http://localhost')
        if (pathname === '/api/ws-refused') {
          socket.end('HTTP/1.1 403 Forbidden'+CRLF+'Connection: close'+CRLF+CRLF)
          return
        }
        const key = req.headers['sec-websocket-key']
        if (pathname !== '/api/ws' || typeof key !== 'string') return
        const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
        socket.write(['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', `Sec-WebSocket-Accept: ${accept}`, '', ''].join(CRLF))
        const hello = Buffer.from('connected')
        socket.write(Buffer.concat([Buffer.from([0x81, hello.length]), hello]))
        socket.on('data', (frame: Buffer) => {
          if ((frame[0] & 0x0f) === 0x8) socket.end(Buffer.from([0x88, 0x00]))
        })
        socket.on('error', () => socket.destroy())
      })
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (url.pathname === '/api/search') {
          const query = Object.fromEntries(url.searchParams)
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ query, total: 3, items: [{ id: 'PM-2411-042', status: query.status }, { id: 'PM-2411-041', status: query.status }, { id: 'PM-2411-038', status: query.status }] }))
          return
        }
        if (url.pathname === '/api/image' || url.pathname === '/api/image-missing') {
          const missing = url.pathname === '/api/image-missing'
          res.statusCode = missing ? 404 : 200
          res.setHeader('content-type', missing ? 'text/plain' : 'image/svg+xml')
          res.end(missing ? 'Not Found' : '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#3b82f6"/><circle cx="32" cy="32" r="14" fill="#fff"/></svg>')
          return
        }
        const handler = routes[url.pathname]
        if (!handler) return next()
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
        })
        req.on('end', () => {
          const result = handler(body)
          setTimeout(() => {
            res.statusCode = result.status ?? 200
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify(result.json))
          }, result.delay ?? 120)
        })
      })
    }
  }
}

export default defineConfig({
  plugins: [vue(), mockApi()],
  server: {
    port: 5178,
    strictPort: true
  },
  resolve: {
    alias: {
      '@rinova/devtools': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
      '@rinova/devtools-vue': fileURLToPath(new URL('../../packages/vue/src/index.ts', import.meta.url)),
      '@rinova/devtools-react': fileURLToPath(new URL('../../packages/react/src/index.tsx', import.meta.url))
    }
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        vanilla: fileURLToPath(new URL('vanilla.html', import.meta.url)),
        react: fileURLToPath(new URL('react.html', import.meta.url)),
        components: fileURLToPath(new URL('components.html', import.meta.url)),
        componentsNative: fileURLToPath(new URL('components-native.html', import.meta.url)),
        componentsVue: fileURLToPath(new URL('components-vue.html', import.meta.url)),
        componentsReact: fileURLToPath(new URL('components-react.html', import.meta.url)),
        bare: fileURLToPath(new URL('bare.html', import.meta.url)),
        default: fileURLToPath(new URL('default.html', import.meta.url)),
        gallery: fileURLToPath(new URL('gallery.html', import.meta.url)),
        flowClip: fileURLToPath(new URL('flow-clip.html', import.meta.url)),
        largeCode: fileURLToPath(new URL('large-code.html', import.meta.url))
      }
    }
  }
})
