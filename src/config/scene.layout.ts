import { Box3, Vector3, type Object3D } from 'three'
import type { StationId, Vec3 } from './garageStations'

/**
 * SINGLE LAYOUT CONFIG for all props inside the F1 Pit Garage.
 * All units are metres. Garage floor plane sits at y = FLOOR_Y (0.005 m in f1_garage.glb).
 */
export const GARAGE_FLOOR_Y = 0.005

export const GARAGE_BOUNDS = {
  minX: -5.08,
  maxX: 3.4,
  minY: -0.1,
  maxY: 4.2,
  minZ: -4.5,
  maxZ: 5.5,
} as const

export type WallId = 'back' | 'front' | 'left' | 'right'

export interface WallPlane {
  axis: 'x' | 'z'
  coord: number
  /** Inward normal sign (+1 or -1) pointing into the garage interior */
  inward: 1 | -1
}

export const GARAGE_WALLS: Record<WallId, WallPlane> = {
  back: { axis: 'z', coord: -4.36, inward: 1 },
  front: { axis: 'z', coord: 5.13, inward: -1 },
  left: { axis: 'x', coord: -5.02, inward: 1 },
  right: { axis: 'x', coord: 3.08, inward: -1 },
}

export type MountType =
  | 'floor'
  | `stackedOn:${string}`
  | `wall:${WallId}`
  | 'hanging'

export interface PropLayoutEntry {
  id: string
  stationId?: StationId
  anchorName?: string
  position: Vec3
  rotation: Vec3
  scale: Vec3
  mount: MountType
  /** Optional explicit expected height/size for validation */
  allowOverlapWith?: string[]
}

/**
 * Career timing board, hinged from the ceiling truss line on the RIGHT wall (where the old
 * monitor gantry sat), facing -X into the garage bay. All derived values come from
 * GARAGE_BOUNDS / GARAGE_WALLS so nothing is hard-coded per prop.
 */
const BOARD_W = 4.8
const BOARD_PX_W = 1920
const BOARD_PX_H = 450
const BOARD_REST_TILT = (8 * Math.PI) / 180
const BOARD_H = 1.14
const BOARD_HINGE_Y = 3.55
const BOARD_WALL_X = GARAGE_WALLS.right.coord
const BOARD_HINGE_OFFSET = 0.24
const BOARD_HINGE_X = BOARD_WALL_X - BOARD_HINGE_OFFSET
const BOARD_CENTER_Z = -1.65

export const TIMING_BOARD_SPEC = {
  width: BOARD_W,
  height: BOARD_H,
  /** DOM render size of BoardUI (CSS px) */
  pxWidth: BOARD_PX_W,
  pxHeight: BOARD_PX_H,
  /** Screen plane (inside the frame) keeps the exact BoardUI aspect */
  screenWidth: BOARD_W - 0.16,
  screenHeight: (BOARD_W - 0.16) * (BOARD_PX_H / BOARD_PX_W),
  frameDepth: 0.09,
  restTilt: BOARD_REST_TILT,
  overshootTilt: (9.5 * Math.PI) / 180,
  stowedTilt: (-70 * Math.PI) / 180,
  centerZ: BOARD_CENTER_Z,
  hingeY: BOARD_HINGE_Y,
  hingeX: BOARD_HINGE_X,
  wallX: BOARD_WALL_X,
  wallOffset: BOARD_HINGE_OFFSET,
  ceilingY: GARAGE_BOUNDS.maxY,
  /** World-space centre of the board at its resting tilt (hotspot / camera target) */
  restCenter: [
    BOARD_HINGE_X - (BOARD_H / 2) * Math.sin(BOARD_REST_TILT),
    BOARD_HINGE_Y - (BOARD_H / 2) * Math.cos(BOARD_REST_TILT),
    BOARD_CENTER_Z,
  ] as Vec3,
} as const

/**
 * Shared dimensions for "The Living Door" roller shutter replacing Garage_BackDoor
 * (x ∈ [-2.272, 2.265], y ∈ [0.008, 3.746], flush with GARAGE_WALLS.back.coord = -4.36).
 */
export const LIVING_DOOR_SPEC = {
  width: 4.54,
  height: 3.74,
  slatCount: 12,
  slatDepth: 0.055,
  slatGap: 0.006,
  wallZ: GARAGE_WALLS.back.coord,
  headerHeight: 0.42,
  railWidth: 0.09,
  /** Slat index (0 = bottom .. 11 = top) holding the 4 frosted windows */
  windowSlatIndex: 6,
  windowCount: 4,
  windowWidth: 0.84,
  windowHeight: 0.24,
} as const

/**
 * Single source of truth for every prop placed in the garage scene.
 */
export const SCENE_LAYOUT: Record<string, PropLayoutEntry> = {
  car: {
    id: 'car',
    // Centered in front of the roller door opening with balanced clearance on all sides
    position: [-0.05, GARAGE_FLOOR_Y, -0.75],
    rotation: [0, -0.68, 0],
    scale: [1, 1, 1],
    mount: 'floor',
  },
  tireRack: {
    id: 'tireRack',
    stationId: 'skills',
    anchorName: 'ANCHOR_tire_rack_skills',
    position: [GARAGE_WALLS.left.coord + 0.04, GARAGE_FLOOR_Y, 2.95],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    mount: 'wall:left',
  },
  timingBoard: {
    id: 'timingBoard',
    stationId: 'experience',
    anchorName: 'ANCHOR_board_career',
    position: [TIMING_BOARD_SPEC.wallX, 0, TIMING_BOARD_SPEC.centerZ],
    rotation: [0, -Math.PI / 2, 0],
    scale: [1, 1, 1],
    mount: 'wall:right',
  },
  helmetStand: {
    id: 'helmetStand',
    stationId: 'about',
    anchorName: 'ANCHOR_helmet_about',
    // Sits cleanly on top of DrawerBench_R (top surface y = 0.997 m at x=2.57, z=2.21)
    position: [2.57, 0.997, 2.21],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    mount: 'stackedOn:DrawerBench_R',
  },
  driverLocker: {
    id: 'driverLocker',
    stationId: 'about',
    // Grounded flush on the floor beside DrawerBench_R against the right wall
    position: [2.72, GARAGE_FLOOR_Y, 1.18],
    rotation: [0, -Math.PI / 2, 0],
    scale: [1, 1, 1],
    mount: 'floor',
  },
  radioBox: {
    id: 'radioBox',
    stationId: 'contact',
    anchorName: 'ANCHOR_radio_contact',
    // Sits cleanly on top of DrawerBench_1 (top surface y = 0.997 m at x=-4.8, z=-0.86)
    position: [-4.68, 0.997, -0.86],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    mount: 'stackedOn:DrawerBench_1',
  },
  doorHandle: {
    id: 'doorHandle',
    stationId: 'door',
    anchorName: 'ANCHOR_door_track',
    position: [0, 1.12, GARAGE_WALLS.back.coord],
    rotation: [0, Math.PI, 0],
    scale: [1, 1, 1],
    mount: 'wall:back',
  },
  backLeftWall: {
    id: 'backLeftWall',
    // Decorative personal wall above the left tool benches (no stationId — excluded from checklist)
    position: [GARAGE_WALLS.left.coord + 0.008, 0, 0],
    rotation: [0, Math.PI / 2, 0],
    scale: [1, 1, 1],
    mount: 'wall:left',
  },
}

const _box = new Box3()
const _baseBox = new Box3()
const _size = new Vector3()

/**
 * Offsets an object's local Y position so its world-space Box3 lowest point rests exactly
 * on `floorY` (default: GARAGE_FLOOR_Y).
 */
export function snapToFloor(object: Object3D, floorY = GARAGE_FLOOR_Y): number {
  object.updateWorldMatrix(true, true)
  _box.setFromObject(object)
  if (_box.isEmpty()) return 0
  const deltaY = floorY - _box.min.y
  object.position.y += deltaY
  object.updateWorldMatrix(true, true)
  return deltaY
}

/**
 * Places `object` directly on top of `base` so `object.min.y === base.max.y + epsilon`.
 */
export function placeOnTopOf(object: Object3D, base: Object3D, epsilon = 0.002): number {
  base.updateWorldMatrix(true, true)
  _baseBox.setFromObject(base)
  if (_baseBox.isEmpty()) return 0
  return snapToFloor(object, _baseBox.max.y + epsilon)
}

/**
 * Uniformly scales `object` so its largest bounding-box dimension equals `targetSize` (metres).
 */
export function normalizeScale(object: Object3D, targetSize: number): number {
  object.updateWorldMatrix(true, true)
  _box.setFromObject(object)
  if (_box.isEmpty()) return 1
  _box.getSize(_size)
  const maxDim = Math.max(_size.x, _size.y, _size.z)
  if (maxDim <= 0) return 1
  const factor = targetSize / maxDim
  object.scale.multiplyScalar(factor)
  object.updateWorldMatrix(true, true)
  return factor
}

/**
 * Aligns an object's outer face flush against a garage wall plane (+ optional inward `offset`).
 */
export function alignToWall(object: Object3D, wall: WallPlane, offset = 0.005): number {
  object.updateWorldMatrix(true, true)
  _box.setFromObject(object)
  if (_box.isEmpty()) return 0
  if (wall.axis === 'x') {
    const face = wall.inward > 0 ? _box.min.x : _box.max.x
    const target = wall.coord + wall.inward * offset
    const delta = target - face
    object.position.x += delta
    object.updateWorldMatrix(true, true)
    return delta
  }
  const face = wall.inward > 0 ? _box.min.z : _box.max.z
  const target = wall.coord + wall.inward * offset
  const delta = target - face
  object.position.z += delta
  object.updateWorldMatrix(true, true)
  return delta
}
