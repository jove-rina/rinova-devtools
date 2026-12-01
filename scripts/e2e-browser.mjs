/**
 * 浏览器端到端回归：真实 Chrome 打开构建后的三个示例，逐项断言 UI 行为。
 * 运行：pnpm test:e2e（会先构建 playground）
 */
import { execFileSync, spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const distDir = path.join(repoRoot, 'examples/playground/dist')
const profileRoot = path.join(repoRoot, 'node_modules/.cache/rdt-e2e')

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

console.log('→ 构建 playground')
execFileSync('pnpm', ['--filter', '@rinova/devtools-playground', 'build'], {
  cwd: repoRoot,
  shell: process.platform === 'win32',
  stdio: 'inherit'
})

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
}

const mockRoutes = {
  '/api/summary': () => ({ quotes: 42, amount: 1286400, pending: 6, margin: 18.6 }),
  '/api/quotes': () => [
    { id: 'PM-2411-042', customer: '远洋建设', amount: 386000, status: 'draft', owner: '李婷' },
    { id: 'PM-2411-041', customer: '恒基物流', amount: 128400, status: 'quoted', owner: '王锐' },
    { id: 'PM-2411-038', customer: '南岸置地', amount: 642000, status: 'won', owner: '陈默' }
  ],
  '/api/users': () => [
    { id: 'U-1001', name: '李婷', role: 'superadmin' },
    { id: 'U-1002', name: '王锐', role: 'admin' }
  ],
  '/api/slow': () => ({ ok: true, message: '慢请求完成' })
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  const mock = mockRoutes[url.pathname]
  if (mock) {
    await new Promise((resolve) => setTimeout(resolve, 60))
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify(mock()))
    return
  }
  if (url.pathname === '/api/error') {
    response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify({ code: 'QUOTE_LOCKED', message: '报价单已被其他用户锁定' }))
    return
  }
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.endsWith('/')) pathname += 'index.html'
  const file = path.join(distDir, pathname)
  if (!file.startsWith(distDir)) {
    response.writeHead(403).end('forbidden')
    return
  }
  try {
    const content = await fs.readFile(file)
    response.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' })
    response.end(content)
  } catch {
    response.writeHead(404).end('not found')
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

await fs.rm(profileRoot, { recursive: true, force: true })
await fs.mkdir(profileRoot, { recursive: true })

const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    `--user-data-dir=${path.join(profileRoot, 'profile')}`,
    '--remote-debugging-port=0',
    'about:blank'
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] }
)

const debugPort = await new Promise((resolve, reject) => {
  let buffer = ''
  const timer = setTimeout(() => reject(new Error('Chrome 启动超时')), 15000)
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
    reject(new Error(`Chrome 提前退出：${code}\n${buffer.slice(-1000)}`))
  })
})

function connect(wsUrl) {
  const socket = new WebSocket(wsUrl)
  const pending = new Map()
  let nextId = 1
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', () => reject(new Error('CDP 连接失败')), { once: true })
  })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    if (!message.id || !pending.has(message.id)) return
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolve(message.result)
  })
  return {
    ready,
    send(method, params = {}) {
      const id = nextId++
      socket.send(JSON.stringify({ id, method, params }))
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
    },
    close: () => socket.close()
  }
}

async function openPage(url) {
  const response = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`, {
    method: 'PUT'
  })
  assert.ok(response.ok, `创建标签页失败：${response.status}`)
  const target = await response.json()
  const cdp = connect(target.webSocketDebuggerUrl)
  await cdp.ready
  await cdp.send('Runtime.enable')
  await cdp.send('Page.enable')
  return cdp
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true
  })
  if (result.exceptionDetails) {
    throw new Error(`页面脚本异常：${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}\n${expression}`)
  }
  return result.result?.value
}

async function waitFor(cdp, expression, timeout = 10000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const value = await evaluate(cdp, expression)
      if (value) return value
    } catch {
      // 页面尚未就绪
    }
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  throw new Error(`等待超时：${expression}`)
}

const started = Date.now()
let failures = 0
async function check(name, cdp, expression, expected) {
  try {
    const actual = await evaluate(cdp, expression)
    assert.equal(actual, expected, `${name}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`)
    console.log(`PASS ${name}`)
  } catch (error) {
    failures += 1
    console.error(`FAIL ${name}\n  ${String(error)}`)
  }
}

const vue = await openPage(`${origin}/`)
await waitFor(vue, 'document.querySelector("rinova-devtools") !== null')
await evaluate(vue, 'new Promise((resolve) => setTimeout(resolve, 400))')

await check('Vue 示例渲染宿主', vue, 'document.querySelectorAll("rinova-devtools").length', 1)
await check(
  'Vue 灵动悬浮球真实可见（36×36 探针）',
  vue,
  '(() => { const r = document.querySelector("rinova-devtools").shadowRoot.querySelector(".rdt-launcher").getBoundingClientRect(); return r.width === 36 && r.height === 36 && r.right > 0 })()',
  true
)
await check(
  'Vue 点击悬浮球打开面板，且悬浮球始终常驻存在可再次点击',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const launcher = s.querySelector(".rdt-launcher")
    launcher.click()
    const cs = getComputedStyle(launcher)
    const lr = launcher.getBoundingClientRect()
    return s.querySelector(".rdt-panel").classList.contains("is-open") && cs.opacity === "1" && cs.pointerEvents === "auto" && lr.width === 36
  })()`,
  true
)
await check(
  'Vue 收起态可拖至极端右下角，展开时自动收敛不超出可视区域',
  vue,
  `(async () => {
    await new Promise((r) => setTimeout(r, 220))
    const s = document.querySelector("rinova-devtools").shadowRoot
    const panel = s.querySelector(".rdt-panel")
    const header = s.querySelector(".rdt-panel__header")
    s.querySelector('button[aria-label="折叠面板"]').click()
    const cr = panel.getBoundingClientRect()
    header.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, clientX: cr.left + 20, clientY: cr.top + 10, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: window.innerWidth + 200, clientY: window.innerHeight + 200, pointerId: 1 }))
    header.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: window.innerWidth + 200, clientY: window.innerHeight + 200, pointerId: 1 }))
    const collapsedRect = panel.getBoundingClientRect()
    s.querySelector('button[aria-label="展开面板"]').click()
    await new Promise((r) => setTimeout(r, 220))
    const exp = panel.getBoundingClientRect()
    const ok =
      Math.round(collapsedRect.right) <= window.innerWidth &&
      Math.round(collapsedRect.bottom) <= window.innerHeight &&
      exp.left >= 0 &&
      exp.top >= 0 &&
      Math.round(exp.right) <= window.innerWidth &&
      Math.round(exp.bottom) <= window.innerHeight &&
      exp.width >= 260 &&
      exp.height >= 200
    return ok ? true : { vw: window.innerWidth, vh: window.innerHeight, collapsedRect: collapsedRect.toJSON(), exp: exp.toJSON() }
  })()`,
  true
)
await check(
  'Vue 配置输入即时同步到页面',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="config"]').click()
    const input = s.querySelector(".rdt-field input")
    input.value = "https://e2e.example.com"
    input.dispatchEvent(new Event("input", { bubbles: true }))
    return window.__RINOVA_DEVTOOLS__.getValue("gateway")
  })()`,
  'https://e2e.example.com'
)
await check(
  'Vue 配置写入 localStorage',
  vue,
  'JSON.parse(localStorage.getItem("polemoment-devtools:values") || "{}").gateway',
  'https://e2e.example.com'
)
await check(
  'Vue 日志面板捕获 console.error',
  vue,
  `(() => {
    console.error("e2e-boom")
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="console"]').click()
    return Array.from(s.querySelectorAll('.rdt-plugin-view[data-plugin="console"] .rdt-logrow')).some((row) => row.textContent.includes("e2e-boom"))
  })()`,
  true
)
await check(
  'Vue 危险动作需要二次点击',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="actions"]').click()
    const card = Array.from(s.querySelectorAll(".rdt-action")).find((row) => row.textContent.includes("清空演示存储"))
    const run = card.querySelector(".rdt-btn")
    run.click()
    return run.textContent.includes("确认执行")
  })()`,
  true
)
await check(
  'Vue 网络面板记录请求并限制 DOM 行数',
  vue,
  `(async () => {
    for (let i = 0; i < 40; i++) await fetch("/api/users?i=" + i)
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="network"]').click()
    await new Promise((r) => setTimeout(r, 300))
    return s.querySelectorAll(".rdt-netrow").length <= 40 && s.querySelectorAll(".rdt-netrow").length > 0
  })()`,
  true
)
await check(
  'Vue 设置三档视图大小（大 -> 小）+ 浅色主题',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="settings"]').click()
    Array.from(s.querySelectorAll(".rdt-segmented__item")).find((b) => b.textContent.trim() === "大").click()
    Array.from(s.querySelectorAll(".rdt-segmented__item")).find((b) => b.textContent.includes("浅色")).click()
    return JSON.stringify({ size: s.querySelector(".rdt-panel").dataset.size, saved: JSON.parse(localStorage.getItem("polemoment-devtools:ui")).size, theme: s.querySelector(".rdt-root").dataset.theme })
  })()`,
  JSON.stringify({ size: 'lg', saved: 'lg', theme: 'light' })
)

await evaluate(vue, 'location.href = location.href')
await new Promise((resolve) => setTimeout(resolve, 1200))
await waitFor(vue, 'document.querySelector("rinova-devtools") !== null')
await check(
  'Vue 刷新后视图档位与主题保持',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    return JSON.stringify({ size: s.querySelector(".rdt-panel").dataset.size, w: s.querySelector(".rdt-root").style.getPropertyValue("--rdt-w"), theme: s.querySelector(".rdt-root").dataset.theme })
  })()`,
  JSON.stringify({ size: 'lg', w: '640px', theme: 'light' })
)
await check(
  'Vue 三档字体与视图结构实机生效（仅在设置面板切换：大=16px 双栏 36px 行 / 默认=14px 32px 行 / 小=12px 顶部横栏 26px 行）',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const root = s.querySelector(".rdt-root")
    const pickSize = (label) => {
      window.__RINOVA_DEVTOOLS__.open("settings")
      Array.from(s.querySelectorAll(".rdt-segmented__item")).find((b) => b.textContent.trim() === label).click()
    }
    await fetch("/api/users")
    await new Promise((r) => setTimeout(r, 150))
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 260))
    s.querySelector(".rdt-netrow").click()
    const lgFont = getComputedStyle(root).fontSize
    const lgBothVisible = getComputedStyle(s.querySelector(".rdt-netlist")).display !== "none" && getComputedStyle(s.querySelector(".rdt-detail")).display !== "none"
    const lgRow = Math.round(s.querySelector(".rdt-netrow").getBoundingClientRect().height)

    pickSize("默认")
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 260))
    s.querySelector('.rdt-detail .rdt-btn').click()
    const mdFont = getComputedStyle(root).fontSize
    const mdRow = Math.round(s.querySelector(".rdt-netrow").getBoundingClientRect().height)

    pickSize("小")
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 260))
    const smFont = getComputedStyle(root).fontSize
    const smPanel = Math.round(s.querySelector(".rdt-panel").getBoundingClientRect().width)
    const smRailH = Math.round(s.querySelector(".rdt-rail").getBoundingClientRect().height)
    const smRow = Math.round(s.querySelector(".rdt-netrow").getBoundingClientRect().height)
    return JSON.stringify({ noHeaderSize: s.querySelector(".rdt-size-switch") === null, lgFont, lgBothVisible, lgRow, mdFont, mdRow, smFont, smPanel, smRailH, smRow })
  })()`,
  JSON.stringify({ noHeaderSize: true, lgFont: '16px', lgBothVisible: true, lgRow: 36, mdFont: '14px', mdRow: 32, smFont: '12px', smPanel: 320, smRailH: 28, smRow: 26 })
)

await vue.send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 1,
  mobile: false
})
await new Promise((resolve) => setTimeout(resolve, 500))
await check(
  'Vue 390×844 切大档自动收敛进视口且无横向溢出',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    window.__RINOVA_DEVTOOLS__.open("settings")
    Array.from(s.querySelectorAll(".rdt-segmented__item")).find((b) => b.textContent.trim() === "大").click()
    await new Promise((r) => setTimeout(r, 260))
    const panel = s.querySelector(".rdt-panel").getBoundingClientRect()
    return panel.left >= 0 && Math.round(panel.right) <= window.innerWidth && panel.top >= 0 && Math.round(panel.bottom) <= window.innerHeight
  })()`,
  true
)

const vanilla = await openPage(`${origin}/vanilla.html`)
await waitFor(vanilla, 'document.querySelector("rinova-devtools") !== null')
await new Promise((resolve) => setTimeout(resolve, 400))
await check('Vanilla 示例宿主', vanilla, 'document.querySelectorAll("rinova-devtools").length', 1)
await check(
  'Vanilla 小视图 (sm) 与 7 个面板',
  vanilla,
  `(() => { const s = document.querySelector("rinova-devtools").shadowRoot; return JSON.stringify({ size: s.querySelector(".rdt-panel").dataset.size, rail: s.querySelectorAll(".rdt-rail__item").length }) })()`,
  JSON.stringify({ size: 'sm', rail: 7 })
)

const react = await openPage(`${origin}/react.html`)
await waitFor(react, 'document.querySelector("main h1") !== null')
await new Promise((resolve) => setTimeout(resolve, 500))
await check('React 示例渲染', react, 'document.querySelector("main h1").textContent', 'Rinova Devtools React 示例')
await check('React 宿主挂载', react, 'document.querySelectorAll("rinova-devtools").length', 1)
await check(
  'React useDevtools 响应配置',
  react,
  `(async () => {
    window.__RINOVA_DEVTOOLS__.setValue("gateway", "https://react-e2e.example.com")
    await new Promise((r) => setTimeout(r, 120))
    return document.querySelector("main p").textContent.includes("https://react-e2e.example.com")
  })()`,
  true
)
await check(
  'React 请求后统计更新',
  react,
  `(async () => {
    Array.from(document.querySelectorAll("main button")).find((b) => b.textContent.includes("/api/summary")).click()
    await new Promise((r) => setTimeout(r, 700))
    return document.querySelector(".stats").innerText.replace(/\\n/g, " | ")
  })()`,
  '报价单 | 42 | 总金额 | ¥1,286,400 | 毛利率 | 18.6%'
)
await check(
  'React token 不落 localStorage',
  react,
  'JSON.parse(localStorage.getItem("react-demo:values") || "{}").token === undefined',
  true
)

console.log(failures ? `\n${failures} 项失败，用时 ${((Date.now() - started) / 1000).toFixed(1)}s` : `\n全部通过，用时 ${((Date.now() - started) / 1000).toFixed(1)}s`)

const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
await Promise.all(
  targets
    .filter((target) => target.type === 'page')
    .map((target) => fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`).catch(() => null))
)
chrome.kill('SIGTERM')
server.close()
await new Promise((resolve) => setTimeout(resolve, 300))
process.exit(failures ? 1 : 0)
