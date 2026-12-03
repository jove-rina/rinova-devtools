const requests = [
  { id: 'users', path: '/api/users', status: 200, duration: 65 },
  { id: 'quotes', path: '/api/quotes', status: 503, duration: 142 },
  { id: 'summary', path: '/api/summary', status: 200, duration: 12 }
]

export const columns = [
  { key: 'path', title: '请求路径' },
  { key: 'status', title: '状态码', sortable: true },
  { key: 'duration', title: '耗时 (ms)', sortable: true }
]

export const statusOptions = [
  { value: 'all', label: '全部' },
  { value: 'ok', label: '成功' },
  { value: 'error', label: '失败' }
]

export const dataTabs = [
  { key: 'requests', label: '请求列表' },
  { key: 'source', label: '数据来源' }
]

export const galleryOptions = [
  { value: 'dev', label: '开发', group: '非生产' },
  { value: 'test', label: '测试', group: '非生产' },
  { value: 'prod', label: '生产', group: '生产', disabled: true }
]

export const galleryMenu = [
  { value: 'inspect', label: '查看状态' },
  { divider: true as const },
  { value: 'archive', label: '归档（禁用）', disabled: true }
]

export const galleryMetadata = [{ key: '来源', value: '本地示例数据', copyable: true }]
export const galleryCode = JSON.stringify(requests, null, 2)

export function filterRequests(query: string, status: string) {
  const needle = query.trim().toLowerCase()
  return requests.filter((row) => row.path.toLowerCase().includes(needle) &&
    (status === 'all' || (status === 'error' ? row.status >= 400 : row.status < 400)))
}

export function requestCount(count: number) {
  return `${count} / ${requests.length} 条请求`
}

export type DiagnosticRequest = (typeof requests)[number]

export function requestDetail(row?: DiagnosticRequest | null) {
  if (!row) return galleryMetadata
  return [
    { key: '路径', value: row.path, copyable: true },
    { key: '状态码', value: String(row.status) },
    { key: '耗时 (ms)', value: String(row.duration) },
    { key: 'ID', value: row.id }
  ]
}

export const pagedDemo = Array.from({ length: 101 }, (_, index) => index)

export const stackError = Object.assign(new Error('boom'), {
  stack: ['Error: boom', ...Array.from({ length: 16 }, (_, index) => `    at frame${index} (demo.js:${index + 1})`)].join('\n')
})

export const longSource = Array.from({ length: 501 }, (_, index) => `const n${index} = ${index}`).join('\n')

export const viewOptions = [{ value: 'json', label: 'JSON' }, { value: 'raw', label: '原始' }]
