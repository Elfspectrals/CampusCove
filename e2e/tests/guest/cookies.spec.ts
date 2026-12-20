// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Cookie dialog', () => {
  test('Cookie choices', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/` and click "Manage cookies" in the footer.
    await page.goto('/')
    const manage = page.getByRole('contentinfo').getByRole('button', { name: 'Manage cookies' })
    await manage.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const boxes = dialog.getByRole('checkbox')
    await expect(boxes.first()).toBeChecked()
    await expect(boxes.first()).toBeDisabled()
    // The second box is analytics: no analytics tool is in use, so it cannot be ticked.
    await expect(boxes).toHaveCount(2)
    await expect(boxes.nth(1)).toBeDisabled()
    await expect(dialog.getByRole('button', { name: 'Reject all' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Accept all' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Save my choices' })).toBeVisible()

    // 2. Press Escape.
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    // 3. Open it again and click "Reject all".
    await manage.click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Reject all' }).click()
    await expect(dialog).toBeHidden()
  })
})
