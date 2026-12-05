import { tr } from '../i18n/active'
import { defineComponent, mount } from './component'
import { button, h } from './dom'
import { Input } from './form-controls'

export interface ToolbarSearchProps {
  placeholder?: string
  ariaLabel?: string
  onInput?: (value: string) => void
}

/** 工具栏搜索：默认图标，点击原地展开；空且失焦 / Esc 收起，有内容则保持展开。 */
export const ToolbarSearch = defineComponent<ToolbarSearchProps, { input: string }>({
  name: 'ToolbarSearch',
  create(props, emit) {
    const input = mount(Input, {
      type: 'search',
      size: 'sm',
      placeholder: props.placeholder,
      ariaLabel: props.ariaLabel
    })
    const field = () => input.el.querySelector('input')!
    const toggle = button('', {
      icon: 'search',
      tone: 'ghost',
      ariaLabel: props.ariaLabel || tr('network.filterLabel'),
      onClick: () => expand(true)
    })
    toggle.classList.add('rdt-toolbar-search__toggle')
    const el = h('div', { class: 'rdt-toolbar-search' }, [toggle, input.el])
    let expanded = false

    const hasText = () => field().value.trim().length > 0
    const sync = () => {
      const open = expanded || hasText()
      el.classList.toggle('is-open', open)
      toggle.tabIndex = open ? -1 : 0
      toggle.setAttribute('aria-hidden', String(open))
      field().tabIndex = open ? 0 : -1
    }
    const expand = (focus: boolean) => {
      expanded = true
      sync()
      if (focus) field().focus()
    }
    const collapse = () => {
      if (hasText()) return
      expanded = false
      sync()
    }
    const activeElement = () => {
      const root = el.getRootNode()
      return root instanceof ShadowRoot ? root.activeElement : document.activeElement
    }
    const onFocus = () => expand(false)
    const onBlur = () => {
      queueMicrotask(() => {
        const active = activeElement()
        if (active && el.contains(active)) return
        collapse()
      })
    }
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || hasText()) return
      event.preventDefault()
      event.stopPropagation()
      expanded = false
      sync()
      toggle.focus()
    }
    const wireInput = (next: ToolbarSearchProps) => {
      input.setProps({
        type: 'search',
        size: 'sm',
        placeholder: next.placeholder,
        ariaLabel: next.ariaLabel,
        onInput: (value) => {
          next.onInput?.(value)
          emit('input', value)
          sync()
        }
      })
    }
    field().addEventListener('focus', onFocus)
    field().addEventListener('blur', onBlur)
    field().addEventListener('keydown', onKeydown)
    const update = (next: ToolbarSearchProps) => {
      props = next
      wireInput(props)
      const label = props.ariaLabel || tr('network.filterLabel')
      toggle.setAttribute('aria-label', label)
      toggle.title = label
      sync()
    }
    update(props)
    return {
      el,
      update,
      dispose() {
        field().removeEventListener('focus', onFocus)
        field().removeEventListener('blur', onBlur)
        field().removeEventListener('keydown', onKeydown)
        input.dispose()
      }
    }
  }
})

/** 筛选条溢出时加边缘渐隐，避免末尾胶囊被容器硬裁且看不出还能滑动。 */
export function bindFilterOverflow(el: HTMLElement): { sync(): void; dispose(): void } {
  const sync = () => {
    const overflow = el.scrollWidth > el.clientWidth + 1
    const atStart = el.scrollLeft <= 1
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
    el.classList.toggle('is-overflowing', overflow)
    if (!overflow) el.removeAttribute('data-fade')
    else if (atStart) el.dataset.fade = 'end'
    else if (atEnd) el.dataset.fade = 'start'
    else el.dataset.fade = 'both'
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null
  observer?.observe(el)
  el.addEventListener('scroll', sync)
  sync()
  return {
    sync,
    dispose() {
      observer?.disconnect()
      el.removeEventListener('scroll', sync)
    }
  }
}
