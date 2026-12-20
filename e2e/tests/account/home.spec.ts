// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { newAccount, openAs, savedSession, type Account } from '../helpers/accounts'

test.describe('Lobby', () => {
  test.describe('as player one', () => {
    test.use({ storageState: PLAYER_ONE.storageState })

    test('The lobby shows the player', { tag: '@p1' }, async ({ page }) => {
      // 1. As player one, open `/home`.
      await page.goto('/home')
      await expect(page).toHaveTitle('Profile | CampusCove')
      const { user } = savedSession(PLAYER_ONE)
      const handle = `${user.username}#${String(user.tag).padStart(4, '0')}`
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(handle)
      const main = page.locator('#main')
      for (const term of ['Friends', 'Coins', 'Gems']) {
        await expect(main.getByRole('term').filter({ hasText: term })).toBeVisible()
      }
      await expect(main.getByRole('definition')).toHaveCount(3)
      await expect(page.getByRole('button', { name: 'Launch game' })).toBeVisible()
    })

    test('Launch game opens the game', { tag: '@p1' }, async ({ page }) => {
      // 1. As player one, open `/home` and click "Launch game".
      await page.goto('/home')
      await page.getByRole('button', { name: 'Launch game' }).click()
      await expect(page).toHaveURL(/\/game$/)
      await expect(page.getByRole('progressbar', { name: 'Entering Campus Town' })).toBeVisible({ timeout: 30_000 })
      // Leave at once: one game session per account, and the game tests use player one later.
      await page.goto('about:blank')
    })
  })

  test.describe('as a new account', () => {
    let account: Account
    let page: Page

    test.beforeAll(async ({ browser }) => {
      account = await newAccount('home')
      page = (await openAs(browser, account)).page
    })

    test.afterAll(async () => {
      await page?.context().close()
    })

    test('Task list', { tag: '@p2' }, async () => {
      // 1. As a new account, open `/home`.
      await page.goto('/home')
      const tasks = page.getByRole('heading', { name: 'Tasks' }).locator('xpath=..').getByRole('listitem')
      await expect(tasks).toHaveCount(35)
      for (const task of await tasks.all()) {
        await expect(task).toContainText(/\d+ \/ \d+/)
      }
      await expect(tasks.first()).toContainText('0 / 100')
      await expect(tasks.first()).toContainText('Next: Bronze badge')
    })

    test('New account without friends', { tag: '@p3' }, async () => {
      // 1. As a new account, open `/home`.
      await page.goto('/home')
      await expect(page.getByText('No friends yet')).toBeVisible()
      await expect(page.getByText('0 of 0 online')).toBeVisible()

      // 2. Click "Add friends".
      await page.getByRole('link', { name: 'Add friends' }).click()
      await expect(page).toHaveURL(/\/friends$/)
    })
  })
})
