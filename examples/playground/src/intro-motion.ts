import { COMPONENTS_CATALOG } from './data/components-catalog'
import { parsePath } from './state'
import { createBrandLogoSvg } from './utils/logo'
import { el } from './utils/ui-helpers'

export const INTRO_SEEN_KEY = 'rdt-playground-intro-seen'
export const INTRO_PLAYING_CLASS = 'intro-playing'

const TITLE_TEXT = 'RINOVA DEVTOOLS'
const SUBTITLE_TEXT = 'BUILT RIGHT INTO YOUR APP'
const COUNTER_DELAY_MS = 200
const COUNTER_DURATION_MS = 700
const FALLBACK_CLEANUP_MS = 2150

export interface ShouldPlayIntroOptions {
  search?: string
  pathname?: string
  storage?: Pick<Storage, 'getItem'> | null
  reducedMotion?: boolean
}

function getSafeSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  } catch {
    return false
  }
}

/**
 * Determine whether the Playground entrance motion should play on initial load.
 */
export function shouldPlayIntro(options: ShouldPlayIntroOptions = {}): boolean {
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion()
  if (reducedMotion) return false

  const search = options.search ?? (typeof location !== 'undefined' ? location.search : '')
  const params = new URLSearchParams(search)
  if (params.get('intro') === '1') return true
  if (params.has('component')) return false

  const pathname = options.pathname ?? (typeof location !== 'undefined' ? location.pathname : '/')
  const route = parsePath(pathname)
  if (route.section !== 'overview') return false

  const storage = options.storage === undefined ? getSafeSessionStorage() : options.storage
  try {
    return storage?.getItem(INTRO_SEEN_KEY) !== '1'
  } catch {
    return true
  }
}

function markIntroSeen(): void {
  const storage = getSafeSessionStorage()
  try {
    storage?.setItem(INTRO_SEEN_KEY, '1')
  } catch {
    // ignore storage quota/security errors
  }
}

function isFromDevtoolsHost(event: Event): boolean {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : []
  for (const node of path) {
    if (node instanceof Element && (node.tagName === 'RINOVA-DEVTOOLS' || node.hasAttribute('data-rdt-host'))) {
      return true
    }
  }
  const target = event.target
  return target instanceof Element && Boolean(target.closest('rinova-devtools, [data-rdt-host]'))
}

/**
 * Mount and orchestrate the opening Logo Keylock entrance animation.
 * Cleans up `.motion-overlay` and GPU layers via `animationend`, skip, or safety fallback.
 */
export function initIntroMotion(appRoot: HTMLElement, appContent: HTMLElement): () => void {
  if (!shouldPlayIntro()) {
    document.body.classList.remove(INTRO_PLAYING_CLASS)
    return () => {}
  }

  markIntroSeen()
  document.body.classList.add(INTRO_PLAYING_CLASS)

  const pctCounter = el('span', { className: 'gate-tag gate-tag--pct', text: '00.0%' })
  const gateTl = el('div', { className: 'quad-gate gate-tl' }, [
    el('span', { className: 'gate-tag', text: 'SYS // RINOVA-KERNEL' })
  ])
  const gateTr = el('div', { className: 'quad-gate gate-tr' }, [pctCounter])
  const gateBl = el('div', { className: 'quad-gate gate-bl' }, [
    el('span', { className: 'gate-tag', text: 'QUAD APERTURE LOCK' })
  ])
  const gateBr = el('div', { className: 'quad-gate gate-br' }, [
    el('span', { className: 'gate-tag', text: `${COMPONENTS_CATALOG.length} COMPONENTS READY` })
  ])

  const keylockLogo = createBrandLogoSvg({
    size: 88,
    className: 'keylock-logo',
    withFrame: false,
    partPrefix: 'kl'
  })

  const overlay = el(
    'div',
    {
      className: 'motion-overlay',
      'aria-hidden': 'true',
      'data-intro-overlay': 'true'
    },
    [
      gateTl,
      gateTr,
      gateBl,
      gateBr,
      el('div', { className: 'seam-h' }),
      el('div', { className: 'seam-v' }),
      el('div', { className: 'keylock-stage' }, [
        keylockLogo,
        el('div', { className: 'title-wrap' }, [
          el('div', { className: 'kl-title', text: TITLE_TEXT }),
          el('div', { className: 'kl-sub', text: SUBTITLE_TEXT })
        ])
      ])
    ]
  )

  appRoot.appendChild(overlay)

  let rafId = 0
  let fallbackTimer = 0
  let overlayRemoved = false
  let finished = false

  const removeOverlay = () => {
    if (overlayRemoved) return
    overlayRemoved = true
    overlay.remove()
  }

  const finish = () => {
    if (finished) return
    finished = true
    cancelAnimationFrame(rafId)
    window.clearTimeout(fallbackTimer)
    removeOverlay()
    document.body.classList.remove(INTRO_PLAYING_CLASS)
    gateTr.removeEventListener('animationend', onGateTrAnimationEnd)
    appContent.removeEventListener('animationend', onStageAnimationEnd)
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('pointerdown', onPointerDown, true)
    window.removeEventListener('click', onClick, true)
  }

  const onGateTrAnimationEnd = (e: AnimationEvent) => {
    if (e.target === gateTr && e.animationName === 'introSplitTR') {
      removeOverlay()
    }
  }

  const onStageAnimationEnd = (e: AnimationEvent) => {
    if (e.target === appContent && e.animationName === 'introStageReveal') {
      finish()
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.isComposing) {
      e.preventDefault()
      e.stopImmediatePropagation()
      finish()
    }
  }

  const onPointerDown = (e: PointerEvent) => {
    if (isFromDevtoolsHost(e)) return
    const suppressClick = (clickEvent: MouseEvent) => {
      clickEvent.preventDefault()
      clickEvent.stopImmediatePropagation()
      window.removeEventListener('click', suppressClick, true)
    }
    window.addEventListener('click', suppressClick, true)
    window.setTimeout(() => window.removeEventListener('click', suppressClick, true), 400)
    finish()
  }

  const onClick = (e: MouseEvent) => {
    if (isFromDevtoolsHost(e)) return
    finish()
  }

  gateTr.addEventListener('animationend', onGateTrAnimationEnd)
  appContent.addEventListener('animationend', onStageAnimationEnd)
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('click', onClick, true)

  const startTime = performance.now() + COUNTER_DELAY_MS
  const tickCounter = (now: number) => {
    if (finished || overlayRemoved) return
    if (now < startTime) {
      rafId = requestAnimationFrame(tickCounter)
      return
    }
    const progress = Math.min(1, (now - startTime) / COUNTER_DURATION_MS)
    const eased = 1 - Math.pow(1 - progress, 4)
    pctCounter.textContent = `${(eased * 100).toFixed(1).padStart(5, '0')}%`
    if (progress < 1) {
      rafId = requestAnimationFrame(tickCounter)
    }
  }
  rafId = requestAnimationFrame(tickCounter)

  fallbackTimer = window.setTimeout(finish, FALLBACK_CLEANUP_MS)

  return finish
}
