// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { freePointer, useSharedGame, xyzText } from './game'

test.describe.configure({ mode: 'default' })

async function openOptions(page: Page, tab: string) {
  const pause = page.getByRole('dialog', { name: 'Pause' })
  if (!(await pause.isVisible())) await freePointer(page)
  const optionsTab = page.getByRole('tab', { name: tab })
  if (!(await optionsTab.isVisible())) await pause.getByRole('button', { name: 'Options' }).click()
  await optionsTab.click()
  return page.getByRole('tabpanel')
}

test.describe('Pause menu and options', () => {
  const game = useSharedGame(test, PLAYER_ONE.storageState)

  test('Options tabs', { tag: '@p2' }, async () => {
    const page = game()
    // 1. Open Pause, then "Options", and click each tab.
    let panel = await openOptions(page, 'Mouse and camera')
    for (const label of ['Mouse sensitivity', 'Invert vertical axis', 'Field of view']) await expect(panel.getByText(label).first()).toBeVisible()
    await expect(panel.getByText(/^Reduce camera motion/).first()).toBeVisible()

    panel = await openOptions(page, 'Audio')
    for (const label of ['Master volume', 'Effects volume', 'Music volume']) {
      await expect(panel.getByText(label, { exact: true }).first()).toBeVisible()
    }
    await expect(panel.getByText('100 %')).toHaveCount(3)

    panel = await openOptions(page, 'Graphics')
    // Button names are wrong for assistive tools (finding 17): matched by text.
    for (const quality of ['Low', 'Medium', 'High']) await expect(panel.getByRole('button').filter({ hasText: new RegExp(`^${quality}$`) })).toBeVisible()
    await expect(panel.getByRole('checkbox')).toHaveCount(3)
    await expect(panel.getByRole('button', { name: 'Apply and reload' })).toBeDisabled()

    panel = await openOptions(page, 'Interface')
    await expect(panel.getByText('Language', { exact: true }).first()).toBeVisible()
    await expect(panel.getByRole('checkbox', { name: /Show coordinates/ })).toBeVisible()
    await expect(panel.getByRole('checkbox', { name: /Reduced screen effects/ })).toBeVisible()
    await expect(panel.getByRole('radio')).toHaveCount(6)

    panel = await openOptions(page, 'Controls')
    await expect(panel.getByRole('button', { name: /^Inventory:/ }).first()).toBeVisible()
    await expect(panel.getByText('Sports', { exact: true }).first()).toBeVisible()

    panel = await openOptions(page, 'Voice')
    await expect(panel.getByRole('radio', { name: /^Push to talk/ })).toBeChecked()
    await expect(panel.getByText('Microphone', { exact: true }).first()).toBeVisible()
    await expect(panel.getByText('Output', { exact: true }).first()).toBeVisible()
  })

  test('Hide the coordinates', { tag: '@p2' }, async () => {
    const page = game()
    // 1. In Interface, untick "Show coordinates".
    const panel = await openOptions(page, 'Interface')
    const box = panel.getByRole('checkbox', { name: /Show coordinates/ })
    await box.uncheck()
    await expect(xyzText(page)).toHaveCount(0)
    await expect(page.getByText(/XYZ -?\d/)).toHaveCount(0)

    // 2. Tick it again.
    await box.check()
    await expect(xyzText(page)).toContainText(/XYZ -?\d/)
  })

  test('Change the language in the game', { tag: '@p2' }, async () => {
    const page = game()
    const pause = page.getByRole('dialog', { name: 'Pause' })
    // 1. In Interface, click "fr".
    let panel = await openOptions(page, 'Interface')
    await panel.getByRole('button').filter({ hasText: /^fr$/ }).click()
    await expect(pause.getByRole('button', { name: 'Reprendre' })).toBeVisible()
    await expect(pause.getByRole('link', { name: 'Accueil' })).toBeVisible()
    await expect(pause.getByRole('button', { name: 'Se déconnecter' })).toBeVisible()

    // 2. Go back to English: the "en" button is named "Language fr" (finding 17), located by its text.
    panel = page.getByRole('tabpanel')
    await panel.getByRole('button').filter({ hasText: /^en$/ }).click()
    await expect(pause.getByRole('button', { name: 'Resume' })).toBeVisible()
  })
})
