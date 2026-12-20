// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { newAccount, openAs } from '../helpers/accounts'
import { handleOf, openFriendsTab, sendFriendRequest } from '../helpers/friends'

test.describe('Answering a request', () => {
  test('Report a player', { tag: '@p2' }, async ({ browser }) => {
    // 1. As A, send a request to B. As B, open Pending and click "Report".
    const a = await newAccount('fra')
    const b = await newAccount('frb')
    const asA = await openAs(browser, a)
    const asB = await openAs(browser, b)
    try {
      await asA.page.goto('/friends')
      await sendFriendRequest(asA.page, b.user.username, b.user.tag)
      await expect(asA.page.locator('#add-username')).toHaveValue('')
      const page = asB.page
      await openFriendsTab(page, 'Pending')
      await page.getByRole('listitem').filter({ hasText: handleOf(a) }).getByRole('button', { name: 'Report' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('combobox').getByRole('option')).toHaveCount(6)
      await expect(dialog.locator('#report-details')).toBeVisible()

      // 2. Pick a reason, write some details and send.
      await dialog.getByRole('combobox').selectOption({ label: 'Inappropriate username' })
      await dialog.locator('#report-details').fill('Automated check of the report form.')
      await dialog.getByRole('button', { name: 'Send report' }).click()
      await expect(page.getByText('Thanks — the report was sent to moderation.')).toBeVisible()
    } finally {
      await Promise.all([asA.context.close(), asB.context.close()])
    }
  })
})
