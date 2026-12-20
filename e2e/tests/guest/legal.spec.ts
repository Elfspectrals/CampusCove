// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

const SLUGS = ['legal-notice', 'privacy', 'cookies', 'terms', 'sales', 'community', 'accessibility', 'credits']

test.describe('Legal pages and page metadata', () => {
  // One test per slug. The publisher block of the legal notice is not asserted (finding 14).
  for (const slug of SLUGS) {
    test(`Every legal page opens in both languages: ${slug}`, { tag: '@p1' }, async ({ page }) => {
      // 1. Open `/legal/<slug>`.
      await page.goto(`/legal/${slug}`)
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toHaveCount(1)
      await expect(heading).not.toHaveText('')
      await expect(heading).not.toHaveText(/Page not found/i)

      // 2. With `cc_locale` set to `fr`, open `/fr/legal/<slug>`.
      await page.evaluate(() => localStorage.setItem('cc_locale', 'fr'))
      await page.goto(`/fr/legal/${slug}`)
      await expect(page).toHaveURL(new RegExp(`/fr/legal/${slug}$`))
      await expect(heading).toHaveCount(1)
      await expect(heading).not.toHaveText('')
      await expect(heading).not.toHaveText(/Page introuvable/i)
    })
  }
})
