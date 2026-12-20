// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST, newAccount, newPassword } from '../helpers/accounts'
import { submitSignIn } from '../helpers/auth-pages'
import { spendAuth } from '../helpers/budget'
import { lastResetToken } from '../helpers/mail'

test.use({ storageState: GUEST })

test.describe('Password reset', () => {
  test('The whole reset', { tag: '@p1' }, async ({ page }) => {
    // 1. Create a throwaway account, open `/forgot-password`, fill its e-mail and submit.
    const account = await newAccount('reset')
    const before = lastResetToken()
    await page.goto('/forgot-password')
    const main = page.locator('#main')
    await main.locator('#forgot-email').fill(account.email)
    await spendAuth()
    await main.getByRole('button', { name: 'Send the link' }).click()
    await expect(main.getByText('If an account uses this e-mail, a link is on its way. It works for 60 minutes.')).toBeVisible()

    // 2. Read the end of the mail log and take the last reset token.
    let token: string | undefined
    await expect.poll(() => (token = lastResetToken()), { timeout: 20_000 }).not.toBe(before)
    expect(token).toMatch(/^[A-Za-z0-9]{64}$/)

    // 3. Open `/reset-password?token=<token>`.
    await page.goto(`/reset-password?token=${token}`)
    await expect(page).not.toHaveURL(/token=/)

    // 4. Fill "New password" and click "Save my new password".
    const password = newPassword()
    await main.locator('#reset-password').fill(password)
    await spendAuth()
    await main.getByRole('button', { name: 'Save my new password' }).click()
    await expect(main.getByText('Password updated. Sign in with your new password.')).toBeVisible()
    await expect(main.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()

    // 5. Sign in with the new password.
    await main.getByRole('link', { name: 'Sign in', exact: true }).click()
    await submitSignIn(page, account.email, password)
    await expect(page).toHaveURL(/\/home$/)
  })

  test('Reset page without a token', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/reset-password`.
    await page.goto('/reset-password')
    const main = page.locator('#main')
    await expect(main.getByText('This link is incomplete. Ask for a new one.')).toBeVisible()

    // 2. Click "Ask for a new link".
    await main.getByRole('link', { name: 'Ask for a new link' }).click()
    await expect(page).toHaveURL(/\/forgot-password$/)
  })

  test('Expired or used token', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/reset-password?token=` followed by 64 letters `a`, fill a valid new password and submit.
    await page.goto(`/reset-password?token=${'a'.repeat(64)}`)
    const main = page.locator('#main')
    await main.locator('#reset-password').fill(newPassword())
    await spendAuth()
    await main.getByRole('button', { name: 'Save my new password' }).click()
    await expect(main.getByText('This link has expired or was already used. Ask for a new one.')).toBeVisible()
  })
})
