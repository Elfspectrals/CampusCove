// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST, newAccount, uniqueName } from '../helpers/accounts'
import { submitSignIn } from '../helpers/auth-pages'

test.use({ storageState: GUEST })

test.describe('Sign in and out', () => {
  test('Sign in with the Enter key', { tag: '@p1' }, async ({ page }) => {
    // 1. Create a throwaway account through the API, open `/login`, fill its e-mail and password and press Enter.
    const account = await newAccount('login')
    await page.goto('/login')
    await submitSignIn(page, account.email, account.password, 'enter')
    await expect(page).toHaveURL(/\/home$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(account.username)
  })

  test('Wrong password', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/login`, fill `nobody-<unique>@example.com` and any password, and submit.
    await page.goto('/login')
    await submitSignIn(page, `nobody-${uniqueName()}@example.com`, 'not-the-password')
    const alert = page.locator('#main').getByRole('alert').filter({ hasText: 'Wrong e-mail or password.' })
    await expect(alert).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)

    // 2. Type in a field.
    await page.locator('#login-password').pressSequentially('x')
    await expect(alert).toBeHidden()
  })
})
