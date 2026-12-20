// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Security', () => {
  test('Read the security page', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/admin/security`.
    await page.goto('/admin/security')
    const cves = page.getByRole('button', { name: /Open CVEs/ })
    await expect(cves).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('heading', { name: 'Top IPs' })).toBeVisible()

    // 2. Click the "Open CVEs" tile.
    await cves.click()
    await expect(page.getByText('No Trivy scan received yet.')).toBeVisible()

    // 3. If the list has an IP address, click it. Never click the ban buttons.
    const ip = page.getByRole('button', { name: /^\d{1,3}(\.\d{1,3}){3}$|:/ }).first()
    if (await ip.count()) {
      await ip.click()
      const panel = page.getByRole('complementary', { name: 'IP details' })
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('button', { name: 'Ban 24 h' })).toBeVisible()
      await expect(panel.getByRole('button', { name: 'Ban permanently' })).toBeVisible()
      await panel.getByRole('button', { name: 'Close' }).click()
    }
  })
})
