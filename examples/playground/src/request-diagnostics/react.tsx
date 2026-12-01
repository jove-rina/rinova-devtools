import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  RdtButton, RdtDialog, RdtInput, RdtJsonView, RdtSection, RdtSelect, RdtStatusBar, RdtTable, RdtToolbar,
  RdtCheckbox, RdtCheckboxGroup, RdtCodeEditor, RdtContextMenu, RdtDatePicker, RdtEmpty, RdtField,
  RdtKeyValue, RdtMultiSelect, RdtPopover, RdtRadio, RdtRadioGroup, RdtScrollArea, RdtSplitter, RdtSwitch, RdtTabs, RdtTooltip
} from '@rinova/devtools-react'
import { columns, dataTabs, filterRequests, galleryCode, galleryMenu, galleryMetadata, galleryOptions, requestCount, requestDetail, statusOptions } from './data'
import { startGallery, type GalleryCategory } from './page'

function RequestDiagnostics() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [activeKey, setActiveKey] = useState<string | number | null>(null)
  const rows = useMemo(() => filterRequests(query, status), [query, status])
  const selected = rows.find((row) => row.id === activeKey) ?? rows[0]

  return (
    <RdtSection title="请求诊断">
      <RdtToolbar actions={<RdtSelect ariaLabel="请求状态" options={statusOptions} value={status} onChange={(value) => { if (value != null) setStatus(value) }} />}>
        <RdtInput type="search" ariaLabel="筛选请求路径" placeholder="筛选请求路径" value={query} onInput={setQuery} />
      </RdtToolbar>
      <RdtToolbar>
        <RdtButton label="重置筛选" onClick={() => { setQuery(''); setStatus('all') }} />
        <RdtDialog label="查看 JSON" title="筛选结果">
          <RdtJsonView value={rows} depth={2} />
        </RdtDialog>
      </RdtToolbar>
      <RdtTabs items={dataTabs} panels={{
        requests: <RdtSplitter height={190} second={<RdtKeyValue items={requestDetail(selected)} />}>
          <RdtTable ariaLabel="诊断请求列表" columns={columns} rows={rows} maxHeight={180} empty="没有匹配的请求"
            activeRowKey={selected?.id} onRowClick={setActiveKey} />
        </RdtSplitter>,
        source: <RdtKeyValue items={galleryMetadata} />
      }} />
      <RdtStatusBar status={requestCount(rows.length)} />
    </RdtSection>
  )
}

function FormControls() {
  return (
      <RdtScrollArea ariaLabel="表单组件" maxHeight={340}>
        <RdtSection title="表单控件">
          <RdtField label="采集开关" hint="切换详细日志"><RdtSwitch ariaLabel="详细日志" defaultValue /></RdtField>
          <RdtCheckbox label="包含缓存请求" defaultChecked />
          <RdtRadio label="标准模式" name="gallery-react-mode" defaultChecked />
          <RdtRadioGroup label="环境（单选）" options={galleryOptions} defaultValue="dev" />
          <RdtCheckboxGroup label="环境（复选）" options={galleryOptions} defaultValue={['test']} />
          <RdtMultiSelect ariaLabel="选择多个环境" options={galleryOptions} searchable clearable defaultValue={['dev']} />
        </RdtSection>
      </RdtScrollArea>
  )
}

function Overlays() {
  const [action, setAction] = useState('尚未选择操作')
  return (
      <RdtScrollArea ariaLabel="浮层组件" maxHeight={340}>
        <RdtSection title="浮层与其他">
          <RdtToolbar title="浮层">
            <RdtTooltip label="查看提示" text="悬停或聚焦显示提示" />
            <RdtPopover label="查看属性"><RdtKeyValue items={galleryMetadata} /></RdtPopover>
            <RdtContextMenu label="操作菜单" items={galleryMenu} onSelect={setAction} />
            <RdtDatePicker ariaLabel="选择日期范围" range />
          </RdtToolbar>
          <RdtStatusBar status={action} />
          <RdtCodeEditor code={galleryCode} language="json" />
          <RdtEmpty text="没有待处理任务" icon="check" />
        </RdtSection>
      </RdtScrollArea>
  )
}

const panels: Record<GalleryCategory, typeof RequestDiagnostics> = {
  diagnostics: RequestDiagnostics, form: FormControls, overlays: Overlays
}

startGallery('React', (category, container, ctx) => {
  const root = createRoot(container)
  const Panel = panels[category]
  root.render(<Panel />)
  ctx.onDispose(() => root.unmount())
})
