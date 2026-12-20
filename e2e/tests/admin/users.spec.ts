// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { adminCreateAccount, apiLogin, newPassword, uniqueEmail, uniqueName } from '../helpers/accounts'
import { acceptNextDialog, searchUser } from '../helpers/admin'

test.use({ storageState: PLAYER_ONE.storageState })

test.describe('Users', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/users')
    await expect(page.getByRole('heading', { name: 'Admin users' })).toBeVisible({ timeout: 30_000 })
  })

  test('Create a user and find it', { tag: '@p1' }, async ({ page }) => {
    // 1. Fill "Username", "Email" and "Password (min 8)" with unique values and create.
    const username = uniqueName('adm')
    const email = uniqueEmail(username)
    await page.getByRole('textbox', { name: 'Username' }).fill(username)
    await page.getByRole('textbox', { name: 'Email' }).fill(email)
    await page.getByRole('textbox', { name: 'Password (min 8)' }).fill(newPassword())
    await page.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(page.getByText('User created.')).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: username })).toBeVisible()

    // 2. Search for the e-mail.
    await searchUser(page, email)
    await expect(page.getByRole('rowgroup').last().getByRole('row')).toHaveCount(1)

    // 3. Search for a string nobody has.
    await page.getByRole('searchbox', { name: 'Search' }).fill(uniqueName('nobody'))
    await expect(page.getByText('No users found.')).toBeVisible({ timeout: 15_000 })
  })

  test('Suspend and unsuspend', { tag: '@p1' }, async ({ page }) => {
    // 1. Create a throwaway account, search for it and click "Suspend".
    const target = await adminCreateAccount('susp')
    const row = await searchUser(page, target.email)
    page.on('dialog', (dialog) => void dialog.accept())
    await row.getByRole('button', { name: 'Suspend' }).click()
    await expect(row).toContainText('Suspended')
    await expect(row.getByRole('button', { name: 'Unsuspend' })).toBeVisible()

    // 2. Call `POST /api/login` with the throwaway's credentials.
    const refused = await apiLogin(target.email, target.password)
    expect(refused.status).toBe(403)
    expect(refused.body.message).toBe('Account is suspended.')

    // 3. Click "Unsuspend".
    await row.getByRole('button', { name: 'Unsuspend' }).click()
    await expect(row).toContainText('Active')
    expect((await apiLogin(target.email, target.password)).status).toBe(200)
  })

  test('Ban and unban', { tag: '@p2' }, async ({ page }) => {
    // 1. Same as 2.2 with "Ban" and "Unban".
    const target = await adminCreateAccount('ban')
    const row = await searchUser(page, target.email)
    page.on('dialog', (dialog) => void dialog.accept())
    await row.getByRole('button', { name: 'Ban', exact: true }).click()
    await expect(row).toContainText('Banned')
    const refused = await apiLogin(target.email, target.password)
    expect(refused.status).toBe(403)
    expect(refused.body.message).toBe('Account is banned.')
    await row.getByRole('button', { name: 'Unban' }).click()
    await expect(row).toContainText('Active')
    expect((await apiLogin(target.email, target.password)).status).toBe(200)
  })

  test('Reset a password', { tag: '@p2' }, async ({ page }) => {
    // 1. Open the Edit dialog of a throwaway account, type a new password and click "Reset password".
    const target = await adminCreateAccount('pwd')
    const row = await searchUser(page, target.email)
    await row.getByRole('button', { name: 'Edit' }).click()
    const panel = page.getByRole('heading', { name: `Edit ${target.username}` }).locator('xpath=..')
    const password = newPassword()
    await panel.getByRole('textbox', { name: 'Reset password' }).fill(password)
    page.on('dialog', (dialog) => void dialog.accept())
    await panel.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(page.getByText('Password reset applied.')).toBeVisible()

    // 2. Call `POST /api/login` with the new password.
    expect((await apiLogin(target.email, password)).status).toBe(200)
  })

  test('Delete a user', { tag: '@p2' }, async ({ page }) => {
    // 1. Search for a throwaway account, click "Soft-delete" and accept the confirmation.
    const target = await adminCreateAccount('sdel')
    const row = await searchUser(page, target.email)
    acceptNextDialog(page)
    await row.getByRole('button', { name: 'Soft-delete' }).click()
    await expect(row).toHaveCount(0)

    // 2. Call `POST /api/login` with its credentials.
    expect((await apiLogin(target.email, target.password)).status).not.toBe(200)
  })
})
