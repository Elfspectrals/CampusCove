import { test } from 'node:test'
import assert from 'node:assert/strict'
import { IDLE, RESULT_SHOW_MS, advance, bite, cast, showResult, walkAway, type FishingState } from './fishing.ts'

const ROACH = { key: 'roach', rarity: 'common' } as const

test('a cast waits, the bite makes the bobber go under', () => {
  const waiting = cast(100)
  assert.deepEqual(waiting, { phase: 'waiting', castAt: 100 })
  assert.deepEqual(bite(waiting, 3000), { phase: 'biting', biteAt: 3000 })
})

test('the server result is shown for RESULT_SHOW_MS, then back to idle', () => {
  const caught = showResult(bite(cast(0), 3000), { outcome: 'caught', fish: ROACH }, 3400)
  assert.deepEqual(caught, { phase: 'caught', fish: ROACH, until: 3400 + RESULT_SHOW_MS })
  assert.equal(advance(caught, 3400 + RESULT_SHOW_MS - 1), caught)
  assert.equal(advance(caught, 3400 + RESULT_SHOW_MS), IDLE)
})

test('a miss is shown with its reason, even before the bite (too early)', () => {
  assert.deepEqual(showResult(cast(0), { outcome: 'missed', reason: 'too_early' }, 500), {
    phase: 'missed',
    reason: 'too_early',
    until: 500 + RESULT_SHOW_MS,
  })
})

test('walking away reels the line in, and the late bite or result for it is ignored', () => {
  const walkedAway = walkAway(cast(0), 1000)
  assert.deepEqual(walkedAway, { phase: 'missed', reason: 'walked_away', until: 1000 + RESULT_SHOW_MS })
  assert.equal(bite(walkedAway, 2600), walkedAway)
  assert.equal(showResult(walkedAway, { outcome: 'caught', fish: ROACH }, 2700), walkedAway)
  assert.equal(walkAway(IDLE, 0), IDLE)
})

test('nothing changes when nothing happens, so the HUD does not redraw', () => {
  const states: FishingState[] = [IDLE, cast(0), bite(cast(0), 10)]
  for (const state of states) assert.equal(advance(state, 99_999), state)
})
