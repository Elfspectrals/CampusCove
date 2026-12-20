// seed: e2e/tests/seed.spec.ts
import { expect, test, type Page } from '@playwright/test'
import { PLAYER_ONE } from '../accounts'
import { GAME_TIMEOUT, LOAD_TIMEOUT, freePointer, lockPointer, openGame, readXYZ, teleport, walkUntil } from './game'

// One loaded page for the whole file: a load costs a minute.
test.describe.configure({ mode: 'default' })

test.describe('Moving', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(LOAD_TIMEOUT)
    page = (await openGame(browser, PLAYER_ONE.storageState)).page
  })

  test.afterAll(async () => {
    await page?.context().close()
  })

  test.beforeEach(async () => {
    test.setTimeout(GAME_TIMEOUT)
    if (await page.getByRole('dialog', { name: 'Pause' }).isVisible()) await lockPointer(page)
  })

  test('Walk in the four directions', { tag: '@p1' }, async () => {
    // 1. As player one, teleport to "Town square".
    const start = await teleport(page, 'Town square')
    expect(start.x).toBeCloseTo(0, 0)
    expect(start.y).toBeCloseTo(1.6, 0)
    expect(Math.abs(start.z - 13)).toBeLessThan(1)

    // 2. Hold S, A, W and D in turn until XYZ changes by one metre.
    // W first: the bus shelter stops S at z 13.7 when starting from the square's landing point.
    const oneMetre = (from: { x: number; z: number }) => (p: { x: number; z: number }) => Math.hypot(p.x - from.x, p.z - from.z) >= 1
    let from = await readXYZ(page)
    let to = await walkUntil(page, 'KeyW', oneMetre(from))
    expect(to.z, 'W lowers z').toBeLessThan(from.z)
    from = to
    to = await walkUntil(page, 'KeyS', oneMetre(from))
    expect(to.z, 'S raises z').toBeGreaterThan(from.z)
    from = to
    to = await walkUntil(page, 'KeyA', oneMetre(from))
    expect(to.x, 'A lowers x').toBeLessThan(from.x)
    from = to
    to = await walkUntil(page, 'KeyD', oneMetre(from))
    expect(to.x, 'D raises x').toBeGreaterThan(from.x)
  })

  test('Jump', { tag: '@p3' }, async () => {
    // 1. Hold Space and read the second number of XYZ often for 2 s.
    await teleport(page, 'Town square')
    const ground = (await readXYZ(page)).y
    const heights: number[] = []
    await page.keyboard.down('Space')
    const end = Date.now() + 2_000
    while (Date.now() < end) heights.push((await readXYZ(page)).y)
    await page.keyboard.up('Space')
    await expect.poll(async () => (await readXYZ(page)).y, { timeout: 10_000 }).toBeCloseTo(ground, 1)
    expect(Math.max(...heights)).toBeGreaterThan(ground + 0.1)
  })

  test('No movement while paused', { tag: '@p2' }, async () => {
    // 1. Free the pointer so the Pause menu opens, then hold W for 2 s.
    await freePointer(page)
    const before = await readXYZ(page)
    await page.keyboard.down('KeyW')
    const end = Date.now() + 2_000
    while (Date.now() < end) expect(await readXYZ(page)).toEqual(before)
    await page.keyboard.up('KeyW')
    expect(await readXYZ(page)).toEqual(before)
    await lockPointer(page)
  })
})
