import { button, h, icon } from '@rinova/devtools'

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } })
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

/** 复制成功反馈：加绿边 / 换对勾图标，1.2s 后还原（时长对齐组件库 COPY_FEEDBACK_MS） */
export function flashCopied(el: HTMLElement): void {
  el.classList.add('is-copied')
  const svg = el.querySelector('svg')
  const restore = svg ? svg.outerHTML : ''
  if (svg) svg.replaceWith(icon('check', 'sm', 2.2))
  setTimeout(() => {
    el.classList.remove('is-copied')
    if (restore) {
      const check = el.querySelector('svg')
      if (check) check.outerHTML = restore
    }
  }, 1200)
}

export function variant(label: string, node: Node, grow = false): HTMLElement {
  return h('div', { class: `gal-variant${grow ? ' gal-variant--grow' : ''}` }, [
    h('div', { class: 'gal-variant__stage' }, node),
    h('span', { class: 'gal-variant__label', text: label })
  ])
}

export interface CardSpec {
  name: string
  /** e.g. 内核 `Button`（工厂 `button()`）· 适配器 `RdtButton` */
  meta: string
  desc?: string
  variants: Node[]
  code: string
}

export function componentCard(spec: CardSpec): HTMLElement {
  const copy = button('', { icon: 'copy', tone: 'ghost', size: 'sm', ariaLabel: `复制 ${spec.name} 用法`, title: '复制用法' })
  copy.classList.add('gal-copy')
  copy.addEventListener('click', () => {
    void copyText(spec.code).then((ok) => ok && flashCopied(copy))
  })
  return h('article', { class: 'gal-card', id: `cmp-${spec.name.toLowerCase()}` }, [
    h('header', { class: 'gal-card__head' }, [
      h('span', { class: 'gal-card__name', text: spec.name }),
      h('span', { class: 'gal-card__meta', text: spec.meta })
    ]),
    spec.desc ? h('p', { class: 'gal-card__desc', text: spec.desc }) : null,
    h('div', { class: 'gal-variants' }, spec.variants),
    h('div', { class: 'gal-code-wrap' }, [
      h('pre', { class: 'gal-code' }, h('code', { text: spec.code })),
      copy
    ])
  ])
}

export function componentSection(id: string, title: string, desc: string, cards: HTMLElement[]): HTMLElement {
  return h('section', { class: 'gal-section', id }, [
    h('h2', { class: 'gal-section__title', text: title }),
    h('p', { class: 'gal-section__desc', text: desc }),
    h('div', { class: 'gal-cards' }, cards)
  ])
}
