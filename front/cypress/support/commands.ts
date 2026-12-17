/** A player `cypress/run.mjs` registers before the run and deletes after it (`cy.env(['account'])`). */
export interface E2eAccount {
  email: string
  password: string
  username: string
  token: string
  user: Record<string, unknown>
}

/** Same key as `src/api/session.ts`: the app reads its session from there at start-up. */
const AUTH_KEY = 'campus_cove_auth'

declare global {
  namespace Cypress {
    interface Chainable {
      /** Opens `path` signed in as the run's player, without going through the login form. */
      visitSignedIn(path: string): Chainable<E2eAccount>
      /** Gets an element by its `data-cy` attribute. */
      getCy(name: string): Chainable<JQuery<HTMLElement>>
    }
  }
}

Cypress.Commands.add('getCy', (name: string) => cy.get(`[data-cy="${name}"]`))

Cypress.Commands.add('visitSignedIn', (path: string) =>
  cy.env(['account']).then(({ account }) => {
    const player = account as E2eAccount
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem(AUTH_KEY, JSON.stringify({ user: player.user, token: player.token }))
      },
    })
    return cy.wrap(player, { log: false })
  }),
)
