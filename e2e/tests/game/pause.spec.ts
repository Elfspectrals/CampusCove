// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { freePointer, useSharedGame } from './game'

test.describe.configure({ mode: 'default' })

test.describe('Pause menu and options', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Pause menu', { tag: '@p1' }, async () => {
    const page = game()
    const pause = page.getByRole('dialog', { name: 'Pause' })

    // 1. Free the pointer.
    await freePointer(page)
    for (const name of ['Resume', 'Options', 'Log out']) {
      await expect(pause.getByRole('button', { name, exact: true })).toBeVisible()
    }
    await expect(pause.getByRole('link', { name: 'Lobby' })).toBeVisible()

    // 2. Click "Resume".
    await pause.getByRole('button', { name: 'Resume' }).click()
    await expect(pause).toBeHidden()

    // 3. Free the pointer again and click "Lobby".
    await freePointer(page)
    await pause.getByRole('link', { name: 'Lobby' }).click()
    await expect(page).toHaveURL(/\/home$/)
  })
})
