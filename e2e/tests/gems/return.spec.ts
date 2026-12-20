// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Shop closed', () => {
  test('Unknown order on the return page', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/gems/return?order=00000000-…&result=success`.
    await page.goto('/gems/return?order=00000000-0000-0000-0000-000000000000&result=success')
    await expect(page.getByText('This order does not exist or belongs to another account.')).toBeVisible()

    // 2. Click "Back to the gem shop".
    await page.getByRole('link', { name: 'Back to the gem shop' }).click()
    await expect(page).toHaveURL(/\/gems$/)
  })
})
