import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  RdtButton, RdtDialog, RdtInput, RdtJsonView, RdtSection, RdtSelect, RdtStatusBar, RdtTable, RdtToolbar,
  RdtCheckbox, RdtCheckboxGroup, RdtCodeEditor, RdtContextMenu, RdtDatePicker, RdtEmpty, RdtField,
  RdtKeyValue, RdtMultiSelect, RdtPopover, RdtRadio, RdtRadioGroup, RdtScrollArea, RdtSegmented, RdtSplitter, RdtSwitch, RdtTabs, RdtTag, RdtTextarea, RdtTooltip
} from '@rinova/devtools-react'
import { columns, dataTabs, filterRequests, galleryCode, galleryMenu, galleryMetadata, galleryOptions, longSource, pagedDemo, requestCount, requestDetail, stackError, statusOptions, viewOptions } from './data'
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
        requests: <RdtSplitter height={190} second={<RdtKeyValue items={requestDetail(selected)} compact />}>
          <RdtTable ariaLabel="诊断请求列表" columns={columns} rows={rows} maxHeight={108} empty="没有匹配的请求"
            activeRowKey={selected?.id} onRowClick={setActiveKey} />
        </RdtSplitter>,
        source: <RdtKeyValue items={galleryMetadata} compact />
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
          <RdtField label="备注"><RdtTextarea ariaLabel="备注" rows={3} defaultValue="示例备注" mono /></RdtField>
          <RdtInput clearable prefixIcon="search" size="sm" placeholder="可清除筛选" ariaLabel="可清除筛选" defaultValue="demo" />
          <RdtTag text="稳定" tone="ok" />
          <RdtTag text="滞后" tone="warn" />
          <RdtSegmented ariaLabel="视图" items={viewOptions} defaultValue="json" />
          <RdtInput ariaLabel="只读标题" defaultValue="只读内容" readonly />
          <RdtInput ariaLabel="禁用输入" defaultValue="不可编辑" disabled />
          <RdtSelect ariaLabel="只读状态" options={statusOptions} defaultValue="all" readonly />
          <RdtSwitch ariaLabel="只读开关" defaultValue={true} readonly />
          <RdtField label="禁用开关（关）"><RdtSwitch ariaLabel="禁用开关（关）" disabled /></RdtField>
          <RdtField label="禁用开关（开）"><RdtSwitch ariaLabel="禁用开关（开）" defaultValue disabled /></RdtField>
          <RdtTextarea ariaLabel="只读备注" defaultValue="示例备注" readonly />
          <RdtMultiSelect ariaLabel="只读多选" options={galleryOptions} defaultValue={['dev']} readonly />
          <RdtDatePicker ariaLabel="只读日期" defaultValue="2020-01-10" readonly />
          <RdtDatePicker ariaLabel="禁用日期" disabled />
          <RdtDatePicker ariaLabel="禁用且只读日期" defaultValue="2020-01-10" disabled readonly />
          <RdtCheckbox label="只读复选" defaultChecked readonly />
          <RdtRadio label="只读单选" name="gallery-react-readonly" defaultChecked readonly />
          <RdtSegmented ariaLabel="只读分段" items={viewOptions} defaultValue="json" readonly />
          <RdtSegmented ariaLabel="禁用分段" items={viewOptions} defaultValue="json" disabled readonly />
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
            <RdtPopover label="查看属性"><RdtKeyValue items={galleryMetadata} compact /></RdtPopover>
            <RdtContextMenu label="操作菜单" items={galleryMenu} onSelect={setAction} />
            <RdtDatePicker ariaLabel="选择日期" defaultValue="2020-01-10" min="2020-01-05" max="2020-01-20" />
            <RdtDatePicker ariaLabel="选择日期范围" range />
            <RdtButton label="危险操作" confirm onClick={() => setAction('已确认执行')} />
          </RdtToolbar>
          <RdtStatusBar status={action} />
          <RdtJsonView value={pagedDemo} depth={1} />
          <RdtJsonView value={{ error: stackError }} depth={2} />
          <RdtCodeEditor code={galleryCode} language="json" />
          <RdtCodeEditor code={longSource} language="js" ariaLabel="长代码" />
          <RdtScrollArea ariaLabel="定高 JSON 滚动区" style={{ height: '420px' }}><RdtJsonView value={pagedDemo} /></RdtScrollArea>
          <RdtSplitter className="gallery-json-split" height={155} second={<RdtKeyValue items={galleryMetadata} />}>
            <RdtJsonView value={pagedDemo} />
          </RdtSplitter>
          <RdtEmpty text="没有待处理任务" icon="check" />
          <RdtEmpty text="紧凑空状态" icon="search" compact />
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
