import type { ClientPayload, GameClient, GameRoom, Player } from './types.ts'
import { worldFishingSpot, type WorldFishingSpot } from './world.ts'

// Mirrored in front/src/game/gameRoomConstants.ts (the front only uses them for display).
export const FISHING_CAST_FLIGHT_MS = 600
export const FISHING_BITE_WINDOW_MS = 900
export const BITE_DELAY_MIN_MS = 2000
export const BITE_DELAY_MAX_MS = 7000
/** The bite reaches the player late and their strike comes back late: the server accepts it this much later. */
export const STRIKE_LAG_ALLOWANCE_MS = 250
/**
 * The line breaks this far (m) past the spot's radius, and can be cast from as far: the server's position is up to
 * 50 ms behind the player's (0.43 m at a sprint), who casts as soon as they see the spot's bubble.
 */
export const LEAVE_MARGIN = 0.5
export const CAST_COOLDOWN_MS = 1000
const SPOT_ID_MAX = 64

export type FishKey = 'roach' | 'perch' | 'trout' | 'koi' | 'golden_arowana'
type Rarity = 'common' | 'rare' | 'legendary'
export type MissReason = 'too_early' | 'too_late' | 'walked_away'

export interface Fish {
  key: FishKey
  rarity: Rarity
}

export const FISH: readonly Fish[] = [
  { key: 'roach', rarity: 'common' },
  { key: 'perch', rarity: 'common' },
  { key: 'trout', rarity: 'rare' },
  { key: 'koi', rarity: 'rare' },
  { key: 'golden_arowana', rarity: 'legendary' },
]

/** Chances (out of 100) of each fish by kind of spot: the jetty reaches deeper water, the mare has no trout. */
export const FISH_CHANCES: Record<WorldFishingSpot['kind'], Record<FishKey, number>> = {
  bank: { roach: 45, perch: 35, trout: 12, koi: 7, golden_arowana: 1 },
  jetty: { roach: 35, perch: 30, trout: 20, koi: 13, golden_arowana: 2 },
  mare: { roach: 50, perch: 20, trout: 0, koi: 29, golden_arowana: 1 },
}

export interface FishingSession {
  spot: WorldFishingSpot
  biteAt: number
}

export type StrikeResult = { outcome: 'caught', fish: Fish } | { outcome: 'missed', reason: MissReason }

export function rollFish(kind: WorldFishingSpot['kind'], random: () => number): Fish {
  let roll = random() * 100
  for (const fish of FISH) {
    roll -= FISH_CHANCES[kind][fish.key]
    if (roll < 0) return fish
  }
  return FISH[0]!
}

export function biteTime(now: number, random: () => number): number {
  return now + FISHING_CAST_FLIGHT_MS + BITE_DELAY_MIN_MS + random() * (BITE_DELAY_MAX_MS - BITE_DELAY_MIN_MS)
}

/** Last moment a strike still counts, on the server clock. */
export function escapeTime(session: FishingSession): number {
  return session.biteAt + FISHING_BITE_WINDOW_MS + STRIKE_LAG_ALLOWANCE_MS
}

export function isAtSpot(player: Player, spot: WorldFishingSpot): boolean {
  return Math.hypot(player.x - spot.position.x, player.z - spot.position.z) <= spot.radius + LEAVE_MARGIN
}

/** The strike judged from where the player stands now and the server clock, never from what the client says. */
export function judgeStrike(session: FishingSession, player: Player, now: number, random: () => number): StrikeResult {
  if (!isAtSpot(player, session.spot)) return { outcome: 'missed', reason: 'walked_away' }
  if (now < session.biteAt) return { outcome: 'missed', reason: 'too_early' }
  if (now > escapeTime(session)) return { outcome: 'missed', reason: 'too_late' }
  return { outcome: 'caught', fish: rollFish(session.spot.kind, random) }
}

function activePlayer(room: GameRoom, client: GameClient, now: number): Player | null {
  const player = room.players.get(client.sessionId)
  if (!player?.token || now < player.knockedOutUntil) return null
  return player
}

/** Ends the session and tells the player. Catch and release: nothing is given yet. */
function finish(client: GameClient, player: Player, result: StrikeResult): void {
  player.fishing = null
  client.send('fishing_result', result)
}

/** The session is still the one a timer was set for (not ended, replaced, or the player gone). */
function stillFishing(room: GameRoom, client: GameClient, player: Player, session: FishingSession): boolean {
  return room.players.get(client.sessionId) === player && player.fishing === session
}

export function onFishingCast(room: GameRoom, client: GameClient, payload: ClientPayload, now = Date.now(), random = Math.random): void {
  const player = activePlayer(room, client, now)
  if (!player) return
  const spotId = payload?.spotId
  const spot = typeof spotId === 'string' && spotId.length <= SPOT_ID_MAX ? worldFishingSpot(spotId) : null
  if (!spot || !isAtSpot(player, spot)) {
    client.send('fishing_error', { message: 'Stand at a fishing spot by the water.', code: 'fishing_not_at_spot' })
    return
  }
  if (now - player.lastFishingCastAt < CAST_COOLDOWN_MS) {
    client.send('fishing_error', { message: 'Wait a moment before casting again.', code: 'fishing_cooldown' })
    return
  }
  player.lastFishingCastAt = now
  const session: FishingSession = { spot, biteAt: biteTime(now, random) }
  player.fishing = session

  room.clock.setTimeout(() => {
    if (!stillFishing(room, client, player, session)) return
    if (!isAtSpot(player, spot)) finish(client, player, { outcome: 'missed', reason: 'walked_away' })
    else client.send('fishing_bite', {})
  }, session.biteAt - now)

  room.clock.setTimeout(() => {
    if (stillFishing(room, client, player, session)) finish(client, player, { outcome: 'missed', reason: 'too_late' })
  }, escapeTime(session) - now)
}

export function onFishingStrike(room: GameRoom, client: GameClient, now = Date.now(), random = Math.random): void {
  const player = activePlayer(room, client, now)
  const session = player?.fishing
  if (!player || !session) return
  finish(client, player, judgeStrike(session, player, now, random))
}

/** The player walked away or left: the line comes in without a message (the client already shows it). */
export function onFishingCancel(room: GameRoom, client: GameClient): void {
  const player = room.players.get(client.sessionId)
  if (player) player.fishing = null
}
