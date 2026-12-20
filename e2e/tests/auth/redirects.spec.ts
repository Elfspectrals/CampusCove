// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Sign in and out', () => {
  test('A signed-in player skips the guest pages', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/login`, `/register`, `/forgot-password` and `/`.
    for (const path of ['/login', '/register', '/forgot-password', '/']) {
      await page.goto(path)
      await expect(page, path).toHaveURL(/\/home$/)
    }
  })
})
