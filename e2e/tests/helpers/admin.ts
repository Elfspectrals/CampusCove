import { expect, type Page } from '@playwright/test'

/** Accepts the native confirm() that destructive admin buttons open. Register before the click. */
export function acceptNextDialog(page: Page) {
  page.once('dialog', (dialog) => void dialog.accept())
}

/** The users table filtered with the search box (the search waits 350 ms before it asks the API). */
export async function searchUser(page: Page, text: string) {
  await page.getByRole('searchbox', { name: 'Search' }).fill(text)
  const row = page.getByRole('row').filter({ hasText: text })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  return row
}

/** The row of a shop item, found with the search box of `/admin/shop`. */
export async function searchShopItem(page: Page, code: string) {
  await page.getByRole('searchbox', { name: 'Search code or name' }).fill(code)
  const row = page.getByRole('row').filter({ hasText: code })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  return row
}
