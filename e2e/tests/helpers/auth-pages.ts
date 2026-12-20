import type { Page } from '@playwright/test'
import { spendAuth } from './budget'

// Auth pages nest two <main>: everything is scoped to #main.

/** Fills the sign-in form and submits it with `submit` (1 auth request, booked first). */
export async function submitSignIn(page: Page, email: string, password: string, submit: 'click' | 'enter' = 'click') {
  const main = page.locator('#main')
  await main.locator('#login-email').fill(email)
  await main.locator('#login-password').fill(password)
  await spendAuth()
  if (submit === 'enter') await main.locator('#login-password').press('Enter')
  else await main.getByRole('button', { name: 'Sign in', exact: true }).click()
}
