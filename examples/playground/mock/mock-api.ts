/**
 * Playground 演示用 mock 数据。
 *
 * 同一份数据被两处复用：
 * - `vite.config.ts` 的 dev 插件（`pnpm dev`）
 * - `src/sw.ts` 的 Service Worker（线上静态托管，构建成 `dist/sw.js`）
 *
 * 只允许纯函数与常量，不能引用 Node API 或 DOM API。
 */

export interface MockReply {
  status: number
  delay: number
  body: string
  contentType: string
}

const JSON_CONTENT_TYPE = 'application/json; charset=utf-8'
const DEFAULT_DELAY = 120

const LARGE_RECORD_COUNT = 3580

let largePayloadJson: string | undefined

/** 超大响应（约 5 MB JSON）：首次调用时生成并缓存序列化结果，避免每次重复构造大对象 */
export function buildLargePayloadJson(): string {
  if (largePayloadJson) return largePayloadJson
  const records = Array.from({ length: LARGE_RECORD_COUNT }, (_, index) => ({
    id: LARGE_RECORD_COUNT - index,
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
  largePayloadJson = JSON.stringify({
    code: '200',
    msg: 'success',
    approxSize: '5MB',
    count: records.length,
    data: { records }
  })
  return largePayloadJson
}

export const MOCK_IMAGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#3b82f6"/><circle cx="32" cy="32" r="14" fill="#fff"/></svg>'

interface JsonRoute {
  (): { status?: number; json: unknown; delay?: number }
}

const JSON_ROUTES: Record<string, JsonRoute> = {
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

/**
 * 按 `/api/...` 路径解析 mock 响应。调用方负责把 base 前缀从 pathname 上剥掉。
 * 返回 `undefined` 表示不是已知的 mock 端点，交给调用方兜底处理。
 */
export function resolveMock(pathname: string, search: URLSearchParams): MockReply | undefined {
  if (pathname === '/api/large') {
    return {
      status: 200,
      delay: 260,
      body: buildLargePayloadJson(),
      contentType: JSON_CONTENT_TYPE
    }
  }
  if (pathname === '/api/search') {
    const query = Object.fromEntries(search)
    return {
      status: 200,
      delay: DEFAULT_DELAY,
      body: JSON.stringify({
        query,
        total: 3,
        items: [
          { id: 'PM-2411-042', status: query.status },
          { id: 'PM-2411-041', status: query.status },
          { id: 'PM-2411-038', status: query.status }
        ]
      }),
      contentType: JSON_CONTENT_TYPE
    }
  }
  if (pathname === '/api/image' || pathname === '/api/image-missing') {
    const missing = pathname === '/api/image-missing'
    return {
      status: missing ? 404 : 200,
      delay: DEFAULT_DELAY,
      body: missing ? 'Not Found' : MOCK_IMAGE_SVG,
      contentType: missing ? 'text/plain' : 'image/svg+xml'
    }
  }

  const route = JSON_ROUTES[pathname]
  if (!route) return undefined
  const reply = route()
  return {
    status: reply.status ?? 200,
    delay: reply.delay ?? DEFAULT_DELAY,
    body: JSON.stringify(reply.json),
    contentType: JSON_CONTENT_TYPE
  }
}

export interface UploadPartSummary {
  field: string
  filename: string
  contentType: string
  size: number
}

/** 上传演示的统一响应体；dev 与 Service Worker 各自解析 multipart 后调用 */
export function buildUploadPayload(input: {
  bytesReceived: number
  contentType: string
  fields: Record<string, string>
  files: UploadPartSummary[]
}): string {
  return JSON.stringify({
    ok: true,
    bytesReceived: input.bytesReceived,
    contentType: input.contentType,
    fields: input.fields,
    files: input.files
  })
}
