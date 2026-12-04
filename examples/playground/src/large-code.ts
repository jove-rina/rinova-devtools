import { Button, CodeEditor, createDevtools, definePlugin, h, mount, type ComponentDef } from '@rinova/devtools'

const RECORDS = 4000

/** 形态接近真实审批 / 报价接口：多层嵌套对象与数组，格式化后约 1.2 MB、数万行 */
function buildPayload(): string {
  const records = Array.from({ length: RECORDS }, (_, index) => ({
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
  return JSON.stringify({ code: '200', msg: 'success', data: { records } }, null, 2)
}

const payload = buildPayload()
const minified = JSON.stringify(JSON.parse(payload))

const devtools = createDevtools({
  appName: '大文本 CodeEditor',
  size: 'lg',
  storagePrefix: 'large-code-demo',
  builtinPlugins: false,
  plugins: [
    definePlugin({
      id: 'large-code',
      title: '大文本搜索',
      icon: 'layers',
      order: 0,
      render(container) {
        const handles: Array<{ dispose(): void }> = []
        const control = <P, E, El extends HTMLElement>(def: ComponentDef<P, E, El>, props: NoInfer<P>) => {
          const handle = mount(def, props)
          handles.push(handle)
          return handle
        }
        const stats = h('p', { style: { margin: '0', color: 'var(--rdt-dim)' } })
        const format = (text: string) => `${(text.length / 1024).toFixed(0)} KB · ${text.split('\n').length.toLocaleString()} 行`
        const editor = control(CodeEditor, {
          code: payload,
          language: 'json',
          ariaLabel: '审批接口响应',
          onChange: (value: string) => { stats.textContent = `已编辑 · ${format(value)}` }
        })
        const showPretty = control(Button, { label: '格式化文本', onClick: () => editor.setProps({ code: payload }) })
        const showMinified = control(Button, { label: '压缩为单行', onClick: () => editor.setProps({ code: minified }) })
        stats.textContent = format(payload)
        const page = h('div', { style: { padding: '12px', display: 'grid', gap: '10px', minWidth: '0' } }, [
          h('p', { style: { margin: '0', color: 'var(--rdt-dim)' }, text: `约 ${RECORDS.toLocaleString()} 条记录的 JSON 响应，用来验证搜索、滚动和编辑在大文本下的响应速度。搜索框输入关键词后，按 Enter 或 ↓ 跳到下一个命中。` }),
          h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [showPretty.el, showMinified.el, stats]),
          editor.el
        ])
        container.append(page)
      }
    })
  ]
})

devtools.mount()
devtools.open('large-code')
