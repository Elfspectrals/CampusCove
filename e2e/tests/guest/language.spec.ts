// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST, openGuest } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Language', () => {
  test('Switching to French is remembered', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/` and click "Français" in the footer.
    await page.goto('/')
    await page.getByRole('contentinfo').getByRole('button', { name: 'Français' }).click()
    await expect(page).toHaveURL(/\/fr$/)
    expect(await page.evaluate(() => localStorage.getItem('cc_locale'))).toBe('fr')

    // 2. Open `/`.
    await page.goto('/')
    await expect(page).toHaveURL(/\/fr$/)

    // 3. Open `/login`.
    await page.goto('/login')
    await expect(
      page.locator('#main').getByRole('heading', { name: 'Connexion' }).or(page.locator('#main').getByRole('button', { name: 'Connexion' })).first(),
    ).toBeVisible()
  })

  test('A French browser gets the French page', { tag: '@p2' }, async ({ browser }) => {
    // 1. In a context with `locale: 'fr-FR'` and no storage, open `/legal/terms`.
    const { context, page } = await openGuest(browser, { locale: 'fr-FR' })
    try {
      await page.goto('/legal/terms')
      await expect(page).toHaveURL(/\/fr\/legal\/terms$/)

      // 2. Click "English" in the footer.
      await page.getByRole('contentinfo').getByRole('button', { name: 'English' }).click()
      await expect(page).toHaveURL(/\/legal\/terms$/)
      await expect(page).not.toHaveURL(/\/fr\//)
    } finally {
      await context.close()
    }
  })
})
