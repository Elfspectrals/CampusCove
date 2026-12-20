// seed: e2e/tests/seed.spec.ts
import { expect, test, type Locator, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { tap, useSharedGame } from './game'

test.describe.configure({ mode: 'default' })

test.describe('Panels', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Every panel opens and closes with its key', { tag: '@p1' }, async () => {
    const page = game()
    // 1. Tap the key of each row, check the panel, then tap the key again (Escape for the last two).
    const rows: [string, string, (page: Page) => Locator, (panel: Locator) => Promise<void>][] = [
      ['KeyE', 'KeyE', (p) => p.getByRole('region', { name: 'Wardrobe' }), async () => {
        await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible()
        const inventory = page.getByRole('heading', { name: 'Inventory' }).locator('xpath=ancestor::*[.//button[@aria-label="Close inventory" or normalize-space(.)="Close inventory"]][1]')
        await expect(inventory).toContainText(/On you\s*[\d,]+\s*Bank\s*[\d,]+/)
      }],
      ['KeyJ', 'KeyJ', (p) => p.getByRole('region', { name: 'Tasks' }), async (panel) => {
        await expect(panel.getByRole('listitem')).toHaveCount(35)
      }],
      ['Tab', 'Tab', (p) => p.getByRole('region', { name: /^Players here/ }), async () => {}],
      ['KeyT', 'KeyT', (p) => p.getByRole('region', { name: 'Watch' }), async () => {}],
      ['KeyM', 'KeyM', (p) => p.getByRole('button', { name: 'Close the map' }), async () => {
        await expect(page.getByText('Cove map')).toBeVisible()
      }],
      ['KeyU', 'KeyU', (p) => p.getByRole('region', { name: 'Your cart' }), async (panel) => {
        // The rest of the line says "Click an item", but a click punches (finding 19): not asserted.
        await expect(panel).toContainText('Your cart is empty.')
      }],
      ['KeyP', 'Escape', (p) => p.getByRole('region', { name: 'Your character' }), async (panel) => {
        await expect(panel.getByRole('button', { name: 'Cancel' })).toBeVisible()
        await expect(panel.getByRole('button', { name: 'Save' })).toBeVisible()
      }],
      ['Enter', 'Escape', (p) => p.getByRole('textbox', { name: 'Chat message' }), async () => {}],
    ]
    for (const [open, close, locate, check] of rows) {
      await test.step(open, async () => {
        await tap(page, open)
        const panel = locate(page)
        await expect(panel, open).toBeVisible()
        await check(panel)
        await tap(page, close)
        await expect(panel, `${open} closed`).toBeHidden()
      })
    }
  })
})
