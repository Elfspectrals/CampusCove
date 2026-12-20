// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Shop closed', () => {
  test('Packs are shown and cannot be bought', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/gems`.
    await page.goto('/gems')
    await expect(page).toHaveTitle('Gems | CampusCove')
    await expect(page.getByRole('status').filter({ hasText: /demo is off/i })).toContainText(/no real-money sale/i)
    const main = page.locator('#main')
    for (const [gems, price] of [['100', '€1.99'], ['300', '€4.99'], ['650', '€9.99'], ['1,400', '€19.99']]) {
      await expect(main.getByText(`${gems} gems`, { exact: true }), `pack of ${gems}`).toBeVisible()
      await expect(main.getByText(price).first(), `price ${price}`).toBeVisible()
    }
    const buy = page.getByRole('button', { name: /^Buy/ })
    await expect(buy).toHaveCount(4)
    for (const button of await buy.all()) await expect(button).toBeDisabled()
    await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible()
  })
})
