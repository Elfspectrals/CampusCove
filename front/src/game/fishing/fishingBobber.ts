import * as THREE from 'three'
import { FISHING_BITE_WINDOW_MS, FISHING_CAST_FLIGHT_MS } from '../gameRoomConstants.ts'
import type { FishingState } from './fishing.ts'

const BOBBER_RADIUS = 0.06
const CAST_ARC_HEIGHT = 1.2
const FLOAT_AMPLITUDE = 0.012
const FLOAT_SPEED = 2.5
const BITE_DEPTH = 0.07
const BITE_SHAKE = 0.02
const BITE_SHAKE_SPEED = 35
const RIPPLE_MAX_RADIUS = 0.5

/** Red and white bobber, line and ripple ring, in one group added to the scene once. */
export function createFishingBobber() {
  const group = new THREE.Group()

  // Two half spheres: thetaStart / thetaLength pick the top (0 → PI/2) or the bottom (PI/2 → PI).
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(BOBBER_RADIUS, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#e0533d', roughness: 0.5 }),
  )
  const bottom = new THREE.Mesh(
    new THREE.SphereGeometry(BOBBER_RADIUS, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.5 }),
  )
  const bobber = new THREE.Group()
  bobber.add(top, bottom)
  group.add(bobber)

  // Line: 2 points (rod tip, bobber) rewritten every frame; its bounding sphere would be stale, so no culling.
  const linePoints = new Float32Array(6)
  const lineGeometry = new THREE.BufferGeometry()
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePoints, 3))
  const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: '#f4f1ea' }))
  line.frustumCulled = false
  group.add(line)

  const rippleMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 24), rippleMaterial)
  ripple.rotation.x = -Math.PI / 2
  group.add(ripple)

  group.visible = false

  function update(state: FishingState, now: number, rodTip: THREE.Vector3, water: THREE.Vector3): void {
    if (state.phase !== 'waiting' && state.phase !== 'biting') {
      group.visible = false
      return
    }
    group.visible = true
    const t = now / 1000

    if (state.phase === 'waiting') {
      const flight = Math.min(1, (now - state.castAt) / FISHING_CAST_FLIGHT_MS)
      if (flight < 1) {
        // straight line rod → water, plus an arc that is 0 at both ends and CAST_ARC_HEIGHT in the middle
        bobber.position.lerpVectors(rodTip, water, flight)
        bobber.position.y += CAST_ARC_HEIGHT * 4 * flight * (1 - flight)
      } else {
        bobber.position.copy(water)
        bobber.position.y += Math.sin(t * FLOAT_SPEED) * FLOAT_AMPLITUDE
      }
      rippleMaterial.opacity = 0
    } else {
      bobber.position.copy(water)
      bobber.position.y += -BITE_DEPTH + Math.sin(t * BITE_SHAKE_SPEED) * BITE_SHAKE
      bobber.position.x += Math.sin(t * BITE_SHAKE_SPEED * 0.7) * BITE_SHAKE
      // the ring grows and fades over the window: it shows the time left to strike
      const elapsed = Math.min(1, (now - state.biteAt) / FISHING_BITE_WINDOW_MS)
      ripple.position.set(water.x, water.y + 0.005, water.z)
      ripple.scale.setScalar(0.1 + elapsed * RIPPLE_MAX_RADIUS)
      rippleMaterial.opacity = 0.8 * (1 - elapsed)
    }

    const end = bobber.position
    linePoints.set([rodTip.x, rodTip.y, rodTip.z, end.x, end.y, end.z])
    lineGeometry.attributes.position!.needsUpdate = true
  }

  function dispose(): void {
    group.removeFromParent()
    group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        object.geometry.dispose()
        ;(object.material as THREE.Material).dispose()
      }
    })
  }

  return { group, update, dispose }
}
