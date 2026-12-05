import { createHash } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const CRLF = String.fromCharCode(13, 10)

/** 超大响应（约 5 MB JSON）：首次请求时生成并缓存序列化结果，避免每次点击重复构造大对象 */
let largePayloadJson: string | undefined
function buildLargePayloadJson(): string {
  if (largePayloadJson) return largePayloadJson
  const records = Array.from({ length: 3580 }, (_, index) => ({
    id: 3580 - index,
    code: `PR26120601${String(index).padStart(5, '0')}`,
    custCode: 'CN26090100397',
    item: `F2026120${index % 10}`,
    status: index % 3 ? 3 : 0,
    extValues: {
      'creator.name': '超级管理员',
      'custCode.name': 'APG-SC',
      'prdTypeCode.name': '背带裤',
      'verifystate.name': '审批中'
    },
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
      createTime: '2026-12-06T17:59:53.000+08:00'
    })),
    qtyColList: Array.from({ length: 3 }, (_, j) => ({
      id: j,
      gcChina: '奶白',
      gcEng: 'white',
      prdQty: 20000,
      qtyMdls: [{ mdl: '40', prdQty: 10000 }, { mdl: '42', prdQty: 10000 }]
    }))
  }))
  largePayloadJson = JSON.stringify({ code: '200', msg: 'success', approxSize: '5MB', count: records.length, data: { records } })
  return largePayloadJson
}

/** 演示用 API：真实 fetch 请求，便于 DevTools 网络面板采集 */
function parseMultipartSummary(payload: Buffer, contentType: string) {
  const fields: Record<string, string> = {}
  const files: Array<{ field: string; filename: string; contentType: string; size: number }> = []
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^\s;]+))/i)
  const boundary = match?.[1] ?? match?.[2]
  if (!boundary) return { fields, files }

  const delim = Buffer.from(`--${boundary}`)
  const sep = Buffer.from('\r\n\r\n')
  let pos = payload.indexOf(delim)
  while (pos !== -1) {
    const start = pos + delim.length
    if (payload[start] === 0x2d && payload[start + 1] === 0x2d) break
    const next = payload.indexOf(delim, start)
    if (next === -1) break

    let partStart = start
    if (payload[partStart] === 0x0d && payload[partStart + 1] === 0x0a) partStart += 2
    let partEnd = next
    if (partEnd >= 2 && payload[partEnd - 2] === 0x0d && payload[partEnd - 1] === 0x0a) partEnd -= 2

    const part = payload.subarray(partStart, partEnd)
    const headerEnd = part.indexOf(sep)
    if (headerEnd !== -1) {
      const headersText = part.subarray(0, headerEnd).toString('utf8')
      const bodySlice = part.subarray(headerEnd + sep.length)
      const disp = headersText.match(/content-disposition:\s*([^\r\n]+)/i)?.[1] ?? ''
      const name = disp.match(/\bname="([^"]+)"/i)?.[1] ?? ''
      const filename = disp.match(/\bfilename="([^"]*)"/i)?.[1]
      const partType = headersText.match(/content-type:\s*([^\r\n;]+)/i)?.[1]?.trim() ?? ''
      if (filename !== undefined) {
        files.push({
          field: name || 'file',
          filename,
          contentType: partType || 'application/octet-stream',
          size: bodySlice.byteLength
        })
      } else if (name) {
        fields[name] = bodySlice.toString('utf8')
      }
    }
    pos = next
  }
  return { fields, files }
}

function mockApi(): Plugin {
  const routes: Record<string, (body: string) => { status?: number; json: unknown; delay?: number }> = {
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
    }),
    '/api/orders': () => ({
      json: {
        page: 1,
        total: 3,
        items: [
          { id: 'ORD-20261205-01', customer: '远洋建设', amount: 38600, status: 'paid' },
          { id: 'ORD-20261205-02', customer: '恒基物流', amount: 12840, status: 'pending' },
          { id: 'ORD-20261205-03', customer: '南岸置地', amount: 64200, status: 'shipped' }
        ]
      }
    }),
    '/api/orders/checkout': () => ({
      status: 500,
      delay: 180,
      json: {
        code: 'CHECKOUT_CONFLICT',
        message: '库存扣减超时，请重试',
        traceId: 'tr-20261205-882a'
      }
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
        if (url.pathname === '/api/large') {
          const text = buildLargePayloadJson()
          setTimeout(() => {
            res.statusCode = 200
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.setHeader('content-length', String(Buffer.byteLength(text)))
            res.end(text)
          }, 260)
          return
        }
        if (url.pathname === '/api/search') {
          const query = Object.fromEntries(url.searchParams)
          const text = JSON.stringify({ query, total: 3, items: [{ id: 'PM-2411-042', status: query.status }, { id: 'PM-2411-041', status: query.status }, { id: 'PM-2411-038', status: query.status }] })
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.setHeader('content-length', String(Buffer.byteLength(text)))
          res.end(text)
          return
        }
        if (url.pathname === '/api/image' || url.pathname === '/api/image-missing') {
          const missing = url.pathname === '/api/image-missing'
          const body = missing
            ? 'Not Found'
            : '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#3b82f6"/><circle cx="32" cy="32" r="14" fill="#fff"/></svg>'
          res.statusCode = missing ? 404 : 200
          res.setHeader('content-type', missing ? 'text/plain' : 'image/svg+xml')
          res.setHeader('content-length', String(Buffer.byteLength(body)))
          res.end(body)
          return
        }
        if (url.pathname === '/api/upload') {
          const chunks: Buffer[] = []
          req.on('data', (chunk: Buffer | Uint8Array | string) => {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk))
          })
          req.on('end', () => {
            const payload = Buffer.concat(chunks)
            const contentType = req.headers['content-type'] ?? ''
            const { fields, files } = parseMultipartSummary(payload, contentType)
            const text = JSON.stringify({
              ok: true,
              bytesReceived: payload.byteLength,
              contentType,
              fields,
              files
            })
            res.statusCode = 200
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.setHeader('content-length', String(Buffer.byteLength(text)))
            res.end(text)
          })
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
          const text = JSON.stringify(result.json)
          setTimeout(() => {
            res.statusCode = result.status ?? 200
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.setHeader('content-length', String(Buffer.byteLength(text)))
            res.end(text)
          }, result.delay ?? 120)
        })
      })
    }
  }
}

export default defineConfig({
  plugins: [mockApi()],
  server: {
    port: 5178,
    strictPort: true
  },
  resolve: {
    alias: {
      '@rinova/devtools': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
      '@rinova/devtools-styles': fileURLToPath(new URL('../../packages/core/src/styles/index.less', import.meta.url))
    }
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url))
      }
    }
  }
})
