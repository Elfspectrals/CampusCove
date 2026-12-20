import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Register, login, forgot-password and reset-password share 10 requests a minute per IP (`throttle:10,1`).
// Every call to them, from the API or through a page, is written here first, in a file so the ledger
// survives a worker restart and is shared with the MCP setup. A 429 also raises the IP's suspicion score.
const LEDGER = fileURLToPath(new URL('../../.auth/auth-budget.json', import.meta.url))
const LIMIT = 9 // one under the API's limit, for a call this ledger did not see
const WINDOW_MS = 61_000

function read(): number[] {
  try {
    return (JSON.parse(readFileSync(LEDGER, 'utf8')) as number[]).filter((at) => Date.now() - at < WINDOW_MS)
  } catch {
    return []
  }
}

/** Waits until `count` more auth requests fit in the API's limit, then books them. */
export async function spendAuth(count = 1): Promise<void> {
  if (count > LIMIT) throw new Error(`At most ${LIMIT} auth requests fit in one minute`)
  for (;;) {
    const spent = read()
    if (spent.length + count <= LIMIT) {
      mkdirSync(dirname(LEDGER), { recursive: true })
      writeFileSync(LEDGER, JSON.stringify([...spent, ...Array<number>(count).fill(Date.now())]))
      return
    }
    const oldest = spent[spent.length + count - LIMIT - 1]
    await new Promise((resolve) => setTimeout(resolve, WINDOW_MS - (Date.now() - oldest) + 200))
  }
}
