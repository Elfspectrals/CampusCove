// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { uniqueName } from '../helpers/accounts'
import { acceptNextDialog, searchShopItem } from '../helpers/admin'

test.use({ storageState: PLAYER_ONE.storageState })

const STATUS = 5 // Status column of the items table

/** Creates a coin item through the "New item" window and returns its code and name. */
async function createItem(page: Page) {
  const code = uniqueName('e2e_')
  const name = `Test ${code}`
  await page.getByRole('button', { name: 'New item' }).click()
  // The fields have no linked label (finding 9): located by position inside the window.
  const form = page.getByRole('heading', { name: 'Create shop item' }).locator('xpath=..')
  await form.getByRole('textbox').nth(0).fill(code)
  await form.getByRole('textbox').nth(1).fill(name)
  await form.getByRole('spinbutton').nth(0).fill('42')
  await form.getByRole('button', { name: 'Create item' }).click()
  await expect(page.getByText('Item created.')).toBeVisible()
  return { code, name }
}

test.describe('Shop items', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/shop')
    await expect(page.getByRole('heading', { name: 'Admin shop items' })).toBeVisible({ timeout: 30_000 })
  })

  test('Life of an item', { tag: '@p1' }, async ({ page }) => {
    // 1. Click "New item", fill a unique name with a coin price and create.
    const { code, name } = await createItem(page)
    const row = await searchShopItem(page, code)
    const status = row.getByRole('cell').nth(STATUS)
    await expect(status).toHaveText(/draft/i)

    // 2. Click "Publish".
    await row.getByRole('button', { name: 'Publish' }).click()
    await expect(status).toHaveText(/live/i)
    await expect(page.getByText(`${name} published.`)).toBeVisible()

    // 3. Click "Unpublish".
    await row.getByRole('button', { name: 'Unpublish' }).click()
    await expect(status).toHaveText(/draft/i)

    // 4. Click "Soft-delete" and accept.
    acceptNextDialog(page)
    await row.getByRole('button', { name: 'Soft-delete' }).click()
    await expect(status).toHaveText(/deleted/i)
    await expect(page.getByText(`${name} deleted.`)).toBeVisible()
  })

  test('A price is needed', { tag: '@p2' }, async ({ page }) => {
    // 1. Open "New item", leave both prices empty and create.
    await page.getByRole('button', { name: 'New item' }).click()
    const form = page.getByRole('heading', { name: 'Create shop item' }).locator('xpath=..')
    const code = uniqueName('e2e_')
    await form.getByRole('textbox').nth(0).fill(code)
    await form.getByRole('textbox').nth(1).fill(`Test ${code}`)
    await form.getByRole('button', { name: 'Create item' }).click()
    await expect(page.getByText('At least one currency price is required')).toBeVisible()
    await form.getByRole('button', { name: 'Cancel' }).click()
  })

  test('Deactivate and activate', { tag: '@p2' }, async ({ page }) => {
    // 1. Create and publish an item, then click "Deactivate".
    const { code } = await createItem(page)
    const row = await searchShopItem(page, code)
    const status = row.getByRole('cell').nth(STATUS)
    await row.getByRole('button', { name: 'Publish' }).click()
    await expect(status).toHaveText(/live/i)
    await row.getByRole('button', { name: 'Deactivate' }).click()
    await expect(status).toHaveText(/inactive/i)

    // 2. Click "Activate".
    await row.getByRole('button', { name: 'Activate' }).click()
    await expect(status).toHaveText(/live/i)
  })

  test('Filter and sort', { tag: '@p3' }, async ({ page }) => {
    const body = page.getByRole('table').getByRole('rowgroup').last()

    // 1. Choose a kind in the kind filter.
    await page.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Kind: All non-cosmetic' }) }).selectOption({ label: 'Furniture' })
    await expect(async () => {
      const kinds = await body.getByRole('row').evaluateAll((rows) => rows.map((row) => row.querySelectorAll('td')[3]?.textContent?.trim()))
      expect(kinds.length).toBeGreaterThan(0)
      expect(new Set(kinds)).toEqual(new Set(['furniture']))
    }).toPass({ timeout: 15_000 })

    // 2. Sort by name.
    await page.getByRole('button', { name: 'Name', exact: true }).click()
    await expect(async () => {
      const names = await body.getByRole('row').evaluateAll((rows) => rows.map((row) => row.querySelectorAll('td')[1]?.querySelector('p')?.textContent?.trim() ?? ''))
      expect(names.length).toBeGreaterThan(1)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })))
    }).toPass({ timeout: 15_000 })
  })

  test('Skins list', { tag: '@p3' }, async ({ page }) => {
    // 1. Open `/admin/shop-skin`.
    await page.goto('/admin/shop-skin')
    await expect(page.getByRole('columnheader', { name: 'Slot' })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('table').getByRole('rowgroup').last().getByRole('row').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'New skin' })).toBeVisible()
  })
})
