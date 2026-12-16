import { ref, type Ref } from 'vue'
import * as THREE from 'three'
import { usableFishingSpot, type FishingSpot } from '../../game/town/fishingSpots'
import {
  findNearestHousingUnit,
  housingInteractPosition,
  housingPromptLabel,
  type HousingAction,
  type HousingTarget,
  type HousingUnit,
} from '../../game/town/housing'
import {
  fishingSpots as manifestFishingSpots,
  houseBuildings,
  storeBuildings,
  workBuildings,
  type StoreBuilding,
  type WorldManifest,
} from '../../game/world/worldManifest'
import { findNearestWorkDoor, type WorkLot } from '../../game/town/workBuildings'

export interface ScreenPrompt {
  x: number
  y: number
  key?: string
  action: string
  detail?: string
}

/** Something else the player can use where they stand, checked after the doors in the order given. */
export interface InteractionSource {
  prompt: () => ScreenPrompt | null
  /** Returns true when it used the interaction. */
  interact: () => boolean
}

export interface InteractionTargetsDeps {
  myPosition: { x: number; y: number; z: number }
  getCamera: () => THREE.Camera | undefined
  canvasRef: Ref<HTMLCanvasElement | null>
  /** Prompts are hidden while one of these is true (inventory open, housing request running). */
  promptsHidden: () => boolean
  housingUnits: Ref<HousingUnit[]>
  nearbyHousingUnit: Ref<HousingTarget | null>
  housingActionFor: (unit: HousingUnit) => HousingAction | null
  housingLeaveDetailFor: (unit: HousingUnit) => string | undefined
  isWorkDoorOpen: (lot: PublicLot) => boolean
  onHousingDoor: () => void
  onWorkDoor: (lot: PublicLot) => void
  onFishingSpot: (spot: FishingSpot) => void
  /** Label of the bubble over a fishing spot ("Fish", or "Strike" while a line is out). */
  fishingAction: () => string
  /** The spot the player's line is out at: it stays the target a little past its radius, so they can still strike. */
  fishingLineSpot: () => FishingSpot | null
  /** Inside a store: an item is aimed at (its card says what a click does, so no bubble is drawn), and the click on it. */
  aimsAtStoreItem: () => boolean
  onStoreTarget: () => void
  /** Lower-priority targets (pub counters, seats, games), in priority order. */
  sources?: InteractionSource[]
}

type PublicLot = WorkLot | StoreBuilding

/**
 * What the player can interact with where they stand (a house door, a work building door or a fishing spot, in
 * that priority), the left-click / I action on it, and the prompt bubbles projected on screen above it.
 */
export function useInteractionTargets(deps: InteractionTargetsDeps) {
  const workLots = ref<PublicLot[]>([])
  const nearbyWork = ref<PublicLot | null>(null)
  const fishingSpots = ref<FishingSpot[]>([])
  const nearbyFishingSpot = ref<FishingSpot | null>(null)
  let backDoors = new Map<string, { x: number; z: number }>()
  const doorPrompt = ref<ScreenPrompt | null>(null)
  const projection = new THREE.Vector3()

  /** The world manifest lists the work buildings and the pond's fishing spots. */
  function setWorldManifest(manifest: WorldManifest): void {
    workLots.value = [...workBuildings(manifest), ...storeBuildings(manifest)]
    backDoors = new Map(houseBuildings(manifest).flatMap((b) => (b.backDoor ? [[b.key, { x: b.backDoor[0], z: b.backDoor[2] }] as const] : [])))
    fishingSpots.value = manifestFishingSpots(manifest)
  }

  function updateProximity(): void {
    const { x, z } = deps.myPosition
    const target = findNearestHousingUnit(x, z, deps.housingUnits.value, backDoors)
    deps.nearbyHousingUnit.value = target
    nearbyWork.value = target ? null : findNearestWorkDoor(x, z, workLots.value)
    nearbyFishingSpot.value = target || nearbyWork.value ? null : usableFishingSpot(x, z, fishingSpots.value, deps.fishingLineSpot())
  }

  /** Use whatever the player stands at. Returns true if there was something. */
  function tryInteract(): boolean {
    // Recompute on the input itself so it works even if the last movement frame was skipped.
    updateProximity()
    if (deps.aimsAtStoreItem()) {
      deps.onStoreTarget()
      return true
    }
    const work = nearbyWork.value
    const spot = nearbyFishingSpot.value
    if (deps.nearbyHousingUnit.value) deps.onHousingDoor()
    else if (work) deps.onWorkDoor(work)
    else if (spot) deps.onFishingSpot(spot)
    else return (deps.sources ?? []).some((source) => source.interact())
    return true
  }

  function projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number } | null {
    const camera = deps.getCamera()
    const canvas = deps.canvasRef.value
    if (!camera || !canvas) return null
    projection.set(wx, wy, wz).project(camera)
    if (projection.z > 1) return null
    const rect = canvas.getBoundingClientRect()
    return {
      x: (projection.x * 0.5 + 0.5) * rect.width,
      y: (-projection.y * 0.5 + 0.5) * rect.height,
    }
  }

  function currentPrompt(): ScreenPrompt | null {
    if (deps.promptsHidden() || deps.aimsAtStoreItem()) return null
    const target = deps.nearbyHousingUnit.value
    if (target) {
      const action = deps.housingActionFor(target.unit)
      const pos = housingInteractPosition(target)
      const screen = projectToScreen(pos.x, pos.y, pos.z)
      const leaveDetail = deps.housingLeaveDetailFor(target.unit)
      return screen && action && { ...screen, ...housingPromptLabel(target.unit, action), ...(leaveDetail && { detail: leaveDetail }) }
    }
    const work = nearbyWork.value
    if (work) {
      const screen = projectToScreen(work.door[0], 1.5, work.door[2])
      return screen && { ...screen, action: deps.isWorkDoorOpen(work) ? 'Close' : 'Open', detail: work.name }
    }
    const spot = nearbyFishingSpot.value
    if (spot) {
      const screen = projectToScreen(spot.lookAt[0], spot.lookAt[1] + 0.8, spot.lookAt[2])
      return screen && { ...screen, action: deps.fishingAction() }
    }
    for (const source of deps.sources ?? []) {
      const prompt = source.prompt()
      if (prompt) return prompt
    }
    return null
  }

  /** Every frame, after the camera moved. */
  function updatePrompts(): void {
    doorPrompt.value = currentPrompt()
  }

  return {
    doorPrompt,
    setWorldManifest,
    updateProximity,
    tryInteract,
    updatePrompts,
  }
}
