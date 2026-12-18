import { readFileSync } from 'node:fs'

// The seeder owns the local playtest accounts; read them instead of copying the password.
const seeder = readFileSync(new URL('../../backend/database/seeders/PlaytestAccountSeeder.php', import.meta.url), 'utf8')

const password = seeder.match(/PASSWORD = '([^']+)'/)?.[1]
const emails = [...seeder.matchAll(/'([^']+@campuscove\.test)' =>/g)].map((match) => match[1])
if (!password || emails.length < 2) throw new Error('Playtest accounts not found in PlaytestAccountSeeder.php')

export const API_URL = 'http://localhost:8100/api'
export const PLAYER_ONE = { email: emails[0], password, storageState: '.auth/player-one.json' }
export const PLAYER_TWO = { email: emails[1], password, storageState: '.auth/player-two.json' }
