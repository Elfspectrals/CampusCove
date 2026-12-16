import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findNearestFishingSpot, lineHolds, usableFishingSpot, type FishingSpot } from './fishingSpots.ts'

// Two spots of the jetty, 1.5 m apart like in the world manifest.
const LEFT: FishingSpot = { id: 'left', kind: 'jetty', position: [0, 0, 0], yaw: 0, radius: 1, lookAt: [0, 0, -2] }
const RIGHT: FishingSpot = { id: 'right', kind: 'jetty', position: [1.5, 0, 0], yaw: 0, radius: 1, lookAt: [1.5, 0, -2] }
const SPOTS = [LEFT, RIGHT]

test('with no line out, the key acts on the nearest spot within its radius', () => {
  assert.equal(usableFishingSpot(0.2, 0, SPOTS, null), LEFT)
  assert.equal(usableFishingSpot(1.4, 0, SPOTS, null), RIGHT)
  assert.equal(usableFishingSpot(-1.2, 0, SPOTS, null), null)
})

test('a player who steps back with a line out can still strike until the line breaks', () => {
  assert.equal(findNearestFishingSpot(-1.2, 0, SPOTS), null, 'too far to cast')
  assert.equal(usableFishingSpot(-1.2, 0, SPOTS, LEFT), LEFT)
  assert.equal(usableFishingSpot(-1.5, 0, SPOTS, LEFT), LEFT)
  assert.equal(usableFishingSpot(-1.51, 0, SPOTS, LEFT), null)
  assert.equal(lineHolds(-1.51, 0, LEFT), false)
})

test('the line stays the target even when another spot is nearer', () => {
  assert.equal(usableFishingSpot(1.4, 0, SPOTS, LEFT), LEFT)
})
