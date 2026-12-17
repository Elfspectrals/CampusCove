/**
 * `npm run test:e2e` (or `-- --open` for the Cypress window): the Cypress suite against the real dev stack.
 *
 * 1. Checks the Laravel API of `make up` answers on localhost:8000.
 * 2. Registers two throwaway players for the run, read by the specs through `cy.env()`: `account` stays signed in
 *    for the whole run, `signInAccount` is the one the sign-in test logs in with (a login ends every other session
 *    of the account, see AuthController::login).
 * 3. Starts a Vite server in mode `e2e` on its own port: the front of `make up` stays as it is, this one instruments
 *    src/ so the run can tell which code the browser went through. Its `/api` proxy reaches the same Laravel.
 * 4. Runs Cypress, deletes the players, writes the coverage reports to coverage/e2e and prints the summary.
 */
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import cypress from 'cypress'
import libCoverage from 'istanbul-lib-coverage'
import libReport from 'istanbul-lib-report'
import reports from 'istanbul-reports'
import { createServer } from 'vite'
import { E2E_COVERAGE_FILE, E2E_PORT } from '../cypress.config.ts'

const API = 'http://localhost:8000'
const ROOT = resolve(import.meta.dirname, '..')
const REPORT_DIR = resolve(ROOT, 'coverage/e2e')
const open = process.argv.includes('--open')

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${data?.message ?? ''}`)
  return data
}

async function assertApiUp() {
  try {
    await fetch(`${API}/up`)
  } catch {
    console.error(`\nThe API does not answer on ${API}. Start the dev stack first: make up\n`)
    process.exit(1)
  }
}

async function registerPlayer() {
  const id = `e2e${randomBytes(4).toString('hex')}`
  const password = `pw-${randomBytes(9).toString('hex')}`
  const email = `${id}@campuscove.test`
  const { user, token } = await api('/api/register', {
    method: 'POST',
    body: { email, username: id, password, accepted_terms: true, age_confirmed: true },
  })
  return { email, password, username: id, token, user }
}

/** Deletes a player of the run; its token may have been ended by a login during the run. */
async function deletePlayer({ email, password, token }) {
  const remove = (t) => api('/api/account', { method: 'DELETE', token: t, body: { password } })
  try {
    await remove(token).catch(async () => remove((await api('/api/login', { method: 'POST', body: { email, password } })).token))
  } catch (e) {
    console.warn(`Could not delete the e2e player ${email}: ${e.message}`)
  }
}

function writeCoverageReports() {
  const file = resolve(ROOT, E2E_COVERAGE_FILE)
  if (!existsSync(file)) {
    console.log('\nNo e2e coverage collected (no instrumented page was loaded).')
    return
  }
  const context = libReport.createContext({
    dir: REPORT_DIR,
    coverageMap: libCoverage.createCoverageMap(JSON.parse(readFileSync(file, 'utf8'))),
  })
  console.log('\nFront e2e coverage (files the browser loaded during the run):')
  for (const name of ['text-summary', 'json-summary', 'html']) reports.create(name).execute(context)
  console.log(`HTML report: ${resolve(REPORT_DIR, 'index.html')}`)
}

await assertApiUp()
rmSync(REPORT_DIR, { recursive: true, force: true })

const account = await registerPlayer()
const signInAccount = await registerPlayer()
// Outside CI, Vite's dev server exits the whole process when stdin ends (as soon as it is not a terminal: make, an
// IDE, a pipe), which would end the run before Cypress starts. CI=true only for its creation skips that handler.
const ci = process.env.CI
process.env.CI = 'true'
const server = await createServer({ root: ROOT, mode: 'e2e', server: { port: E2E_PORT, strictPort: true }, logLevel: 'warn' })
if (ci === undefined) delete process.env.CI
else process.env.CI = ci
await server.listen()

let failed = true
try {
  const options = { project: ROOT, env: { account, signInAccount } }
  if (open) {
    await cypress.open(options)
    failed = false
  } else {
    const result = await cypress.run(options)
    // `failures` + `message` when Cypress started but could not run the specs
    if ('failures' in result && result.status === 'failed') console.error(result.message)
    else failed = result.totalFailed > 0
  }
} finally {
  await server.close()
  await deletePlayer(account)
  await deletePlayer(signInAccount)
}

writeCoverageReports()
process.exit(failed ? 1 : 0)
