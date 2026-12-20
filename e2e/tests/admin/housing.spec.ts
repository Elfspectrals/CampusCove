// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Housing', () => {
  test('Change a price and put it back', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/admin/housing`. In Maple Cottage note the price and the tax.
    await page.goto('/admin/housing')
    const house = page.locator('[data-house=house_01]')
    await expect(house).toBeVisible({ timeout: 30_000 })
    const price = house.locator('input[name=price]')
    const tax = house.locator('input[name=tax]')
    const save = house.getByRole('button', { name: 'Save' })
    const firstPrice = await price.inputValue()
    const firstTax = await tax.inputValue()
    const actions = page.getByRole('heading', { name: 'Recent admin actions' }).locator('xpath=..').getByRole('listitem')
    const actionsBefore = await actions.count()

    try {
      // 2. Set the tax to 99 and save.
      await tax.fill('99')
      await save.click()
      await expect(page.getByText('Maple Cottage: pricing saved. It applies to the next purchase and the next tax charge.')).toBeVisible()
      await expect(house).toContainText('99 per day (custom)')
      await expect(actions).toHaveCount(actionsBefore + 1)
    } finally {
      // 3. Put the first values back and save.
      await price.fill(firstPrice)
      await tax.fill(firstTax)
      if (await save.isEnabled()) {
        await save.click()
        await expect(page.getByText('Maple Cottage: pricing saved.', { exact: false })).toBeVisible()
      }
    }
    await expect(house).toContainText(firstTax === '' ? '(default)' : '(custom)')
  })
})
