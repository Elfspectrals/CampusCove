import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

// Helpers that drive /game: fake pointer lock, assets from disk, HUD position, watch and admin console.

const PUBLIC_DIR = fileURLToPath(new URL('../../../front/public', import.meta.url))

/** 800 × 500: at 1280 × 720 the software-rendered game runs at 3 to 6 frames a second. */
export const GAME_VIEWPORT = { width: 800, height: 500 }
/** Timeout of one game test once the page is loaded. */
export const GAME_TIMEOUT = 300_000
/** Timeout of a hook that loads the game: a cold load takes about 190 s, 50 to 70 s with the assets from the disk. */
export const LOAD_TIMEOUT = 480_000

export interface Vec3 {
  x: number
  y: number
  z: number
}

/** Serves `/assets/…` from `front/public` instead of the slow Docker mount. Call before opening the page. */
const MIME: Record<string, string> = {
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream', '.wasm': 'application/wasm',
}
const mimeOf = (file: string) => MIME[file.slice(file.lastIndexOf('.')).toLowerCase()] ?? 'application/octet-stream'

export async function routeAssetsFromDisk(context: BrowserContext) {
  await context.route(
    (url) => url.port === '5273' && url.pathname.startsWith('/assets/'),
    async (route) => {
      const file = PUBLIC_DIR + decodeURIComponent(new URL(route.request().url()).pathname)
      // A buffer read in one go: `fulfill({ path })` streams the file and breaks when it changes on disk meanwhile.
      if (!existsSync(file)) return route.continue()
      const body = await readFile(file).catch(() => null)
      if (body) await route.fulfill({ body, contentType: mimeOf(file) })
      else await route.continue()
    },
  )
}

/**
 * A headless page never gets the pointer lock and the game ignores movement without it.
 * Fakes it: `requestPointerLock` turns a flag on, `exitPointerLock` turns it off, each fires `pointerlockchange`.
 */
export async function fakePointerLock(context: BrowserContext) {
  await context.addInitScript(() => {
    let target: Element | null = null
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => target })
    const change = (next: Element | null) => {
      target = next
      document.dispatchEvent(new Event('pointerlockchange'))
    }
    HTMLElement.prototype.requestPointerLock = function (this: HTMLElement) {
      change(this)
      return Promise.resolve()
    } as typeof HTMLElement.prototype.requestPointerLock
    Document.prototype.exitPointerLock = function () {
      change(null)
    }
  })
}

/** A new context for the game: viewport, assets from the disk, fake pointer lock. */
export async function newGameContext(browser: Browser, storageState: string | object): Promise<BrowserContext> {
  const context = await browser.newContext({ storageState: storageState as never, viewport: GAME_VIEWPORT })
  await routeAssetsFromDisk(context)
  await fakePointerLock(context)
  return context
}

/** Takes the (fake) pointer lock on the game canvas: closes the Pause menu by itself. */
export async function lockPointer(page: Page) {
  await page.evaluate(() => {
    const canvases = [...document.querySelectorAll('canvas')]
    const game = canvases.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    void game?.requestPointerLock()
  })
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeHidden()
}

/** Frees the pointer: the Pause menu opens. */
export async function freePointer(page: Page) {
  await page.evaluate(() => document.exitPointerLock())
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
}

export const loadingBar = (page: Page) => page.getByRole('progressbar', { name: 'Entering Campus Town' })
const enterButton = (page: Page) => page.getByRole('button', { name: 'Enter the town' })

/**
 * Opens /game and waits for the end of the load. On a first entry the character creator holds the load
 * until "Enter the town" is clicked: pass `clickEnter: false` to stop at the creator instead.
 */
export async function enterGame(page: Page, options: { clickEnter?: boolean } = {}) {
  await page.goto('/game')
  await expect(loadingBar(page)).toBeVisible({ timeout: 60_000 })
  await expect(async () => {
    if (await enterButton(page).isVisible()) {
      if (options.clickEnter === false) return
      await enterButton(page).click()
    }
    expect(await loadingBar(page).isVisible()).toBe(false)
    expect(await enterButton(page).isVisible()).toBe(false)
  }).toPass({ timeout: LOAD_TIMEOUT - 60_000, intervals: [1_000] })
}

/** The HUD coordinates (hidden by the "Show coordinates" option). */
export const xyzText = (page: Page) => page.getByTitle('Player world coordinates')

/** The player's position, read from the HUD text `XYZ x, y, z`. */
export async function readXYZ(page: Page): Promise<Vec3> {
  const text = (await xyzText(page).textContent({ timeout: 5_000 })) ?? ''
  const match = text.match(/XYZ\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)/)
  if (!match) throw new Error(`Unreadable position: ${text}`)
  return { x: Number(match[1]), y: Number(match[2]), z: Number(match[3]) }
}

export const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

function keyOf(code: string): string {
  if (code.startsWith('Key')) return code.slice(3).toLowerCase()
  if (code.startsWith('Digit')) return code.slice(5)
  if (code === 'Space') return ' '
  return code
}

/** keydown and keyup in one evaluate: `keyboard.press` is too slow for the watch at a low frame rate. */
export async function tap(page: Page, code: string) {
  await page.evaluate(
    ({ code, key }) => {
      const target = document.activeElement ?? document.body
      for (const type of ['keydown', 'keyup']) {
        target.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }))
      }
    },
    { code, key: keyOf(code) },
  )
}

/** Holds `key` until `done(position)` is true, reading XYZ every 60 ms. Never walks for a fixed time. */
export async function walkUntil(page: Page, key: string, done: (position: Vec3) => boolean, timeout = 60_000) {
  const deadline = Date.now() + timeout
  await page.keyboard.down(key)
  try {
    for (;;) {
      const position = await readXYZ(page)
      if (done(position)) return position
      if (Date.now() > deadline) throw new Error(`walkUntil(${key}) did not reach its goal; last position ${JSON.stringify(position)}`)
      await page.waitForTimeout(60)
    }
  } finally {
    await page.keyboard.up(key)
  }
}

/**
 * The town collisions arrive after the loading screen (finding 16): the player can jump but not walk.
 * Holds S then W in turn until XYZ changes.
 */
export async function waitUntilMovable(page: Page, timeout = 60_000) {
  const deadline = Date.now() + timeout
  for (const key of ['KeyS', 'KeyW', 'KeyS', 'KeyW', 'KeyS', 'KeyW']) {
    const start = await readXYZ(page)
    try {
      await walkUntil(page, key, (p) => Math.hypot(p.x - start.x, p.z - start.z) > 0.2, Math.max(1_000, (deadline - Date.now()) / 2))
      return
    } catch {
      if (Date.now() > deadline) break
    }
  }
  throw new Error('The player never moved')
}

/** Turns the view toward `target`. After a teleport the view faces −z; 0.002 rad per pixel of mouse. */
export async function aimAt(page: Page, target: Vec3) {
  const from = await readXYZ(page)
  const dx = target.x - from.x
  const dy = target.y - from.y
  const dz = target.z - from.z
  const movementX = -Math.atan2(-dx, -dz) / 0.002
  const movementY = -Math.atan2(dy, Math.hypot(dx, dz)) / 0.002
  for (let step = 0; step < 10; step++) {
    await page.evaluate(
      ({ movementX, movementY }) => document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY, bubbles: true })),
      { movementX: movementX / 10, movementY: movementY / 10 },
    )
  }
}

export const watch = (page: Page) => page.getByRole('region', { name: 'Watch' })
export const adminPanel = (page: Page) => page.getByRole('region', { name: 'Admin panel' })

/** Admins only: watch, seventh tile (Admin), Enter. */
export async function openAdminConsole(page: Page) {
  if (await adminPanel(page).isVisible()) return adminPanel(page)
  await tap(page, 'KeyT')
  await expect(watch(page)).toBeVisible()
  await tap(page, 'ArrowDown')
  await tap(page, 'ArrowDown')
  await tap(page, 'Enter')
  await expect(adminPanel(page)).toBeVisible()
  return adminPanel(page)
}

export async function closeAdminConsole(page: Page) {
  await page.getByRole('button', { name: 'Close the admin panel' }).click()
  await expect(adminPanel(page)).toBeHidden()
}

/** Admin console, tab Places, the place with this exact name; waits until XYZ changes, then closes the console. */
export async function teleport(page: Page, place: string) {
  const panel = await openAdminConsole(page)
  await panel.getByRole('tab', { name: 'Places' }).click()
  const before = await readXYZ(page)
  // The place used last is listed first with a "recent" note after its name.
  const name = new RegExp(`^${place.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`)
  await panel.getByRole('button', { name }).first().click()
  await expect.poll(async () => distance(await readXYZ(page), before), { timeout: 15_000 }).toBeGreaterThan(0.5)
  await closeAdminConsole(page)
  const pause = page.getByRole('dialog', { name: 'Pause' })
  if (await pause.isVisible()) await lockPointer(page)
  return readXYZ(page)
}

/** One loaded game page, ready to move: the shared start of every game file. */
export async function openGame(browser: Browser, storageState: string | object) {
  const context = await newGameContext(browser, storageState)
  const page = await context.newPage()
  await enterGame(page)
  await lockPointer(page)
  await waitUntilMovable(page)
  return { context, page }
}

/**
 * One loaded page shared by every test of a describe (a load costs a minute): call inside `test.describe`.
 * Each test starts with the pointer locked and no admin console open.
 */
export function useSharedGame(test: typeof import('@playwright/test').test, storageState: string | object) {
  let page: Page | undefined
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(LOAD_TIMEOUT)
    page = (await openGame(browser, storageState)).page
  })
  test.afterAll(async () => {
    test.setTimeout(180_000)
    await page?.context().close()
  })
  test.beforeEach(async () => {
    test.setTimeout(GAME_TIMEOUT)
    if (!page) throw new Error('The game page did not load')
    if (await adminPanel(page).isVisible()) await closeAdminConsole(page)
    if (await page.getByRole('dialog', { name: 'Pause' }).isVisible()) await lockPointer(page)
  })
  return () => page!
}

/** Cash ("On you") and bank of the player, read from the inventory (E). */
export async function readWallet(page: Page): Promise<{ cash: number; bank: number }> {
  await tap(page, 'KeyE')
  const heading = page.getByRole('heading', { name: 'Inventory' })
  await expect(heading).toBeVisible()
  // The inventory window: the nearest ancestor that also holds its close button.
  const panel = heading.locator('xpath=ancestor::*[.//button[@aria-label="Close inventory" or normalize-space(.)="Close inventory"]][1]')
  await expect(panel).toContainText(/On you\s*[\d,]+\s*Bank\s*[\d,]+/)
  const match = ((await panel.textContent()) ?? '').match(/On you\s*([\d,]+)\s*Bank\s*([\d,]+)/)!
  await tap(page, 'KeyE')
  await expect(heading).toBeHidden()
  return { cash: Number(match[1].replace(/,/g, '')), bank: Number(match[2].replace(/,/g, '')) }
}

/** Admin console, Give tab: gives `amount` coins in cash to the chosen player (Me by default). */
export async function giveCash(page: Page, amount: number) {
  const panel = await openAdminConsole(page)
  await panel.getByRole('tab', { name: 'Give' }).click()
  const field = panel.getByRole('spinbutton', { name: /^Amount/ })
  await field.fill(String(amount))
  const give = panel.locator('form').filter({ has: field }).getByRole('button', { name: 'Give', exact: true })
  // Disabled while the chosen target is not in the socket's player list (a reconnect gives a new session): pick Me again.
  if (await give.isDisabled()) await panel.getByRole('button', { name: /\bMe$/ }).first().click()
  await expect(give).toBeEnabled({ timeout: 30_000 })
  await give.click()
  await expect(panel.getByText(`${amount} coins in cash given to`, { exact: false }).first()).toBeVisible()
  return panel
}
