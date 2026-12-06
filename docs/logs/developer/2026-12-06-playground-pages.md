# 2026-12-06 Playground 发布到 GitHub Pages

- **日期**：2026-12-06（Asia/Shanghai）
- **角色**：开发工程师

## 实施事项

`examples/playground` 原先只能在 `pnpm dev` 下工作：mock API 是 `vite.config.ts` 的 `configureServer` 中间件，路由 `toPath()` 写死根路径。静态托管下这两处都会失效，因此发布前做了三件事。

**1. 子路径部署**

- `vite.config.ts` 新增 `base: process.env.PLAYGROUND_BASE ?? '/'`，CI 传 `PLAYGROUND_BASE=/rinova-devtools/`。
- `src/state.ts` 增加 `BASE_PATH`（取 `import.meta.env.BASE_URL`），`toPath()` 输出带前缀的 URL，`parsePath()` 先剥前缀再解析。根路径部署时 `BASE_PATH` 为空串，本地 `pnpm dev` 行为不变。

**2. SPA 回退**

- `vite.config.ts` 新增 `spaFallback404()` 插件：`closeBundle` 时把 `dist/index.html` 复制成 `dist/404.html`。GitHub Pages 对未知路径返回该文件，深链接刷新可正常渲染，URL 不变。

**3. 静态站 mock API**

- 把 mock 数据与响应规则从 `vite.config.ts` 抽到 `examples/playground/mock/mock-api.ts`（`resolveMock()` / `buildLargePayloadJson()` / `buildUploadPayload()`），dev 中间件与 Service Worker 共用。
- 新增 `src/sw.ts`：只拦截 `<scope>/api/*`，复刻状态码、延迟、5MB 大响应、搜索回显、图片、multipart 上传摘要；其余请求不接管、不缓存。`skipWaiting()` + `clients.claim()` 让首访立即接管。
- 新增 `src/sw-register.ts`：仅生产构建注册，`publish` 前等 `controllerchange`（最多 1.5s），失败静默降级。
- 新增 `vite.sw.config.ts`：iife 单独构建到 `dist/sw.js`（`emptyOutDir: false`），`package.json` 的 `build` 改为两次构建串行。
- `?rdt-nosw` 显式关闭注册；`scripts/e2e-browser.mjs` 的 `openPage()` 统一追加该参数，e2e 自带的服务端 mock（含自定义响应头、png 用例）不被 SW 覆盖。

**4. 发布流水线**

- 新增 `.github/workflows/deploy-playground.yml`：`configure-pages`（`enablement: true`，首次自动开启 Pages）→ pnpm 12.15.0 + Node 22.12 → `pnpm install --frozen-lockfile --ignore-scripts` → `pnpm --filter @rinova/devtools-playground build` → 校验 `index.html` / `404.html` / `sw.js` → `upload-pages-artifact` → `deploy-pages`。
- `base_path` 用 `steps.pages.outputs.base_path` 拼斜杠，仓库改名不用改 workflow。

**5. 文档**

`docs/架构设计.md` 新增「10. Playground 在线发布（GitHub Pages）」；`CHANGELOG.md` / `CHANGELOG.zh-CN.md` 新增「未发布」条目；中英文 README 首屏加在线体验链接。

## 验证

静态构建（`PLAYGROUND_BASE=/rinova-devtools/`）+ `vite preview` 实机核对：

| 项 | 结果 |
| --- | --- |
| `dist` 产物 | `index.html`、`404.html`、`sw.js`（4.15 kB）齐全 |
| 首屏 | 标题 `@rinova/devtools · Playground`，SW controller 已接管 |
| 导航 | 点「内置组件」后 URL 为 `/rinova-devtools/components/toggle`，未丢前缀 |
| 深链刷新 | `/rinova-devtools/components/toggle` 刷新后仍渲染「Toggle 锁存开关」 |
| mock 200 | `/rinova-devtools/api/orders` → 200，258 B |
| mock 500 | `/rinova-devtools/api/error` → 500 `QUOTE_LOCKED` |
| 大响应 | `/rinova-devtools/api/large` → 200，4,970,732 B |
| 上传 | multipart POST → 200，`bytesReceived: 2335`、字段与文件摘要正确 |
| 搜索 | `/api/search?status=quoted&page=2` 回显 query，total 3 |
| dev 模式 | `/api/slow` 1.202s、`/api/error` 500、上传摘要正常 |

`pnpm typecheck` 四个包全过；`pnpm test` core / vue / react 全绿（vue 38 项、react 33 项）。

## 判断与取舍

| 决策 | 理由 |
| --- | --- |
| 用 Service Worker 而不是线上砍掉 mock | devtools 补丁的是 `window.fetch`，SW 在其下层，网络面板表现与 dev 一致；砍掉会让 24 处 `/api` 请求全 404，5MB / 慢请求 / 上传演示失去意义 |
| 404.html 复制而不是改 hash 路由 | 深链 URL 保持 `/components/toggle`，与本地 dev 一致；hash 路由会破坏现有链接与 e2e |
| `?rdt-nosw` 而不是 e2e 端屏蔽 sw.js | 显式语义，且不依赖服务器行为；e2e 每个页面都经 `openPage()` 打开，一处改动覆盖 |

## 踩坑

- Vite 8 的 `configLoader: native` 会对 `import './mock/mock-api'` 无扩展名报警告。改为 `./mock/mock-api.ts` 并在 playground `tsconfig.json` 打开 `allowImportingTsExtensions`（`noEmit: true` 下合法）。
- playground 的 `tsconfig.json` 不含 WebWorker lib，`ServiceWorkerGlobalScope` / `FetchEvent` 都不可用。`src/sw.ts` 改为自定义最小接口（`location` / `registration` / `clients` / `skipWaiting` / 两个 `addEventListener` 签名），不引额外 lib，避免与 DOM lib 的 `self` 声明冲突。

## 自定义域名（devtools.jove-rina.top）

`actions/configure-pages` 的 `base_path` 来自 Pages API 的 `html_url`（源码 `new URL(pageObject.html_url).pathname`），仓库配好自定义域名后该值变成空串，workflow 自然按 `/` 构建，不需要改代码。同时移除了 `enablement: true`：`action.yml` 写明该选项需要非 `GITHUB_TOKEN` 的凭据，默认 token 下会失败；首次启用 Pages 改为手动勾选。另加仓库变量 `PLAYGROUND_BASE` 作为强制覆盖。

本地按根路径形态验证：不传 `PLAYGROUND_BASE` 构建，`index.html` 引用 `/assets/main-Cn2SokbF.js`；`vite preview` 在 `http://localhost:4174/` 下 SW scope 为站点根，`/api/orders` 返回 200 / 258 B，点「内置组件」后 URL 为 `/components/toggle` 并正确渲染。

GitHub 侧顺序（官方文档要求先占域名再加 DNS）：Settings → Pages 填 `devtools.jove-rina.top` → Cloudflare 加 CNAME `devtools` → `jove-rina.github.io` → 等 DNS check 通过 → 推 `master` → 证书签发后勾 Enforce HTTPS。自定义域名下 **不需要 CNAME 文件**，官方明确「用自定义 Actions workflow 发布时 CNAME 文件会被忽略」。

## 下次接着做

- 首次部署前必须先手动启用 Pages（Settings → Pages → Source 选「GitHub Actions」），否则 `configure-pages` 会报 `Get Pages site failed`。
- 线上首访时 SW 注册到接管有 ~100ms 窗口，若在此时点击请求演示仍可能 404；实际使用上方可忽略，如需彻底消除可在启动时 await `navigator.serviceWorker.ready`。
- `dist` 主 chunk 仍 >500 kB（构建警告），属既有状况，未在本次处理。
