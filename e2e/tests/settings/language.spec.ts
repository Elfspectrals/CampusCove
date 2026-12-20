// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Language', () => {
  test('Change the language on an app page', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/settings` and click "Français" in the footer.
    await page.goto('/settings')
    await page.getByRole('contentinfo').getByRole('button', { name: 'Français' }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Paramètres' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('cc_locale'))).toBe('fr')

    // 2. Reload.
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Paramètres' })).toBeVisible()
  })
})
