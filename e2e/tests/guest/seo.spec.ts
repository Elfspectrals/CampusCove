// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { GUEST } from '../helpers/accounts'

test.use({ storageState: GUEST })

test.describe('Legal pages and page metadata', () => {
  test('Public pages can be indexed', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/`, then `/legal/terms`.
    for (const path of ['/', '/legal/terms']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^index, follow/)
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /^https:\/\/campus-cove\.vercel\.app/)
      await expect(page.locator('link[rel=alternate][hreflang]')).toHaveCount(3)
      const ldJson = page.locator('script[type="application/ld+json"]')
      // The plan saw one block; the landing page has three by design (WebSite, VideoGame, FAQPage, `seo/pages.ts`).
      await expect(ldJson).toHaveCount(path === '/' ? 3 : 1)
      for (const text of await ldJson.allTextContents()) {
        expect(() => JSON.parse(text), `ld+json of ${path}`).not.toThrow()
      }
    }
  })

  test('Private pages are not indexed', { tag: '@p2' }, async ({ page }) => {
    // 1. Open `/login`, `/register`, `/settings` and `/nope`.
    for (const path of ['/login', '/register', '/settings', '/nope']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await expect(page.locator('meta[name=robots]'), path).toHaveAttribute('content', 'noindex, nofollow')
    }
  })
})
