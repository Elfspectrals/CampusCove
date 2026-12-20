// seed: e2e/tests/seed.spec.ts
import { expect, test, type Locator } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { readWallet, tap, teleport, useSharedGame, walkUntil } from './game'

test.describe.configure({ mode: 'default' })

/** A figure of the ATM screen, after its label ("Cash on you:", "In the bank:"…). */
async function figureAfter(atm: Locator, label: RegExp): Promise<number> {
  const text = (await atm.textContent()) ?? ''
  const match = text.match(new RegExp(`${label.source}\\D*?([\\d,]+)`, 'i'))
  if (!match) throw new Error(`No ${label} on the ATM: ${text}`)
  return Number(match[1].replace(/,/g, ''))
}

test.describe('Money', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Withdraw and deposit at the ATM', { tag: '@p1' }, async () => {
    const page = game()
    const before = await readWallet(page)

    // 1. Teleport to "Town square", walk to the town hall ATM (x 7, z 10.5).
    await teleport(page, 'Town square')
    await walkUntil(page, 'KeyS', (p) => p.z >= 13.6)
    await walkUntil(page, 'KeyD', (p) => p.x >= 6.9)
    await walkUntil(page, 'KeyW', (p) => p.z <= 12.4)
    await expect(page.getByText('Use the ATM')).toBeVisible()

    // 2. Tap G.
    await tap(page, 'KeyG')
    const atm = page.getByRole('region', { name: 'ATM' })
    await expect(atm.getByText('Please choose a service')).toBeVisible()

    // 3. Open "Cash withdrawal" (each service has two buttons with the same name).
    await atm.getByRole('button', { name: 'Cash withdrawal' }).first().click()
    const confirm = atm.getByRole('button', { name: 'Confirm' })
    await expect(confirm).toBeDisabled()

    // 4. Fill "Amount" with 100 and confirm.
    await atm.getByLabel('Amount').fill('100')
    await confirm.click()
    await expect(atm.getByText('Take your cash.')).toBeVisible()
    await expect.poll(() => figureAfter(atm, /In the bank:?/)).toBe(before.bank - 100)

    // 5. Go back and open "Balance inquiry".
    await atm.getByRole('button', { name: 'Back' }).first().click()
    await atm.getByRole('button', { name: 'Balance inquiry' }).first().click()
    await expect.poll(() => figureAfter(atm, /on you:?/)).toBe(before.cash + 100)
    await expect.poll(() => figureAfter(atm, /bank:?/)).toBe(before.bank - 100)

    // 6. Go back and open "Recent transactions".
    await atm.getByRole('button', { name: 'Back' }).first().click()
    await atm.getByRole('button', { name: 'Recent transactions' }).first().click()
    await expect(atm.getByText('Withdrawal').first()).toBeVisible()
    await expect(atm).toContainText(/Withdrawal[\s\S]{0,60}?[-−]\s?100\b/)

    // 7. Go back, open "Cash deposit", fill 100 and confirm.
    await atm.getByRole('button', { name: 'Back' }).first().click()
    await atm.getByRole('button', { name: 'Cash deposit' }).first().click()
    await atm.getByLabel('Amount').fill('100')
    await atm.getByRole('button', { name: 'Confirm' }).click()
    await expect(atm.getByText('Cash deposited.')).toBeVisible()

    // 8. Click "Exit".
    await atm.getByRole('button', { name: 'Exit' }).first().click()
    await expect(atm).toBeHidden()
  })
})
