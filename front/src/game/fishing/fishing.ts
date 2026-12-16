import type { FishingResultPayload } from '../../types/gameRealtime.ts'

/**
 * What the player sees while fishing. The socket decides the bite, the window and the fish (socket/src/fishing.ts);
 * this module only turns its messages into a state to draw.
 *
 *   idle --cast--> waiting --fishing_bite--> biting --fishing_result--> caught | missed --3 s--> idle
 */

type CaughtFish = Extract<FishingResultPayload, { outcome: 'caught' }>['fish']
type MissReason = Extract<FishingResultPayload, { outcome: 'missed' }>['reason']

export const RESULT_SHOW_MS = 3000

export type FishingState =
  | { phase: 'idle' }
  | { phase: 'waiting'; castAt: number }
  | { phase: 'biting'; biteAt: number }
  | { phase: 'caught'; fish: CaughtFish; until: number }
  | { phase: 'missed'; reason: MissReason; until: number }

export const IDLE: FishingState = { phase: 'idle' }

export function isLineOut(state: FishingState): boolean {
  return state.phase === 'waiting' || state.phase === 'biting'
}

export function fishPreviewUrl(fish: CaughtFish): string {
  return `/assets/items/fish/${fish.key}/preview.png`
}

export function cast(now: number): FishingState {
  return { phase: 'waiting', castAt: now }
}

/** `fishing_bite`. Ignored if the line is no longer out (the player walked away meanwhile). */
export function bite(state: FishingState, now: number): FishingState {
  return state.phase === 'waiting' ? { phase: 'biting', biteAt: now } : state
}

/** `fishing_result`. Same rule: a result for a line already reeled in is ignored. */
export function showResult(state: FishingState, result: FishingResultPayload, now: number): FishingState {
  if (!isLineOut(state)) return state
  const until = now + RESULT_SHOW_MS
  return result.outcome === 'caught' ? { phase: 'caught', fish: result.fish, until } : { phase: 'missed', reason: result.reason, until }
}

export function walkAway(state: FishingState, now: number): FishingState {
  return isLineOut(state) ? { phase: 'missed', reason: 'walked_away', until: now + RESULT_SHOW_MS } : state
}

/** Every frame: the result goes away after RESULT_SHOW_MS. */
export function advance(state: FishingState, now: number): FishingState {
  if ((state.phase === 'caught' || state.phase === 'missed') && now >= state.until) return IDLE
  return state
}
