// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Landing page', () => {
  test('English landing shows the game and its two entry buttons', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/`.
    await page.goto('/')
    await expect(page).toHaveTitle('CampusCove — free multiplayer 3D campus game in your browser')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('A free 3D town to share with your friends')
    await expect(page.locator('html')).toHaveAttribute('lang', /^en/)

    // 2. Click "Play free".
    await page.locator('#main').getByRole('button', { name: 'Play free' }).click()
    await expect(page).toHaveURL(/\/register$/)

    // 3. Go back to `/` and click "I have an account".
    await page.goto('/')
    await page.locator('#main').getByRole('button', { name: 'I have an account' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('French landing', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/fr`.
    await page.goto('/fr')
    await expect(page).toHaveTitle('CampusCove — jeu de campus 3D multijoueur gratuit dans le navigateur')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Une ville 3D gratuite à partager avec tes amis')
  })

  test('Features and questions', { tag: '@p3' }, async ({ page }) => {
    // 1. Open `/`.
    await page.goto('/')
    await expect(page.locator('main article')).toHaveCount(6)
    const questions = page.locator('main details')
    await expect(questions).toHaveCount(5)

    // 2. Click the summary of the first question.
    const first = questions.first()
    await first.locator('summary').click()
    await expect(first).toHaveAttribute('open', '')
    await expect(first.locator(':scope > :not(summary)').first()).toBeVisible()
  })
})
