// seed: e2e/tests/seed.spec.ts
import { expect, test, type Browser } from '@playwright/test'
import { newAccount, openAs, type Account } from '../helpers/accounts'
import { handleOf, openFriendsTab, sendFriendRequest } from '../helpers/friends'

/** A and B, each in its own context; A has sent B a request. */
async function pendingPair(browser: Browser) {
  const a = await newAccount('fra')
  const b = await newAccount('frb')
  const asA = await openAs(browser, a)
  const asB = await openAs(browser, b)
  await asA.page.goto('/friends')
  await sendFriendRequest(asA.page, b.user.username, b.user.tag)
  await expect(asA.page.locator('#add-username')).toHaveValue('')
  return { a, b, pageA: asA.page, pageB: asB.page, close: () => Promise.all([asA.context.close(), asB.context.close()]) }
}

const rowOf = (page: import('@playwright/test').Page, account: Account) => page.getByRole('listitem').filter({ hasText: handleOf(account) })

test.describe('Answering a request', () => {
  test('Accept', { tag: '@p1' }, async ({ browser }) => {
    // 1. As A, send a request to B. As B, open `/friends` and the Pending tab.
    const { a, b, pageA, pageB, close } = await pendingPair(browser)
    try {
      await openFriendsTab(pageB, 'Pending')
      const row = rowOf(pageB, a)
      await expect(row).toContainText('Wants to be your friend')
      for (const name of ['Accept', 'Decline', 'Block', 'Report']) {
        await expect(row.getByRole('button', { name, exact: true })).toBeVisible()
      }

      // 2. Click "Accept", then open the All tab.
      await row.getByRole('button', { name: 'Accept' }).click()
      await expect(row).toHaveCount(0)
      await pageB.getByRole('tab', { name: /^All/ }).click()
      await expect(rowOf(pageB, a)).toContainText('Offline')

      // 3. As A, reload `/friends`.
      await openFriendsTab(pageA, 'All')
      await expect(rowOf(pageA, b)).toBeVisible()
    } finally {
      await close()
    }
  })

  test('Decline', { tag: '@p2' }, async ({ browser }) => {
    // 1. As A, send a request to B. As B, decline it.
    const { a, pageB, close } = await pendingPair(browser)
    try {
      await openFriendsTab(pageB, 'Pending')
      await rowOf(pageB, a).getByRole('button', { name: 'Decline' }).click()
      await expect(rowOf(pageB, a)).toHaveCount(0)
      await pageB.getByRole('tab', { name: /^All/ }).click()
      await expect(rowOf(pageB, a)).toHaveCount(0)
    } finally {
      await close()
    }
  })

  test('Block', { tag: '@p1' }, async ({ browser }) => {
    // 1. As A, send a request to B. As B, click "Block".
    const { a, b, pageA, pageB, close } = await pendingPair(browser)
    try {
      await openFriendsTab(pageB, 'Pending')
      await rowOf(pageB, a).getByRole('button', { name: 'Block' }).click()
      await expect(rowOf(pageB, a)).toHaveCount(0)

      // 2. As A, reload and send a request to B again.
      await pageA.reload()
      await sendFriendRequest(pageA, b.user.username, b.user.tag)
      await expect(pageA.getByRole('alert')).toContainText('Cannot send request.')
    } finally {
      await close()
    }
  })
})
