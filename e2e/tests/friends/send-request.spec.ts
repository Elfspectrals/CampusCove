// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { newAccount, openAs, savedSession, uniqueName } from '../helpers/accounts'
import { handleOf, openFriendsTab, sendFriendRequest } from '../helpers/friends'

test.describe('Sending a request', () => {
  test.describe('as player one', () => {
    test.use({ storageState: PLAYER_ONE.storageState })

    test('Checks on the form', { tag: '@p1' }, async ({ page }) => {
      // 1. As player one, open `/friends`.
      await page.goto('/friends')
      const send = page.getByRole('button', { name: 'Send request' })
      await expect(send).toBeDisabled()
      await page.locator('#add-username').fill('ghost')
      await expect(send).toBeDisabled()

      // 2. Fill "Username" with `ghost` and "Handle" with `abcd`, then send.
      await sendFriendRequest(page, 'ghost', 'abcd')
      await expect(page.getByRole('alert')).toContainText('The handle is a number from 0 to 9999, as shown on their profile')

      // 3. Fill a username nobody has and the handle `1234`, then send.
      await sendFriendRequest(page, uniqueName('nobody'), '1234')
      await expect(page.getByRole('alert')).toContainText('User not found. Check username and handle.')

      // 4. Fill player one's own username and handle, then send.
      const { user } = savedSession(PLAYER_ONE)
      await sendFriendRequest(page, user.username, user.tag)
      await expect(page.getByRole('alert')).toContainText('You cannot add yourself.')
    })
  })

  test('The same request twice', { tag: '@p2' }, async ({ browser }) => {
    const a = await newAccount('fra')
    const b = await newAccount('frb')
    const { context, page } = await openAs(browser, a)
    try {
      // 1. As account A, send a request to account B, then send it again.
      await page.goto('/friends')
      await sendFriendRequest(page, b.user.username, b.user.tag)
      await expect(page.locator('#add-username')).toHaveValue('')
      await sendFriendRequest(page, b.user.username, b.user.tag)
      await expect(page.getByRole('alert')).toContainText('Request already pending.')

      // 2. Open the Pending tab.
      await openFriendsTab(page, 'Pending')
      const row = page.getByRole('listitem').filter({ hasText: handleOf(b) })
      await expect(row).toContainText('Waiting for a reply')

      // 3. Click "Cancel".
      await row.getByRole('button', { name: 'Cancel' }).click()
      await expect(page.getByRole('listitem').filter({ hasText: handleOf(b) })).toHaveCount(0)
    } finally {
      await context.close()
    }
  })
})
