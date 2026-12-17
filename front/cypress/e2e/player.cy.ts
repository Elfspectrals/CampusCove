// A signed-in player: their pages and the way into the game.
describe('Signed-in player', () => {
  it('shows their name on the home page', () => {
    cy.visitSignedIn('/home').then((player) => {
      cy.getCy('player-name').should('contain', player.username)
    })
  })

  it('skips the sign-in page when already signed in', () => {
    cy.visitSignedIn('/login')
    cy.location('pathname').should('eq', '/home')
  })

  it('opens the game behind its loading screen', () => {
    cy.visitSignedIn('/game')
    cy.getCy('game-loading').should('be.visible')
  })
})
