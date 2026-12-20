// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { aimAt, closeAdminConsole, giveCash, readWallet, tap, teleport, useSharedGame, walkUntil } from './game'

test.describe.configure({ mode: 'default' })

const ALARM = { x: -364.85, y: 1.58, z: -80.9 }

/** From the shop's landing point: in through the door, to the alarm on the counter, aimed at it. */
async function aimAtAlarm(page: Page) {
  await teleport(page, "Crispin's Hardware")
  await walkUntil(page, 'KeyW', (p) => p.z <= -77.3)
  await tap(page, 'KeyG') // prompt "Open": the door
  await walkUntil(page, 'KeyW', (p) => p.z <= -82.1)
  await walkUntil(page, 'KeyD', (p) => p.x >= -364.8)
  await aimAt(page, ALARM)
  await expect(page.getByText('Home Alarm', { exact: true }).first()).toBeVisible()
}

test.describe('Money', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)
  const cart = (page: Page) => page.getByRole('region', { name: 'Your cart' })

  test('Buy at Crispin\'s Hardware', { tag: '@p1' }, async () => {
    const page = game()
    // The alarm costs 400 in cash: first give player one 500 in cash with the admin console.
    await giveCash(page, 500)
    await closeAdminConsole(page)
    const before = await readWallet(page)

    // 1-3. Go in, walk to the counter and aim at the alarm.
    await aimAtAlarm(page)
    const card = page.getByText('Home Alarm', { exact: true }).first().locator('xpath=..')
    await expect(card).toContainText('Furniture')
    await expect(card).toContainText('400')
    // Shops show no price tag (project rule): the price shows only in the item card. A tag would be drawn
    // in WebGL, out of reach of the page; front/src/game/store/noPriceTags.test.ts guards the models.

    // 4. Tap G twice.
    await tap(page, 'KeyG')
    await tap(page, 'KeyG')
    await expect(page.getByText('Home Alarm added (2 in your cart).')).toBeVisible()

    // 5. Tap U.
    await tap(page, 'KeyU')
    await expect(cart(page)).toBeVisible()
    await expect(cart(page).getByRole('button', { name: 'Pay 800 here' })).toBeVisible()
    await expect(cart(page)).toContainText('Home Alarm')

    // 6. Click "One less Home Alarm".
    await cart(page).getByRole('button', { name: 'One less Home Alarm' }).click()
    await expect(cart(page).getByRole('button', { name: 'Pay 400 here' })).toBeVisible()

    // 7. Click "Pay 400 here".
    await cart(page).getByRole('button', { name: 'Pay 400 here' }).click()
    await expect(cart(page)).toBeHidden({ timeout: 30_000 })

    // 8. Open the inventory.
    const after = await readWallet(page)
    expect(after.cash).toBe(before.cash - 400)
  })

  test('Cart away from a cashier', { tag: '@p3' }, async () => {
    const page = game()
    // 1. Put one item in the cart, teleport to "Town square" and tap U.
    await aimAtAlarm(page)
    await tap(page, 'KeyG')
    await expect(page.getByText('Home Alarm added (1 in your cart).')).toBeVisible()
    await teleport(page, 'Town square')
    await tap(page, 'KeyU')
    await expect(cart(page)).toContainText('Home Alarm')
    await expect(cart(page).getByRole('button', { name: /^Pay .* here$/ })).toHaveCount(0)

    // 2. Click "Remove Home Alarm".
    await cart(page).getByRole('button', { name: 'Remove Home Alarm' }).click()
    await expect(cart(page)).toContainText('Your cart is empty')
    await tap(page, 'KeyU')
  })
})
