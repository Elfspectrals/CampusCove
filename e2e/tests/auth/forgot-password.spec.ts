// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST, uniqueName } from '../helpers/accounts'
import { spendAuth } from '../helpers/budget'

test.use({ storageState: GUEST })

test.describe('Password reset', () => {
  test('An unknown e-mail gets the same answer', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/forgot-password`, fill `nobody-<unique>@example.com` and submit.
    await page.goto('/forgot-password')
    const main = page.locator('#main')
    await main.locator('#forgot-email').fill(`nobody-${uniqueName()}@example.com`)
    await spendAuth()
    await main.getByRole('button', { name: 'Send the link' }).click()
    await expect(main.getByText('If an account uses this e-mail, a link is on its way. It works for 60 minutes.')).toBeVisible()
  })
})
