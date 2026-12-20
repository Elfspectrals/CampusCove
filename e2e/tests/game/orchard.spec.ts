// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { teleport, useSharedGame, walkUntil } from './game'

test.describe.configure({ mode: 'default' })

async function standUnderATree(page: Page) {
  await teleport(page, 'Orchard')
  await walkUntil(page, 'KeyW', (p) => p.z <= -102.2)
  await expect(page.getByText('Hold 3 s for an apple')).toBeVisible()
}

test.describe('Work', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)
  const picking = (page: Page) => page.getByText('Picking an apple…')
  const picked = (page: Page) => page.getByText(/Apple picked · \d+ in your basket/)

  test('Pick an apple', { tag: '@p1' }, async () => {
    const page = game()
    // 1. Teleport to "Orchard" and walk with W to z −102.2 or less.
    await standUnderATree(page)
    await expect(page.getByText('Pick', { exact: true }).first()).toBeVisible()

    // 2. Hold G until a message is shown, 12 s at most, then release.
    await page.keyboard.down('KeyG')
    try {
      await expect(picking(page)).toBeVisible()
      await expect(picked(page)).toBeVisible({ timeout: 12_000 })
    } finally {
      await page.keyboard.up('KeyG')
    }
  })

  test('Let go too early', { tag: '@p2' }, async () => {
    const page = game()
    // 1. Same start. Hold G for one second, then release and wait 4 s.
    await standUnderATree(page)
    await expect(picked(page)).toHaveCount(0, { timeout: 15_000 })
    await page.keyboard.down('KeyG')
    await expect(picking(page)).toBeVisible()
    const releaseAt = Date.now() + 1_000
    while (Date.now() < releaseAt) await expect(picked(page)).toHaveCount(0)
    await page.keyboard.up('KeyG')
    await expect(picking(page)).toBeHidden()
    // The pick takes 3 s: watch for 4 s that it never completes.
    const end = Date.now() + 4_000
    while (Date.now() < end) await expect(picked(page)).toHaveCount(0)
  })
})
