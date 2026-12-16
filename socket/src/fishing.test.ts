import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GameClient, GameRoom, Player } from './types.ts'

interface Sent { type: string, payload: any }
type FakeClient = GameClient & { sent: Sent[] }

process.env.WORLD_MANIFEST_URL = 'http://world.test/world.manifest.json'

const manifest = {
  spawn: [0, 1.6, 13],
  bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 },
  zones: [{
    key: 'pond',
    buildings: [],
    fishingSpots: [
      { id: 'fish_jetty_01', kind: 'jetty', position: [10, 0.13, 0], yaw: 0, radius: 1, lookAt: [10, 0.045, -2] },
      { id: 'fish_mare_01', kind: 'mare', position: [-10, 0, 0], yaw: 0, radius: 1, lookAt: [-10, 0.045, -2] }
    ]
  }]
}

globalThis.fetch = async () => new Response(JSON.stringify(manifest))

const { loadWorld } = await import('./world.ts')
const {
  BITE_DELAY_MAX_MS, BITE_DELAY_MIN_MS, CAST_COOLDOWN_MS, FISHING_BITE_WINDOW_MS, FISHING_CAST_FLIGHT_MS, FISH_CHANCES,
  LEAVE_MARGIN, STRIKE_LAG_ALLOWANCE_MS, onFishingCancel, onFishingCast, onFishingStrike, rollFish
} = await import('./fishing.ts')
await loadWorld()

/** A fake Math.random that always returns the same number. */
const always = (value: number) => () => value
/** With always(0) the fish bites as early as possible. */
const EARLIEST_BITE = FISHING_CAST_FLIGHT_MS + BITE_DELAY_MIN_MS

function setup(x = 10, z = 0) {
  const player = { sessionId: 's1', token: 'token-s1', x, y: 1.6, z, knockedOutUntil: 0, fishing: null, lastFishingCastAt: -Infinity } as unknown as Player
  const sent: Sent[] = []
  const client: FakeClient = { sessionId: 's1', sent, send: (type, payload) => void sent.push({ type, payload }) }
  // Fake room clock: each timer remembers the time it is due at; runTimersUntil(t) runs the ones due by t.
  let clockNow = 0
  const timers: Array<{ at: number, run: () => void }> = []
  const room = {
    players: new Map([['s1', player]]),
    clock: { setTimeout: (run: () => void, ms: number) => void timers.push({ at: clockNow + ms, run }) }
  } as unknown as GameRoom
  const runTimersUntil = (t: number) => {
    for (const timer of timers.filter((due) => due.at <= t)) {
      timers.splice(timers.indexOf(timer), 1)
      timer.run()
    }
  }
  const cast = (now: number, random: () => number) => {
    clockNow = now
    onFishingCast(room, client, { spotId: 'fish_jetty_01' }, now, random)
  }
  return { player, client, room, cast, runTimersUntil, types: () => sent.map((s) => s.type), last: () => sent.at(-1) }
}

test('the chances of every kind of spot add up to 100', () => {
  for (const [kind, chances] of Object.entries(FISH_CHANCES)) {
    assert.equal(Object.values(chances).reduce((sum, chance) => sum + chance, 0), 100, kind)
  }
})

test('the roll follows the chances, and the mare never gives a trout', () => {
  assert.equal(rollFish('bank', always(0)).key, 'roach')
  assert.equal(rollFish('bank', always(0.5)).key, 'perch')
  assert.equal(rollFish('bank', always(0.995)).key, 'golden_arowana')
  for (let roll = 0; roll < 100; roll++) assert.notEqual(rollFish('mare', always(roll / 100)).key, 'trout')
})

test('fishing_cast is refused away from a spot, or at a spot that does not exist', () => {
  const far = setup(30, 0)
  far.cast(0, always(0))
  assert.equal(far.last()?.payload.code, 'fishing_not_at_spot')
  assert.equal(far.player.fishing, null)

  const unknown = setup()
  onFishingCast(unknown.room, unknown.client, { spotId: 'fish_nowhere' }, 0, always(0))
  onFishingCast(unknown.room, unknown.client, { spotId: 42 }, 0, always(0))
  assert.deepEqual(unknown.types(), ['fishing_error', 'fishing_error'])
})

test('a cast is accepted up to LEAVE_MARGIN past the radius, since the server position lags behind a running player', () => {
  const edge = 10 + 1 + LEAVE_MARGIN
  const running = setup(edge - 0.01, 0)
  running.cast(0, always(0))
  assert.deepEqual(running.types(), [])
  assert.ok(running.player.fishing)

  const tooFar = setup(edge + 0.01, 0)
  tooFar.cast(0, always(0))
  assert.equal(tooFar.last()?.payload.code, 'fishing_not_at_spot')
})

test('the fish bites between the min and max delay after the bobber lands', () => {
  const early = setup()
  early.cast(0, always(0))
  assert.equal(early.player.fishing?.biteAt, EARLIEST_BITE)
  const late = setup()
  late.cast(0, always(0.999))
  assert.ok(late.player.fishing!.biteAt <= FISHING_CAST_FLIGHT_MS + BITE_DELAY_MAX_MS)
})

test('the server sends the bite at biteAt, then a strike in the window catches a fish', () => {
  const s = setup()
  s.cast(0, always(0))
  s.runTimersUntil(EARLIEST_BITE - 1)
  assert.deepEqual(s.types(), [])
  s.runTimersUntil(EARLIEST_BITE)
  assert.deepEqual(s.types(), ['fishing_bite'])
  onFishingStrike(s.room, s.client, EARLIEST_BITE + 300, always(0))
  assert.deepEqual(s.last(), { type: 'fishing_result', payload: { outcome: 'caught', fish: { key: 'roach', rarity: 'common' } } })
  assert.equal(s.player.fishing, null)
})

test('a fishing_strike before the bite scares the fish', () => {
  const s = setup()
  s.cast(0, always(0))
  onFishingStrike(s.room, s.client, 1000, always(0))
  assert.deepEqual(s.last()?.payload, { outcome: 'missed', reason: 'too_early' })
})

test('a strike is accepted up to the lag allowance after the window, not later', () => {
  const lastChance = EARLIEST_BITE + FISHING_BITE_WINDOW_MS + STRIKE_LAG_ALLOWANCE_MS
  const inTime = setup()
  inTime.cast(0, always(0))
  onFishingStrike(inTime.room, inTime.client, lastChance, always(0))
  assert.equal(inTime.last()?.payload.outcome, 'caught')

  const tooLate = setup()
  tooLate.cast(0, always(0))
  onFishingStrike(tooLate.room, tooLate.client, lastChance + 1, always(0))
  assert.deepEqual(tooLate.last()?.payload, { outcome: 'missed', reason: 'too_late' })
})

test('with no strike, the server ends the session itself when the fish leaves', () => {
  const s = setup()
  s.cast(0, always(0))
  s.runTimersUntil(EARLIEST_BITE + FISHING_BITE_WINDOW_MS + STRIKE_LAG_ALLOWANCE_MS)
  assert.deepEqual(s.types(), ['fishing_bite', 'fishing_result'])
  assert.deepEqual(s.last()?.payload, { outcome: 'missed', reason: 'too_late' })
  assert.equal(s.player.fishing, null)
})

test('the server judges where the player stands at the strike, not where they cast', () => {
  const s = setup()
  s.cast(0, always(0))
  s.player.x = 13
  onFishingStrike(s.room, s.client, EARLIEST_BITE + 100, always(0))
  assert.deepEqual(s.last()?.payload, { outcome: 'missed', reason: 'walked_away' })
})

test('a player who walked away before the bite gets no bite', () => {
  const s = setup()
  s.cast(0, always(0))
  s.player.x = 13
  s.runTimersUntil(EARLIEST_BITE)
  assert.deepEqual(s.types(), ['fishing_result'])
  assert.deepEqual(s.last()?.payload, { outcome: 'missed', reason: 'walked_away' })
})

test('after fishing_cancel the line gets no bite and no result, and a second strike does nothing', () => {
  const cancelled = setup()
  cancelled.cast(0, always(0))
  onFishingCancel(cancelled.room, cancelled.client)
  cancelled.runTimersUntil(Infinity)
  assert.deepEqual(cancelled.types(), [])

  const twice = setup()
  twice.cast(0, always(0))
  onFishingStrike(twice.room, twice.client, EARLIEST_BITE + 100, always(0))
  onFishingStrike(twice.room, twice.client, EARLIEST_BITE + 200, always(0))
  assert.deepEqual(twice.types(), ['fishing_result'])
})

test('casting again replaces the line: the old timers stay silent', () => {
  const s = setup()
  s.cast(0, always(0))
  s.cast(CAST_COOLDOWN_MS, always(0))
  s.runTimersUntil(EARLIEST_BITE)
  assert.deepEqual(s.types(), [], 'the first line would have bitten now; the second one bites later')
})

test('casts are rate-limited', () => {
  const s = setup()
  s.cast(0, always(0))
  s.cast(CAST_COOLDOWN_MS - 1, always(0))
  assert.equal(s.last()?.payload.code, 'fishing_cooldown')
})

test('a knocked-out player cannot cast or strike', () => {
  const s = setup()
  s.player.knockedOutUntil = 5000
  s.cast(0, always(0))
  assert.equal(s.player.fishing, null)
  assert.deepEqual(s.types(), [])
})
