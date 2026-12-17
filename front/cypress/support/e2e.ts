import './commands'

declare global {
  interface Window {
    /** Set by vite-plugin-istanbul on the instrumented e2e server. */
    __coverage__?: Record<string, unknown>
  }
}

// Every page a test loads keeps its own coverage counters; a full reload starts new ones. Keep each window to read
// its counters once the test is over (the object outlives the navigation).
let windows: Window[] = []

beforeEach(() => {
  windows = []
})

Cypress.on('window:before:load', (win) => {
  windows.push(win)
  // English unless a test says otherwise, whatever the browser's language (i18n reads the saved choice first).
  win.localStorage.setItem('cc_locale', 'en')
})

afterEach(() => {
  for (const win of windows) {
    if (win.__coverage__) cy.task('coverage', win.__coverage__, { log: false })
  }
})
