/**
 * 严格 CSP 冒烟：真实 Chrome 加载带 `style-src 'nonce-...'` 的页面，
 * 验证面板样式能生效且没有 CSP 违规；再用不带 nonce 的页面证明 CSP 确实在拦截。
 *
 * 运行：pnpm test:csp（需要本机安装 Chrome / Edge / Chromium）
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const workDir = path.join(repoRoot, 'node_modules', '.cache', 'rdt-csp')
const coreDist = path.join(repoRoot, 'packages', 'core', 'dist', 'index.js')
const nonce = `rdt-${Math.random().toString(36).slice(2, 12)}`
const serverPort = 4179

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean)

const chromePath = (
  await Promise.all(
    chromeCandidates.map(async (candidate) => {
      try {
        await fs.access(candidate)
        return path.normalize(candidate)
      } catch {
        return null
      }
    })
  )
).find(Boolean)

assert.ok(chromePath, '未找到 Chrome / Edge / Chromium，可用 CHROME_PATH 指定')

await fs.rm(workDir, { recursive: true, force: true })
await fs.mkdir(workDir, { recursive: true })
await fs.copyFile(coreDist, path.join(workDir, 'core.js'))

const page = (script) => `<!doctype html>
<html lang="zh-CN">
  <head><meta charset="utf-8" /><title>CSP check</title></head>
  <body>
    <p>csp fixture</p>
    <script type="module" src="${script}"></script>
  </body>
</html>`

const appSource = (withNonce) => `
const violations = []
document.addEventListener('securitypolicyviolation', (event) => {
  violations.push(event.violatedDirective + ' ' + (event.blockedURI || 'inline'))
})
window.__CSP_VIOLATIONS__ = violations
import('./core.js').then(({ createDevtools }) => {
  createDevtools({
    appName: 'CSP',
    version: '0.2.0-check',
    enabled: true,
    storagePrefix: 'csp-check',
    themes: [
      {
        id: 'csp-emerald',
        label: 'CSP Emerald',
        base: 'dark',
        tokens: { '--rdt-accent': '#10b981' }
      }
    ],
    theme: 'csp-emerald',
    styleNonce: ${withNonce ? JSON.stringify(nonce) : 'undefined'},
    size: 'md'
  }).open()
  requestAnimationFrame(() => {
    const host = document.querySelector('rinova-devtools')
    const shadow = host && host.shadowRoot
    const style = shadow && shadow.querySelector('style')
    const panel = shadow && shadow.querySelector('.rdt-panel')
    const launcher = shadow && shadow.querySelector('.rdt-launcher')
    window.__RD_CHECK__ = {
      nonce: style ? style.nonce || style.getAttribute('nonce') : null,
      panelRadius: panel ? getComputedStyle(panel).borderRadius : null,
      panelWidth: panel ? getComputedStyle(panel).width : null,
      launcherRadius: launcher ? getComputedStyle(launcher).borderRadius : null,
      launcherPositioned: Boolean(launcher && launcher.style.left),
      violations: violations.slice()
    }
  })
}).catch((error) => {
  window.__RD_CHECK__ = { error: String(error), violations: violations.slice() }
})
`

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${serverPort}`)
  const csp = [
    "default-src 'none'",
    "script-src 'self'",
    `style-src 'nonce-${nonce}'`,
    "img-src 'self' data:",
    "connect-src 'self'"
  ].join('; ')

  if (url.pathname === '/nonce.html' || url.pathname === '/plain.html') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp })
    response.end(page(url.pathname === '/nonce.html' ? '/app-nonce.js' : '/app-plain.js'))
    return
  }
  if (url.pathname === '/app-nonce.js' || url.pathname === '/app-plain.js') {
    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' })
    response.end(appSource(url.pathname === '/app-nonce.js'))
    return
  }
  if (url.pathname === '/core.js') {
    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' })
    response.end(await fs.readFile(path.join(workDir, 'core.js')))
    return
  }
  response.writeHead(404).end('not found')
})

await new Promise((resolve) => server.listen(serverPort, '127.0.0.1', resolve))

const profileDir = path.join(workDir, 'profile')
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    // 必须用 --flag=value 形式：分离写法会被 headless 当成额外的 target 拒绝启动
    `--user-data-dir=${profileDir}`,
    '--remote-debugging-port=0',
    'about:blank'
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] }
)

const debugPort = await new Promise((resolve, reject) => {
  let buffer = ''
  const timer = setTimeout(() => reject(new Error('Chrome 启动超时（未拿到 DevTools 端口）')), 15000)
  chrome.stderr.on('data', (chunk) => {
    buffer += String(chunk)
    const match = buffer.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//)
    if (match) {
      clearTimeout(timer)
      resolve(Number(match[1]))
    }
  })
  chrome.on('exit', (code) => {
    clearTimeout(timer)
    reject(new Error(`Chrome 提前退出：${code}\n${buffer.slice(-2000)}`))
  })
})

async function waitForTarget(urlPart, timeout = 15000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
      const target = targets.find((item) => item.type === 'page' && item.url.includes(urlPart))
      if (target) return target
    } catch {
      // 端口还没就绪
    }
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  throw new Error(`没有找到页面目标：${urlPart}`)
}

async function openPage(url) {
  const response = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`, {
    method: 'PUT'
  })
  assert.ok(response.ok, `创建标签页失败：${response.status}`)
  return waitForTarget(url)
}

function connect(wsUrl) {
  const socket = new WebSocket(wsUrl)
  const pending = new Map()
  let nextId = 1
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')), { once: true })
  })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(message.error.message))
      else resolve(message.result)
    }
  })
  return {
    ready,
    send(method, params = {}) {
      const id = nextId++
      socket.send(JSON.stringify({ id, method, params }))
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
    },
    close() {
      socket.close()
    }
  }
}

async function readCheck(url) {
  const target = await openPage(url)
  const cdp = connect(target.webSocketDebuggerUrl)
  await cdp.ready
  await cdp.send('Runtime.enable')
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    const result = await cdp.send('Runtime.evaluate', {
      expression: 'window.__RD_CHECK__ || null',
      returnByValue: true,
      awaitPromise: false
    })
    const value = result.result?.value
    if (value) {
      cdp.close()
      return value
    }
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  cdp.close()
  throw new Error(`${url} 没有在 15s 内完成自检`)
}

let failed = false
try {
  const good = await readCheck(`http://127.0.0.1:${serverPort}/nonce.html`)
  assert.equal(good.error, undefined, `nonce 页面初始化失败：${good.error}`)
  assert.equal(good.nonce, nonce, 'style 标签没有带 nonce')
  assert.equal(good.panelRadius, '12px', `面板样式未生效（border-radius=${good.panelRadius}）`)
  assert.equal(good.launcherRadius, '12px', `悬浮球样式未生效（border-radius=${good.launcherRadius}）`)
  assert.equal(good.launcherPositioned, true, '悬浮球定位失效')
  assert.equal(good.violations.length, 0, `出现 CSP 违规：${good.violations.join('; ')}`)

  const brokenTarget = await openPage(`http://127.0.0.1:${serverPort}/plain.html`)
  const brokenCdp = connect(brokenTarget.webSocketDebuggerUrl)
  await brokenCdp.ready
  await brokenCdp.send('Runtime.enable')
  const broken = await (async () => {
    const deadline = Date.now() + 8000
    while (Date.now() < deadline) {
      const result = await brokenCdp.send('Runtime.evaluate', {
        expression: 'window.__CSP_VIOLATIONS__ || null',
        returnByValue: true
      })
      const value = result.result?.value
      if (value && value.length) return value
      await new Promise((resolve) => setTimeout(resolve, 120))
    }
    return []
  })()
  brokenCdp.close()
  assert.ok(broken.length > 0, '不带 nonce 的页面没有触发 style-src 违规，CSP 可能未生效')

  console.log('PASS 严格 CSP 页面：style nonce + 自定义主题生效，面板/悬浮球 12px 圆角，0 条违规')
  console.log(`PASS 对照组（无 nonce）：触发 ${broken.length} 条 style-src 违规，CSP 确实在拦截`)
} catch (error) {
  failed = true
  console.error('FAIL', error)
} finally {
  chrome.kill('SIGTERM')
  server.close()
  await new Promise((resolve) => setTimeout(resolve, 200))
  process.exit(failed ? 1 : 0)
}
