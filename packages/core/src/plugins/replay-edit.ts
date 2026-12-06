import type { NetworkEntry, ReplayOverrides, ToastTone } from '../types'
import { toCurl } from '../utils/curl'
import { isProbablyJSON, minifyJSON, queryEntries, withQuery } from '../utils/format'
import { button, flashCopied, h } from '../ui/dom'
import { mount } from '../ui/component'
import { CodeEditor } from '../ui/code-editor'
import { Input } from '../ui/form-controls'
import { Select } from '../ui/select'
import { Field } from '../ui/layout'
import { Tabs } from '../ui/tabs'
import { tr } from '../i18n/active'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const NO_BODY_METHODS = new Set(['GET', 'HEAD'])

type Pair = [string, string]

interface KvRow {
  key: HTMLInputElement
  value: HTMLInputElement
  el: HTMLElement
  handles: Array<{ dispose(): void }>
}

const samePairs = (a: Pair[], b: Pair[]) => a.length === b.length && a.every(([key, value], index) => key === b[index][0] && value === b[index][1])

export interface ReplayEditorOptions {
  /** 进入编辑态时作为草稿预填的原记录 */
  entry: NetworkEntry
  /** 发送：按草稿重发（通常为 rt.network.replay(entry.id, overrides)），返回新条目 */
  send(overrides: ReplayOverrides): Promise<NetworkEntry | undefined>
  copy(text: string): Promise<boolean>
  toast(text: string, tone?: ToastTone): void
  /** 发送成功且产生了新条目：宿主切到新条目的只读详情 */
  onSent(entry: NetworkEntry): void
  /** 将「发送改包请求」主按钮内联放置在首行请求栏右侧（M5 Tab 5 改包重放形态） */
  inlineSend?: boolean
}

/**
 * 「重放」编辑页表单：方法 Select + URL Input +
 * 请求头键值行（可增删改）+ 请求体 CodeEditor，全部按当前请求预填；
 * 「复制 cURL」与「发送」都基于当前草稿。
 */
export function mountReplayEditor(options: ReplayEditorOptions): { el: HTMLElement; titleActions: HTMLButtonElement[]; dispose(): void } {
  const { entry } = options
  const handles: Array<{ dispose(): void }> = []
  const keep = <H extends { dispose(): void }>(handle: H): H => (handles.push(handle), handle)

  const draft = {
    method: entry.method.toUpperCase(),
    url: entry.url,
    body: entry.requestBody ?? ''
  }

  const bodyAllowed = () => !NO_BODY_METHODS.has(draft.method)
  const validUrl = () => {
    if (!draft.url.trim()) return false
    try {
      new URL(draft.url, location.href)
      return true
    } catch {
      return false
    }
  }

  /** key 为空的请求头行发送时忽略（交互设计 2.4 校验） */
  const headerRecord = (): Record<string, string> => Object.fromEntries(headers.pairs())

  /** 草稿形态的记录：编辑态「复制 cURL」「发送」共用同一份口径 */
  const draftEntry = () => ({
    method: draft.method,
    url: draft.url,
    requestHeaders: headerRecord(),
    requestBody: bodyAllowed() ? draft.body : undefined
  })

  /** 键值行编辑器（请求头 / 参数共用）：可增删改，输入与删除后触发 onChange */
  const kvEditor = (noun: string, addLabel: string, onChange: () => void) => {
    const rows: KvRow[] = []
    const list = h('div', { class: 'rdt-kv-edit' })
    const drop = (row: KvRow) => {
      row.el.remove()
      row.handles.forEach((handle) => handle.dispose())
      rows.splice(rows.indexOf(row), 1)
    }
    const add = (key = '', value = '') => {
      const keyView = mount(Input, { mono: true, placeholder: 'key', value: key, ariaLabel: (noun === tr('common.params') ? tr('replay.paramName') : tr('replay.headerName')), onInput: onChange })
      const valueView = mount(Input, { mono: true, placeholder: 'value', value, ariaLabel: (noun === tr('common.params') ? tr('replay.paramValue') : tr('replay.headerValue')), onInput: onChange })
      const row: KvRow = {
        key: keyView.el.querySelector('input')!,
        value: valueView.el.querySelector('input')!,
        el: null as unknown as HTMLElement,
        handles: [keyView, valueView]
      }
      const remove = button('', {
        icon: 'x',
        tone: 'ghost',
        title: (noun === tr('common.params') ? tr('replay.deleteParam') : tr('replay.deleteHeader')),
        ariaLabel: (noun === tr('common.params') ? tr('replay.deleteParam') : tr('replay.deleteHeader')),
        onClick: () => {
          drop(row)
          onChange()
        }
      })
      row.el = h('div', { class: 'rdt-kv-edit__row' }, [keyView.el, valueView.el, remove])
      rows.push(row)
      list.append(row.el)
    }
    const addButton = button(addLabel, { tone: 'ghost', onClick: () => { add(); onChange() } })
    return {
      el: h('div', { class: 'rdt-kv-edit__list' }, [list, addButton]),
      add,
      count: () => rows.length,
      /** 去掉首尾空白后 key 为空的行不计入 */
      pairs: (): Pair[] => rows.flatMap((row): Pair[] => (row.key.value.trim() ? [[row.key.value.trim(), row.value.value]] : [])),
      set(pairs: Pair[]) {
        for (const row of rows.slice()) drop(row)
        for (const [key, value] of pairs) add(key, value)
      },
      dispose() {
        for (const row of rows.slice()) drop(row)
      }
    }
  }

  // —— 请求头 / 参数：两个 Tab 各自一个键值编辑器；URL 是唯一数据源，两者双向同步 ——
  const headers = kvEditor(tr('common.requestHeaders'), tr('replay.addHeader'), () => syncTabs())
  for (const [key, value] of Object.entries(entry.requestHeaders)) headers.add(key, value)
  const query = kvEditor(tr('common.params'), tr('replay.addParam'), () => syncUrlFromQuery())
  for (const [key, value] of queryEntries(draft.url) ?? []) query.add(key, value)

  // —— 方法 / URL / 请求体 ——
  const methodOptions = (METHODS.includes(draft.method) ? METHODS : [draft.method, ...METHODS]).map((value) => ({
    value,
    label: value
  }))
  const methodView = keep(mount(Select, {
    ariaLabel: tr('replay.method'),
    options: methodOptions,
    value: draft.method,
    onChange: (next) => {
      if (next) draft.method = next.toUpperCase()
      // 受控下拉框：选中值要回写到组件，否则触发器文字不会变
      methodView.patchProps({ value: draft.method })
      syncBody()
    }
  }))
  const urlView = keep(mount(Input, {
    mono: true,
    value: draft.url,
    placeholder: 'https://…',
    ariaLabel: 'URL',
    onInput: (value) => {
      draft.url = value
      syncSend()
      syncQueryFromUrl()
    }
  }))
  const bodyView = keep(mount(CodeEditor, {
    code: draft.body,
    language: isProbablyJSON(draft.body) ? 'json' : 'text',
    editable: true,
    disabled: !bodyAllowed(),
    ariaLabel: tr('common.requestBody'),
    onChange: (value) => {
      draft.body = value
      bodyView.patchProps({ code: value, language: isProbablyJSON(value) ? 'json' : 'text' })
    }
  }))
  const bodyField = keep(mount(Field, { label: tr('common.requestBody'), control: bodyView.el }))
  const syncBody = () => {
    const allowed = bodyAllowed()
    bodyView.patchProps({ disabled: !allowed })
    bodyField.patchProps({ hint: allowed ? undefined : tr('replay.noBody') })
  }

  /** 参数行编辑后回写 URL（程序写 input.value 不会触发 input 事件，不会循环） */
  const syncUrlFromQuery = () => {
    const next = withQuery(draft.url, query.pairs())
    if (next !== draft.url) {
      draft.url = next
      urlView.el.querySelector('input')!.value = next
      syncSend()
    }
    syncTabs()
  }
  /** URL 手改后回填参数行；行内容与 URL 一致时不重建，避免打断正在编辑的行 */
  const syncQueryFromUrl = () => {
    const pairs = queryEntries(draft.url)
    if (!pairs || samePairs(pairs, query.pairs())) return
    query.set(pairs)
    syncTabs()
  }

  // —— 顶栏操作：「发送」「cURL」在右上角；取消由顶栏「返回」承担 ——
  const curlBtn = button('cURL', {
    icon: 'copy',
    onClick: () => {
      flashCopied(curlBtn)
      void options.copy(toCurl(draftEntry()))
    }
  })
  const sendBtn = button(tr('replay.send'), {
    icon: 'send',
    tone: 'primary',
    onClick: () => void send()
  })
  const syncSend = () => {
    sendBtn.disabled = !validUrl() || sending
  }

  let sending = false
  const send = async () => {
    if (sending || !validUrl()) return
    sending = true
    sendBtn.disabled = true
    try {
      const replayed = await options.send({
        method: draft.method,
        url: draft.url,
        headers: headerRecord(),
        body: bodyAllowed() ? minifyJSON(draft.body) : undefined
      })
      if (replayed) {
        // 编辑态随之关闭，由宿主切到新条目（交互设计 2.4）
        options.onSent(replayed)
      } else {
        // 采集暂停或 URL 被忽略：如实提示，草稿保留可再试
        options.toast(tr('replay.failed'), 'error')
      }
    } finally {
      sending = false
      syncSend()
    }
  }

  const methodField = keep(mount(Field, { label: tr('common.method'), control: methodView.el }))
  const urlField = keep(mount(Field, { label: 'URL', control: urlView.el }))
  const headersField = keep(mount(Field, { label: tr('common.requestHeaders'), control: headers.el }))
  const tabItems = () => [
    { key: 'body', label: tr('common.requestBody'), content: bodyField.el },
    { key: 'query', label: tr('common.params'), badge: query.count(), content: query.el }
  ]
  const tabs = keep(mount(Tabs, { ariaLabel: tr('common.bodyAndParams'), defaultActiveKey: 'body', items: tabItems() }))
  const syncTabs = () => tabs.patchProps({ items: tabItems() })

  syncBody()
  syncSend()

  // 方法与 URL 同一行：方法定宽，URL 占满剩余宽度；inlineSend 模式下右侧附主发送钮
  const head = h('div', { class: options.inlineSend ? 'rdt-replay-edit__head is-inline' : 'rdt-replay-edit__head' }, [
    h('div', { class: 'rdt-replay-edit__method' }, [methodField.el]),
    h('div', { class: 'rdt-replay-edit__url' }, [urlField.el]),
    ...(options.inlineSend ? [h('div', { class: 'rdt-replay-edit__send' }, [sendBtn])] : [])
  ])
  const el = h('div', { class: 'rdt-replay-edit' }, [
    head,
    headersField.el,
    tabs.el
  ])
  return {
    el,
    titleActions: [sendBtn, curlBtn],
    dispose: () => {
      headers.dispose()
      query.dispose()
      for (const handle of handles.splice(0)) handle.dispose()
    }
  }
}
