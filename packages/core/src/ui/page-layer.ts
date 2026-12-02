import styles from '../styles/index.less?inline'

/** Light-DOM host for official popups that have no `.rdt-root` / ShadowRoot to mount into. */
export const PAGE_OVERLAY_HOST_ID = 'rdt-page-overlays'

/**
 * Return the style-bearing `.rdt-root` used when `createPopup` falls back outside
 * the DevTools Shadow DOM. The host is `position: fixed` and ignores pointer
 * events, so opening a page-level Popover does not shove the document or
 * collapse into an unthemed in-flow bar.
 */
export function pageOverlayRoot(doc: Document = document): HTMLElement {
  const existing = doc.getElementById(PAGE_OVERLAY_HOST_ID)
  if (existing?.shadowRoot) {
    const root = existing.shadowRoot.querySelector('.rdt-root')
    if (root instanceof HTMLElement) return root
  }

  const host = doc.createElement('div')
  host.id = PAGE_OVERLAY_HOST_ID
  host.setAttribute('data-rdt-page-overlays', '')
  host.style.cssText = [
    'position:fixed',
    'inset:0',
    'width:auto',
    'height:auto',
    'margin:0',
    'padding:0',
    'border:0',
    'pointer-events:none',
    'z-index:2147483646'
  ].join(';')
  const shadow = host.attachShadow({ mode: 'open' })
  const style = doc.createElement('style')
  style.textContent = styles
  const root = doc.createElement('div')
  root.className = 'rdt-root'
  shadow.append(style, root)
  existing?.remove()
  const mountAt = doc.body ?? doc.documentElement
  mountAt.append(host)
  return root
}
