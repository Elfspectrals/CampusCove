// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { newAccount, openAs } from '../helpers/accounts'
import { befriend, handleOf, openFriendsTab } from '../helpers/friends'

test.describe('Friends list and invitations', () => {
  test('Remove a friend', { tag: '@p2' }, async ({ browser }) => {
    // 1. Make A and B friends. As A, click "Remove" on B.
    const a = await newAccount('fra')
    const b = await newAccount('frb')
    await befriend(a, b)
    const asA = await openAs(browser, a)
    const asB = await openAs(browser, b)
    try {
      await openFriendsTab(asA.page, 'All')
      const rowB = asA.page.getByRole('listitem').filter({ hasText: handleOf(b) })
      await expect(rowB).toBeVisible()
      await rowB.getByRole('button', { name: 'Remove friend' }).click()
      await expect(rowB).toHaveCount(0)

      // 2. As B, reload.
      await openFriendsTab(asB.page, 'All')
      await expect(asB.page.getByText('No friends yet. Add someone with their username and handle')).toBeVisible()
      await expect(asB.page.getByRole('listitem').filter({ hasText: handleOf(a) })).toHaveCount(0)
    } finally {
      await Promise.all([asA.context.close(), asB.context.close()])
    }
  })
})
