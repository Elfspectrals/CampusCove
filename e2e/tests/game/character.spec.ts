// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { tap, useSharedGame } from './game'

test.describe.configure({ mode: 'default' })

const HAIRCUTS = ['Classic', 'Short', 'Long', 'Curly', 'Buzz cut', 'Ponytail']

test.describe('Panels', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Edit the character', { tag: '@p2' }, async () => {
    const page = game()
    const editor = page.getByRole('region', { name: 'Your character' })
    const haircut = (name: string) => editor.getByRole('button', { name, exact: true })

    // 1. Open the editor with P, choose another haircut and click "Save".
    await tap(page, 'KeyP')
    await expect(editor).toBeVisible()
    let current = ''
    for (const name of HAIRCUTS) if ((await haircut(name).getAttribute('aria-pressed')) === 'true') current = name
    const saved = HAIRCUTS.find((name) => name !== current)!
    await haircut(saved).click()
    await expect(haircut(saved)).toHaveAttribute('aria-pressed', 'true')
    await editor.getByRole('button', { name: 'Save' }).click()
    // Saving takes more than 3.5 s; the editor closes by itself.
    await expect(editor).toBeHidden({ timeout: 30_000 })

    // 2. Open it again.
    await tap(page, 'KeyP')
    await expect(editor).toBeVisible()
    await expect(haircut(saved)).toHaveAttribute('aria-pressed', 'true')

    // 3. Choose another one and click "Cancel", then open it again.
    await haircut(HAIRCUTS.find((name) => name !== saved && name !== current)!).click()
    await editor.getByRole('button', { name: 'Cancel' }).click()
    await expect(editor).toBeHidden()
    await tap(page, 'KeyP')
    await expect(editor).toBeVisible()
    await expect(haircut(saved)).toHaveAttribute('aria-pressed', 'true')
    await editor.getByRole('button', { name: 'Cancel' }).click()
    await expect(editor).toBeHidden()
  })
})
