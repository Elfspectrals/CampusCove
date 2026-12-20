// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Key bindings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByRole('button', { name: 'Inventory: E. Change' })).toBeVisible()
  })

  test('Change a key', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/settings` and click the button "Inventory: E. Change".
    await page.getByRole('button', { name: 'Inventory: E. Change' }).click()
    await expect(page.getByRole('button', { name: 'Inventory: E. Change', exact: true })).toHaveText('Press…')

    // 2. Press `I`.
    await page.keyboard.press('KeyI')
    await expect(page.getByRole('button', { name: 'Inventory: I. Change' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('cc_keybindings'))).toContain('KeyI')

    // 3. Reload.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Inventory: I. Change' })).toBeVisible()
  })

  test('Take a key used elsewhere', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/settings`, click "Inventory: E. Change" and press `M`.
    await page.getByRole('button', { name: 'Inventory: E. Change' }).click()
    await page.keyboard.press('KeyM')
    await expect(page.getByText(/M was taken from “Map”/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Map: add a key', exact: true })).toBeVisible()
  })

  test('Mouse buttons are kept for Use and Punch', { tag: '@p3' }, async ({ page }) => {
    // 1. Open `/settings`, click "Inventory: E. Change", then press a mouse button.
    const button = page.getByRole('button', { name: 'Inventory: E. Change' })
    await button.click()
    await expect(page.getByRole('button', { name: 'Inventory: E. Change', exact: true })).toHaveText('Press…')
    await button.click({ button: 'right' })
    await expect(page.getByText('Mouse buttons only go on Use and Punch.')).toBeVisible()
  })

  test('Back to the default keys', { tag: '@p2' }, async ({ page }) => {
    // 1. Change the inventory key to `I`, then click "Restore default keys".
    await page.getByRole('button', { name: 'Inventory: E. Change' }).click()
    await page.keyboard.press('KeyI')
    await expect(page.getByRole('button', { name: 'Inventory: I. Change' })).toBeVisible()
    await page.getByRole('button', { name: 'Restore default keys' }).click()
    await expect(page.getByText('Default keys restored.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Inventory: E. Change' })).toBeVisible()
  })
})
