// Pages a visitor reaches without an account.
describe('Public pages', () => {
  it('shows the landing page and sends a new player to registration', () => {
    cy.visit('/')
    cy.getCy('landing-title').should('be.visible')
    cy.getCy('landing-play').click()
    cy.location('pathname').should('eq', '/register')
  })

  it('serves the French landing page under /fr', () => {
    cy.visit('/fr')
    cy.getCy('landing-title').should('be.visible')
    cy.get('html').should('have.attr', 'lang', 'fr')
  })

  it('shows the not-found page for an unknown address', () => {
    cy.visit('/no-such-page', { failOnStatusCode: false })
    cy.getCy('not-found').should('be.visible')
  })

  it('sends a signed-out visitor from a private page back to the landing page', () => {
    cy.visit('/home')
    cy.location('pathname').should('eq', '/')
    cy.getCy('landing-title').should('be.visible')
  })

  it('keeps the chosen style after a reload', () => {
    cy.visit('/settings')
    // the radio is visually hidden inside its card: click the card's input on purpose
    cy.getCy('theme-arcade').check({ force: true })
    cy.get('html').should('have.attr', 'data-theme', 'arcade')
    cy.reload()
    cy.get('html').should('have.attr', 'data-theme', 'arcade')
    cy.getCy('theme-arcade').should('be.checked')
  })
})
