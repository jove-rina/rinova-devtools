export interface ComponentView<P, El extends HTMLElement = HTMLElement> {
  el: El
  update(props: P): void
  dispose?(): void
}

export interface ComponentDef<P, E, El extends HTMLElement = HTMLElement> {
  name: string
  create(props: P, emit: <K extends keyof E>(event: K, payload: E[K]) => void): ComponentView<P, El>
}

export interface ComponentHandle<P, E, El extends HTMLElement = HTMLElement> {
  readonly el: El
  /** Replace the current props with a complete snapshot. Framework adapters should keep using this. */
  setProps(props: P): void
  /** Shallow-merge props for imperative plugin use. Does not replace unspecified keys. */
  patchProps(props: Partial<P>): void
  on<K extends keyof E>(event: K, fn: (payload: E[K]) => void): () => void
  dispose(): void
}

export function defineComponent<P, E, El extends HTMLElement = HTMLElement>(
  def: ComponentDef<P, E, El>
): ComponentDef<P, E, El> {
  return def
}

export function mount<P, E, El extends HTMLElement>(
  def: ComponentDef<P, E, El>, props: P, parent?: HTMLElement
): ComponentHandle<P, E, El> {
  const listeners: { [K in keyof E]?: Set<(payload: E[K]) => void> } = Object.create(null)
  let disposed = false
  let current = props
  const view = def.create(props, (event, payload) => {
    const handlers = listeners[event]
    if (disposed || !handlers) return
    for (const fn of [...handlers]) {
      if (disposed) break
      if (handlers.has(fn)) fn(payload)
    }
  })
  // Do not steal an already-mounted custom trigger (e.g. a table row used as ContextMenu target).
  const attached = Boolean(parent && !view.el.isConnected)
  if (attached) parent!.appendChild(view.el)
  return {
    el: view.el,
    setProps(next) {
      if (disposed) return
      current = next
      view.update(current)
    },
    patchProps(partial) {
      if (disposed) return
      current = { ...current, ...partial }
      view.update(current)
    },
    on(event, fn) {
      if (disposed) return () => {}
      const handlers = listeners[event] ??= new Set()
      const handler = (payload: E[typeof event]) => fn(payload)
      handlers.add(handler)
      return () => { handlers.delete(handler) }
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const key of Reflect.ownKeys(listeners) as Array<keyof E>) listeners[key]?.clear()
      try {
        view.dispose?.()
      } finally {
        if (attached) view.el.remove()
      }
    }
  }
}
