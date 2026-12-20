import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { request, type APIResponse, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { API_URL, PLAYER_ONE, PLAYER_TWO } from '../accounts'
import { spendAuth } from './budget'

export const SITE_URL = 'http://localhost:5273'
export const AUTH_KEY = 'campus_cove_auth'

/** An empty session: `browser.newContext()` would otherwise take the project's saved one. */
export const GUEST = { cookies: [], origins: [] }

export interface SessionUser {
  account_id: number
  username: string
  tag: number
  display_name: string
  email: string
  is_admin: boolean
}

export interface Account {
  email: string
  username: string
  /** Kept in memory only: never print it or write it to a file git follows. */
  password: string
  user: SessionUser
  token: string
}

/** A name nobody has: 3 letters, then the time and some randomness. */
export function uniqueName(prefix = 'e2e'): string {
  return `${prefix}${Date.now().toString(36)}${randomBytes(2).toString('hex')}`
}

export function uniqueEmail(name = uniqueName(), domain = 'campuscove.test'): string {
  return `${name.toLowerCase()}@${domain}`
}

export function newPassword(): string {
  return `Pw-${randomBytes(9).toString('base64url')}`
}

async function api() {
  return request.newContext({ baseURL: `${API_URL}/`, extraHTTPHeaders: { Accept: 'application/json' } })
}

async function json<T>(response: APIResponse, what: string): Promise<T> {
  if (!response.ok()) throw new Error(`${what} answered ${response.status()}: ${(await response.text()).slice(0, 300)}`)
  return (await response.json()) as T
}

/** Registers a throwaway account (1 auth request): signed in, younger than 72 h, 300 welcome coins. */
export async function newAccount(prefix = 'e2e'): Promise<Account> {
  const username = uniqueName(prefix)
  const email = uniqueEmail(username)
  const password = newPassword()
  await spendAuth()
  const context = await api()
  try {
    const body = await json<{ user: SessionUser; token: string }>(
      await context.post('register', {
        data: { email, username, password, accepted_terms: true, age_confirmed: true },
      }),
      'POST /register',
    )
    return { email, username, password, user: body.user, token: body.token }
  } finally {
    await context.dispose()
  }
}

/** Signs in through the API (1 auth request) and returns the raw answer, for status checks. */
export async function apiLogin(email: string, password: string): Promise<{ status: number; body: Record<string, unknown> }> {
  await spendAuth()
  const context = await api()
  try {
    const response = await context.post('login', { data: { email, password } })
    return { status: response.status(), body: (await response.json().catch(() => ({}))) as Record<string, unknown> }
  } finally {
    await context.dispose()
  }
}

/** The `{ user, token }` saved by `auth.setup.ts` for a playtest account. Never sign these two in or out. */
export function savedSession(player: typeof PLAYER_ONE | typeof PLAYER_TWO = PLAYER_ONE): { user: SessionUser; token: string } {
  const state = JSON.parse(readFileSync(player.storageState, 'utf8')) as {
    origins: { localStorage: { name: string; value: string }[] }[]
  }
  const entry = state.origins.flatMap((origin) => origin.localStorage).find((item) => item.name === AUTH_KEY)
  if (!entry) throw new Error(`No saved session in ${player.storageState}`)
  return JSON.parse(entry.value)
}

/** Calls the API with player one's admin token. Not counted in the auth limit. */
export async function adminApi<T = unknown>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, data?: unknown): Promise<T> {
  const context = await api()
  try {
    const response = await context.fetch(path.replace(/^\//, ''), {
      method,
      data,
      headers: { Authorization: `Bearer ${savedSession(PLAYER_ONE).token}` },
    })
    return await json<T>(response, `${method} ${path}`)
  } finally {
    await context.dispose()
  }
}

/** An account that only has to exist (target of an admin action): made by player one, not counted in the limit. */
export async function adminCreateAccount(prefix = 'e2e'): Promise<Omit<Account, 'user' | 'token'>> {
  const username = uniqueName(prefix)
  const email = uniqueEmail(username)
  const password = newPassword()
  await adminApi('POST', '/admin/users', { username, email, password })
  return { email, username, password }
}

/** A storage state signed in as `account`, without another auth request. */
export function sessionState(account: Pick<Account, 'user' | 'token'>) {
  return {
    cookies: [],
    origins: [
      {
        origin: SITE_URL,
        localStorage: [{ name: AUTH_KEY, value: JSON.stringify({ user: account.user, token: account.token }) }],
      },
    ],
  }
}

/** Opens a new browser context and page signed in as `account`. Close the context at the end. */
export async function openAs(browser: Browser, account: Pick<Account, 'user' | 'token'>): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ storageState: sessionState(account) })
  return { context, page: await context.newPage() }
}

/** Opens a new browser context and page with no session at all. */
export async function openGuest(browser: Browser, options: { locale?: string } = {}): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ storageState: GUEST, ...options })
  return { context, page: await context.newPage() }
}
