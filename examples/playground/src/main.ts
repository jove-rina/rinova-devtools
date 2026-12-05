import '@rinova/devtools-styles'
import './styles/playground.css'

import { initDevtoolsHost } from './devtools-host'
import { renderComponentDocPage } from './pages/component-doc'
import { renderGuidePage } from './pages/guide'
import { renderOverviewPage } from './pages/overview'
import { renderRecipePage } from './pages/recipe'
import {
  closeAppearancePopover,
  closeMobileDrawer,
  closeSearchModal,
  initGlobalSearchShortcut,
  renderNavbar,
  restoreMobileDrawerIfOpen,
  syncNavbarInPlace
} from './pages/shell'
import { applyRootAttributes, getState, initRouter, subscribeState, type PlaygroundSection } from './state'

const appRoot = document.getElementById('app')
if (!appRoot) throw new Error('#app mount element missing')

let activeDisposers: Array<() => void> = []
let navbarEl: HTMLElement | null = null
let bodySlotEl: HTMLElement | null = null
let lastRenderedSection: PlaygroundSection | null = null

function disposeActiveView(): void {
  for (const fn of activeDisposers) {
    try {
      fn()
    } catch {
      // ignore cleanup errors
    }
  }
  activeDisposers = []
}

function renderBody(animateEnter: boolean, heroStagger: boolean): void {
  disposeActiveView()
  const s = getState()
  applyRootAttributes(s)

  let body: HTMLElement
  if (s.route.section === 'guide') {
    body = renderGuidePage()
  } else if (s.route.section === 'recipes') {
    body = renderRecipePage(activeDisposers)
  } else if (s.route.section === 'components') {
    body = renderComponentDocPage(activeDisposers)
  } else {
    body = renderOverviewPage(activeDisposers, heroStagger)
  }

  if (animateEnter) {
    body.classList.add('pg-page-enter')
  }

  if (!navbarEl) {
    navbarEl = renderNavbar()
    bodySlotEl = body
    appRoot!.replaceChildren(navbarEl, bodySlotEl)
  } else if (bodySlotEl) {
    bodySlotEl.replaceWith(body)
    bodySlotEl = body
  }

  lastRenderedSection = s.route.section
}

initDevtoolsHost()
initRouter()
initGlobalSearchShortcut()

subscribeState((next, changed) => {
  applyRootAttributes(next)
  syncNavbarInPlace()

  if (changed.route) {
    closeSearchModal(true)
    closeMobileDrawer()
    closeAppearancePopover()
    const sectionChanged = lastRenderedSection !== next.route.section
    renderBody(sectionChanged, next.route.section === 'overview' && sectionChanged)
    return
  }

  if (changed.locale) {
    renderBody(false, false)
    restoreMobileDrawerIfOpen()
    return
  }

  restoreMobileDrawerIfOpen()
})

renderBody(false, true)
