// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { newAccount, sessionState } from '../helpers/accounts'
import { LOAD_TIMEOUT, enterGame, freePointer, loadingBar, lockPointer, newGameContext } from './game'

test.describe.configure({ mode: 'default' })

test.describe('First entry', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    const account = await newAccount('newcomer')
    page = await (await newGameContext(browser, sessionState(account))).newPage()
  })

  test.afterAll(async () => {
    await page?.context().close()
  })

  test('Create a character and enter the town', { tag: '@p1' }, async () => {
    test.setTimeout(2 * LOAD_TIMEOUT)
    const creator = page.getByRole('region', { name: 'Create your character' })

    // 1. As a new account, open `/game`.
    await page.goto('/game')
    await expect(loadingBar(page)).toBeVisible({ timeout: 60_000 })
    for (const step of ['Your character', 'The town and buildings', 'Shops, decor and neighbours', 'Joining the server']) {
      await expect(loadingBar(page).getByRole('listitem').filter({ hasText: step })).toBeVisible()
    }
    await expect(creator).toBeVisible({ timeout: LOAD_TIMEOUT })
    const groups: [string, string[] | number][] = [
      ['Body', ['Man', 'Woman']],
      ['Face', 6],
      ['Build', ['Slim', 'Normal', 'Broad']],
      ['Skin tone', 8],
      ['Haircut', ['Classic', 'Short', 'Long', 'Curly', 'Buzz cut', 'Ponytail']],
    ]
    for (const [name, options] of groups) {
      const group = creator.getByRole('group', { name })
      if (typeof options === 'number') await expect(group.getByRole('button'), name).toHaveCount(options)
      else for (const option of options) await expect(group.getByRole('button', { name: option, exact: true })).toBeVisible()
    }
    await expect(creator.getByLabel('Hair colour')).toBeVisible()

    // 2. Press Escape.
    await page.keyboard.press('Escape')
    await expect(creator).toBeVisible()

    // 3. Click "Woman", "Ponytail" and "Broad".
    for (const choice of ['Woman', 'Ponytail', 'Broad']) {
      const button = creator.getByRole('button', { name: choice, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
    }

    // 4. Click "Enter the town" and wait for the end of the load.
    await creator.getByRole('button', { name: 'Enter the town' }).click()
    await expect(loadingBar(page)).toBeHidden({ timeout: LOAD_TIMEOUT })
    await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
    await expect(page.getByText('Campus Town', { exact: true }).first()).toBeVisible()
    for (const bar of ['Health', 'Stamina']) {
      await expect(page.getByRole('progressbar', { name: bar }).locator('xpath=..')).toContainText('100')
    }
    const quest = page.getByRole('region', { name: 'First day · 1/5' })
    await expect(quest).toContainText('Pick 6 apples at the orchard')

    // 5. Reload and enter again.
    await enterGame(page, { clickEnter: false })
    await expect(creator).toBeHidden()
    await expect(page.getByRole('button', { name: 'Enter the town' })).toBeHidden()
  })

  test('Skip the tutorial', { tag: '@p2' }, async () => {
    test.setTimeout(LOAD_TIMEOUT)
    await lockPointer(page)
    const quest = page.getByRole('region', { name: /^First day/ })

    // 1. With the Pause menu closed, click "Skip" in "First day · 1/5".
    await quest.getByRole('button', { name: 'Skip' }).click()
    await expect(page.getByText('Skip the tutorial? You will not get the New citizen badge. You can resume it in the settings.')).toBeVisible()
    await expect(quest.getByRole('button', { name: 'Keep going' })).toBeVisible()
    await expect(quest.getByRole('button', { name: 'Skip' })).toBeVisible()

    // 2. Click "Keep going".
    await quest.getByRole('button', { name: 'Keep going' }).click()
    await expect(quest).toContainText('Pick 6 apples at the orchard')

    // 3. Click "Skip" twice (ask, then confirm).
    await quest.getByRole('button', { name: 'Skip' }).click()
    await quest.getByRole('button', { name: 'Skip' }).click()
    await expect(quest).toBeHidden()

    // 4. Open Pause, Options, tab Interface.
    await freePointer(page)
    await page.getByRole('dialog', { name: 'Pause' }).getByRole('button', { name: 'Options' }).click()
    await page.getByRole('tab', { name: 'Interface' }).click()
    const resume = page.getByRole('button', { name: 'Resume the tutorial' })
    await expect(resume).toBeVisible()

    // 5. Click it.
    await resume.click()
    await expect(quest).toBeVisible()
  })
})
