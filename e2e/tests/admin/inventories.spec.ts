// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { adminApi, adminCreateAccount } from '../helpers/accounts'
import { acceptNextDialog } from '../helpers/admin'

test.use({ storageState: PLAYER_ONE.storageState })

/** Opens `/admin/inventories` on a new throwaway account and returns the "Grant item" block. */
async function selectThrowaway(page: Page) {
  const target = await adminCreateAccount('inv')
  await page.goto('/admin/inventories')
  await page.getByRole('searchbox', { name: 'Find player' }).fill(target.username)
  await page.getByRole('button', { name: new RegExp(target.username) }).click()
  const grant = page.getByText('Grant item', { exact: true }).locator('xpath=..')
  await expect(grant.getByRole('button', { name: 'Grant' })).toBeVisible()
  return grant
}

test.describe('Inventories', () => {
  test('Give an item to a player', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/admin/inventories`, search for a throwaway account and select it.
    const grant = await selectThrowaway(page)

    // 2. Grant one Latte (`food_coffee`), its id read from the admin shop list.
    const list = await adminApi<{ data: { item: { item_def_id: number; code: string; name: string } }[] }>('GET', '/admin/shop/items?q=food_coffee')
    const latte = list.data.find((row) => row.item.code === 'food_coffee')?.item
    expect(latte, 'food_coffee in the shop catalogue').toBeTruthy()
    await grant.getByRole('spinbutton', { name: 'Item def ID' }).fill(String(latte!.item_def_id))
    await grant.getByRole('spinbutton', { name: 'Quantity' }).fill('1')
    await grant.getByRole('button', { name: 'Grant' }).click()
    await expect(page.getByText('Item granted.')).toBeVisible()
    const row = page.getByRole('row').filter({ hasText: `food_coffee / #${latte!.item_def_id}` })
    await expect(row.getByRole('cell').nth(2)).toHaveText('1')

    // 3. Click "Remove" on that row.
    await row.getByRole('button', { name: 'Remove' }).click()
    await expect(row).toHaveCount(0)

    // 4. Click "Reset player inventory" and accept.
    acceptNextDialog(page)
    await page.getByRole('button', { name: 'Reset player inventory' }).click()
    await expect(page.getByText('Inventory reset complete.')).toBeVisible()
  })

  test('Unknown item', { tag: '@p3' }, async ({ page }) => {
    // 1. Select a throwaway account and grant the item id `999999`.
    const grant = await selectThrowaway(page)
    await grant.getByRole('spinbutton', { name: 'Item def ID' }).fill('999999')
    await grant.getByRole('button', { name: 'Grant' }).click()
    await expect(page.getByText('The selected item def id is invalid.')).toBeVisible()
  })
})
