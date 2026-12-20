// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { AUTH_KEY, newAccount, openAs } from '../helpers/accounts'

test.describe('Sign in and out', () => {
  test('Sign out', { tag: '@p1' }, async ({ browser }) => {
    // 1. Sign in as a throwaway account by writing its session in `localStorage`, then open `/home`.
    const account = await newAccount('logout')
    const { context, page } = await openAs(browser, account)
    try {
      await page.goto('/home')
      await expect(page.getByRole('heading', { level: 1 })).toContainText(account.username)

      // 2. Open the profile menu in the header and click "Log out".
      await page.getByRole('banner').getByRole('button', { name: new RegExp(account.username) }).click()
      await page.getByRole('menuitem', { name: 'Log out' }).click()
      await expect(page).toHaveURL(/localhost:5273\/$/)
      expect(await page.evaluate((key) => localStorage.getItem(key), AUTH_KEY)).toBeNull()

      // 3. Open `/home`.
      await page.goto('/home')
      await expect(page).toHaveURL(/localhost:5273\/$/)
    } finally {
      await context.close()
    }
  })
})
