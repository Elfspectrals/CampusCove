// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { savedSession } from '../helpers/accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Header and menus', () => {
  test('Header links', { tag: '@p1' }, async ({ page }) => {
    // 1. As player one, open `/home` and click in turn Friends, Settings and Lobby in the header.
    await page.goto('/home')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await nav.getByRole('link', { name: 'Friends' }).click()
    await expect(page).toHaveURL(/\/friends$/)
    await nav.getByRole('link', { name: 'Settings' }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await nav.getByRole('link', { name: 'Lobby' }).click()
    await expect(page).toHaveURL(/\/home$/)

    // 2. Click the gems link ("Get gems (…)").
    await page.getByRole('banner').getByRole('link', { name: /^Get gems \(/ }).click()
    await expect(page).toHaveURL(/\/gems$/)
  })

  test('Phone menu', { tag: '@p2' }, async ({ page }) => {
    // 1. With a 375 × 812 viewport, as player one, open `/home` and click "Open menu".
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/home')
    await page.getByRole('button', { name: 'Open menu' }).click()
    for (const name of ['Lobby', 'Friends', 'Settings', 'Play']) {
      await expect(page.getByRole('link', { name, exact: true }).locator('visible=true').first(), name).toBeVisible()
    }

    // 2. Click Friends.
    await page.getByRole('link', { name: 'Friends', exact: true }).locator('visible=true').first().click()
    await expect(page).toHaveURL(/\/friends$/)

    // 3. Open `/home`, `/friends`, `/gems` and `/settings`.
    for (const path of ['/home', '/friends', '/gems', '/settings']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(scrollWidth, `horizontal scroll on ${path}`).toBeLessThanOrEqual(clientWidth)
    }
  })

  test('The session survives a reload', { tag: '@p2' }, async ({ page }) => {
    // 1. As player one, open `/home` and reload.
    await page.goto('/home')
    const { user } = savedSession(PLAYER_ONE)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(user.username)
    await page.reload()
    await expect(page).toHaveURL(/\/home$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(user.username)
  })
})
