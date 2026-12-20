// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Unknown URLs and redirects', () => {
  test('Unknown URL', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/nope`.
    await page.goto('/nope')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(page).toHaveTitle('Not found | CampusCove')

    // 2. Click "Back to home".
    await page.getByRole('link', { name: 'Back to home' }).click()
    await expect(page).toHaveURL(/localhost:5273\/$/)

    // 3. Open `/fr/nope`.
    await page.goto('/fr/nope')
    await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
  })
})
