// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Unknown URLs and redirects', () => {
  test('Player pages send a guest to the landing page', { tag: '@p1' }, async ({ page }) => {
    // 1. Open in turn `/home`, `/friends`, `/gems`, `/gems/return` and `/game`.
    for (const path of ['/home', '/friends', '/gems', '/gems/return', '/game']) {
      await page.goto(path)
      await expect(page, path).toHaveURL(/localhost:5273\/$/)
    }
  })

  test('Admin pages send a guest to sign in', { tag: '@p1' }, async ({ page }) => {
    // 1. Open in turn the admin pages and `/NewNation`.
    const paths = [
      '/admin/users', '/admin/shop', '/admin/shop-skin', '/admin/inventories', '/admin/housing',
      '/admin/security', '/admin/planner', '/admin/editor', '/admin/npc', '/NewNation',
    ]
    for (const path of paths) {
      await page.goto(path)
      await expect(page, path).toHaveURL(/\/login(\?|$)/)
    }
  })

  test('Old shop addresses', { tag: '@p3' }, async ({ page }) => {
    // 1. Open `/shop`, then `/shop-skin`.
    await page.goto('/shop')
    await expect(page).toHaveURL(/localhost:5273\/$/)
    await page.goto('/shop-skin')
    await expect(page).toHaveURL(/localhost:5273\/$/)

    // 2. With `cc_locale` set to `fr`, open `/fr/shop-skin`.
    await page.evaluate(() => localStorage.setItem('cc_locale', 'fr'))
    await page.goto('/fr/shop-skin')
    await expect(page).toHaveURL(/\/fr$/)
  })

  test('Settings are open to guests', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/settings`.
    await page.goto('/settings')
    await expect(page).toHaveURL(/\/settings$/)
    await expect(page.getByRole('radio')).toHaveCount(6)
  })
})
