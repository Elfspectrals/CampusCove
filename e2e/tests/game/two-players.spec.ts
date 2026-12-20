// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE, PLAYER_TWO } from '../accounts'
import { savedSession } from '../helpers/accounts'
import { handleOf } from '../helpers/friends'
import { GAME_TIMEOUT, LOAD_TIMEOUT, adminPanel, closeAdminConsole, distance, giveCash, lockPointer, openAdminConsole, openGame, readXYZ, tap } from './game'

test.describe.configure({ mode: 'default' })

test.describe('Two players', () => {
  let one: Page
  let two: Page
  const twoName = handleOf(savedSession(PLAYER_TWO))

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(2 * LOAD_TIMEOUT)
    one = (await openGame(browser, PLAYER_ONE.storageState)).page
    two = (await openGame(browser, PLAYER_TWO.storageState)).page
  })

  test.afterAll(async () => {
    test.setTimeout(180_000)
    await one?.context().close()
    await two?.context().close()
  })

  test.beforeEach(async () => {
    test.setTimeout(GAME_TIMEOUT)
    for (const page of [one, two]) {
      if (await adminPanel(page).isVisible()) await closeAdminConsole(page)
      if (await page.getByRole('dialog', { name: 'Pause' }).isVisible()) await lockPointer(page)
    }
  })

  /** Opens player one's console with player two chosen in "Player". */
  async function consoleOnPlayerTwo() {
    const panel = await openAdminConsole(one)
    const radio = panel.getByRole('radiogroup', { name: 'Player' }).getByRole('radio', { name: new RegExp(savedSession(PLAYER_TWO).user.username) })
    await radio.click()
    await expect(radio).toBeChecked()
    return panel
  }

  test('They see each other in the list', { tag: '@p1' }, async () => {
    // 1. With both in the town, tap Tab on player one.
    await tap(one, 'Tab')
    // The region misses its number (finding 18): the heading carries it.
    const list = one.getByRole('region', { name: /^Players here/ })
    await expect(list.getByRole('heading', { name: 'Players here (1)' })).toBeVisible({ timeout: 30_000 })
    await expect(list).toContainText(twoName)
    await expect(list.getByRole('slider', { name: `Volume of ${twoName}` })).toBeVisible()

    // 2. Click "Mute".
    await list.getByRole('button', { name: 'Mute' }).click()
    await expect(list.getByRole('button', { name: 'Unmute' })).toBeVisible()
    await list.getByRole('button', { name: 'Unmute' }).click()
    await tap(one, 'Tab')
    await expect(list).toBeHidden()
  })

  test('An admin gives coins to the other player', { tag: '@p1' }, async () => {
    // 1. On player one, open the admin console and choose player two in "Player".
    await consoleOnPlayerTwo()

    // 2. Give 100 in cash.
    await giveCash(one, 100)
    await expect(two.getByText(/gave you 100 coins in cash\./)).toBeVisible({ timeout: 30_000 })
  })

  test('An admin brings the other player', { tag: '@p2' }, async () => {
    // 1. With player two chosen in the console, click "Bring here".
    const panel = await consoleOnPlayerTwo()
    await panel.getByRole('button', { name: 'Bring here' }).click()
    await expect.poll(async () => distance(await readXYZ(two), await readXYZ(one)), { timeout: 30_000 }).toBeLessThanOrEqual(2)
  })
})
