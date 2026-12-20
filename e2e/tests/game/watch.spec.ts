// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { tap, useSharedGame, watch } from './game'

test.describe.configure({ mode: 'default' })

test.describe('Panels', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Watch apps', { tag: '@p2' }, async () => {
    const page = game()
    const region = watch(page)
    const selected = region.locator('[data-watch-selected]')

    // 1. Open the watch.
    await tap(page, 'KeyT')
    await expect(region).toBeVisible()
    for (const app of ['GPS', 'Bank', 'Contacts', 'Trade', 'Alarm', 'Sport', 'Admin']) {
      await expect(region.getByText(app, { exact: true }).first(), app).toBeVisible()
    }
    await expect(selected).toContainText('GPS')

    // 2. Tap ArrowRight.
    await tap(page, 'ArrowRight')
    await expect(selected).toContainText('Bank')

    // 3. Tap Enter.
    await tap(page, 'Enter')
    await expect(region.getByText('Loading…')).toBeHidden({ timeout: 20_000 })
    await expect(region.getByText('On you').first()).toBeVisible()
    await expect(region.getByText('Bank').first()).toBeVisible()

    // 4. Tap Backspace twice.
    await tap(page, 'Backspace')
    await expect(selected).toContainText('Bank')
    await tap(page, 'Backspace')
    await expect(region).toBeHidden()
  })
})
