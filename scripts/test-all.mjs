/**
 * `make test-all`: every test suite of the project, each with its code coverage, then one recap table.
 * A suite that fails does not stop the next ones; the exit code is 1 when any failed or could not run.
 *
 * backend     PHPUnit in the backend container, coverage by pcov    (make test-coverage)
 * socket      Node test runner through tsx, coverage by c8          (socket: npm run test:coverage)
 * front unit  Node test runner, coverage by c8                       (front: npm run test:coverage)
 * front e2e   Cypress on an instrumented Vite server, istanbul       (front: npm run test:e2e)
 *
 * The backend and e2e suites need the dev stack (`make up`); without it they are reported as not run.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const API = 'http://localhost:8000'

/** Line coverage of an istanbul `json-summary` report. */
const istanbulLines = (file) => () => JSON.parse(readFileSync(file, 'utf8')).total.lines.pct

/** Line coverage of a PHPUnit Clover report: the last <metrics> is the whole project's. */
const cloverLines = (file) => () => {
  const all = [...readFileSync(file, 'utf8').matchAll(/<metrics [^>]*\bstatements="(\d+)" coveredstatements="(\d+)"/g)]
  const [, total, covered] = all.at(-1)
  return Number(total) === 0 ? 0 : Math.round((Number(covered) / Number(total)) * 10000) / 100
}

const SUITES = [
  {
    name: 'backend',
    needsStack: true,
    command: 'make --no-print-directory test-coverage',
    cwd: ROOT,
    report: resolve(ROOT, 'backend/coverage/html/index.html'),
    lines: cloverLines(resolve(ROOT, 'backend/coverage/clover.xml')),
  },
  {
    name: 'socket',
    command: 'npm run --silent test:coverage',
    cwd: resolve(ROOT, 'socket'),
    report: resolve(ROOT, 'socket/coverage/index.html'),
    lines: istanbulLines(resolve(ROOT, 'socket/coverage/coverage-summary.json')),
  },
  {
    name: 'front unit',
    command: 'npm run --silent test:coverage',
    cwd: resolve(ROOT, 'front'),
    report: resolve(ROOT, 'front/coverage/unit/index.html'),
    lines: istanbulLines(resolve(ROOT, 'front/coverage/unit/coverage-summary.json')),
  },
  {
    name: 'front e2e',
    needsStack: true,
    command: 'npm run --silent test:e2e',
    cwd: resolve(ROOT, 'front'),
    report: resolve(ROOT, 'front/coverage/e2e/index.html'),
    lines: istanbulLines(resolve(ROOT, 'front/coverage/e2e/coverage-summary.json')),
  },
]

async function stackIsUp() {
  try {
    await fetch(`${API}/up`)
    return true
  } catch {
    return false
  }
}

function formatDuration(ms) {
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`
}

const stackUp = await stackIsUp()
const results = []

for (const suite of SUITES) {
  console.log(`\n━━━ ${suite.name} ━━━`)
  if (suite.needsStack && !stackUp) {
    console.log(`Not run: the dev stack does not answer on ${API} (start it with make up).`)
    results.push({ suite, status: 'not run' })
    continue
  }
  const started = Date.now()
  const { status } = spawnSync(suite.command, { cwd: suite.cwd, stdio: 'inherit', shell: true })
  let lines = null
  try {
    lines = suite.lines()
  } catch {
    // no report: the suite failed before writing it
  }
  results.push({ suite, status: status === 0 ? 'passed' : 'failed', lines, ms: Date.now() - started })
}

const rows = results.map(({ suite, status, lines, ms }) => [
  suite.name,
  status,
  lines == null ? '—' : `${lines.toFixed(1)} %`,
  ms == null ? '—' : formatDuration(ms),
  lines == null ? '' : relative(ROOT, suite.report).replaceAll('\\', '/'),
])
const header = ['Suite', 'Result', 'Lines', 'Time', 'Coverage report']
const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)))
const line = (cells) => cells.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd()

console.log('\n━━━ Recap ━━━')
console.log(line(header))
console.log(line(widths.map((w) => '─'.repeat(w))))
for (const row of rows) console.log(line(row))

const ok = results.every((r) => r.status === 'passed')
console.log(ok ? '\nEvery suite passed.' : '\nSome suites failed or did not run.')
process.exit(ok ? 0 : 1)
