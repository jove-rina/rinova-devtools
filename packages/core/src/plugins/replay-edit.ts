import type { NetworkEntry, ReplayOverrides, ToastTone } from '../types'
import { toCurl } from '../utils/curl'
import { isProbablyJSON, minifyJSON } from '../utils/format'
import { button, flashCopied, h } from '../ui/dom'
import { mount } from '../ui/component'
import { CodeEditor } from '../ui/code-editor'
import { Input } from '../ui/form-controls'
import { Select } from '../ui/select'
import { Field } from '../ui/layout'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const NO_BODY_METHODS = new Set(['GET', 'HEAD'])

interface HeaderRow {
  key: HTMLInputElement
  value: HTMLInputElement
  el: HTMLElement
}

export interface ReplayEditorOptions {
  /** 进入编辑态时作为草稿预填的原记录 */
  entry: NetworkEntry
  /** 发送：按草稿重发（通常为 rt.network.replay(entry.id, overrides)），返回新条目 */
  send(overrides: ReplayOverrides): Promise<NetworkEntry | undefined>
  copy(text: string): Promise<boolean>
  toast(text: string, tone?: ToastTone): void
  /** 发送成功且产生了新条目：宿主切到新条目的只读详情 */
  onSent(entry: NetworkEntry): void
  /** 「取消」/ Escape：放弃草稿回到只读详情 */
  onCancel(): void
}

/**
 * 「重放」编辑页表单：方法 Select + URL Input +
 * 请求头键值行（可增删改）+ 请求体 CodeEditor，全部按当前请求预填；
 * 「复制 cURL」与「发送」都基于当前草稿。
 */
export function mountReplayEditor(options: ReplayEditorOptions): { el: HTMLElement; titleAction: HTMLButtonElement; dispose(): void } {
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
  const headerRecord = (): Record<string, string> => {
    const record: Record<string, string> = {}
    for (const row of headerRows) {
      const key = row.key.value.trim()
      if (key) record[key] = row.value.value
    }
    return record
  }

  /** 草稿形态的记录：编辑态「复制 cURL」「发送」共用同一份口径 */
  const draftEntry = () => ({
    method: draft.method,
    url: draft.url,
    requestHeaders: headerRecord(),
    requestBody: bodyAllowed() ? draft.body : undefined
  })

  // —— 请求头键值行 ——
  const headerRows: HeaderRow[] = []
  const headersList = h('div', { class: 'rdt-kv-edit' })
  const addRow = (key = '', value = '') => {
    const keyView = keep(mount(Input, { mono: true, placeholder: 'key', value: key, ariaLabel: '请求头名' }))
    const valueView = keep(mount(Input, { mono: true, placeholder: 'value', value, ariaLabel: '请求头值' }))
    const row: HeaderRow = {
      key: keyView.el.querySelector('input')!,
      value: valueView.el.querySelector('input')!,
      el: null as unknown as HTMLElement
    }
    const remove = button('', {
      icon: 'x',
      tone: 'ghost',
      title: '删除请求头',
      ariaLabel: '删除请求头',
      onClick: () => {
        row.el.remove()
        headerRows.splice(headerRows.indexOf(row), 1)
      }
    })
    row.el = h('div', { class: 'rdt-kv-edit__row' }, [keyView.el, valueView.el, remove])
    headerRows.push(row)
    headersList.append(row.el)
  }
  for (const [key, value] of Object.entries(entry.requestHeaders)) addRow(key, value)
  const addHeader = button('+ 添加请求头', { tone: 'ghost', onClick: () => addRow() })

  // —— 方法 / URL / 请求体 ——
  const methodOptions = (METHODS.includes(draft.method) ? METHODS : [draft.method, ...METHODS]).map((value) => ({
    value,
    label: value
  }))
  const methodView = keep(mount(Select, {
    ariaLabel: '请求方法',
    options: methodOptions,
    value: draft.method,
    onChange: (next) => {
      if (next) draft.method = next.toUpperCase()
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
    }
  }))
  const bodyView = keep(mount(CodeEditor, {
    code: draft.body,
    language: isProbablyJSON(draft.body) ? 'json' : 'text',
    editable: true,
    disabled: !bodyAllowed(),
    ariaLabel: '请求体',
    onChange: (value) => {
      draft.body = value
      bodyView.patchProps({ code: value, language: isProbablyJSON(value) ? 'json' : 'text' })
    }
  }))
  const bodyField = keep(mount(Field, { label: '请求体', control: bodyView.el }))
  const syncBody = () => {
    const allowed = bodyAllowed()
    bodyView.patchProps({ disabled: !allowed })
    bodyField.patchProps({ hint: allowed ? undefined : 'GET / HEAD 请求不带请求体' })
  }

  // —— 底栏：「复制 cURL」在左，「取消」「发送」在右 ——
  const curlBtn = button('cURL', {
    icon: 'copy',
    onClick: () => {
      flashCopied(curlBtn)
      void options.copy(toCurl(draftEntry()))
    }
  })
  const cancelBtn = button('取消', { onClick: () => options.onCancel() })
  const sendBtn = button('发送', { icon: 'send', tone: 'primary', onClick: () => void send() })
  const syncSend = () => {
    sendBtn.disabled = !validUrl()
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
        options.toast('重放失败', 'error')
      }
    } finally {
      sending = false
      syncSend()
    }
  }

  const actions = h('div', { class: 'rdt-replay-edit__actions' }, [
    h('div', { class: 'rdt-toolbar__spacer' }),
    cancelBtn,
    sendBtn
  ])

  const methodField = keep(mount(Field, { label: '方法', control: methodView.el }))
  const urlField = keep(mount(Field, { label: 'URL', control: urlView.el }))
  const headersField = keep(mount(Field, {
    label: '请求头',
    control: h('div', { class: 'rdt-kv-edit__list' }, [headersList, addHeader])
  }))

  syncBody()
  syncSend()

  const el = h('div', { class: 'rdt-replay-edit' }, [
    methodField.el,
    urlField.el,
    headersField.el,
    bodyField.el,
    actions
  ])
  return {
    el,
    titleAction: curlBtn,
    dispose: () => {
      for (const handle of handles.splice(0)) handle.dispose()
    }
  }
}
