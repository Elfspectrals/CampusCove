// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { tap, useSharedGame } from './game'

test.describe.configure({ mode: 'default' })

test.describe('Panels', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Say something', { tag: '@p2' }, async () => {
    const page = game()
    const field = page.getByRole('textbox', { name: 'Chat message' })

    // 1. Tap Enter, fill "Chat message" with "Hello town" and press Enter.
    await tap(page, 'Enter')
    await expect(field).toBeVisible()
    await field.fill('Hello town')
    await field.press('Enter')
    await expect(field).toBeHidden()
    await expect(page.getByText('You: Hello town')).toBeVisible()

    // 2. Tap Enter, type a few letters and press Escape.
    await tap(page, 'Enter')
    await expect(field).toBeVisible()
    await field.pressSequentially('abc')
    await field.press('Escape')
    await expect(field).toBeHidden()
    await expect(page.getByText('You: abc')).toHaveCount(0)
  })
})
