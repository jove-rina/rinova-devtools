import '@rinova/devtools-styles'
import './styles/playground.css'

import { initDevtoolsHost } from './devtools-host'
import { renderComponentDocPage } from './pages/component-doc'
import { renderGuidePage } from './pages/guide'
import { renderOverviewPage } from './pages/overview'
import { renderRecipePage } from './pages/recipe'
import {
  closeMatrixDrawer,
  closeSearchModal,
  createSwissShell,
  initGlobalSearchShortcut
} from './pages/shell'
import { applyRootAttributes, getState, initRouter, subscribeState, type PlaygroundSection } from './state'
import { el } from './utils/ui-helpers'

const appRoot = document.getElementById('app')
if (!appRoot) throw new Error('#app mount element missing')

let activeDisposers: Array<() => void> = []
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

initDevtoolsHost()
initRouter()
initGlobalSearchShortcut()

const shell = createSwissShell()
const viewsHost = el('main', { className: 'views-host' })
appRoot.replaceChildren(shell.topbar, shell.compRuler, viewsHost)

function renderView(animateSectionEnter: boolean, heroStagger: boolean, componentSettle: boolean): void {
  disposeActiveView()
  const s = getState()
  applyRootAttributes(s)

  let viewEl: HTMLElement
  if (s.route.section === 'guide') {
    viewEl = renderGuidePage(activeDisposers)
  } else if (s.route.section === 'recipes') {
    viewEl = renderRecipePage(activeDisposers)
  } else if (s.route.section === 'components') {
    viewEl = renderComponentDocPage(activeDisposers, componentSettle)
  } else {
    viewEl = renderOverviewPage(activeDisposers, heroStagger)
  }

  if (animateSectionEnter) {
    viewEl.classList.add('view-root')
  }

  viewsHost.replaceChildren(viewEl)
  lastRenderedSection = s.route.section
}

subscribeState((next, changed) => {
  applyRootAttributes(next)

  if (changed.route) {
    closeSearchModal()
    closeMatrixDrawer()
    const sectionChanged = lastRenderedSection !== next.route.section
    const compChanged = !sectionChanged && next.route.section === 'components'
    shell.sync(sectionChanged)
    renderView(
      sectionChanged,
      next.route.section === 'overview' && sectionChanged,
      compChanged
    )
    return
  }

  if (changed.locale) {
    shell.sync(true)
    renderView(false, false, false)
    return
  }

  if (changed.theme || changed.mode) {
    shell.sync(true)
  }
})

shell.sync(true)
renderView(false, true, false)
