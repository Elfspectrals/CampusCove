// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST, viewport: { width: 375, height: 812 } })

test.describe('Landing page', () => {
  test('No horizontal scroll on a phone', { tag: '@p2' }, async ({ page }) => {
    // 1. Set the viewport to 375 × 812.
    // 2. Open in turn `/`, `/login`, `/register`, `/legal/terms`, `/settings` and `/nope`.
    for (const path of ['/', '/login', '/register', '/legal/terms', '/settings', '/nope']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(scrollWidth, `horizontal scroll on ${path}`).toBeLessThanOrEqual(clientWidth)
    }
  })
})

test.describe('Unknown URLs and redirects', () => {
  test('Mobile menu of a guest', { tag: '@p3' }, async ({ page }) => {
    // 1. With a 375 px wide viewport, open `/settings` and click "Open menu".
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Open menu' }).click()
    const menu = page.getByRole('complementary', { name: 'Main navigation' })
    await expect(menu.getByRole('link', { name: 'Home' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Settings' })).toBeVisible()

    // 2. Click "Close menu".
    await page.getByRole('button', { name: 'Close menu' }).click()
    await expect(page.getByRole('button', { name: 'Close menu' })).toBeHidden()
    await expect(menu.getByRole('link', { name: 'Home' })).toBeHidden()
  })
})
