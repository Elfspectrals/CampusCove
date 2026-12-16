import type { FishingSpot } from '../world/worldManifest'

export type { FishingSpot }

/** Same as LEAVE_MARGIN in socket/src/fishing.ts: the line breaks this far (m) past the spot's radius. */
const LEAVE_MARGIN = 0.5

/** The line holds a little further than the spot's radius, so a step back does not break it. */
export function lineHolds(x: number, z: number, spot: FishingSpot): boolean {
  return Math.hypot(x - spot.position[0], z - spot.position[2]) <= spot.radius + LEAVE_MARGIN
}

export function findNearestFishingSpot(x: number, z: number, spots: readonly FishingSpot[]): FishingSpot | null {
  let best: FishingSpot | null = null
  let bestDistSq = Infinity
  for (const spot of spots) {
    const dx = x - spot.position[0]
    const dz = z - spot.position[2]
    const distSq = dx * dx + dz * dz
    if (distSq <= spot.radius * spot.radius && distSq < bestDistSq) {
      bestDistSq = distSq
      best = spot
    }
  }
  return best
}

/** The spot the interact key acts on: the one the line is out at as long as it holds, otherwise the nearest one. */
export function usableFishingSpot(x: number, z: number, spots: readonly FishingSpot[], lineSpot: FishingSpot | null): FishingSpot | null {
  return lineSpot && lineHolds(x, z, lineSpot) ? lineSpot : findNearestFishingSpot(x, z, spots)
}
