// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { closeAdminConsole, giveCash, openAdminConsole, readWallet, useSharedGame } from './game'

test.describe.configure({ mode: 'default' })

test.describe('Money', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Admin console: give money and an item', { tag: '@p1' }, async () => {
    const page = game()
    const before = await readWallet(page)

    // 1. As player one, open the admin console.
    const panel = await openAdminConsole(page)
    for (const tab of ['Give', 'Powers', 'House', 'Places', 'Events']) await expect(panel.getByRole('tab', { name: tab })).toBeVisible()
    const players = panel.getByRole('radiogroup', { name: 'Player' })
    await expect(players.getByRole('radio', { name: /Me/ })).toBeChecked()
    await expect(panel).toContainText(/cash/i)
    await expect(panel).toContainText(/bank/i)

    // 2. Fill the amount with 500 and click "Give" in the money form.
    await giveCash(page, 500)
    await closeAdminConsole(page)
    expect((await readWallet(page)).cash).toBe(before.cash + 500)

    // 3. Search "cookie", choose "Cookie" and click "Give 1 × Cookie to Me".
    await openAdminConsole(page)
    await panel.getByRole('tab', { name: 'Give' }).click()
    await panel.getByRole('searchbox', { name: 'Search an item' }).fill('cookie')
    await panel.getByRole('listbox').getByRole('button').filter({ hasText: /^\s*Cookie\s*$/ }).first().click()
    await panel.getByRole('button', { name: 'Give 1 × Cookie to Me' }).click()
    await expect(panel.getByText('1 × Cookie given to', { exact: false }).first()).toBeVisible()
  })
})
