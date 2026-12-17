import type { E2eAccount } from '../support/commands'

// Registration, sign-in and sign-out through the real forms and the real Laravel API.
describe('Accounts', () => {
  /** Token and password of the player the registration test creates, deleted after the suite. */
  let registered: { token: string; password: string } | null = null

  after(() => {
    if (!registered) return
    cy.request({
      method: 'DELETE',
      url: '/api/account',
      headers: { Authorization: `Bearer ${registered.token}` },
      body: { password: registered.password },
    })
  })

  it('refuses a registration without the consents, before calling the API', () => {
    cy.intercept('POST', '**/api/register').as('register')
    cy.visit('/register')
    cy.getCy('register-username').type('Nobody')
    cy.getCy('register-email').type('nobody@campuscove.test')
    cy.getCy('register-password').type('long enough password')
    cy.getCy('register-submit').click()
    cy.getCy('register-consents-error').should('be.visible')
    cy.location('pathname').should('eq', '/register')
    cy.get('@register.all').should('have.length', 0)
  })

  it('registers a new player and opens their home page', () => {
    const id = `e2e${Date.now().toString(36)}`
    const password = `pw-${id}-secret`
    cy.intercept('POST', '**/api/register').as('register')
    cy.visit('/register')
    cy.getCy('register-username').type(id)
    cy.getCy('register-email').type(`${id}@campuscove.test`)
    cy.getCy('register-password').type(password, { log: false })
    cy.getCy('register-terms').check()
    cy.getCy('register-age').check()
    cy.getCy('register-submit').click()
    cy.wait('@register').then(({ response }) => {
      expect(response?.statusCode).to.eq(201)
      registered = { token: response?.body.token, password }
    })
    cy.location('pathname').should('eq', '/home')
    cy.getCy('player-name').should('contain', id)
  })

  it('shows an error for a wrong password', () => {
    cy.env(['account']).then(({ account }) => {
      cy.visit('/login')
      cy.getCy('login-email').type((account as E2eAccount).email)
      cy.getCy('login-password').type('not the password', { log: false })
      cy.getCy('login-submit').click()
      cy.getCy('login-error').should('be.visible')
      cy.location('pathname').should('eq', '/login')
    })
  })

  it('signs in, then signs out from the profile menu', () => {
    // its own player: a login ends every other session of the account, the run's `account` included
    cy.env(['signInAccount']).then(({ signInAccount }) => {
      const player = signInAccount as E2eAccount
      cy.visit('/login')
      cy.getCy('login-email').type(player.email)
      cy.getCy('login-password').type(player.password, { log: false })
      cy.getCy('login-submit').click()
      cy.location('pathname').should('eq', '/home')
      cy.getCy('player-name').should('contain', player.username)

      cy.getCy('profile-menu').click()
      cy.getCy('logout').click()
      cy.location('pathname').should('eq', '/')
      cy.window().its('localStorage').invoke('getItem', 'campus_cove_auth').should('be.null')
    })
  })
})
