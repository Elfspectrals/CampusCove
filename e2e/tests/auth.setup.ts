import { expect, test as setup } from '@playwright/test'
import { API_URL, PLAYER_ONE, PLAYER_TWO } from './accounts'
import { spendAuth } from './helpers/budget'

for (const player of [PLAYER_ONE, PLAYER_TWO]) {
  setup(`sign in ${player.email}`, async ({ page, request }) => {
    await spendAuth()
    const response = await request.post(`${API_URL}/login`, {
      headers: { Accept: 'application/json' },
      data: { email: player.email, password: player.password },
    })
    expect(response.status()).toBe(200)
    const { user, token } = await response.json()
    await page.goto('/')
    await page.evaluate((auth) => localStorage.setItem('campus_cove_auth', JSON.stringify(auth)), { user, token })
    await page.context().storageState({ path: player.storageState })
  })
}
