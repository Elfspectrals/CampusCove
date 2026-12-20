import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The seeder owns the local playtest accounts; read them instead of copying the password.
const seeder = readFileSync(new URL('../../backend/database/seeders/PlaytestAccountSeeder.php', import.meta.url), 'utf8')

const password = seeder.match(/PASSWORD = '([^']+)'/)?.[1]
const emails = [...seeder.matchAll(/'([^']+@campuscove\.test)' =>/g)].map((match) => match[1])
if (!password || emails.length < 2) throw new Error('Playtest accounts not found in PlaytestAccountSeeder.php')

export const API_URL = 'http://localhost:8100/api'

// Absolute, so the sessions land in e2e/.auth/ whatever folder the runner or the MCP server starts from.
const authFile = (name: string) => fileURLToPath(new URL(`../.auth/${name}.json`, import.meta.url))

export const PLAYER_ONE = { email: emails[0], password, storageState: authFile('player-one') }
export const PLAYER_TWO = { email: emails[1], password, storageState: authFile('player-two') }
