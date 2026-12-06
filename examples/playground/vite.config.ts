import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { buildUploadPayload, resolveMock, type UploadPartSummary } from './mock/mock-api.ts'

const CRLF = String.fromCharCode(13, 10)

/** Bulk 解析 multipart/form-data，只统计字段与文件摘要，不落盘 */
function parseMultipartSummary(payload: Buffer, contentType: string) {
  const fields: Record<string, string> = {}
  const files: UploadPartSummary[] = []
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

/** 演示用 API：真实 fetch 请求，便于 DevTools 网络面板采集。线上由 Service Worker 等价实现（见 src/sw.ts） */
function mockApi(): Plugin {
  return {
    name: 'rinova-playground-mock-api',
    configureServer(server) {
      server.httpServer?.on('upgrade', (req, socket) => {
        const { pathname } = new URL(req.url ?? '/', 'http://localhost')
        if (pathname === '/api/ws-refused') {
          socket.end('HTTP/1.1 403 Forbidden' + CRLF + 'Connection: close' + CRLF + CRLF)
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
        if (!url.pathname.startsWith('/api/')) return next()

        if (url.pathname === '/api/upload') {
          const chunks: Buffer[] = []
          req.on('data', (chunk: Buffer | Uint8Array | string) => {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk))
          })
          req.on('end', () => {
            const payload = Buffer.concat(chunks)
            const contentType = req.headers['content-type'] ?? ''
            const { fields, files } = parseMultipartSummary(payload, contentType)
            const text = buildUploadPayload({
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

        const reply = resolveMock(url.pathname, url.searchParams)
        if (!reply) return next()
        setTimeout(() => {
          res.statusCode = reply.status
          res.setHeader('content-type', reply.contentType)
          res.setHeader('content-length', String(Buffer.byteLength(reply.body)))
          res.end(reply.body)
        }, reply.delay)
      })
    }
  }
}

/**
 * GitHub Pages 没有 SPA 回退：把 index.html 复制成 404.html。
 * 深链接（如 /rinova-devtools/components/toggle）刷新时由它接管，URL 不变。
 */
function spaFallback404(): Plugin {
  let root = ''
  let outDir = ''
  return {
    name: 'rinova-playground-spa-fallback',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = config.build.outDir
    },
    closeBundle() {
      const dir = resolve(root, outDir)
      const html = readFileSync(resolve(dir, 'index.html'), 'utf8')
      writeFileSync(resolve(dir, '404.html'), html)
    }
  }
}

export default defineConfig({
  // GitHub Pages 项目页需要子路径：CI 里传 PLAYGROUND_BASE=/rinova-devtools/
  base: process.env.PLAYGROUND_BASE ?? '/',
  plugins: [mockApi(), spaFallback404()],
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
