// seed: e2e/tests/seed.spec.ts
import { expect, test } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { newAccount, openAs, savedSession } from '../helpers/accounts'

const ADMIN_LINKS = ['Users', 'Shop Items', 'Shop Skins', 'Inventories', 'Housing', 'World Planner', 'Editor', 'NPC Interface', 'Security', 'New Nation']

test.describe('Access', () => {
  test('A normal player is kept out', { tag: '@p1' }, async ({ browser }) => {
    // 1. As a throwaway account, open in turn `/admin/users`, `/admin/editor` and `/NewNation`.
    const account = await newAccount('nonadmin')
    const { context, page } = await openAs(browser, account)
    try {
      for (const path of ['/admin/users', '/admin/editor', '/NewNation']) {
        await page.goto(path)
        await expect(page, path).toHaveURL(/\/home$/)
      }

      // 2. Open the profile menu.
      await page.getByRole('banner').getByRole('button', { name: new RegExp(account.username) }).click()
      await expect(page.getByRole('menuitem', { name: 'Log out' })).toBeVisible()
      await expect(page.getByRole('menuitem', { name: /Admin mode/ })).toHaveCount(0)
    } finally {
      await context.close()
    }
  })

  test.describe('as player one', () => {
    test.use({ storageState: PLAYER_ONE.storageState })

    test('Admin mode swaps the navigation', { tag: '@p1' }, async ({ page }) => {
      const { user } = savedSession(PLAYER_ONE)
      const nav = page.getByRole('navigation', { name: 'Main navigation' })
      const profile = page.getByRole('banner').getByRole('button', { name: new RegExp(user.username) })

      // 1. As player one, open `/home`, open the profile menu and switch "Admin mode" on.
      await page.goto('/home')
      await profile.click()
      await page.getByRole('menuitem', { name: 'Admin mode Off' }).click()
      for (const name of ADMIN_LINKS) await expect(nav.getByRole('link', { name, exact: true }), name).toBeVisible()
      expect(await page.evaluate(() => localStorage.getItem('campus_cove_admin_mode'))).toBeTruthy()

      // 2. Reload.
      await page.reload()
      for (const name of ADMIN_LINKS) await expect(nav.getByRole('link', { name, exact: true }), name).toBeVisible()

      // 3. Switch it off.
      await profile.click()
      await page.getByRole('menuitem', { name: /Admin mode On/ }).click()
      for (const name of ['Lobby', 'Friends', 'Settings']) await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
      await expect(nav.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0)
    })

    test('Every admin page opens', { tag: '@p2' }, async ({ page }) => {
      // 1. Open each admin page. The titles of Housing and NPC Interface are not asserted (finding 5).
      const pages: [string, RegExp | null][] = [
        ['/admin/users', /^Admin users$/],
        ['/admin/shop', /^Admin shop items$/],
        ['/admin/shop-skin', null],
        ['/admin/inventories', /^Admin inventories$/],
        ['/admin/housing', /^Admin housing$/],
        ['/admin/security', null],
        ['/admin/planner', null],
        ['/admin/editor', null],
        ['/admin/npc', null],
        ['/NewNation', /^New Nation$/],
      ]
      for (const [path, heading] of pages) {
        await page.goto(path)
        await expect(page, path).toHaveURL(new RegExp(`${path}$`))
        const main = page.locator('#main')
        if (heading) await expect(main.getByRole('heading', { level: 1, name: heading }), path).toBeVisible({ timeout: 30_000 })
        else await expect(main.locator('h1, h2, canvas, svg, table').first(), path).toBeVisible({ timeout: 30_000 })
        await expect(page, path).toHaveURL(new RegExp(`${path}$`))
      }
    })
  })
})
