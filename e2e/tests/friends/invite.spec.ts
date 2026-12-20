// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { openGuest } from '../helpers/accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Friends list and invitations', () => {
  test('Invite link', { tag: '@p2' }, async ({ page, browser }) => {
    // 1. As player one, open `/friends`.
    await page.goto('/friends')
    const link = page.locator('#invite-link')
    await expect(link).toHaveValue(/\/register\?ref=\w+/)
    const url = await link.inputValue()
    const code = new URL(url).searchParams.get('ref')
    expect(code).toBeTruthy()
    const panel = page.getByRole('complementary').filter({ has: link })
    await expect(panel).toContainText(code!)
    await expect(panel).toContainText('500')
    await expect(panel).toContainText('200')

    // 2. Open that link as a guest.
    const guest = await openGuest(browser)
    try {
      await guest.page.goto(new URL(url).pathname + new URL(url).search)
      await expect(guest.page.locator('#reg-referral')).toHaveValue(code!)
    } finally {
      await guest.context.close()
    }
  })
})
