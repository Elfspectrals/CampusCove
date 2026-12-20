// seed: e2e/tests/seed.spec.ts
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { AUTH_KEY, newAccount, openAs, openGuest } from '../helpers/accounts'
import { submitSignIn } from '../helpers/auth-pages'

// Export and deletion share a limit of 5 a minute; this file makes 4 calls at most.
test.describe('Personal data', () => {
  test('Download my data', { tag: '@p2' }, async ({ browser }) => {
    // 1. As a throwaway account, open `/home` and, in "Privacy & data", start the export.
    const account = await newAccount('export')
    const { context, page } = await openAs(browser, account)
    try {
      await page.goto('/home')
      const privacy = page.getByRole('region', { name: 'Privacy & data' })
      const download = page.waitForEvent('download')
      await privacy.getByRole('button', { name: 'Download my data' }).click()
      const file = await download
      expect(file.suggestedFilename()).toMatch(/^campuscove-data-\d{4}-\d{2}-\d{2}\.json$/)
      const data = JSON.parse(await readFile(await file.path(), 'utf8'))
      for (const key of ['exported_at', 'account_id', 'note', 'tables']) expect(data).toHaveProperty(key)
    } finally {
      await context.close()
    }
  })

  test('Deletion refused without the right password', { tag: '@p1' }, async ({ browser }) => {
    // 1. As a throwaway account, open `/home` and open the deletion form.
    const account = await newAccount('nodel')
    const { context, page } = await openAs(browser, account)
    try {
      await page.goto('/home')
      const privacy = page.getByRole('region', { name: 'Privacy & data' })
      await privacy.getByRole('button', { name: 'Delete my account' }).click()
      const deleteForever = privacy.getByRole('button', { name: 'Delete forever' })
      await expect(deleteForever).toBeDisabled()

      // 2. Type a wrong password and click "Delete forever".
      await privacy.getByRole('textbox', { name: 'Confirm with your password' }).fill(`${account.password}-wrong`)
      await deleteForever.click()
      await expect(privacy.getByText('The password is incorrect.')).toBeVisible()
      await expect(page).toHaveURL(/\/home$/)

      // 3. Click "Cancel".
      await privacy.getByRole('button', { name: 'Cancel' }).click()
      await expect(deleteForever).toBeHidden()
    } finally {
      await context.close()
    }
  })

  test('Delete my account', { tag: '@p1' }, async ({ browser }) => {
    // 1. As a throwaway account, open the deletion form, type the right password and click "Delete forever".
    const account = await newAccount('del')
    const { context, page } = await openAs(browser, account)
    try {
      await page.goto('/home')
      const privacy = page.getByRole('region', { name: 'Privacy & data' })
      await privacy.getByRole('button', { name: 'Delete my account' }).click()
      await privacy.getByRole('textbox', { name: 'Confirm with your password' }).fill(account.password)
      await privacy.getByRole('button', { name: 'Delete forever' }).click()
      await expect(page).toHaveURL(/localhost:5273\/$/)
      expect(await page.evaluate((key) => localStorage.getItem(key), AUTH_KEY)).toBeNull()
    } finally {
      await context.close()
    }

    // 2. Try to sign in with the same e-mail and password.
    const guest = await openGuest(browser)
    try {
      await guest.page.goto('/login')
      await submitSignIn(guest.page, account.email, account.password)
      await expect(guest.page.getByText('Wrong e-mail or password.')).toBeVisible()
    } finally {
      await guest.context.close()
    }
  })
})
