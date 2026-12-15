import { shallowRef, type ShallowRef } from 'vue'
import type { Room } from '@colyseus/sdk'
import * as THREE from 'three'
import { IDLE, advance, bite, cast, isLineOut, showResult, walkAway, type FishingState } from '../../game/fishing/fishing'
import { createFishingBobber } from '../../game/fishing/fishingBobber'
import type { FishingSpot } from '../../game/town/fishingSpots'
import type { FishingErrorPayload, FishingResultPayload } from '../../types/gameRealtime'

/** Same as LEAVE_MARGIN in socket/src/fishing.ts: the line breaks this far (m) past the spot's radius. */
const LEAVE_MARGIN = 0.5
/** Where the line leaves the rod, from the camera. */
const ROD_TIP_FORWARD = 0.9
const ROD_TIP_DOWN = 0.25

interface FishingDeps {
  getScene: () => THREE.Scene | undefined
  getCamera: () => THREE.Camera | undefined
  myPosition: { x: number; y: number; z: number }
  gameRoomRef: ShallowRef<Room | null>
  say: (text: string) => void
  onCast: () => void
  onCatch: () => void
}

/** Sends the fishing intents to the socket and draws what it answers (docs/FISHING.md). Catch and release for now. */
export function useFishing(deps: FishingDeps) {
  // shallowRef: the HUD redraws only when the state object is replaced, and the rules return the same object when nothing changes.
  const state = shallowRef<FishingState>(IDLE)
  const bobber = createFishingBobber()
  let spot: FishingSpot | null = null

  const rodTip = new THREE.Vector3()
  const water = new THREE.Vector3()
  const forward = new THREE.Vector3()

  /** Interact key at a spot: strike when a line is out, otherwise cast. */
  function interact(at: FishingSpot): void {
    const room = deps.gameRoomRef.value
    if (!room) return
    if (isLineOut(state.value)) {
      room.send('fishing_strike')
      return
    }
    spot = at
    room.send('fishing_cast', { spotId: at.id })
    state.value = cast(performance.now())
    deps.onCast()
  }

  /** i18n key of the bubble over the water. */
  function promptAction(): 'fishing.strike' | 'fishing.fish' {
    return isLineOut(state.value) ? 'fishing.strike' : 'fishing.fish'
  }

  function hasWalkedAway(): boolean {
    if (!spot) return false
    return Math.hypot(deps.myPosition.x - spot.position[0], deps.myPosition.z - spot.position[2]) > spot.radius + LEAVE_MARGIN
  }

  function tick(): void {
    if (!spot) return
    const now = performance.now()
    if (isLineOut(state.value) && hasWalkedAway()) {
      deps.gameRoomRef.value?.send('fishing_cancel')
      state.value = walkAway(state.value, now)
    }
    state.value = advance(state.value, now)

    const scene = deps.getScene()
    const camera = deps.getCamera()
    if (!scene || !camera) return
    if (bobber.group.parent !== scene) scene.add(bobber.group)

    camera.getWorldPosition(rodTip)
    camera.getWorldDirection(forward)
    rodTip.addScaledVector(forward, ROD_TIP_FORWARD)
    rodTip.y -= ROD_TIP_DOWN
    water.set(spot.lookAt[0], spot.lookAt[1], spot.lookAt[2])
    bobber.update(state.value, now, rodTip, water)
  }

  const handlers = {
    onBite: () => {
      state.value = bite(state.value, performance.now())
    },
    onResult: (result: FishingResultPayload) => {
      const before = state.value
      state.value = showResult(state.value, result, performance.now())
      if (state.value !== before && state.value.phase === 'caught') deps.onCatch()
    },
    onError: (error: FishingErrorPayload) => {
      state.value = IDLE
      deps.say(error.message)
    },
  }

  function dispose(): void {
    bobber.dispose()
  }

  return { state, interact, promptAction, tick, dispose, handlers }
}
