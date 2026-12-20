// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

const STYLES: [string, string][] = [
  ['Arcade', 'arcade'],
  ['Comic', 'bd'],
  ['Tactical HUD', 'tactical'],
  ['Console', 'console'],
  ['Fireside', 'cosy'],
]

test.describe('Style', () => {
  test('Pick a style and keep it', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/settings`.
    await page.goto('/settings')
    await expect(page.getByRole('radio', { name: /Graphite lobby/ })).toBeChecked()

    // 2. Pick each other style.
    for (const [name, value] of STYLES) {
      await page.getByRole('radio', { name: new RegExp(name) }).check({ force: true }) // the radio input is visually hidden under its card
      await expect(page.locator('html')).toHaveAttribute('data-theme', value)
      expect(await page.evaluate(() => localStorage.getItem('cc.theme'))).toBe(value)
    }

    // 3. Reload with the last one.
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'cosy')
    await expect(page.getByRole('radio', { name: /Fireside/ })).toBeChecked()
  })
})
