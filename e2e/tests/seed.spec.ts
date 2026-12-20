import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from './accounts'

test.use({ storageState: PLAYER_ONE.storageState })

test('seed', async ({ page }) => {
  await page.goto('/home')
  await expect(page).toHaveURL(/\/home$/)
})
