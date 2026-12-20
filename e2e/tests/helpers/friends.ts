import { expect, request, type Page } from '@playwright/test'
import { API_URL } from '../accounts'
import type { Account } from './accounts'

/** "name#0042": how the site shows a player. */
export function handleOf(account: Pick<Account, 'user'>): string {
  return `${account.user.username}#${String(account.user.tag).padStart(4, '0')}`
}

/** Fills the "Add a friend" form of `/friends` and sends it. */
export async function sendFriendRequest(page: Page, username: string, tag: string | number) {
  await page.locator('#add-username').fill(username)
  await page.locator('#add-tag').fill(String(tag))
  await page.getByRole('button', { name: 'Send request' }).click()
}

/** Opens `/friends` on a tab and waits for the list to be loaded. */
export async function openFriendsTab(page: Page, tab: 'All' | 'Online' | 'Pending') {
  await page.goto('/friends')
  await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
  await expect(page.getByText('Loading…')).toBeHidden()
}

/** Makes `from` and `to` friends through the API, without the pages: setup only. */
export async function befriend(from: Account, to: Account) {
  const call = async (who: Account, method: 'POST', path: string, data?: unknown) => {
    const context = await request.newContext({
      baseURL: `${API_URL}/`,
      extraHTTPHeaders: { Accept: 'application/json', Authorization: `Bearer ${who.token}` },
    })
    try {
      const response = await context.fetch(path, { method, data })
      if (!response.ok()) throw new Error(`${method} ${path} answered ${response.status()}`)
    } finally {
      await context.dispose()
    }
  }
  await call(from, 'POST', 'friends/request', { username: to.user.username, tag: to.user.tag })
  await call(to, 'POST', `friends/accept/${from.user.account_id}`)
}
