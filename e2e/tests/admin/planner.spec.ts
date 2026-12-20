// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('World tools', () => {
  test('World planner', { tag: '@p3' }, async ({ page }) => {
    // 1. Open `/admin/planner`.
    await page.goto('/admin/planner')
    await expect(page.getByText('Planning only — the game is untouched')).toBeVisible({ timeout: 30_000 })

    // 2. Add a block and click "Export".
    await page.getByRole('button', { name: 'Zone', exact: true }).click()
    const map = page.locator('svg.planner-map')
    const box = (await map.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 12 })
    await page.mouse.up()
    await expect(page.getByText('Nothing planned yet', { exact: false })).toBeHidden()
    await page.getByRole('button', { name: 'Export' }).click()
    await expect(page.getByText('Exported plan')).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()

    // 3. Click "Clear".
    page.once('dialog', (dialog) => void dialog.accept())
    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(page.getByText('Nothing planned yet', { exact: false })).toBeVisible()
  })
})
