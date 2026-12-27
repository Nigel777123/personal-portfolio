/**
 * Walkable interior polygon and obstacle AABB colliders for 3D Explore Mode.
 * Enforces constant eye height (1.6 m), smooth axis-sliding along obstacles (no sticking),
 * and a safe-position fallback so the camera can never clip outside the garage or into props.
 */
export const EXPLORE_EYE_HEIGHT = 1.6
export const CAMERA_CAPSULE_RADIUS = 0.36

export const WALKABLE_BOUNDS = {
  minX: -4.25,
  maxX: 2.35,
  minZ: -3.75,
  maxZ: 4.55,
} as const

export const EXPLORE_SAFE_FALLBACK: [number, number] = [-1.4, 3.85]

export interface ColliderAABB {
  id: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

/** Obstacle AABBs matching SCENE_LAYOUT + built-in garage benches */
export const GARAGE_COLLIDERS: ColliderAABB[] = [
  // RB22 F1 Car centered in bay (x ≈ -0.05, z ≈ -0.75, rotated -39 deg)
  { id: 'car', minX: -1.65, maxX: 1.55, minZ: -3.05, maxZ: 1.55 },
  // Left wall drawer benches & cabinet
  { id: 'leftBenches', minX: -5.1, maxX: -4.35, minZ: -4.4, maxZ: 3.6 },
  // Right wall bench + driver locker + extinguisher
  { id: 'rightBenches', minX: 2.25, maxX: 3.1, minZ: 0.0, maxZ: 3.1 },
]

function hitsAnyCollider(x: number, z: number, r: number): boolean {
  for (let i = 0; i < GARAGE_COLLIDERS.length; i += 1) {
    const c = GARAGE_COLLIDERS[i]
    if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
      return true
    }
  }
  return false
}

function clampWalkable(x: number, z: number): [number, number] {
  return [
    Math.max(WALKABLE_BOUNDS.minX, Math.min(WALKABLE_BOUNDS.maxX, x)),
    Math.max(WALKABLE_BOUNDS.minZ, Math.min(WALKABLE_BOUNDS.maxZ, z)),
  ]
}

/**
 * Resolves a desired (nextX, nextZ) move from (curX, curZ) with smooth axis-sliding along
 * AABB obstacles and a safe-position fallback if the camera ever starts inside geometry.
 */
export function resolveWalkPosition(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
): [number, number] {
  const r = CAMERA_CAPSULE_RADIUS
  const [tx, tz] = clampWalkable(nextX, nextZ)

  if (!hitsAnyCollider(tx, tz, r)) {
    return [tx, tz]
  }

  // Try sliding along X only
  const [sx] = clampWalkable(nextX, curZ)
  if (!hitsAnyCollider(sx, curZ, r)) {
    return [sx, curZ]
  }

  // Try sliding along Z only
  const [, sz] = clampWalkable(curX, nextZ)
  if (!hitsAnyCollider(curX, sz, r)) {
    return [curX, sz]
  }

  // If current position is somehow inside an obstacle, recover to safe fallback
  if (hitsAnyCollider(curX, curZ, r)) {
    return EXPLORE_SAFE_FALLBACK
  }

  return [curX, curZ]
}
