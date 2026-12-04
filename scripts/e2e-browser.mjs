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
    response.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      ...(url.searchParams.has('rdt-headers') ? { 'x-rdt-reply': ['first', 'second'] } : {})
    })
    response.end(JSON.stringify(mock()))
    return
  }
  if (url.pathname === '/api/error') {
    response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify({ code: 'QUOTE_LOCKED', message: '报价单已被其他用户锁定' }))
    return
  }
  // 1×1 透明 PNG：IMG 详情「预览」的实机渲染用例
  if (url.pathname === '/api/pixel.png') {
    response.writeHead(200, { 'content-type': 'image/png' })
    response.end(
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      )
    )
    return
  }
  // 路径带 .png 但内容不是图片：详情预览应走失败兜底而非破图
  if (url.pathname === '/api/broken.png') {
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify({ not: 'an image' }))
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
    const actual = typeof expression === 'function' ? await expression() : await evaluate(cdp, expression)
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
  'Vue 默认左下停靠不压悬浮球，原位放大左下角不动，还原逐像素，没有缩小按钮',
  vue,
  `(async () => {
    const settle = () => new Promise((r) => setTimeout(r, 260))
    const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    const nearly = (a, b) => Math.abs(a.left - b.left) < 2 && Math.abs(a.top - b.top) < 2 && Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2
    await settle()
    const s = document.querySelector("rinova-devtools").shadowRoot
    const panel = s.querySelector(".rdt-panel")
    const header = s.querySelector(".rdt-panel__header")
    const launcher = () => s.querySelector(".rdt-launcher").getBoundingClientRect()
    void header
    if (s.querySelector('button[aria-label="缩小"], button[aria-label="展开"]')) return { reason: "minimize-button" }
    const docked = panel.getBoundingClientRect()
    if (docked.left > window.innerWidth / 2 || docked.bottom < window.innerHeight / 2 || overlap(docked, launcher())) {
      return { reason: "default-dock", docked: docked.toJSON(), launcher: launcher().toJSON() }
    }
    // 原位放大（交互设计 6.8 第 4 条）：左下角坐标不变，面板与悬浮球不相交
    s.querySelector('button[aria-label="放大"]').click()
    await settle()
    const maxRect = panel.getBoundingClientRect()
    const anchored = Math.abs(maxRect.left - docked.left) <= 0.5 && Math.abs(maxRect.bottom - docked.bottom) <= 0.5
    if (panel.dataset.maximized !== "true" || !anchored || overlap(maxRect, launcher()) || !s.querySelector('button[aria-label="还原"]')) {
      return { reason: "maximize", docked: docked.toJSON(), maxRect: maxRect.toJSON(), launcher: launcher().toJSON() }
    }
    s.querySelector('button[aria-label="还原"]').click()
    await settle()
    const restored = panel.getBoundingClientRect()
    if (s.querySelector('button[aria-label="放大"]') === null || !nearly(restored, docked)) {
      return { reason: "restore", docked: docked.toJSON(), restored: restored.toJSON() }
    }
    s.querySelector('button[aria-label="关闭"]').click()
    await settle()
    const launcherVisible = s.querySelector(".rdt-launcher") && getComputedStyle(s.querySelector(".rdt-launcher")).display !== "none"
    const closed = panel.classList.contains("is-open") === false && launcherVisible
    s.querySelector(".rdt-launcher").click()
    await settle()
    return closed && panel.classList.contains("is-open")
  })()`,
  true
)

await check(
  'Vue 侧栏只有图标，没有展开按钮与名称，主题在侧栏而不在窗口按钮组',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    if (!s.querySelector(".rdt-panel").classList.contains("is-open")) {
      s.querySelector(".rdt-launcher").click()
    }
    const rail = s.querySelector(".rdt-rail")
    const themeInControls = s.querySelector(".rdt-window-controls .rdt-rail__theme, .rdt-window-controls .rdt-header__theme-btn")
    const theme = s.querySelector(".rdt-rail__theme")
    const itemsOk = [...s.querySelectorAll(".rdt-rail__item")].every((item) => item.getAttribute("aria-label") && !item.getAttribute("title"))
    const themeOk = Boolean(theme) && !theme.getAttribute("title") && Boolean(theme.getAttribute("aria-label"))
    const iconOnly = !s.querySelector('.rdt-rail__toggle, button[aria-label="展开导航"], .rdt-rail__label, .rdt-rail__theme-label')
    return !rail.classList.contains("is-expanded") && !themeInControls && themeOk && itemsOk && iconOnly
  })()`,
  true
)

await check(
  'Vue 设置能看到「悬浮球贴边隐匿」和「复位位置」，滚动区夹在标题栏与状态栏之间',
  vue,
  `(async () => {
    const settle = () => new Promise((r) => setTimeout(r, 220))
    const s = document.querySelector("rinova-devtools").shadowRoot
    if (!s.querySelector(".rdt-panel").classList.contains("is-open")) {
      s.querySelector(".rdt-launcher").click()
      await settle()
    }
    window.__RINOVA_DEVTOOLS__.open("settings")
    await settle()
    const view = s.querySelector('.rdt-plugin-view[data-plugin="settings"]')
    const text = view?.textContent ?? ""
    const hide = [...(view?.querySelectorAll("label, .rdt-field, [aria-label]") ?? [])].find((el) => (el.getAttribute("aria-label") || el.textContent || "").includes("悬浮球贴边隐匿"))
    const reset = [...(view?.querySelectorAll("button") ?? [])].find((button) => button.textContent.trim() === "复位位置")
    const bar = s.querySelector(".rdt-statusbar")
    const header = s.querySelector(".rdt-panel__header")
    const body = s.querySelector(".rdt-content__body")
    const clipped = Math.round(body.getBoundingClientRect().bottom) <= Math.round(bar.getBoundingClientRect().top) + 1
      && body.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1
      && getComputedStyle(body).overflow !== "visible"
    hide?.scrollIntoView()
    reset?.scrollIntoView()
    const hideRect = hide?.getBoundingClientRect()
    const resetRect = reset?.getBoundingClientRect()
    const afterScroll = hide && reset
      && hideRect.bottom <= bar.getBoundingClientRect().top + 1
      && resetRect.bottom <= bar.getBoundingClientRect().top + 1
      && hideRect.top >= header.getBoundingClientRect().bottom - 1
      && resetRect.top >= header.getBoundingClientRect().bottom - 1
    if (text.includes("悬浮球贴边隐匿") && text.includes("复位位置") && !text.includes("复位到右下角") && clipped && afterScroll) return true
    return { textHas: { hide: text.includes("悬浮球贴边隐匿"), reset: text.includes("复位位置"), old: text.includes("复位到右下角") }, clipped, afterScroll, hideRect: hideRect?.toJSON?.(), resetRect: resetRect?.toJSON?.() }
  })()`,
  true
)
await check(
  'Vue 配置页滚动区夹在标题栏与状态栏之间，「恢复默认」可滚进可视区域',
  vue,
  `(async () => {
    const settle = () => new Promise((r) => setTimeout(r, 220))
    const s = document.querySelector("rinova-devtools").shadowRoot
    if (!s.querySelector(".rdt-panel").classList.contains("is-open")) {
      s.querySelector(".rdt-launcher").click()
      await settle()
    }
    window.__RINOVA_DEVTOOLS__.open("config")
    await settle()
    const view = s.querySelector('.rdt-plugin-view[data-plugin="config"]')
    const footer = [...(view?.querySelectorAll("button") ?? [])].find((button) => button.textContent.trim() === "恢复默认")
    const bar = s.querySelector(".rdt-statusbar")
    const header = s.querySelector(".rdt-panel__header")
    const body = s.querySelector(".rdt-content__body")
    const clipped = Math.round(body.getBoundingClientRect().bottom) <= Math.round(bar.getBoundingClientRect().top) + 1
      && body.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1
      && getComputedStyle(view).overflow === "hidden"
    footer?.scrollIntoView()
    const footerRect = footer?.getBoundingClientRect()
    const afterScroll = Boolean(footer)
      && footerRect.bottom <= bar.getBoundingClientRect().top + 1
      && footerRect.top >= header.getBoundingClientRect().bottom - 1
    if (clipped && afterScroll) return true
    return { clipped, afterScroll, viewOverflow: view && getComputedStyle(view).overflow, footerRect: footerRect?.toJSON?.() }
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
    const rows = s.querySelectorAll(".rdt-net__list tbody tr[data-row-key]").length
    return rows <= 40 && rows > 0
  })()`,
  true
)
await check(
  'Vue XHR 详情与 cURL 保留可见请求头，返回列表后不跳到顶部',
  vue,
  `(async () => {
    const url = "/api/users?rdt-headers"
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.onreadystatechange = () => {
        if (xhr.readyState === XMLHttpRequest.OPENED) xhr.setRequestHeader("Authorization", "Bearer test-only")
      }
      xhr.open("GET", url)
      xhr.setRequestHeader("X-Rdt-Trace", "first")
      xhr.setRequestHeader("x-rdt-trace", "second")
      xhr.onload = resolve
      xhr.onerror = reject
      xhr.send()
    })
    await Promise.all(Array.from({ length: 24 }, (_, i) => fetch("/api/users?rdt-scroll=" + i)))
    const s = document.querySelector("rinova-devtools").shadowRoot
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 300))
    const list = s.querySelector(".rdt-net__list .rdt-table__scroller")
    const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    // data-tip 存的是完整 URL（network.ts fullUrl()），列表单元格只显示 pathname+query
    const findRow = () => [...list.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === location.origin + url)?.closest("tr[data-row-key]")
    // 虚拟滚动：向下找到目标行所在的窗口（滚动位置必须大于 0）
    for (let step = 1; step <= 80 && !(list.scrollTop > 0 && findRow()); step++) {
      list.scrollTop = step * 120
      list.dispatchEvent(new Event("scroll"))
      await frames()
    }
    // Capture another request before the browser can dispatch the scroll event.
    await fetch("/api/users?rdt-scroll=overlap")
    await frames()
    const scrollTop = list.scrollTop
    const row = findRow()
    if (!row || scrollTop <= 0) return { scrollTop, rowFound: !!row, scrollHeight: list.scrollHeight }
    row.click()
    const detail = s.querySelector(".rdt-detail")
    const values = [...detail.querySelectorAll(".rdt-kv__value")].map((el) => el.textContent)
    let copied = ""
    const originalCopy = navigator.clipboard.writeText
    navigator.clipboard.writeText = async (text) => { copied = text }
    try {
      // 复制 cURL 在详情顶栏（master.title），不在信息区 .rdt-detail 内（交互设计 2.4）
      [...s.querySelectorAll(".rdt-detail-pane button")].find((b) => b.textContent.includes("cURL")).click()
    } finally {
      navigator.clipboard.writeText = originalCopy
    }
    s.querySelector(".rdt-detail-bar__back").click()
    // 返回后焦点还给原行并把它滚入视野（onClosed → focusRow reveal），只要求不回顶部且行仍被聚焦
    const backRow = s.activeElement instanceof Element ? s.activeElement.closest("tr[data-row-key]") : null
    return list.scrollTop > 0 && backRow && backRow.dataset.rowKey === row.dataset.rowKey &&
      values.includes("Bearer test-only") &&
      values.filter((value) => value === "first, second").length === 2 &&
      copied.includes("--url '" + location.origin + url + "'") &&
      copied.includes("-H 'authorization: Bearer test-only'") &&
      copied.includes("-H 'x-rdt-trace: first, second'")
  })()`,
  true
)
await check(
  'Vue 设置三档视图大小（出厂大 -> 小 -> 大）+ 浅色主题',
  vue,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="settings"]').click()
    const pick = (label) => Array.from(s.querySelectorAll(".rdt-segmented__item")).find((b) => b.textContent.trim() === label).click()
    pick("小")
    if (s.querySelector(".rdt-panel").dataset.size !== "sm") return JSON.stringify({ step: "sm", size: s.querySelector(".rdt-panel").dataset.size })
    s.querySelector('.rdt-rail__item[data-plugin="settings"]').click()
    pick("大")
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
  'Vue 三档字体与视图结构实机生效（仅在设置面板切换：大=16px 分栏 36px 行 / 中=14px 32px 行 / 小=12px 顶部横栏 26px 行）',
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
    const netRow = () => s.querySelector(".rdt-net__list tbody tr[data-row-key]")
    netRow().click()
    await new Promise((r) => setTimeout(r, 120))
    const lgFont = getComputedStyle(root).fontSize
    // 大档标准内容区约 592px（≥ 584px）：选中后 Splitter 分栏，列表与详情同时可见
    const lgBothVisible = s.querySelector(".rdt-net .rdt-master-detail").dataset.layout === "split" && Boolean(s.querySelector(".rdt-net__list")) && Boolean(s.querySelector(".rdt-detail"))
    const lgRow = netRow() ? Math.round(netRow().getBoundingClientRect().height) : null

    pickSize("中")
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 260))
    s.querySelector(".rdt-detail-bar__back")?.click()
    await new Promise((r) => setTimeout(r, 120))
    const mdFont = getComputedStyle(root).fontSize
    const mdRow = netRow() ? Math.round(netRow().getBoundingClientRect().height) : null

    pickSize("小")
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 260))
    const smFont = getComputedStyle(root).fontSize
    const smPanel = Math.round(s.querySelector(".rdt-panel").getBoundingClientRect().width)
    const smRailH = Math.round(s.querySelector(".rdt-rail").getBoundingClientRect().height)
    const smRow = netRow() ? Math.round(netRow().getBoundingClientRect().height) : null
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

await check(
  'Vanilla 插件下拉在 Shadow DOM 内定位，键盘选择与 Esc 不关闭面板',
  vanilla,
  `(async () => {
    const dt = window.__RINOVA_DEVTOOLS__
    const s = document.querySelector("rinova-devtools").shadowRoot
    dt.open("vanilla-note")
    const trigger = s.querySelector('[data-plugin="vanilla-note"] [role="combobox"]')
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    await frame()
    trigger.focus()
    trigger.click()
    await frame()
    const list = s.querySelector('[role="listbox"]')
    const box = list?.getBoundingClientRect()
    const key = (key) => trigger.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, composed: true }))
    const contained = list?.closest(".rdt-popup")?.parentElement?.classList.contains("rdt-root") && !list.closest(".rdt-panel")
    const positioned = box?.height > 0 && box.top >= 0 && box.bottom <= innerHeight
    key("ArrowDown")
    key("Enter")
    const selected = trigger.textContent.includes("预览") && !s.querySelector('[role="listbox"]')
    trigger.click()
    key("Escape")
    const stayedOpen = dt.isOpen() && !s.querySelector('[role="listbox"]')
    trigger.click()
    dt.close()
    await frame()
    return Boolean(contained && positioned && selected && stayedOpen && !s.querySelector('[role="listbox"]'))
  })()`,
  true
)

await check(
  'Vanilla 模态框内的下拉可聚焦，Esc 逐层关闭并恢复焦点',
  vanilla,
  async () => {
    const root = 'document.querySelector("rinova-devtools").shadowRoot'
    const opened = await evaluate(vanilla, `(() => {
      window.__RINOVA_DEVTOOLS__.open("vanilla-note")
      const s = ${root}
      const view = s.querySelector('.rdt-plugin-view[data-plugin="vanilla-note"]')
      ;[...view.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent === "复杂控件").click()
      const trigger = [...view.querySelectorAll(".rdt-dialog-trigger > button")].find((btn) => btn.textContent === "打开确认框")
      trigger.focus()
      trigger.click()
      const dialog = s.querySelector(".rdt-dialog.is-page")
      const inDialog = dialog.contains(s.activeElement)
      trigger.focus()
      const trapped = dialog.open && dialog.getAttribute("aria-modal") === "true" && inDialog && dialog.contains(s.activeElement)
      dialog.querySelector('.rdt-select-trigger').click()
      const list = dialog.querySelector('[role="listbox"]')
      const search = dialog.querySelector(".rdt-select-search")
      const rect = search?.getBoundingClientRect()
      return Boolean(trapped && list && search === s.activeElement && rect &&
        s.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === search)
    })()`)
    const escape = async () => {
      for (const type of ['keyDown', 'keyUp']) {
        await vanilla.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      }
    }
    await escape()
    const stillModal = await evaluate(vanilla, `(() => {
      const s = ${root}
      const dialog = s.querySelector('.rdt-dialog.is-page')
      return dialog.open && !dialog.querySelector('[role="listbox"]') &&
        s.activeElement === dialog.querySelector('.rdt-select-trigger')
    })()`)
    await escape()
    await waitFor(vanilla, `!${root}.querySelector('.rdt-dialog.is-page')?.open`)
    return opened && stillModal && await evaluate(vanilla, `(() => {
      const s = ${root}
      const restored = s.activeElement?.textContent === "打开确认框"
      const dt = window.__RINOVA_DEVTOOLS__
      const stillOpen = dt.isOpen()
      dt.close()
      return restored && stillOpen
    })()`)
  },
  true
)

await check(
  'Vanilla 打开面板级对话框后点放大 / 还原，对话框保持打开',
  vanilla,
  async () => {
    const result = await evaluate(vanilla, `(() => {
      const dt = window.__RINOVA_DEVTOOLS__
      const s = document.querySelector("rinova-devtools").shadowRoot
      dt.open("vanilla-note")
      const view = s.querySelector('.rdt-plugin-view[data-plugin="vanilla-note"]')
      ;[...view.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent === "复杂控件").click()
      const trigger = [...view.querySelectorAll(".rdt-dialog-trigger > button")].find((btn) => btn.textContent === "打开面板级对话框")
      trigger.click()
      const dialog = s.querySelector(".rdt-dialog.is-local")
      const opened = Boolean(dialog?.open)
      const max = s.querySelector('button[aria-label="放大"]')
      const maxBox = max.getBoundingClientRect()
      const hit = s.elementFromPoint(maxBox.x + maxBox.width / 2, maxBox.y + maxBox.height / 2)
      const headerFree = Boolean(hit && (hit === max || max.contains(hit) || hit.closest?.('.rdt-panel__header')))
      max.click()
      const panel = s.querySelector('.rdt-panel')
      const stayedMax = panel.dataset.maximized === 'true' && dialog.open
      s.querySelector('button[aria-label="还原"]').click()
      const stayedRestored = panel.dataset.maximized === 'false' && dialog.open
      const cancel = [...dialog.querySelectorAll('footer button')].find((btn) => btn.textContent === '取消')
      cancel?.click()
      dt.close()
      return Boolean(opened && headerFree && stayedMax && stayedRestored)
    })()`)
    return result
  },
  true
)

await check(
  'Vanilla 页面级对话框打开时仍可点放大，对话框保持打开且可见',
  vanilla,
  async () => {
    const result = await evaluate(vanilla, `(() => {
      const dt = window.__RINOVA_DEVTOOLS__
      const s = document.querySelector("rinova-devtools").shadowRoot
      dt.open("vanilla-note")
      const view = s.querySelector('.rdt-plugin-view[data-plugin="vanilla-note"]')
      ;[...view.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent === "复杂控件").click()
      const trigger = [...view.querySelectorAll(".rdt-dialog-trigger > button")].find((btn) => btn.textContent === "打开确认框")
      trigger.click()
      const dialog = s.querySelector(".rdt-dialog.is-page")
      const opened = Boolean(dialog?.open) && dialog.getAttribute("aria-modal") === "true"
      const max = s.querySelector('button[aria-label="放大"]')
      const maxBox = max.getBoundingClientRect()
      const hit = s.elementFromPoint(maxBox.x + maxBox.width / 2, maxBox.y + maxBox.height / 2)
      const headerFree = Boolean(hit && (hit === max || max.contains(hit) || hit.closest?.('.rdt-panel__header')))
      max.click()
      const panel = s.querySelector('.rdt-panel')
      const stayed = panel.dataset.maximized === 'true' && dialog.open
      const stillVisible = window.getComputedStyle(dialog).display !== 'none'
      s.querySelector('button[aria-label="还原"]').click()
      const cancel = [...dialog.querySelectorAll('footer button')].find((btn) => btn.textContent === '取消')
      cancel?.click()
      dt.close()
      return Boolean(opened && headerFree && stayed && stillVisible)
    })()`)
    return result
  },
  true
)

await check(
  'Vanilla 展开态只有一条位于面板内的标题栏，没有视口原点的幽灵顶栏',
  vanilla,
  `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    window.__RINOVA_DEVTOOLS__.open()
    const panel = s.querySelector('.rdt-panel')
    const headers = [...s.querySelectorAll('.rdt-panel__header')]
    const overlay = document.getElementById('rdt-page-overlays')
    const extra = overlay?.shadowRoot?.querySelectorAll('.rdt-panel__header').length ?? 0
    if (headers.length !== 1 || extra) return false
    const panelBox = panel.getBoundingClientRect()
    const headerBox = headers[0].getBoundingClientRect()
    const atOrigin = headerBox.top < 8 && headerBox.left < 8 && Math.abs(headerBox.top - panelBox.top) > 24
    return Math.abs(headerBox.top - panelBox.top) < 2 && Math.abs(headerBox.left - panelBox.left) < 2 && !atOrigin
  })()`,
  true
)

await check(
  '页面级遮罩挖空包住真实标题栏，关面板后去掉挖空',
  vanilla,
  `(async () => {
    const dt = window.__RINOVA_DEVTOOLS__
    const s = document.querySelector("rinova-devtools").shadowRoot
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    dt.open("vanilla-note")
    const panel = s.querySelector('.rdt-panel')
    await wait(300)
    const view = s.querySelector('.rdt-plugin-view[data-plugin="vanilla-note"]')
    ;[...view.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent === "复杂控件").click()
    const trigger = [...view.querySelectorAll(".rdt-dialog-trigger > button")].find((btn) => btn.textContent === "打开确认框")
    trigger.click()
    await frames()
    window.dispatchEvent(new Event('resize'))
    await frames()
    const backdrop = s.querySelector('.rdt-dialog-backdrop.is-page')
    const header = s.querySelector('.rdt-panel__header')
    const dialog = s.querySelector('.rdt-dialog.is-page')
    if (!backdrop || !header || !dialog || !dialog.open) return { missing: true, hasBackdrop: Boolean(backdrop), hasHeader: Boolean(header), open: Boolean(dialog && dialog.open) }
    const headerBox = header.getBoundingClientRect()
    const backBox = backdrop.getBoundingClientRect()
    const path = backdrop.style.clipPath || getComputedStyle(backdrop).clipPath
    const left = headerBox.left - backBox.left
    const top = headerBox.top - backBox.top
    const right = headerBox.right - backBox.left
    const bottom = headerBox.bottom - backBox.top
    const near = (value, expected) => Math.abs(value - expected) <= 2
    const nums = [...path.matchAll(/(-?[0-9]+\\.?[0-9]*)px/g)].map((m) => Number(m[1]))
    const hole = nums.length >= 16 ? { l: nums[10], t: nums[11], r: nums[12], b: nums[15] } : null
    const looksCut = Boolean(path.includes('evenodd') && hole &&
      near(hole.l, left) && near(hole.t, top) && near(hole.r, right) && near(hole.b, bottom) &&
      (right - left) > 80 && (bottom - top) > 16 && (bottom - top) < 64)
    const openBefore = Boolean(dialog.open)
    let closedByUA = false
    dialog.addEventListener('close', () => { closedByUA = true }, { once: true })
    dt.close()
    window.dispatchEvent(new Event('resize'))
    await frames()
    await wait(50)
    const clipAfter = backdrop.style.clipPath
    const stayed = Boolean(dialog.open) && backdrop.isConnected && openBefore && !closedByUA
    const cleared = (clipAfter === '' || clipAfter === 'none') && stayed
    const cancel = [...s.querySelectorAll('.rdt-dialog footer button')].find((btn) => btn.textContent === '取消')
    cancel?.click()
    if (looksCut && cleared) return true
    return {
      path: path,
      looksCut: looksCut,
      clipAfter: clipAfter,
      open: Boolean(dialog.open),
      openBefore: openBefore,
      closedByUA: closedByUA,
      connectedAfter: backdrop.isConnected,
      left: left,
      top: top,
      right: right,
      bottom: bottom,
      hole: hole,
      headerBox: headerBox.toJSON(),
      backBox: backBox.toJSON(),
      maximized: panel.dataset.maximized,
      isOpen: dt.isOpen()
    }
  })()`,
  true
)

await check(
  'Vanilla 拖拽面板边缘可分别调整宽高，刷新后保留尺寸',
  vanilla,
  async () => {
    await vanilla.send('Emulation.setDeviceMetricsOverride', {
      width: 900, height: 800, deviceScaleFactor: 1, mobile: false
    })
    const shadow = 'document.querySelector("rinova-devtools").shadowRoot'
    const open = async () => {
      await waitFor(vanilla, 'document.querySelector("rinova-devtools") !== null')
      await evaluate(vanilla, `${shadow}.querySelector(".rdt-launcher").click()`)
      await waitFor(vanilla, `(() => { const t = getComputedStyle(${shadow}.querySelector(".rdt-panel")).transform; return t === "none" || t === "matrix(1, 0, 0, 1, 0, 0)" })()`)
    }
    const rect = () => evaluate(vanilla, `${shadow}.querySelector(".rdt-panel").getBoundingClientRect().toJSON()`)
    const drag = async (edge, dx, dy) => {
      await evaluate(vanilla, `(() => {
        const handle = ${shadow}.querySelector('[data-edge="${edge}"]')
        const box = handle.getBoundingClientRect()
        const isCorner = ${JSON.stringify(edge)}.includes('-')
        const insetX = isCorner ? (${JSON.stringify(edge)}.includes('left') ? 6 : ${JSON.stringify(edge)}.includes('right') ? -6 : 0) : 0
        const insetY = isCorner ? (${JSON.stringify(edge)}.includes('top') ? 6 : -6) : 0
        const x = Math.round(box.left + box.width / 2 + insetX)
        const y = Math.round(box.top + box.height / 2 + insetY)
        const endX = Math.max(1, x + ${dx})
        const endY = Math.max(1, y + ${dy})
        const opts = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }
        handle.dispatchEvent(new PointerEvent('pointerdown', { ...opts, button: 0, buttons: 1, clientX: x, clientY: y }))
        window.dispatchEvent(new PointerEvent('pointermove', { ...opts, button: 0, buttons: 1, clientX: endX, clientY: endY }))
        // Flush layout while is-resizing still suppresses width/height transitions.
        handle.getBoundingClientRect()
        window.dispatchEvent(new PointerEvent('pointerup', { ...opts, button: 0, buttons: 0, clientX: endX, clientY: endY }))
      })()`)
      await evaluate(vanilla, 'new Promise((resolve) => setTimeout(resolve, 200))')
    }
    await open()
    const initial = await rect()
    // 出厂默认停靠左下角，向右拖右边、向上拖顶边来放大，左边和底边保持不动
    await drag('right', 95, 0)
    const wider = await rect()
    assert.equal(Math.round(wider.width), Math.round(initial.width + 95))
    assert.equal(Math.round(wider.height), Math.round(initial.height))
    assert.equal(Math.round(wider.left), Math.round(initial.left))
    assert.equal(Math.round(wider.bottom), Math.round(initial.bottom))
    await drag('top', 0, -80)
    const taller = await rect()
    assert.equal(Math.round(taller.width), Math.round(wider.width))
    assert.equal(Math.round(taller.height), Math.round(initial.height + 80))
    assert.equal(Math.round(taller.left), Math.round(initial.left))
    assert.equal(Math.round(taller.bottom), Math.round(initial.bottom))

    await vanilla.send('Page.reload')
    await open()
    const reloaded = await rect()
    assert.equal(Math.round(reloaded.width), Math.round(taller.width))
    assert.equal(Math.round(reloaded.height), Math.round(taller.height))
    assert.equal(Math.round(reloaded.left), Math.round(taller.left))
    assert.equal(Math.round(reloaded.bottom), Math.round(taller.bottom))
    await drag('top-right', 850, -680)
    const largest = await rect()
    assert.equal(Math.round(largest.left), Math.round(taller.left))
    assert.equal(Math.round(largest.top), 8)
    assert.equal(Math.round(largest.bottom), Math.round(taller.bottom))
    assert.ok(Math.round(largest.right) <= 900 - 8)
    assert.ok(Math.round(largest.width) > Math.round(taller.width))
    return true
  },
  true
)

const react = await openPage(`${origin}/react.html`)
await waitFor(react, 'document.querySelector("main h1") !== null')
await new Promise((resolve) => setTimeout(resolve, 500))
await check('React 示例渲染', react, 'document.querySelector("main h1").textContent', 'Rinova DevTools React 示例')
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

// —————— 里程碑 3：插件排序与面板增强（交互设计 §6 登记的官方 e2e）——————
// 用例集中在 Vue 主页（polemoment-devtools 前缀）：真实拖拽 / 键盘 / 持久化 / 渲染，
// 纯逻辑（pluginOrder 混排、pathOf 边界、isProbablyJSON）由单测覆盖，此处不重复。

const railOrderExpr = `(() => { const s = document.querySelector("rinova-devtools").shadowRoot; return JSON.stringify([...s.querySelectorAll(".rdt-rail__item")].map((b) => b.dataset.plugin)) })()`
const uiOrderExpr = `(JSON.parse(localStorage.getItem("polemoment-devtools:ui") || "{}").pluginOrder || null)`
await evaluate(vue, `window.__RINOVA_DEVTOOLS__.open("network"); new Promise((r) => setTimeout(r, 300))`)

await check(
  'Vue M3 拖拽排序写记忆，刷新后保持',
  vue,
  async () => {
    const before = JSON.parse(await evaluate(vue, railOrderExpr))
    const rects = JSON.parse(await evaluate(
      vue,
      `(() => { const s = document.querySelector("rinova-devtools").shadowRoot; return JSON.stringify([...s.querySelectorAll(".rdt-rail__item")].slice(0, 2).map((b) => { const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })) })()`
    ))
    const fx = rects[1].x + rects[1].w / 2
    const fy = rects[1].y + rects[1].h / 2
    const tx = rects[0].x + rects[0].w / 2
    const ty = rects[0].y + rects[0].h / 4
    await vue.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fx, y: fy, button: 'left', clickCount: 1 })
    await new Promise((r) => setTimeout(r, 80))
    await vue.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: fx, y: fy - 12, button: 'left' })
    await new Promise((r) => setTimeout(r, 80))
    await vue.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tx, y: ty, button: 'left' })
    await new Promise((r) => setTimeout(r, 80))
    await vue.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tx, y: ty, button: 'left', clickCount: 1 })
    const after = JSON.parse(await evaluate(vue, railOrderExpr))
    const mem = await evaluate(vue, uiOrderExpr)
    assert.deepEqual(after, [before[1], before[0], ...before.slice(2)], `拖拽落位不符：${after}`)
    assert.deepEqual(mem, after.filter((id) => id !== 'settings'), `排序记忆不符：${mem}`)
    await vue.send('Page.reload')
    await waitFor(vue, 'document.querySelector("rinova-devtools")?.shadowRoot?.querySelector(".rdt-rail__item")')
    await new Promise((r) => setTimeout(r, 400))
    assert.deepEqual(JSON.parse(await evaluate(vue, railOrderExpr)), after, '刷新后顺序未保持')
    return true
  },
  true
)

await check(
  'Vue M3 拖拽取消不落位、不写记忆',
  vue,
  async () => {
    const before = JSON.parse(await evaluate(vue, railOrderExpr))
    const memBefore = await evaluate(vue, uiOrderExpr)
    const rect = JSON.parse(await evaluate(
      vue,
      `(() => { const s = document.querySelector("rinova-devtools").shadowRoot; const r = s.querySelectorAll(".rdt-rail__item")[0].getBoundingClientRect(); return JSON.stringify({ x: r.x, y: r.y, w: r.width, h: r.height }) })()`
    ))
    const fx = rect.x + rect.w / 2
    const fy = rect.y + rect.h / 2
    await vue.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fx, y: fy, button: 'left', clickCount: 1 })
    await new Promise((r) => setTimeout(r, 80))
    await vue.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: fx, y: fy + rect.h + 8, button: 'left' })
    await new Promise((r) => setTimeout(r, 80))
    for (const type of ['keyDown', 'keyUp']) {
      await vue.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    }
    await vue.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: fx, y: fy + rect.h + 8, button: 'left', clickCount: 1 })
    await new Promise((r) => setTimeout(r, 100))
    assert.deepEqual(JSON.parse(await evaluate(vue, railOrderExpr)), before, '取消后顺序应保持')
    assert.deepEqual(await evaluate(vue, uiOrderExpr), memBefore, '取消不应改记忆')
    return true
  },
  true
)

await check(
  'Vanilla M3 小档键盘 Ctrl+→ 移动面板并写记忆',
  vanilla,
  async () => {
    const before = JSON.parse(await evaluate(vanilla, railOrderExpr))
    const moved = before[0]
    await evaluate(vanilla, `(() => { document.querySelector("rinova-devtools").shadowRoot.querySelector('.rdt-rail__item[data-plugin="${moved}"]').focus() })()`)
    for (const type of ['keyDown', 'keyUp']) {
      await vanilla.send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', modifiers: 2, windowsVirtualKeyCode: 39 })
    }
    await new Promise((r) => setTimeout(r, 120))
    const after = JSON.parse(await evaluate(vanilla, railOrderExpr))
    const mem = await evaluate(vanilla, `(JSON.parse(localStorage.getItem("vanilla-demo:ui") || "{}").pluginOrder || null)`)
    assert.equal(after[1], moved, `Ctrl+→ 后应落到第 2 位：${after}`)
    assert.equal(mem?.[1], moved, `记忆未同步：${mem}`)
    return true
  },
  true
)

await check(
  'Vue M3 键盘 Ctrl+↓ 移动面板并播报',
  vue,
  async () => {
    const before = JSON.parse(await evaluate(vue, railOrderExpr))
    const moved = before[0]
    await evaluate(vue, `(() => { document.querySelector("rinova-devtools").shadowRoot.querySelector('.rdt-rail__item[data-plugin="${moved}"]').focus() })()`)
    for (const type of ['keyDown', 'keyUp']) {
      await vue.send('Input.dispatchKeyEvent', { type, key: 'ArrowDown', code: 'ArrowDown', modifiers: 2, windowsVirtualKeyCode: 40 })
    }
    await new Promise((r) => setTimeout(r, 120))
    const after = JSON.parse(await evaluate(vue, railOrderExpr))
    const mem = await evaluate(vue, uiOrderExpr)
    const live = await evaluate(vue, `document.querySelector("rinova-devtools").shadowRoot.querySelector(".rdt-sr-only[role='status']").textContent`)
    assert.equal(after[1], moved, `Ctrl+↓ 后应落到第 2 位：${after}`)
    assert.equal(mem[1], moved, `记忆未同步：${mem}`)
    assert.ok(live.includes('已移到第 2 位'), `播报缺失：${live}`)
    return true
  },
  true
)

await check(
  'Vue M3 动态注册落在记忆序列之后、设置吸底且不参与排序',
  vue,
  async () => {
    const mem = await evaluate(vue, uiOrderExpr)
    const result = JSON.parse(await evaluate(
      vue,
      `(async () => {
        const s = document.querySelector("rinova-devtools").shadowRoot
        window.__RINOVA_DEVTOOLS__.registerPlugin({
          id: "m3-late", title: "迟来面板", icon: "circle",
          render(el) { el.textContent = "late" }
        })
        await new Promise((r) => setTimeout(r, 200))
        const items = [...s.querySelectorAll(".rdt-rail__item")]
        return JSON.stringify({
          order: items.map((b) => b.dataset.plugin),
          settingsKey: items[items.length - 1].getAttribute("aria-keyshortcuts")
        })
      })()`
    ))
    assert.equal(result.settingsKey, null, '「设置」不应有排序快捷键')
    assert.deepEqual(result.order, [...mem, 'm3-late', 'settings'], `动态注册落位不符：${result.order}`)
    return true
  },
  true
)

await check(
  'Vue M3 恢复默认顺序、清除本工具数据，且无记忆时按钮禁用',
  vue,
  async () => {
    const first = JSON.parse(await evaluate(vue, `(async () => {
      const dt = window.__RINOVA_DEVTOOLS__
      const s = document.querySelector("rinova-devtools").shadowRoot
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
      dt.open("settings")
      await sleep(250)
      const row = [...s.querySelectorAll(".rdt-field")].find((el) => el.textContent.includes("面板顺序"))
      const reset = [...row.querySelectorAll("button")].find((b) => b.textContent === "恢复默认顺序")
      const wasEnabled = !reset.disabled
      reset.click()
      await sleep(100)
      const ui = JSON.parse(localStorage.getItem("polemoment-devtools:ui") || "{}")
      const order = [...s.querySelectorAll(".rdt-rail__item")].map((b) => b.dataset.plugin)
      const toast = [...s.querySelectorAll(".rdt-toast")].some((t) => t.textContent.includes("已恢复默认顺序"))
      const clear = [...s.querySelectorAll("button")].find((b) => b.textContent === "清除本工具数据")
      clear.click()
      await sleep(80)
      clear.click()
      await sleep(100)
      const memAfterClear = JSON.parse(localStorage.getItem("polemoment-devtools:ui") || "{}").pluginOrder ?? null
      return JSON.stringify({
        wasEnabled, memNull: ui.pluginOrder == null, toast,
        clearNull: memAfterClear === null,
        settingsLast: order[order.length - 1] === "settings"
      })
    })()`))
    // 重新渲染设置面板后（无排序记忆）：「恢复默认顺序」应禁用
    await vue.send('Page.reload')
    await waitFor(vue, 'document.querySelector("rinova-devtools")?.shadowRoot?.querySelector(".rdt-rail__item")')
    await new Promise((r) => setTimeout(r, 400))
    const disabled = await evaluate(vue, `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      window.__RINOVA_DEVTOOLS__.open("settings")
      await new Promise((r) => setTimeout(r, 250))
      const row = [...s.querySelectorAll(".rdt-field")].find((el) => el.textContent.includes("面板顺序"))
      return row ? [...row.querySelectorAll("button")].find((b) => b.textContent === "恢复默认顺序")?.disabled === true : "no row"
    })()`)
    first.resetDisabled = disabled
    return JSON.stringify(first)
  },
  JSON.stringify({ wasEnabled: true, memNull: true, toast: true, clearNull: true, settingsLast: true, resetDisabled: true })
)

await check(
  'Vue M3 网络列表与详情顶栏只显路径、URL 行给完整值',
  vue,
  `(async () => {
    await fetch("/api/users?rdt-path=1")
    await fetch("http://127.0.0.1:9/m3-cross?y=1").catch(() => null)
    await new Promise((r) => setTimeout(r, 300))
    const s = document.querySelector("rinova-devtools").shadowRoot
    window.__RINOVA_DEVTOOLS__.open("network")
    await new Promise((r) => setTimeout(r, 200))
    const cell = (tip) => [...s.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === tip)
    const same = cell(location.origin + "/api/users?rdt-path=1")
    const cross = cell("http://127.0.0.1:9/m3-cross?y=1")
    const cells = same?.textContent.trim() === "/api/users?rdt-path=1" && cross?.textContent.trim() === "/m3-cross?y=1"
    if (!cells) return JSON.stringify({ cells: false, tips: [...s.querySelectorAll(".rdt-net-url")].map((e) => e.dataset.tip).slice(-4) })
    same.closest("tr").click()
    await new Promise((r) => setTimeout(r, 200))
    const bar = s.querySelector(".rdt-detail__url")
    const barOk = bar?.textContent.trim() === "/api/users?rdt-path=1" && bar.dataset.tip === location.origin + "/api/users?rdt-path=1"
    const kv = s.querySelector(".rdt-detail .rdt-kv")
    const kvOk = kv?.querySelector(".rdt-kv__key")?.textContent === "URL" &&
      kv.querySelector(".rdt-kv__value")?.textContent.includes(location.origin + "/api/users?rdt-path=1") &&
      !!kv.querySelector("button")
    return JSON.stringify({ cells, barOk, kvOk })
  })()`,
  JSON.stringify({ cells: true, barOk: true, kvOk: true })
)

await check(
  'Vue M3 响应体 JSON 按格式化文本展示、无切换控件；非 JSON 原文',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const dt = window.__RINOVA_DEVTOOLS__
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    dt.open("network")
    await sleep(150)
    s.querySelector(".rdt-detail-bar__back")?.click()
    await sleep(150)
    const openRow = async (tip) => {
      s.querySelector(".rdt-detail-bar__back")?.click()
      await sleep(120)
      const cell = [...s.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === tip)
      cell.closest("tr").click()
      for (let i = 0; i < 15; i++) {
        await sleep(100)
        if (s.querySelector(".rdt-detail__url")?.dataset.tip === tip) return
      }
      throw new Error("详情未打开:" + tip)
    }
    const body = () => {
      const title = [...s.querySelectorAll(".rdt-detail__title")].find((el) => el.querySelector("span")?.textContent === "响应体")
      return { title, pre: title?.nextElementSibling }
    }
    await openRow(location.origin + "/api/users?rdt-path=1")
    const { title: t1, pre: p1 } = body()
    const pretty = Boolean(p1?.classList.contains("rdt-code-editor")) &&
      p1.querySelectorAll(".rdt-code-editor__line").length > 1 && p1.textContent.includes('"id"')
    const noSeg1 = !s.querySelector(".rdt-detail-pane .rdt-segmented")
    // 非 JSON 响应：原文、同样无切换控件
    await fetch("/vanilla.html")
    await sleep(250)
    await openRow(location.origin + "/vanilla.html")
    const { title: t2, pre: p2 } = body()
    const rawShown = Boolean(p2?.classList.contains("rdt-code-editor")) && p2.textContent.includes("<html")
    const noSeg2 = !s.querySelector(".rdt-detail-pane .rdt-segmented")
    return JSON.stringify({ pretty, noSeg1, rawShown, noSeg2 })
  })()`,
  JSON.stringify({ pretty: true, noSeg1: true, rawShown: true, noSeg2: true })
)

await check(
  'Vue M3 存储 Value 文本编辑保存、无切换控件',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const dt = window.__RINOVA_DEVTOOLS__
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    localStorage.setItem("m3-json", JSON.stringify({ a: 1, b: [2, 3] }))
    dt.open("storage")
    await sleep(250)
    s.querySelector(".rdt-detail-bar__back")?.click()
    await sleep(120)
    const row = [...s.querySelectorAll(".rdt-store-key")].find((el) => el.textContent === "m3-json")
    if (!row) return "行未出现:" + [...s.querySelectorAll(".rdt-store-key")].map((e) => e.textContent).join("|")
    row.closest("tr").click()
    for (let i = 0; i < 15 && !s.querySelector(".rdt-store-edit"); i++) await sleep(100)
    const edit = s.querySelector(".rdt-store-edit")
    const noSeg = !!edit && !edit.querySelector(".rdt-segmented")
    const area = edit?.querySelector("textarea")
    const jsonShown = !!area && JSON.parse(area.value).a === 1
    area.value = JSON.stringify({ a: 9 })
    area.dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    ;[...edit.querySelectorAll("button")].find((b) => b.textContent === "保存").click()
    await sleep(150)
    const saved = localStorage.getItem("m3-json") === JSON.stringify({ a: 9 })
    const toast = [...s.querySelectorAll(".rdt-toast")].some((t) => t.textContent === "已保存")
    localStorage.removeItem("m3-json")
    return JSON.stringify({ noSeg, jsonShown, saved, toast })
  })()`,
  JSON.stringify({ noSeg: true, jsonShown: true, saved: true, toast: true })
)

await check(
  'Vue M3 IMG 详情实机预览与失效兜底',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const dt = window.__RINOVA_DEVTOOLS__
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    for (const src of ["/api/pixel.png", "/api/broken.png"]) {
      const img = new Image()
      img.src = src
      document.body.append(img)
    }
    await sleep(500)
    dt.open("network")
    await sleep(200)
    // 叠放布局下详情打开时列表不在 DOM：先回列表
    s.querySelector(".rdt-detail-bar__back")?.click()
    await sleep(200)
    const openRow = async (tip) => {
      const cell = [...s.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === tip)
      if (!cell) return false
      cell.closest("tr").click()
      await sleep(500)
      return true
    }
    const ok = await openRow(location.origin + "/api/pixel.png")
    const prev = s.querySelector(".rdt-img-preview")
    const img = prev?.querySelector(".rdt-img-preview__img")
    const size = prev?.querySelector(".rdt-img-preview__size")?.textContent
    const openBtn = [...s.querySelectorAll(".rdt-detail__title button")].some((b) => b.getAttribute("aria-label") === "在新标签打开原图")
    const good = { ok, prev: !!prev, img: img?.naturalWidth ?? 0, size, openBtn }
    // 回列表再开下一条
    s.querySelector(".rdt-detail-bar__back")?.click()
    await sleep(200)
    const ok2 = await openRow(location.origin + "/api/broken.png")
    const fallback = s.querySelector(".rdt-img-preview__fallback")?.textContent.includes("图片无法预览") ?? false
    return JSON.stringify({ good, ok2, fallback })
  })()`,
  JSON.stringify({ good: { ok: true, prev: true, img: 1, size: "1 × 1 px", openBtn: true }, ok2: true, fallback: true })
)

await check(
  'Vue M3 重放编辑态：表单、GET 禁请求体、发送产生新条目',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const dt = window.__RINOVA_DEVTOOLS__
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    dt.open("network")
    await sleep(150)
    s.querySelector(".rdt-detail-bar__back")?.click()
    await sleep(150)
    const tip = location.origin + "/api/users?rdt-path=1"
    let cell
    for (let i = 0; i < 15 && !(cell = [...s.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === tip)); i++) await sleep(100)
    if (!cell) return JSON.stringify({ formOk: false, tips: [...s.querySelectorAll(".rdt-net-url")].map((e) => e.dataset.tip).slice(0, 6) })
    cell.closest("tr").click()
    for (let i = 0; i < 20 && ![...s.querySelectorAll(".rdt-detail-bar button")].some((b) => b.textContent === "调试"); i++) await sleep(100)
    const editBtn = [...s.querySelectorAll(".rdt-detail-bar button")].find((b) => b.textContent === "调试")
    if (!editBtn) return JSON.stringify({ formOk: false, bar: s.querySelector(".rdt-detail-bar")?.textContent })
    editBtn.click()
    await sleep(200)
    const fieldOf = (label) => [...s.querySelectorAll(".rdt-detail .rdt-field")].find((el) => el.textContent.includes(label))
    const methodSel = fieldOf("方法")?.querySelector(".rdt-select-trigger, select, [role='combobox']")
    const urlInput = fieldOf("URL")?.querySelector("input")
    const bodyArea = fieldOf("请求体")?.querySelector("textarea")
    const addHeader = [...s.querySelectorAll(".rdt-detail button")].find((b) => b.textContent === "+ 添加请求头")
    const cancel = [...s.querySelectorAll(".rdt-detail button")].find((b) => b.textContent === "取消")
    const sendBtn = [...s.querySelectorAll(".rdt-detail button")].find((b) => b.textContent === "发送")
    const formOk = !!(methodSel && urlInput && bodyArea && addHeader && cancel && sendBtn)
    if (!formOk) return JSON.stringify({ formOk })
    // 草稿：改成 GET + 换查询串 + 加请求头；GET 后请求体禁用
    urlInput.value = "/api/quotes?edited=1"
    urlInput.dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    addHeader.click()
    await sleep(60)
    const headerRows = [...s.querySelectorAll(".rdt-detail input")].filter((i) => i.placeholder === "key" || i.placeholder === "value")
    headerRows.find((i) => i.placeholder === "key").value = "x-m3"
    headerRows.find((i) => i.placeholder === "key").dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    headerRows.find((i) => i.placeholder === "value").value = "yes"
    headerRows.find((i) => i.placeholder === "value").dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    methodSel.click()
    await sleep(100)
    const option = [...s.querySelectorAll('[role="option"]')].find((o) => o.textContent === "GET")
    option.click()
    await sleep(100)
    const bodyDisabled = bodyArea.disabled || !!s.querySelector(".rdt-detail [class*='hint'], .rdt-detail .rdt-field__hint")
    sendBtn.click()
    await sleep(500)
    const newShown = s.querySelector(".rdt-detail__url")?.textContent.trim() === "/api/quotes?edited=1"
    // 发送后详情切到新条目；回到列表确认新行在列
    s.querySelector(".rdt-detail-bar__back")?.click()
    await sleep(200)
    const newCell = [...s.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === location.origin + "/api/quotes?edited=1")
    return JSON.stringify({ formOk, bodyDisabled, newRow: !!newCell, newShown })
  })()`,
  JSON.stringify({ formOk: true, bodyDisabled: true, newRow: true, newShown: true })
)

await check(
  'Vue M3 Escape 分层：编辑态先退编辑再关详情',
  vue,
  async () => {
    await evaluate(vue, `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      const dt = window.__RINOVA_DEVTOOLS__
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
      dt.open("network")
      await sleep(150)
      s.querySelector(".rdt-detail-bar__back")?.click()
      await sleep(150)
      const tip = location.origin + "/api/users?rdt-path=1"
      let cell
      for (let i = 0; i < 15 && !(cell = [...s.querySelectorAll(".rdt-net-url")].find((el) => el.dataset.tip === tip)); i++) await sleep(100)
      cell.closest("tr").click()
      for (let i = 0; i < 20 && ![...s.querySelectorAll(".rdt-detail-bar button")].some((b) => b.textContent === "调试"); i++) await sleep(100)
      ;[...s.querySelectorAll(".rdt-detail-bar button")].find((b) => b.textContent === "调试").click()
      await sleep(200)
      s.querySelector(".rdt-detail input")?.focus()
    })()`)
    const escape = async () => {
      for (const type of ['keyDown', 'keyUp']) {
        await vue.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      }
      await new Promise((r) => setTimeout(r, 120))
    }
    await escape()
    const backToReadonly = await evaluate(vue, `(() => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      const ok = !!s.querySelector(".rdt-detail__url") && ![...s.querySelectorAll(".rdt-detail-bar button")].find((b) => b.textContent === "发送")
      s.querySelector(".rdt-detail-bar__back")?.focus()
      return ok
    })()`)
    await escape()
    const closed = await evaluate(vue, `!document.querySelector("rinova-devtools").shadowRoot.querySelector(".rdt-detail__url")`)
    return backToReadonly && closed
  },
  true
)

await check(
  'Vue M3 主题×深浅实机切换、持久化与旧值迁移',
  vue,
  async () => {
    const apply = await evaluate(vue, `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      const dt = window.__RINOVA_DEVTOOLS__
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
      dt.open("settings")
      await sleep(150)
      const group = s.querySelector(".rdt-theme-presets")
      const swatch = (id) => group.querySelector('button[data-theme-id="' + id + '"]')
      const swatchOk = ["default", "emerald", "violet", "amber", "slate", "emerald-dark", "amber-light"].every((id) => !!swatch(id))
      swatch("slate").click()
      await sleep(100)
      const themeApplied = s.querySelector(".rdt-root").dataset.theme === "slate"
      const seg = [...s.querySelectorAll(".rdt-segmented")].find((el) => [...el.querySelectorAll(".rdt-segmented__item")].some((i) => i.textContent === "跟随系统"))
      seg.querySelector('.rdt-segmented__item[data-value="light"]').click()
      await sleep(100)
      const baseLight = s.querySelector(".rdt-root").dataset.themeBase === "light"
      // 旧格式自定义主题（只带 dark 一侧）：选中后切浅色回退默认渲染且主题保持选中
      swatch("emerald-dark").click()
      await sleep(100)
      const kept = s.querySelector(".rdt-root").dataset.theme === "emerald-dark" && s.querySelector(".rdt-root").dataset.themeBase === "light"
      return JSON.stringify({ swatchOk, themeApplied, baseLight, kept })
    })()`)
    // 侧栏太阳 / 月亮按钮只切深浅
    const moon = await evaluate(vue, `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      s.querySelector(".rdt-rail__theme").click()
      await new Promise((r) => setTimeout(r, 100))
      return JSON.stringify({ theme: s.querySelector(".rdt-root").dataset.theme, base: s.querySelector(".rdt-root").dataset.themeBase })
    })()`)
    // 旧 theme 值迁移：写入 theme:'dark' 刷新后应用深色
    await evaluate(vue, `localStorage.setItem("polemoment-devtools:ui", JSON.stringify({ theme: "dark" }))`)
    await vue.send('Page.reload')
    await waitFor(vue, 'document.querySelector("rinova-devtools")?.shadowRoot?.querySelector(".rdt-rail__item")')
    await new Promise((r) => setTimeout(r, 400))
    const migrated = await evaluate(vue, `(() => { const s = document.querySelector("rinova-devtools").shadowRoot; return JSON.stringify({ theme: s.querySelector(".rdt-root").dataset.theme, base: s.querySelector(".rdt-root").dataset.themeBase }) })()`)
    return JSON.stringify({ apply: JSON.parse(apply), moon: JSON.parse(moon), migrated: JSON.parse(migrated) })
  },
  JSON.stringify({
    apply: { swatchOk: true, themeApplied: true, baseLight: true, kept: true },
    moon: { theme: 'emerald-dark', base: 'dark' },
    migrated: { theme: 'dark' }
  })
)

await check(
  'Vue M3 控制台对象不塌缩为 [object Object]',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const dt = window.__RINOVA_DEVTOOLS__
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    console.log("m3-obj", { deep: { x: 1 } }, [1, 2])
    dt.open("console")
    await sleep(200)
    const row = [...s.querySelectorAll(".rdt-logrow")].find((el) => el.textContent.includes("m3-obj"))
    const rowText = row?.textContent ?? ""
    return rowText.includes("deep") && !rowText.includes("[object Object]")
  })()`,
  true
)

await check(
  'Vue M3 跟随系统实时切换深浅',
  vue,
  async () => {
    await evaluate(vue, `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      window.__RINOVA_DEVTOOLS__.open("settings")
      await new Promise((r) => setTimeout(r, 250))
      const seg = [...s.querySelectorAll(".rdt-segmented")].find((el) => [...el.querySelectorAll(".rdt-segmented__item")].some((i) => i.textContent === "跟随系统"))
      seg.querySelector('.rdt-segmented__item[data-value="auto"]').click()
      await new Promise((r) => setTimeout(r, 100))
    })()`)
    await vue.send('Page.bringToFront')
    const media = (value) => vue.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] })
    const state = () => evaluate(vue, `(() => { const s = document.querySelector("rinova-devtools").shadowRoot; return JSON.stringify({ theme: s.querySelector(".rdt-root").dataset.theme, mq: matchMedia("(prefers-color-scheme: dark)").matches }) })()`)
    await media('light')
    await new Promise((r) => setTimeout(r, 500))
    const light = JSON.parse(await state())
    await media('dark')
    await new Promise((r) => setTimeout(r, 500))
    const dark = JSON.parse(await state())
    await media('')
    assert.equal(light.mq, false, '模拟浅色未生效于 matchMedia')
    assert.equal(dark.mq, true, '模拟深色未生效于 matchMedia')
    assert.equal(light.theme, 'light', `auto 应跟随系统浅色：${light.theme}`)
    assert.equal(dark.theme, 'dark', `auto 应跟随系统深色：${dark.theme}`)
    return true
  },
  true
)

await check(
  'Vue M3 面板操作不产生 ResizeObserver loop 日志',
  vue,
  `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const dt = window.__RINOVA_DEVTOOLS__
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    dt.open("console")
    await sleep(200)
    const bad = [...s.querySelectorAll(".rdt-logrow")].filter((el) => el.textContent.includes("ResizeObserver"))
    return bad.length === 0
  })()`,
  true
)

for (const [name, entry] of [['Vanilla', 'native'], ['Vue', 'vue'], ['React', 'react']]) {
  const page = await openPage(`${origin}/components-${entry}.html`)
  await waitFor(page, 'document.querySelector("rinova-devtools")?.shadowRoot?.querySelector("tbody tr")')
  await page.send('Page.bringToFront')
  await check(`${name} DevTools 组件页：分类插件、筛选和浮层`, page, `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const until = async (condition) => {
      for (let i = 0; i < 30 && !condition(); i++) await frame()
      if (!condition()) throw new Error("请求诊断案例未更新到预期状态")
    }
    const plugin = (category) => s.querySelector('.rdt-plugin-view[data-plugin="components-' + category + '"]')
    const rail = (category) => s.querySelector('.rdt-rail__item[data-plugin="components-' + category + '"]')
    const view = plugin("diagnostics")
    const rows = () => [...view.querySelectorAll("tbody tr")].map((row) => row.cells[0].textContent)
    await until(() => rows().length === 3)
    const header = view.querySelector("th")
    const lastCell = view.querySelector("tbody tr:last-child td")
    const sortMark = view.querySelector(".rdt-table__sort")
    const grips = view.querySelector(".rdt-table__grips")
    const headGroup = view.querySelector("thead")
    const tableStyles = Boolean(grips)
      && getComputedStyle(grips).position === "sticky"
      && Number(getComputedStyle(grips).zIndex) > Number(getComputedStyle(headGroup).zIndex || 0)
      && getComputedStyle(header).zIndex === "auto"
      && getComputedStyle(lastCell).borderBottomWidth === "0px"
      && Boolean(sortMark)
      && !header.textContent.includes("↑")
      && !header.textContent.includes("↓")
    const scroller = view.querySelector(".rdt-table__scroller") || view.querySelector(".rdt-table")
    const tableScroll = scroller.scrollHeight > scroller.clientHeight
      && getComputedStyle(header).position === "sticky"
    const body = s.querySelector(".rdt-content__body")
    const bar = s.querySelector(".rdt-statusbar")
    const footerClip = getComputedStyle(body).overflow !== "visible"
      && Number(getComputedStyle(bar).zIndex) >= 1
      && Math.round(body.getBoundingClientRect().bottom) <= Math.round(bar.getBoundingClientRect().top) + 1
    view.querySelector('th button[data-sort-key="duration"]').click()
    await until(() => rows()[0] === "/api/summary")
    const sorted = view.querySelector('th button[data-sort-key="duration"] .rdt-table__sort')?.getAttribute("data-dir")
    view.querySelector(".rdt-select-trigger").click()
    ;[...s.querySelectorAll('.rdt-select-popup [role="option"]')].find((option) => option.textContent === "失败").click()
    await until(() => rows().length === 1 && rows()[0] === "/api/quotes")
    const input = view.querySelector('input[type="search"]')
    input.value = "/api/users"
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    await until(() => rows()[0] === "没有匹配的请求")
    input.value = "/api/quotes"
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    await until(() => rows().length === 1 && rows()[0] === "/api/quotes")
    view.querySelector(".rdt-dialog-trigger > button").click()
    const dialog = s.querySelector("dialog.rdt-dialog[open]") || s.querySelector(".rdt-dialog.is-page")
    const details = dialog?.open && dialog.textContent.includes("/api/quotes") && !dialog.textContent.includes("/api/users")
    dialog?.querySelector("footer button")?.click()
    ;[...view.querySelectorAll("button")].find((button) => button.textContent === "重置筛选").click()
    await until(() => rows().length === 3)
    const tabs = [...view.querySelectorAll('[role="tab"]')]
    tabs[1].click()
    const tabDemo = view.querySelector('[role="tabpanel"]:not([hidden])').textContent.includes("本地示例数据")
    tabs[0].click()
    rail("form").click()
    const form = plugin("form")
    await until(() => form.classList.contains("is-active") && form.querySelector('[role="switch"]'))
    const toggle = form.querySelector('[role="switch"]')
    const formExtras = Boolean(form.querySelector("textarea.rdt-textarea"))
      && Boolean(form.querySelector(".rdt-tag"))
      && Boolean(form.querySelector(".rdt-segmented"))
      && Boolean(form.querySelector(".rdt-input-wrap"))
    toggle.click()
    rail("overlays").click()
    const overlays = plugin("overlays")
    await until(() => overlays.classList.contains("is-active") && overlays.querySelector("pre code"))
    const token = overlays.querySelector(".rdt-code-token--key, .rdt-code-token--string")
    const probe = document.createElement("span")
    overlays.append(probe)
    probe.style.color = token?.classList.contains("rdt-code-token--key") ? "var(--rdt-syn-key)" : "var(--rdt-syn-string)"
    const synColor = Boolean(token) && getComputedStyle(token).color === getComputedStyle(probe).color
    probe.remove()
    const defaultEmpty = [...overlays.querySelectorAll(".rdt-empty")].find((el) => !el.classList.contains("rdt-empty--compact"))
    const compactEl = overlays.querySelector(".rdt-empty--compact")
    const compactEmpty = Boolean(compactEl && defaultEmpty)
      && compactEl.getBoundingClientRect().height < defaultEmpty.getBoundingClientRect().height
      && getComputedStyle(compactEl).minHeight !== "130px"
    ;[...overlays.querySelectorAll("button")].find((button) => button.textContent === "查看属性").click()
    const popover = s.querySelector(".rdt-popover")
    return details && tabDemo && tableStyles && (sorted === "asc" || sorted === "desc")
      && tableScroll && footerClip && formExtras && synColor && compactEmpty
      && !view.classList.contains("is-active")
      && !form.classList.contains("is-active")
      && s.querySelectorAll('.rdt-rail__item[data-plugin^="components-"]').length === 3
      && input.value === ""
      && toggle.getAttribute("aria-checked") === "false"
      && form.querySelectorAll("fieldset").length === 2
      && Boolean(overlays.querySelector("pre code"))
      && Boolean(popover?.textContent.includes("本地示例数据"))
  })()`, true)

  // 交互设计 6.8 第 1 条：没有齿轮按钮；右键与表头键盘（Shift+F10 / 菜单键）是列设置入口
  await check(`${name} Table 列设置入口：无按钮，右键与表头键盘打开，焦点还原`, page, async () => {
    const query = (code) => evaluate(page, `(() => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      const view = s.querySelector('[data-plugin="components-diagnostics"].rdt-plugin-view')
      const heads = () => [...view.querySelector('.rdt-table').querySelectorAll('thead th[data-key]')]
      // 列默认可排序（sortable !== false），示例表三列均可排序；取最后一列做键盘目标
      const plain = () => heads().at(-1)
      const menu = () => s.querySelector('.rdt-table__column-menu')
      const option = () => menu()?.querySelector('input[type="checkbox"]')
      ${code}
    })()`)
    const key = async (value, code = value, modifiers = 0) => {
      const windowsVirtualKeyCode = { Escape: 27, F10: 121, ContextMenu: 93, ArrowRight: 39, Home: 36 }[code]
      for (const type of ['keyDown', 'keyUp']) {
        await page.send('Input.dispatchKeyEvent', { type, key: value, code, modifiers, windowsVirtualKeyCode })
      }
    }
    assert.equal(await query(`
      s.querySelector('.rdt-rail__item[data-plugin="components-diagnostics"]').click()
      return !view.querySelector('button[aria-label="列设置"]') && heads().length > 1
        && heads().every((th) => th.getAttribute('aria-description') === '右键或 Shift+F10 打开列设置')
        && Boolean(plain())
    `), true, '无列设置按钮，表头带 aria-description')
    assert.equal(await query(`
      const th = heads()[0]
      const box = th.getBoundingClientRect()
      th.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, clientX: box.left + 8, clientY: box.top + 8 }))
      return Boolean(menu()) && s.activeElement === option()
    `), true, '右键表头打开列设置')
    await key('Escape')
    assert.equal(await query('return !menu()'), true, 'Escape 关闭右键打开的列设置')
    const steps = await query('heads()[0].focus(); return heads().indexOf(plain())')
    await key('Home')
    for (let i = 0; i < steps; i++) await key('ArrowRight')
    assert.equal(await query('return s.activeElement === plain()'), true, '方向键可到达目标列表头')
    for (const [value, modifiers] of [['F10', 8], ['ContextMenu', 0]]) {
      await key(value, value, modifiers)
      assert.equal(await query('return s.activeElement === option()'), true, value)
      await key('Escape')
      assert.equal(await query('return !menu() && s.activeElement === plain()'), true, `${value} 后 Escape 还原表头焦点`)
    }
    return true
  }, true)

  await check(`${name} DevTools 组件页：第二批组件能力`, page, `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const until = async (condition) => {
      for (let i = 0; i < 40 && !condition(); i++) await frame()
      if (!condition()) throw new Error("第二批组件案例未更新到预期状态")
    }
    const plugin = (category) => s.querySelector('.rdt-plugin-view[data-plugin="components-' + category + '"]')
    const rail = (category) => s.querySelector('.rdt-rail__item[data-plugin="components-' + category + '"]')

    rail("diagnostics").click()
    const view = plugin("diagnostics")
    await until(() => view.classList.contains("is-active") && view.querySelector("tbody tr"))
    const pathHeader = [...view.querySelectorAll("th")].find((header) => header.textContent.includes("请求路径"))
    const keyColReadable = pathHeader.getBoundingClientRect().width >= 150
    const headBox = pathHeader.getBoundingClientRect()
    pathHeader.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: headBox.x + 10, clientY: headBox.y + 10 }))
    await until(() => s.querySelector(".rdt-table__column-menu"))
    const menu = s.querySelector(".rdt-table__column-menu")
    const statusBox = [...menu.querySelectorAll("input[type=checkbox]")].find((box) => (box.closest("label")?.textContent || box.getAttribute("aria-label") || "").includes("状态码"))
    statusBox.click()
    await until(() => ![...view.querySelectorAll("thead .rdt-table__title")].some((title) => title.textContent === "状态码"))
    const hiddenOk = ![...view.querySelectorAll("thead .rdt-table__title")].some((title) => title.textContent === "状态码")
      && [...view.querySelectorAll("thead .rdt-table__title")].some((title) => title.textContent === "请求路径")
    const livePath = [...view.querySelectorAll("th")].find((header) => header.textContent.includes("请求路径"))
    const resizer = view.querySelector('.rdt-table__resizer[data-key="path"]')
    const startWidth = livePath.getBoundingClientRect().width
    const startX = resizer.getBoundingClientRect().x
    resizer.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, clientX: startX, clientY: 0 }))
    window.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: startX + 80, clientY: 0 }))
    window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: startX + 80, clientY: 0 }))
    await frame()
    const resized = livePath.getBoundingClientRect().width >= startWidth + 70
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))

    rail("form").click()
    const form = plugin("form")
    await until(() => form.classList.contains("is-active") && form.querySelector('[aria-label="只读标题"]'))
    const readonlyInput = form.querySelector('[aria-label="只读标题"]')
    const disabledInput = form.querySelector('[aria-label="禁用输入"]')
    const readonlySwitch = form.querySelector('[aria-label="只读开关"]')
    const beforeSwitch = readonlySwitch.getAttribute("aria-checked")
    readonlySwitch.click()
    // M1：禁用要明显停用（透明度低于 1、not-allowed），只读保持可读（透明度 1）；Textarea 共用同一套规则
    const probe = document.createElement("textarea")
    probe.className = "rdt-textarea"
    probe.disabled = true
    form.append(probe)
    const disabledStyle = getComputedStyle(disabledInput)
    const readonlyStyle = getComputedStyle(readonlyInput)
    const textareaStyle = getComputedStyle(probe)
    const disabledLook = parseFloat(disabledStyle.opacity) < 0.9
      && disabledStyle.cursor === "not-allowed"
      && parseFloat(readonlyStyle.opacity) === 1
      && parseFloat(textareaStyle.opacity) < 0.9
      && textareaStyle.cursor === "not-allowed"
    probe.remove()
    const formLock = readonlyInput.readOnly && !readonlyInput.disabled
      && disabledInput.disabled
      && disabledLook
      && readonlySwitch.getAttribute("aria-checked") === beforeSwitch
    const readonlySelect = form.querySelector('[aria-label="只读状态"], [aria-label^="只读状态:"]')
    const beforeSelect = readonlySelect.textContent
    readonlySelect.click()
    await until(() => s.querySelector('.rdt-select-popup [role="option"]'))
    ;[...s.querySelectorAll('.rdt-select-popup [role="option"]')].find((option) => option.textContent === "失败").click()
    await frame()
    const selectLocked = readonlySelect.getAttribute("aria-expanded") === "true"
      && readonlySelect.textContent === beforeSelect
    readonlySelect.click()

    rail("overlays").click()
    const overlays = plugin("overlays")
    await until(() => overlays.classList.contains("is-active") && overlays.querySelector(".rdt-date-trigger"))
    const dayPicker = [...overlays.querySelectorAll(".rdt-date-trigger")].find((el) => {
      const label = el.getAttribute("aria-label") || ""
      return label.startsWith("选择日期") && !label.includes("范围")
    })
    dayPicker.click()
    await until(() => s.querySelector(".rdt-calendar [data-date]"))
    const blocked = s.querySelector('[data-date="2020-01-04"]').disabled
      && s.querySelector('[data-date="2020-01-21"]').disabled
      && !s.querySelector('[data-date="2020-01-10"]').disabled
    s.querySelector(".rdt-calendar__title").click()
    await until(() => s.querySelector("[data-month]"))
    s.querySelector(".rdt-calendar__title").click()
    await until(() => s.querySelector("[data-year]"))
    const yearBlocked = s.querySelector('[data-year="2019"]').disabled
    s.querySelector('[data-year="2020"]').click()
    await until(() => s.querySelector("[data-month]"))
    s.querySelector('[data-month="0"]').click()
    await until(() => s.querySelector('[data-date="2020-01-12"]'))
    s.querySelector('[data-date="2020-01-12"]').click()
    await until(() => dayPicker.getAttribute("aria-expanded") === "false")
    const picked = (dayPicker.getAttribute("aria-label") || "").includes("2020-01-12")
      && dayPicker.getAttribute("aria-expanded") === "false"

    const json = [...overlays.querySelectorAll(".rdt-json-view")].find((el) => el.classList.contains("is-paged"))
      || [...overlays.querySelectorAll(".rdt-json-view")].find((el) => el.querySelector(".rdt-json-view__footer .rdt-json-view__pager"))
    if (json && !json.classList.contains("is-paged")) {
      const branch = json.querySelector("details")
      if (branch && !branch.open) {
        branch.open = true
        branch.dispatchEvent(new Event("toggle"))
        await frame()
      }
    }
    const pagedView = [...overlays.querySelectorAll(".rdt-json-view")].find((el) => el.classList.contains("is-paged"))
    const footer = pagedView.querySelector(".rdt-json-view__footer")
    const jsonBox = pagedView.getBoundingClientRect()
    const footBox = footer.getBoundingClientRect()
    const scrollHost = pagedView.closest(".rdt-layout-scroll")
    const scrollBox = scrollHost ? scrollHost.getBoundingClientRect() : null
    const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const pagerVisible = !footer.hidden
      && footBox.height > 0
      && footBox.top >= jsonBox.top - 1
      && footBox.bottom <= jsonBox.bottom + 2
      // M2：自适应高度的滚动区里保留 20rem 上限，分页条不被推出可视区
      && jsonBox.height > 0 && jsonBox.height <= 20 * remPx + 2
      // 分页条滚入后须完整落在滚动区可视范围内（见下方 pagerInScroll）
    if (scrollHost) {
      footer.scrollIntoView({ block: "nearest" })
      await frame()
    }
    const footNow = footer.getBoundingClientRect()
    const scrollNow = scrollHost ? scrollHost.getBoundingClientRect() : null
    const pagerInScroll = !scrollNow
      || (footNow.top >= scrollNow.top - 1 && footNow.bottom <= scrollNow.bottom + 1)
    const valueBtn = [...overlays.querySelectorAll("button")].find((button) => button.textContent === "复制值" || button.getAttribute("aria-label") === "复制值")
    const pathBtn = [...overlays.querySelectorAll("button")].find((button) => button.textContent === "复制路径" || button.getAttribute("aria-label") === "复制路径")
    const labeled = Boolean(valueBtn && pathBtn && valueBtn !== pathBtn)
    const copied = []
    const originalCopy = navigator.clipboard.writeText
    navigator.clipboard.writeText = async (text) => { copied.push(text) }
    valueBtn.click()
    pathBtn.click()
    await frame()
    const copiedOk = copied.length === 2 && copied[0] !== copied[1]
    const folded = overlays.querySelector(".rdt-json-view__text.is-folded")
    const longFolded = Boolean(folded) && folded.getBoundingClientRect().height > 0
      && folded.getBoundingClientRect().height < 80
      && folded.getBoundingClientRect().height < jsonBox.height

    const confirmBtn = overlays.querySelector('button[aria-label="危险操作"]')
    confirmBtn.click()
    await frame()
    const armed = confirmBtn.dataset.armed === "true" && confirmBtn.getAttribute("aria-label") === "确认执行？"
      && !overlays.textContent.includes("已确认执行")
    confirmBtn.click()
    await until(() => overlays.textContent.includes("已确认执行"))

    const editor = overlays.querySelector('[aria-label="长代码"]').closest(".rdt-code-editor")
    const notice = editor.querySelector(".rdt-code-editor__notice")
    const search = editor.querySelector("input")
    const copyBtn = [...editor.querySelectorAll("button")].find((button) => button.textContent.includes("复制代码"))
    const prevBtn = editor.querySelector('[aria-label="上一个结果"]')
    const copyH = copyBtn.getBoundingClientRect().height
    const prevH = prevBtn.getBoundingClientRect().height
    const wrapH = (search.closest(".rdt-input-wrap") || search).getBoundingClientRect().height
    const toolbarEven = Math.abs(copyH - prevH) <= 2 && Math.abs(wrapH - copyH) <= 4
    const beforeCopy = copied.length
    copyBtn.click()
    await frame()
    navigator.clipboard.writeText = originalCopy
    const editorReady = notice && !notice.hidden && notice.textContent.includes("内容较大，已用纯文本展示")
      && !search.hidden && !search.disabled && copied.length === beforeCopy + 1 && toolbarEven

    return keyColReadable && hiddenOk && resized && formLock && selectLocked
      && blocked && yearBlocked && picked
      && labeled && copiedOk && pagerVisible && pagerInScroll && longFolded
      && armed && overlays.textContent.includes("已确认执行")
      && editorReady
  })()`, true)

  await check(`${name} S6 JsonView 翻页保持分页条位置并重置树区滚动`, page, `(async () => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    const view = s.querySelector('.rdt-plugin-view[data-plugin="components-overlays"]')
    const json = view.querySelector('.rdt-json-view.is-paged')
    const tree = json.querySelector('.rdt-json-view__tree')
    const footer = json.querySelector('.rdt-json-view__footer')
    const before = footer.getBoundingClientRect()
    const height = json.getBoundingClientRect().height
    tree.scrollTop = 60
    if (tree.scrollTop <= 0) return '第一页树区应可滚动'
    footer.querySelector('button:last-child').click()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const next = footer.getBoundingClientRect()
    if (Math.abs(before.top - next.top) > 1 || Math.abs(height - json.getBoundingClientRect().height) > 1) {
      return '翻页前后分页条或 JsonView 高度变了'
    }
    const reset = tree.scrollTop === 0 && footer.textContent.includes('101')
    footer.querySelector('button:nth-last-child(2)').click()
    return reset && tree.scrollTop === 0 && Math.abs(before.bottom - footer.getBoundingClientRect().bottom) <= 1
  })()`, true)

  await check(`${name} S6 JsonView 分页填满定高的 ScrollArea 和 Splitter`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    const scroll = s.querySelector('[aria-label="定高 JSON 滚动区"]')
    const split = s.querySelector('.gallery-json-split .rdt-splitter__pane')
    for (const [host, height] of [[scroll, 420], [split, 155]]) {
      const json = host.querySelector('.rdt-json-view.is-paged')
      const footer = json.querySelector('.rdt-json-view__footer').getBoundingClientRect()
      const box = host.getBoundingClientRect()
      if (Math.abs(box.height - height) > 1 || Math.abs(json.getBoundingClientRect().height - box.height) > 1
        || Math.abs(footer.bottom - box.bottom) > 1 || host.scrollHeight > host.clientHeight + 1) {
        return JSON.stringify({ host: host.className, height: box.height, json: json.getBoundingClientRect().height })
      }
    }
    return true
  })()`, true)

  // 补充缺口：翻页后重查 M2 的 20rem 上限、分页条可视与页码前进，并确认 U1 的文档流
  // JsonView 高度规则没有被分页规则覆盖成 0（单独成项，失败时能定位到分页 / M2 / U1）。
  await check(`${name} JsonView 翻页回归：M2 20rem 上限与 U1 文档流高度不回退`, page, `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const until = async (condition) => {
      for (let i = 0; i < 40 && !condition(); i++) await frame()
      if (!condition()) throw new Error("JsonView 分页回归夹具未就绪")
    }
    s.querySelector('.rdt-rail__item[data-plugin="components-overlays"]').click()
    const view = s.querySelector('.rdt-plugin-view[data-plugin="components-overlays"]')
    await until(() => view.classList.contains("is-active") && view.querySelector(".rdt-json-view.is-paged"))
    const json = view.querySelector(".rdt-json-view.is-paged")
    const tree = json.querySelector(".rdt-json-view__tree")
    const footer = json.querySelector(".rdt-json-view__footer")
    const scrollHost = json.closest(".rdt-layout-scroll")
    const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const box = () => ({
      json: json.getBoundingClientRect(),
      footer: footer.getBoundingClientRect(),
      scroll: scrollHost ? scrollHost.getBoundingClientRect() : null
    })
    const status = () => footer.textContent
    const before = box()
    const beforeStatus = status()
    const beforeFirst = tree.querySelector(".rdt-json-view__leaf")?.textContent
    footer.querySelector("button:last-child").click()
    await frame()
    const after = box()
    const advanced = status() !== beforeStatus
      && tree.querySelector(".rdt-json-view__leaf")?.textContent !== beforeFirst
    // M2：滚动区内分页 JsonView 翻页后仍不超过 20rem，高度不跳
    const capped = after.json.height > 0 && after.json.height <= 20 * remPx + 2
      && Math.abs(after.json.height - before.json.height) <= 1
    const footerInJson = after.footer.top >= after.json.top - 1 && after.footer.bottom <= after.json.bottom + 1
    const footerInScroll = !after.scroll
      || (after.footer.top >= after.scroll.top - 1 && after.footer.bottom <= after.scroll.bottom + 1)
    // U1：同一面板里的文档流（非分页）JsonView 仍有内容高度，没有被分页定高规则压成 0
    const plain = [...view.querySelectorAll(".rdt-json-view:not(.is-paged)")]
      .find((el) => el.getBoundingClientRect().height > 0)
    const u1 = Boolean(plain) && plain.getBoundingClientRect().height > 20
    footer.querySelector("button:nth-last-child(2)").click()
    await frame()
    const restored = status() === beforeStatus && Math.abs(box().json.height - before.json.height) <= 1
    return advanced && capped && footerInJson && footerInScroll && u1 && restored
      ? true
      : JSON.stringify({ advanced, capped, footerInJson, footerInScroll, u1, restored,
        before: before.json.height, after: after.json.height, plain: plain?.getBoundingClientRect().height })
  })()`, true)

  // 宽度随当前可见文案自适应，不按两段文案中较宽者预留（form-controls.ts）
  await check(`${name} S2 Button 待确认切换文案与警示色，恢复后宽度还原`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    const button = s.querySelector('.rdt-plugin-view[data-plugin="components-overlays"] button[aria-label="危险操作"]')
    const width = button.getBoundingClientRect().width
    button.click()
    const armed = button.dataset.armed === 'true' && button.getAttribute('aria-label') === '确认执行？'
      && button.textContent.includes('确认执行？')
    const armedWidth = button.getBoundingClientRect().width
    button.click()
    return armed && width > 0 && armedWidth > 0
      && Math.abs(button.getBoundingClientRect().width - width) < 0.5
  })()`, true)

  await check(`${name} S1 只读控件轮廓、光标、透明度与文字色`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="components-form"]').click()
    const form = s.querySelector('.rdt-plugin-view[data-plugin="components-form"]')
    const find = (selector) => form.querySelector(selector)
    const choice = (type, readonly) => find('.rdt-choice' + (readonly ? '.is-readonly' : ':not(.is-readonly)') + ' input[type="' + type + '"]')
    const tests = [
      ['Input', find('[aria-label="只读标题"]'), find('[aria-label="可清除筛选"]'), 'text'],
      ['Textarea', find('[aria-label="只读备注"]'), find('[aria-label="备注"]'), 'text'],
      ['Select', find('[aria-label="只读状态"]'), s.querySelector('[aria-label="请求状态"]'), 'default'],
      ['MultiSelect', find('[aria-label="只读多选"]'), find('[aria-label="选择多个环境"]'), 'default'],
      ['DatePicker', find('[aria-label^="只读日期"]'), s.querySelector('[aria-label^="选择日期:"]'), 'default'],
      ['Segmented', find('[aria-label="只读分段"]'), find('[aria-label="视图"]'), 'default'],
      ['Switch', find('[aria-label="只读开关"]'), find('[aria-label="详细日志"]'), 'default'],
      ['Checkbox', choice('checkbox', true), choice('checkbox', false), 'default'],
      ['Radio', choice('radio', true), choice('radio', false), 'default']
    ]
    for (const [name, control, normal, cursor] of tests) {
      if (!control || !normal) return name + ' 缺少真实组件实例'
      const visual = getComputedStyle(control)
      const colorControl = (el) => el.closest('.rdt-choice')?.lastElementChild ?? el.querySelector('.rdt-segmented__item') ?? el
      if ((name === 'Switch' ? visual.outlineStyle : visual.borderTopStyle) !== 'dashed'
        || visual.cursor !== cursor || visual.opacity !== '1'
        || getComputedStyle(colorControl(control)).color !== getComputedStyle(colorControl(normal)).color) return name + ' 样式不符'
      const row = control.closest('.rdt-choice')
      if (row && getComputedStyle(row).cursor !== 'default') return name + ' 标签光标不符'
    }
    return [...find('[aria-label="只读分段"]').querySelectorAll('button')].every((item) => getComputedStyle(item).cursor === 'default')
  })()`, true)

  await check(`${name} S1 只读选择与日期面板有提示且选项不能改值`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    for (const [label, popupSelector, optionSelector] of [
      ['只读状态', '.rdt-select-popup', '[role="option"][aria-selected="false"]'],
      ['只读多选', '.rdt-select-popup', '[role="option"][aria-selected="false"]'],
      ['只读日期', '.rdt-calendar', '[data-date]:not([aria-pressed="true"]):not(:disabled)']
    ]) {
      const trigger = s.querySelector('[aria-label^="' + label + '"]')
      const before = trigger.textContent
      trigger.click()
      const popup = s.querySelector(popupSelector)
      const entry = popup?.querySelector(optionSelector)
      const notice = popup?.firstElementChild
      if (!entry || notice.textContent !== '只读' || notice.hidden || getComputedStyle(entry).cursor !== 'default') {
        trigger.click()
        return label + ' 提示或选项样式不符'
      }
      entry.click()
      if (trigger.textContent !== before || trigger.getAttribute('aria-expanded') !== 'true') return label + ' 只读仍可改值'
      trigger.click()
    }
    return true
  })()`, true)

  // 补充缺口：只读与禁用同时设置时只按禁用显示，不画虚线（交互设计 2.7 / 设计规范 3.8）。
  await check(`${name} S1 只读与禁用同时设置只按禁用显示`, page, `(() => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="components-form"]').click()
    const form = s.querySelector('.rdt-plugin-view[data-plugin="components-form"]')
    const make = (tag, cls, setup) => {
      const el = document.createElement(tag)
      el.className = cls
      if (setup) setup(el)
      form.append(el)
      made.push(el)
      return el
    }
    const made = []
    try {
      // 原生输入类：同时设置 readonly 与 disabled 时的真实 DOM 组合
      const input = make("input", "rdt-input", (el) => { el.readOnly = true; el.disabled = true })
      const textarea = make("textarea", "rdt-textarea", (el) => { el.readOnly = true; el.disabled = true })
      const inputStyle = getComputedStyle(input)
      const textareaStyle = getComputedStyle(textarea)
      const nativeCombined = inputStyle.borderTopStyle !== "dashed" && textareaStyle.borderTopStyle !== "dashed"
        && inputStyle.cursor === "not-allowed" && textareaStyle.cursor === "not-allowed"
        && parseFloat(inputStyle.opacity) === 0.55 && parseFloat(textareaStyle.opacity) === 0.55
      // 日期触发器：禁用时只走禁用外观，不画只读虚线；透明度用禁用档
      const date = make("button", "rdt-btn rdt-date-trigger", (el) => { el.disabled = true; el.textContent = "请选择日期" })
      const dateStyle = getComputedStyle(date)
      const dateDisabled = dateStyle.borderTopStyle !== "dashed" && dateStyle.cursor === "not-allowed"
        && parseFloat(dateStyle.opacity) < 0.9
      // 真实组件「禁用分段」同时 disabled + readonly：组与项都只按禁用显示
      const group = s.querySelector('[aria-label="禁用分段"]')
      const segmented = Boolean(group) && getComputedStyle(group).borderTopStyle !== "dashed"
        && getComputedStyle(group).opacity === "0.55"
        && [...group.querySelectorAll("button")].every((item) => item.disabled && getComputedStyle(item).opacity === "1")
      return nativeCombined && dateDisabled && segmented
        ? true
        : JSON.stringify({ nativeCombined, dateDisabled, segmented,
          input: [inputStyle.borderTopStyle, inputStyle.cursor, inputStyle.opacity],
          textarea: [textareaStyle.borderTopStyle, textareaStyle.cursor, textareaStyle.opacity],
          date: [dateStyle.borderTopStyle, dateStyle.cursor, dateStyle.opacity] })
    } finally {
      made.forEach((el) => el.remove())
    }
  })()`, true)

  await check(`${name} DatePicker 禁用触发器透明度为 0.55，内部不重复淡化`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    const problems = []
    for (const label of ['禁用日期', '禁用且只读日期']) {
      const trigger = s.querySelector('button[aria-label^="' + label + '"]')
      const style = getComputedStyle(trigger)
      if (!trigger.disabled || style.opacity !== '0.55' || style.borderTopStyle === 'dashed'
        || [...trigger.querySelectorAll('.rdt-date-trigger__label, .rdt-icon')].some((child) => getComputedStyle(child).opacity !== '1')) {
        problems.push(label + ': ' + style.opacity)
      }
    }
    const form = s.querySelector('.rdt-plugin-view[data-plugin="components-form"]')
    for (const className of ['rdt-btn', 'rdt-btn rdt-btn--icon-only']) {
      const button = document.createElement('button')
      button.className = className
      button.disabled = true
      form.append(button)
      const opacity = getComputedStyle(button).opacity
      button.remove()
      if (opacity !== '0.45') problems.push(className + ': ' + opacity)
    }
    return problems.length ? problems.join(', ') : true
  })()`, true)

  for (const theme of ['dark', 'light']) {
    await check(`${name} N-A 禁用 Switch 开关外观（${theme}）`, page, `(() => {
      const s = document.querySelector('rinova-devtools').shadowRoot
      const root = s.querySelector('.rdt-root')
      const initial = root.getAttribute('data-theme')
      const off = s.querySelector('button[aria-label="禁用开关（关）"]')
      const on = s.querySelector('button[aria-label="禁用开关（开）"]')
      const probe = document.createElement('span')
      const disableTransitions = document.createElement('style')
      disableTransitions.textContent = '.rdt-switch, .rdt-switch::after { transition: none !important }'
      s.append(disableTransitions)
      root.append(probe)
      const color = (value) => {
        probe.style.color = value
        return getComputedStyle(probe).color
      }
      try {
        root.dataset.theme = ${JSON.stringify(theme)}
        const light = root.dataset.theme === 'light'
        const offStyle = getComputedStyle(off)
        const onStyle = getComputedStyle(on)
        const offThumb = getComputedStyle(off, '::after')
        const onThumb = getComputedStyle(on, '::after')
        const expectedBorder = color(light ? '#64748b' : 'var(--rdt-border-strong)')
        const expectedThumb = color(light ? '#64748b' : 'var(--rdt-switch-thumb)')
        const trackOn = color('var(--rdt-switch-track-on)')
        const valid = off.disabled && on.disabled && off.getAttribute('aria-checked') === 'false'
          && on.getAttribute('aria-checked') === 'true' && offStyle.opacity === '0.55' && onStyle.opacity === '0.55'
          && offStyle.borderTopColor === expectedBorder && offThumb.backgroundColor === expectedThumb
          && color('var(--rdt-switch-border-disabled)') === expectedBorder
          && color('var(--rdt-switch-thumb-disabled)') === expectedThumb
          && offStyle.backgroundColor === color('var(--rdt-switch-track)') && offThumb.transform === 'none'
          && onStyle.backgroundColor === trackOn && onStyle.borderTopColor === trackOn
          && onThumb.backgroundColor === color('var(--rdt-switch-thumb-on)') && onThumb.transform !== 'none'
          // 禁用关态专用规则不得渗到开态：开态边框、滑块仍用开态 Token
          && offStyle.borderTopColor !== onStyle.borderTopColor
          && onThumb.backgroundColor !== color('var(--rdt-switch-thumb-disabled)')
        return valid || JSON.stringify({ border: offStyle.borderTopColor, thumb: offThumb.backgroundColor,
          borderToken: offStyle.getPropertyValue('--rdt-switch-border-disabled'), thumbToken: offStyle.getPropertyValue('--rdt-switch-thumb-disabled'),
          onBorder: onStyle.borderTopColor, onThumb: onThumb.backgroundColor })
      } finally {
        if (initial === null) root.removeAttribute('data-theme')
        else root.dataset.theme = initial
        probe.remove()
        disableTransitions.remove()
      }
    })()`, true)
  }

  await check(`${name} N-C 禁用 Segmented 整组淡化到 0.55 且不重复淡化选项`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    const group = s.querySelector('[aria-label="禁用分段"]')
    const style = getComputedStyle(group)
    return style.opacity === '0.55' && style.borderTopStyle !== 'dashed'
      && [...group.querySelectorAll('button')].every((item) => item.disabled
        && getComputedStyle(item).cursor === 'not-allowed' && getComputedStyle(item).opacity === '1')
  })()`, true)

  for (const ok of [true, false]) {
    await check(`${name} N-B JsonView 复制${ok ? '成功' : '失败'}文案、宽度、恢复与播报`, page, `(async () => {
      const s = document.querySelector('rinova-devtools').shadowRoot
      s.querySelector('.rdt-rail__item[data-plugin="components-overlays"]').click()
      const panel = s.querySelector('.rdt-plugin-view[data-plugin="components-overlays"]')
      for (let i = 0; i < 40 && !panel.classList.contains('is-active'); i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      const view = panel.querySelector('.rdt-json-view:not(.is-paged)')
      const actions = view.querySelector('summary .rdt-json-view__actions')
      const buttons = [...actions.querySelectorAll('button')]
      const labels = ['复制值', '复制路径']
      const width = (btn) => btn.getBoundingClientRect().width
      const widths = buttons.map(width)
      const visible = (btn) => [...btn.querySelectorAll('.rdt-btn__label')]
        .filter((label) => getComputedStyle(label).visibility === 'visible').map((label) => label.textContent).join(' / ')
      const statusNodes = view.querySelectorAll('.rdt-sr-only[role="status"][aria-live="polite"]')
      const status = statusNodes[0]
      const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
      const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
      const ok = ${ok}
      const writes = []
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => {
        writes.push(text)
        if (!ok) throw new Error('clipboard denied')
      } } })
      Object.defineProperty(document, 'execCommand', { configurable: true, value: () => false })
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      const colorProbe = document.createElement('span')
      view.append(colorProbe)
      const color = (token) => {
        colorProbe.style.color = 'var(--rdt-' + token + ')'
        return getComputedStyle(colorProbe).color
      }
      try {
        const row = actions.parentElement
        if (row.matches(':hover, :focus-within') || getComputedStyle(actions).opacity !== '0') return '反馈开始前操作区未隐藏'
        if (!buttons.every((btn, i) => visible(btn) === labels[i] && widths[i] > 0)) return '初始标签或宽度不符'
        const btn = buttons[ok ? 0 : 1]
        const errors = []
        const verify = async (button, announcement) => {
          button.click()
          await wait(230)
          if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur()
          const feedback = ok ? '已复制' : '复制失败'
          const tone = ok ? 'ok' : 'error'
          const style = getComputedStyle(button)
          if (row.matches(':hover, :focus-within')) errors.push('反馈期间行仍处于 hover/focus，无法证明操作区常驻')
          if (visible(button) !== feedback) errors.push('文案=' + visible(button))
          if (statusNodes.length !== 1 || status?.textContent !== announcement) errors.push('播报=' + status?.textContent)
          if (getComputedStyle(actions).opacity !== '1') errors.push('离开行后操作区不可见')
          if (style.color !== color(tone) || style.borderTopColor !== color(tone + '-border')
            || style.backgroundColor !== color(tone + '-soft')) errors.push('语义色不符')
          if (!buttons.every((item, i) => width(item) === widths[i] && item.getAttribute('aria-label') === labels[i])) {
            errors.push('宽度或无障碍名称变化')
          }
          // 反馈中后段仍要保持：文案、播报、操作区可见、宽度和名称不变
          await wait(400)
          if (getComputedStyle(actions).opacity !== '1' || visible(button) !== feedback
            || status?.textContent !== announcement || !buttons.every((item, i) => width(item) === widths[i])) {
            errors.push('反馈中后段未保持')
          }
        }
        await verify(btn, ok ? '已复制值' : '复制失败')
        if (ok) await verify(buttons[1], '已复制路径')
        if (writes.length !== (ok ? 2 : 1) || writes.at(-1) !== '$') errors.push('剪贴板调用不符')
        await wait(1050)
        if (status?.textContent !== '' || getComputedStyle(actions).opacity !== '0'
          || !buttons.every((item, i) => visible(item) === labels[i] && width(item) === widths[i])) {
          errors.push('反馈超时后未还原')
        }
        return errors.length ? errors.join('；') : true
      } finally {
        if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
        else delete navigator.clipboard
        if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
        else delete document.execCommand
        colorProbe.remove()
      }
    })()`, true)
  }

  await check(`${name} N-B JsonView 复制反馈期间操作区常驻可见且名称不变`, page, `(async () => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="components-overlays"]').click()
    const panel = s.querySelector('.rdt-plugin-view[data-plugin="components-overlays"]')
    for (let i = 0; i < 40 && !panel.classList.contains('is-active'); i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const view = panel.querySelector('.rdt-json-view:not(.is-paged)')
    const actions = view.querySelector('summary .rdt-json-view__actions')
    const row = actions.parentElement
    const buttons = [...actions.querySelectorAll('button')]
    const labels = ['复制值', '复制路径']
    const visible = (btn) => [...btn.querySelectorAll('.rdt-btn__label')]
      .filter((label) => getComputedStyle(label).visibility === 'visible').map((label) => label.textContent).join(' / ')
    const widths = buttons.map((btn) => btn.getBoundingClientRect().width)
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } })
    Object.defineProperty(document, 'execCommand', { configurable: true, value: () => false })
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    try {
      if (row.matches(':hover, :focus-within')) return '校验前行处于 hover/focus，无法证明反馈期常驻来自复制状态'
      buttons[0].click()
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur()
      await wait(200)
      const errors = []
      if (row.matches(':hover, :focus-within')) errors.push('反馈期间行处于 hover/focus')
      if (getComputedStyle(actions).opacity !== '1') errors.push('反馈期间操作区不可见')
      if (!buttons.every((btn, i) => btn.getAttribute('aria-label') === labels[i])) errors.push('无障碍名称变化')
      if (visible(buttons[0]) !== '已复制' || visible(buttons[1]) !== '复制路径') {
        errors.push('文案=' + visible(buttons[0]) + ' / ' + visible(buttons[1]))
      }
      if (!buttons.every((btn, i) => Math.abs(btn.getBoundingClientRect().width - widths[i]) < 0.5)) errors.push('反馈期间宽度变化')
      await wait(650)
      if (getComputedStyle(actions).opacity !== '1' || visible(buttons[0]) !== '已复制') errors.push('反馈中后段未保持')
      await wait(450)
      if (getComputedStyle(actions).opacity !== '0') errors.push('恢复后操作区仍可见')
      if (visible(buttons[0]) !== '复制值' || !buttons.every((btn, i) => btn.getAttribute('aria-label') === labels[i])) {
        errors.push('恢复后文案或名称不符')
      }
      return errors.length ? errors.join('；') : true
    } finally {
      if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
      else delete navigator.clipboard
      if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
      else delete document.execCommand
    }
  })()`, true)

  await check(`${name} S5 CodeEditor 降级提示可同行、整句换行和句内折行`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    s.querySelector('.rdt-rail__item[data-plugin="components-overlays"]').click()
    const editor = s.querySelector('[aria-label="长代码"]').closest('.rdt-code-editor')
    const toolbar = editor.querySelector('.rdt-code-editor__toolbar')
    const notice = toolbar.querySelector('.rdt-code-editor__notice')
    const copy = toolbar.querySelector('button[aria-label="复制代码"]')
    const box = (node) => node.getBoundingClientRect()
    const center = (node) => (box(node).top + box(node).bottom) / 2
    const width = (px) => toolbar.style.width = px + 'px'
    try {
      width(850)
      const singleLineHeight = box(notice).height
      const fits = Math.abs(center(notice) - center(copy)) < 1 && Math.abs(box(toolbar).right - box(notice).right) < 1
      width(305)
      const wraps = box(notice).top >= box(copy).bottom && Math.abs(box(notice).height - singleLineHeight) < 1
      width(90)
      const breaks = box(notice).width <= box(toolbar).width && box(notice).height > singleLineHeight
      return fits && wraps && breaks ? true : JSON.stringify({ fits, wraps, breaks })
    } finally {
      toolbar.style.removeProperty('width')
    }
  })()`, true)

  await check(`${name} N1 Table、JsonView、CodeEditor 滚动条跟随深浅主题`, page, `(() => {
    const s = document.querySelector('rinova-devtools').shadowRoot
    const root = s.querySelector('.rdt-root')
    const reference = s.querySelector('.rdt-layout-scroll')
    const selectors = ['.rdt-table__scroller', '.rdt-json-view', '.rdt-json-view.is-paged .rdt-json-view__tree', '.rdt-code-editor__view']
    const initial = root.getAttribute('data-theme')
    const colors = []
    try {
      for (const theme of ['dark', 'light']) {
        root.dataset.theme = theme
        const expectedColor = getComputedStyle(reference).scrollbarColor
        for (const selector of selectors) {
          const el = s.querySelector(selector)
          const style = getComputedStyle(el)
          const webkit = getComputedStyle(el, '::-webkit-scrollbar')
          if (style.scrollbarWidth !== 'thin' || style.scrollbarColor !== expectedColor
            || expectedColor === 'auto' || webkit.width !== '7px' || webkit.height !== '7px') {
            return theme + ' / ' + selector + ' 未接入主题滚动条'
          }
        }
        if (getComputedStyle(root).colorScheme !== theme) return theme + ' 未声明 color-scheme'
        colors.push(expectedColor)
      }
      return colors[0] !== colors[1]
    } finally {
      if (initial === null) root.removeAttribute('data-theme')
      else root.dataset.theme = initial
    }
  })()`, true)

  // S7：状态观感一致。每个子项独立 check，失败时能看出是哪一项。
  const statePrelude = `const s = document.querySelector("rinova-devtools").shadowRoot
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    s.querySelector('.rdt-rail__item[data-plugin="components-form"]').click()
    const host = s.querySelector('.rdt-plugin-view[data-plugin="components-form"]')
    for (let i = 0; i < 40 && !host.classList.contains("is-active"); i++) await frame()
    const make = (tag, cls, setup) => { const el = document.createElement(tag); el.className = cls; if (setup) setup(el); host.append(el); return el }`
  for (const [label, tag, cls, type] of [
    ['Input', 'input', 'rdt-input'],
    ['Textarea', 'textarea', 'rdt-textarea'],
    ['Select', 'button', 'rdt-select-trigger'],
    ['DatePicker', 'button', 'rdt-date-trigger'],
    ['Switch', 'button', 'rdt-switch'],
    ['Checkbox', 'input', 'rdt-choice__control', 'checkbox'],
    ['Radio', 'input', 'rdt-choice__control', 'radio'],
    ['Segmented', 'button', 'rdt-segmented__item']
  ]) {
    await check(`${name} 禁用光标统一为 not-allowed：${label}`, page, `(async () => {
      ${statePrelude}
      const el = make(${JSON.stringify(tag)}, ${JSON.stringify(cls)}, (e) => { ${type ? `e.type = ${JSON.stringify(type)};` : ''} e.disabled = true })
      await frame()
      const cursor = getComputedStyle(el).cursor
      el.remove()
      return cursor === "not-allowed"
    })()`, true)
  }
  for (const [label, tag, cls] of [['Input', 'input', 'rdt-input'], ['Textarea', 'textarea', 'rdt-textarea']]) {
    await check(`${name} 只读${label}文字不变淡，与普通态一致`, page, `(async () => {
      ${statePrelude}
      const plain = make(${JSON.stringify(tag)}, ${JSON.stringify(cls)})
      const ro = make(${JSON.stringify(tag)}, ${JSON.stringify(cls)}, (e) => { e.readOnly = true })
      await frame()
      const a = getComputedStyle(plain)
      const b = getComputedStyle(ro)
      const same = a.color === b.color && b.opacity === "1"
      plain.remove()
      ro.remove()
      return same
    })()`, true)
  }

  await check(`${name} DevTools 组件页：DatePicker 范围模式与键盘操作`, page, `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const until = async (condition) => {
      for (let i = 0; i < 40 && !condition(); i++) await frame()
      if (!condition()) throw new Error("DatePicker 范围案例未更新到预期状态")
    }
    s.querySelector('.rdt-rail__item[data-plugin="components-overlays"]').click()
    const overlays = s.querySelector('.rdt-plugin-view[data-plugin="components-overlays"]')
    await until(() => overlays.classList.contains("is-active") && overlays.querySelector(".rdt-date-trigger"))
    const range = [...overlays.querySelectorAll(".rdt-date-trigger")].find((el) => (el.getAttribute("aria-label") || "").startsWith("选择日期范围"))
    const emptyHint = range.textContent.includes("开始日期")
    range.click()
    await until(() => s.querySelector(".rdt-calendar [data-date]"))
    const days = () => [...s.querySelectorAll(".rdt-calendar [data-date]")]
    const first = days()[0].dataset.date
    const month = first.slice(0, 7)
    const day = (n) => s.querySelector('[data-date="' + month + "-" + String(n).padStart(2, "0") + '"]')
    day(20).click()
    await frame()
    const pending = day(20).classList.contains("is-pending") && range.getAttribute("aria-expanded") === "true"
    day(8).click()
    await until(() => range.getAttribute("aria-expanded") === "false")
    const label = range.getAttribute("aria-label") || ""
    const sorted = label.includes(month + "-08") && label.includes(month + "-20") && label.indexOf("-08") < label.indexOf("-20")
    range.click()
    await until(() => s.querySelector(".rdt-calendar [data-date]"))
    const painted = day(8).classList.contains("is-range-start") && day(20).classList.contains("is-range-end") && day(14).classList.contains("is-in-range")
    day(14).focus()
    day(14).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }))
    await frame()
    const moved = s.activeElement && s.activeElement.dataset.date === month + "-15"
    const roving = days().filter((el) => el.tabIndex === 0).length === 1
    day(15).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }))
    await frame()
    const down = s.activeElement && s.activeElement.dataset.date === month + "-22"
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await until(() => range.getAttribute("aria-expanded") === "false")
    const panelStillOpen = s.querySelector(".rdt-panel").classList.contains("is-open")
    return emptyHint && pending && sorted && painted && moved && roving && down && panelStillOpen
  })()`, true)
}

// 交互设计 §6：Toggle 实机切态 / 只读 / 禁用（内置控件三端共用 core，单页验证）
{
  const page = await openPage(`${origin}/components.html`)
  await waitFor(page, 'document.querySelector("rinova-devtools")?.shadowRoot?.querySelector(".rdt-toggle")')
  await page.send('Page.bringToFront')
  await check('M3 Toggle 按钮式开关切态与只读禁用', page, `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const until = async (c) => { for (let i = 0; i < 40 && !c(); i++) await new Promise((r) => setTimeout(r, 60)); if (!c()) throw new Error("form 未就绪") }
    const form = s.querySelector('[data-plugin="demo-form"].rdt-plugin-view')
    await until(() => form.classList.contains("is-active") && form.querySelector(".rdt-toggle"))
    const byText = (t) => [...form.querySelectorAll(".rdt-toggle")].find((b) => b.textContent.trim() === t)
    const keep = byText("保持日志")
    const off = byText("只显示异常")
    const disabled = byText("禁用（开）")
    const readonly = byText("只读")
    const iconOnly = form.querySelector('.rdt-toggle[aria-label="锁定滚动"]')
    const initial = keep?.getAttribute("aria-pressed") === "true"
      && off?.getAttribute("aria-pressed") === "false"
      && iconOnly?.classList.contains("rdt-toggle--icon-only")
      && disabled?.disabled === true
      && readonly?.getAttribute("aria-readonly") === "true"
    keep.click()
    const toggled = keep.getAttribute("aria-pressed") === "false"
    off.click()
    const on = off.getAttribute("aria-pressed") === "true"
    const roBefore = readonly.getAttribute("aria-pressed")
    readonly.click()
    const roHeld = readonly.getAttribute("aria-pressed") === roBefore
    return JSON.stringify({ initial, toggled, on, roHeld })
  })()`, JSON.stringify({ initial: true, toggled: true, on: true, roHeld: true }))
}

{
  const page = await openPage(`${origin}/flow-clip.html`)
  await waitFor(page, 'document.querySelector("rinova-devtools")?.shadowRoot?.querySelector(".rdt-json-view, .rdt-key-value")')
  await page.send('Page.bringToFront')
  await check('文档流插件内容不画到状态栏上', page, `(async () => {
    const s = document.querySelector("rinova-devtools").shadowRoot
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    for (let i = 0; i < 20; i++) await frame()
    const body = s.querySelector(".rdt-content__body")
    const view = s.querySelector(".rdt-plugin-view")
    const bar = s.querySelector(".rdt-statusbar")
    const handle = s.querySelector(".rdt-panel__resize[data-edge='bottom']")
    const clipped = (el) => Math.round(el.getBoundingClientRect().bottom) <= Math.round(bar.getBoundingClientRect().top) + 1
    const before = clipped(body) && clipped(view) && view.scrollHeight > view.clientHeight
      && Number(getComputedStyle(handle).zIndex) >= 4
    const json = view.querySelector(".rdt-json-view")
    const refresh = [...view.querySelectorAll("button")].find((button) => button.textContent === "刷新并追加新节点")
    const sized = json.getBoundingClientRect().height > 40 && refresh.getBoundingClientRect().height >= 24
    refresh.click()
    for (let i = 0; i < 12; i++) await frame()
    const added = Boolean(view.querySelector('details[data-path$=".extra"]'))
    const stillSized = json.getBoundingClientRect().height > 40 && refresh.getBoundingClientRect().height >= 24
    return before && sized && added && stillSized && clipped(body) && clipped(view)
  })()`, true)
}

{
  const page = await openPage(`${origin}/default.html`)
  await waitFor(page, 'document.querySelector("rinova-devtools") !== null')
  await page.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  })
  await page.send('Page.bringToFront')
  // flow-clip 与 default 共用默认 storagePrefix，先清掉它的持久化档位再看出厂态
  await evaluate(page, 'localStorage.removeItem("rinova-devtools:ui")')
  await page.send('Page.reload')
  await waitFor(page, 'document.querySelector("rinova-devtools") !== null')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await check(
    '出厂 lg 640 宽长应用名与环境微标完整显示，页名设置保持完整',
    page,
    `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      const openBtn = document.getElementById("open")
      if (openBtn) openBtn.click()
      else s.querySelector(".rdt-launcher").click()
      await new Promise((r) => setTimeout(r, 400))
      const panel = s.querySelector(".rdt-panel")
      const width = Math.round(panel.getBoundingClientRect().width)
      const factoryWidth = panel.dataset.size === "lg" && width >= 630 && width <= 650
      const name = s.querySelector(".rdt-brand__name")
      const fullName = (name && name.textContent) ? name.textContent : ""
      const longName = fullName === document.title.trim() && fullName.indexOf("默认内置插件") !== -1
      const settingsItem = s.querySelector('.rdt-rail__item[data-plugin="settings"]')
      if (settingsItem) settingsItem.click()
      else if (window.__RINOVA_DEVTOOLS__ && window.__RINOVA_DEVTOOLS__.open) window.__RINOVA_DEVTOOLS__.open("settings")
      await new Promise((r) => setTimeout(r, 240))
      const title = s.querySelector(".rdt-content__title")
      const pageComplete = Boolean(title && title.textContent === "设置" && title.scrollWidth <= title.clientWidth + 0.5)
      const env = s.querySelector(".rdt-brand__env")
      const cs = env ? getComputedStyle(env) : null
      const box = env ? env.getBoundingClientRect() : { width: -1 }
      const envGone = Boolean(env) && (env.hidden || cs.display === "none" || box.width === 0)
      const truncated = Boolean(name && name.scrollWidth > name.clientWidth + 0.5)
      let tipOk = !truncated
      if (truncated) {
        name.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse" }))
        await new Promise((r) => setTimeout(r, 80))
        const tip = s.querySelector('[role="tooltip"]')
        tipOk = Boolean(tip && tip.textContent === fullName)
      }
      return factoryWidth && longName && !envGone && !truncated && pageComplete && tipOk
    })()`,
    true
  )
}

{
  const page = await openPage(`${origin}/react.html`)
  await waitFor(page, 'document.querySelector("rinova-devtools") !== null')
  await page.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  })
  await page.send('Page.bringToFront')
  await evaluate(page, 'localStorage.removeItem("react-demo:ui")')
  await page.send('Page.reload')
  await waitFor(page, 'document.querySelector("rinova-devtools") !== null')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await check(
    '出厂 420 宽短应用名空间足够时完整显示环境微标，页名设置保持完整',
    page,
    `(async () => {
      const s = document.querySelector("rinova-devtools").shadowRoot
      s.querySelector(".rdt-launcher").click()
      await new Promise((r) => setTimeout(r, 400))
      const panel = s.querySelector(".rdt-panel")
      const width = Math.round(panel.getBoundingClientRect().width)
      const factoryWidth = panel.dataset.size === "md" && width >= 410 && width <= 430
      const settingsItem = s.querySelector('.rdt-rail__item[data-plugin="settings"]')
      if (settingsItem) settingsItem.click()
      await new Promise((r) => setTimeout(r, 240))
      const name = s.querySelector(".rdt-brand__name")
      const shortName = Boolean(name && name.textContent === "React 报价台" && name.scrollWidth <= name.clientWidth + 0.5)
      const title = s.querySelector(".rdt-content__title")
      const pageComplete = Boolean(title && title.textContent === "设置" && title.scrollWidth <= title.clientWidth + 0.5)
      const env = s.querySelector(".rdt-brand__env")
      const cs = env ? getComputedStyle(env) : null
      const box = env ? env.getBoundingClientRect() : { width: 0 }
      const envVisible = Boolean(env && !env.hidden && cs && cs.display !== "none" && box.width > 8 && env.textContent === "local")
      return factoryWidth && shortName && pageComplete && envVisible
    })()`,
    true
  )
}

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
