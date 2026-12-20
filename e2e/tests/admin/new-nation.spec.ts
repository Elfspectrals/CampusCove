// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('World tools', () => {
  test('New Nation catalogue', { tag: '@p3' }, async ({ page }) => {
    // 1. Open `/NewNation`.
    await page.goto('/NewNation')
    await expect(page.getByRole('heading', { level: 1, name: 'New Nation' })).toBeVisible({ timeout: 30_000 })
    for (const filter of ['All', 'Apartment', 'Skins & more', 'Fishing']) {
      await expect(page.getByRole('button', { name: new RegExp(`^${filter.replace('&', '\\&')} \\d+$`) }), filter).toBeVisible()
    }
  })
})
