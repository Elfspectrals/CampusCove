// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_TWO } from '../accounts'
import { LOAD_TIMEOUT, enterGame, newGameContext } from './game'

test.describe('Two players', () => {
  test('One session per account', { tag: '@p2' }, async ({ browser }) => {
    test.setTimeout(2 * LOAD_TIMEOUT)
    // 1. Open the game as player two. In another context, open the game as player two again.
    const first = await (await newGameContext(browser, PLAYER_TWO.storageState)).newPage()
    const second = await (await newGameContext(browser, PLAYER_TWO.storageState)).newPage()
    try {
      await enterGame(first)
      await second.goto('/game')
      await expect(first.getByRole('status').filter({ hasText: 'Disconnected from realtime room.' })).toBeVisible({ timeout: LOAD_TIMEOUT })
      await expect(first).toHaveURL(/\/game$/)
    } finally {
      await first.context().close()
      await second.context().close()
    }
  })
})
