import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { defineConfig } from 'cypress'
import libCoverage from 'istanbul-lib-coverage'

/** Merged browser coverage of the run; `cypress/run.mjs` empties it before and turns it into reports after. */
export const E2E_COVERAGE_FILE = 'coverage/e2e/coverage-final.json'
/** The instrumented Vite server started by `cypress/run.mjs` (the dev stack's front on 5173 is not instrumented). */
export const E2E_PORT = 5174

export default defineConfig({
  // the specs read the run's players with cy.env() only; Cypress.env() would hand them to any page script
  allowCypressEnv: false,
  e2e: {
    baseUrl: `http://localhost:${E2E_PORT}`,
    viewportWidth: 1280,
    viewportHeight: 800,
    // The first visit of a page makes the dev server transform it; later ones are fast.
    defaultCommandTimeout: 10_000,
    pageLoadTimeout: 120_000,
    video: false,
    setupNodeEvents(on, config) {
      const file = resolve(config.projectRoot, E2E_COVERAGE_FILE)
      on('task', {
        /** Adds one page's `window.__coverage__` to the run's total. */
        coverage(pageCoverage: libCoverage.CoverageMapData) {
          const map = libCoverage.createCoverageMap(
            existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {},
          )
          map.merge(pageCoverage)
          mkdirSync(dirname(file), { recursive: true })
          writeFileSync(file, JSON.stringify(map.toJSON()))
          return null
        },
      })
    },
  },
})
