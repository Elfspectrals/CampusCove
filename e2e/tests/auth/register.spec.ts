// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { AUTH_KEY, GUEST, newPassword, savedSession, uniqueEmail, uniqueName } from '../helpers/accounts'
import { spendAuth } from '../helpers/budget'

test.use({ storageState: GUEST })

test.describe('Register', () => {
  test('A new account lands in the lobby', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/register`, fill a unique username, e-mail and password, tick the two boxes and submit.
    const username = uniqueName('reg')
    await page.goto('/register')
    const main = page.locator('#main')
    await main.locator('#reg-username').fill(username)
    await main.locator('#reg-email').fill(uniqueEmail(username, 'example.com'))
    await main.locator('#reg-password').fill(newPassword())
    for (const box of await main.getByRole('checkbox').all()) await box.check()
    await spendAuth()
    await main.getByRole('button', { name: 'Create my player' }).click()
    await expect(page).toHaveURL(/\/home$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(`^${username}#\\d{4}$`))
    await expect(page.locator('#main').getByRole('term').filter({ hasText: 'Coins' }).locator('xpath=following-sibling::dd[1]')).toHaveText('300')
    const auth = await page.evaluate((key) => localStorage.getItem(key), AUTH_KEY)
    expect(JSON.parse(auth ?? '{}').token).toBeTruthy()
  })

  test('Empty form', { tag: '@p1' }, async ({ page }) => {
    // 1. Open `/register` and submit at once.
    await page.goto('/register')
    const main = page.locator('#main')
    await main.getByRole('button', { name: 'Create my player' }).click()
    await expect(main.getByText('At least 3 characters.')).toBeVisible()
    await expect(main.getByText('Enter a valid e-mail, like name@example.com.')).toBeVisible()
    await expect(main.getByText('Tick both boxes to create your account.')).toBeVisible()
    await expect(main.locator('#reg-username')).toBeFocused()
    await expect(page).toHaveURL(/\/register$/)
  })

  test('Password help and show button', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/register`.
    await page.goto('/register')
    const main = page.locator('#main')
    const help = main.locator('#reg-password-help')
    await expect(help).toHaveText('At least 8 characters.')

    // 2. Type three characters.
    const field = main.locator('#reg-password')
    await field.pressSequentially('abc')
    await expect(help).toHaveText('5 more characters')

    // 3. Type five more.
    await field.pressSequentially('defgh')
    await expect(help).toHaveText('Good to go.')

    // 4. Click "Show", then "Hide".
    await main.getByRole('button', { name: /^Show/ }).click()
    await expect(field).toHaveAttribute('type', 'text')
    await main.getByRole('button', { name: /^Hide/ }).click()
    await expect(field).toHaveAttribute('type', 'password')
  })

  test('Username already taken', { tag: '@p1' }, async ({ page }) => {
    // 1. Register with player one's username, a unique e-mail and a valid password.
    const { user } = savedSession(PLAYER_ONE)
    await page.goto('/register')
    const main = page.locator('#main')
    await main.locator('#reg-username').fill(user.username)
    await main.locator('#reg-email').fill(uniqueEmail(uniqueName('taken'), 'example.com'))
    await main.locator('#reg-password').fill(newPassword())
    for (const box of await main.getByRole('checkbox').all()) await box.check()
    await spendAuth()
    await main.getByRole('button', { name: 'Create my player' }).click()
    await expect(main.getByText('Someone already has this name. Try another one.')).toBeVisible()
    await expect(page).toHaveURL(/\/register$/)
  })

  test('Invite code from a link', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/register?ref=ABC123`.
    await page.goto('/register?ref=ABC123')
    await expect(page.locator('#reg-referral')).toBeVisible()
    await expect(page.locator('#reg-referral')).toHaveValue('ABC123')

    // 2. Open `/register` and click "I have an invite code".
    await page.goto('/register')
    await expect(page.locator('#reg-referral')).toBeHidden()
    await page.locator('#main').getByRole('button', { name: 'I have an invite code' }).click()
    await expect(page.locator('#reg-referral')).toBeVisible()
    await expect(page.locator('#reg-referral')).toHaveValue('')
  })

  test('Links between the two forms', { tag: '@p3' }, async ({ page }) => {
    // 1. On `/register`, click the "Sign in" link of the form.
    await page.goto('/register')
    await page.locator('#main').getByRole('link', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(/\/login$/)
  })
})
