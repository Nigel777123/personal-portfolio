import type Lenis from 'lenis'

export type CameraMode = 'cockpit' | 'tcam' | 'chase'

/**
 * Shared mutable telemetry store updated on the RAF / Lenis / GSAP ticker.
 * Never triggers React re-renders per frame; R3F useFrame, GSAP quickTo,
 * and canvas/HUD loops read directly from this object.
 */
export interface ScrollTelemetryState {
  /** Normalized document scroll progress 0..1 */
  progress: number
  /** Raw scroll velocity (px/s equivalent from Lenis) */
  velocity: number
  /** Smoothed signed velocity */
  smoothedVelocity: number
  /** Smoothed speed magnitude 0..1 for visual effects */
  speedFactor: number
  /** Derived F1 speed in km/h (0..350) */
  speedKmh: number
  /** Temporary warp boost (0..1) triggered by nav jumps / back-to-grid */
  warpBoost: number
  /** Hero frame sequence crossfade opacity (1 at top -> 0 into WebGL world) */
  heroFramesOpacity: number
  /** Normalized mouse coordinates -1..1 for subtle camera parallax */
  pointerX: number
  pointerY: number
  /** Active sector index 0..4 */
  activeSector: number
  /** Active gear 1..6 */
  gear: number
  /** Active Lenis instance reference for programmatic warp scrolls */
  lenis: Lenis | null
  /** Pixel scrollY where the post-About 3D world zone begins */
  worldStartY: number
  /** Normalized progress 0..1 within the post-About 3D world zone */
  worldProgress: number
  /** Crossfade opacity 0..1 for the post-About 3D world layer */
  worldOpacity: number
  /** True once scroll has entered the post-About 3D world zone */
  inWorldZone: boolean
  /** Normalized WASD drive speed 0..1 */
  driveSpeedFactor: number
  /** Current steering angle -1 (left) .. +1 (right) */
  driveSteering: number
  /** True while user is actively driving with WASD */
  driveActive: boolean
  /** Live speed in MPH (0..220) */
  speedMph: number
  /** Live engine RPM (idle ~3980 .. redline 12500) */
  rpm: number
  /** Normalized RPM 0..1 for shift bar & dial */
  rpmNormalized: number
  /** Live gear label ('N', 'R', '1'..'8') */
  gearLabel: string
  /** ERS battery percentage 0..100 */
  ersBattery: number
  /** ERS status ('HARVESTING' | 'DEPLOYING' | 'OVERTAKE') */
  ersMode: 'HARVESTING' | 'DEPLOYING' | 'OVERTAKE'
  /** True while user is holding Overtake (Spacebar or HUD button) */
  overtakeActive: boolean
  /** Live throttle 0..1 */
  throttle: number
  /** Live brake 0..1 */
  brake: number
  /** Active camera angle on the racetrack */
  cameraMode: CameraMode
  /** Normalized car spline position 0..1 along Albert Park */
  carSplineT: number
  /** Live lap timer in milliseconds */
  lapTimeMs: number
  /** Best completed lap time in milliseconds (null if none yet) */
  bestLapMs: number | null
  /** Last completed lap time in milliseconds */
  lastLapMs: number | null
  /** Peak speed achieved on current lap (MPH) */
  topSpeedMph: number
  /** Current lap number (1-based) */
  lapCount: number
  /** True when lap timer is running */
  lapRunning: boolean
  /** True when car crossed the finish gate */
  lapFinished: boolean
  /** True when user hides portfolio overlays for unobstructed full-screen racing */
  raceMode: boolean
  /** True when synthesized F1 V6 engine audio is active */
  audioEnabled: boolean
  /** Current circuit sector 1..3 */
  circuitSector: 1 | 2 | 3
  /** DRS active flag */
  drsActive: boolean
  /** Index of the nearest 3D trackside project billboard (-1 if none in range) */
  nearbyProjectIndex: number
}

export const scrollTelemetry: ScrollTelemetryState = {
  progress: 0,
  velocity: 0,
  smoothedVelocity: 0,
  speedFactor: 0,
  speedKmh: 0,
  warpBoost: 0,
  heroFramesOpacity: 1,
  pointerX: 0,
  pointerY: 0,
  activeSector: 0,
  gear: 1,
  lenis: null,
  worldStartY: 0,
  worldProgress: 0,
  worldOpacity: 0,
  inWorldZone: false,
  driveSpeedFactor: 0,
  driveSteering: 0,
  driveActive: false,
  speedMph: 0,
  rpm: 3982,
  rpmNormalized: 0.12,
  gearLabel: 'N',
  ersBattery: 100,
  ersMode: 'HARVESTING',
  overtakeActive: false,
  throttle: 0,
  brake: 0,
  cameraMode: 'cockpit',
  carSplineT: 0.015,
  lapTimeMs: 0,
  bestLapMs: null,
  lastLapMs: null,
  topSpeedMph: 0,
  lapCount: 1,
  lapRunning: false,
  lapFinished: false,
  raceMode: false,
  audioEnabled: false,
  circuitSector: 1,
  drsActive: false,
  nearbyProjectIndex: -1,
}

type SectorListener = (sector: number, gear: number) => void
const sectorListeners = new Set<SectorListener>()

type WorldActiveListener = (active: boolean) => void
const worldActiveListeners = new Set<WorldActiveListener>()

export function subscribeSector(listener: SectorListener): () => void {
  sectorListeners.add(listener)
  return () => {
    sectorListeners.delete(listener)
  }
}

export function subscribeWorldActive(listener: WorldActiveListener): () => void {
  worldActiveListeners.add(listener)
  return () => {
    worldActiveListeners.delete(listener)
  }
}

export function setWorldActive(active: boolean) {
  if (scrollTelemetry.inWorldZone === active) return
  scrollTelemetry.inWorldZone = active
  worldActiveListeners.forEach((fn) => fn(active))
}

export function setActiveSector(sector: number, gear: number) {
  if (scrollTelemetry.activeSector === sector && scrollTelemetry.gear === gear) return
  scrollTelemetry.activeSector = sector
  scrollTelemetry.gear = gear
  sectorListeners.forEach((fn) => fn(sector, gear))
}

type RaceModeListener = (raceMode: boolean) => void
const raceModeListeners = new Set<RaceModeListener>()

type CameraModeListener = (mode: CameraMode) => void
const cameraModeListeners = new Set<CameraModeListener>()

export function subscribeRaceMode(listener: RaceModeListener): () => void {
  raceModeListeners.add(listener)
  return () => {
    raceModeListeners.delete(listener)
  }
}

export function setRaceMode(active: boolean) {
  if (scrollTelemetry.raceMode === active) return
  scrollTelemetry.raceMode = active
  raceModeListeners.forEach((fn) => fn(active))
}

export function subscribeCameraMode(listener: CameraModeListener): () => void {
  cameraModeListeners.add(listener)
  return () => {
    cameraModeListeners.delete(listener)
  }
}

const CAMERA_ORDER: CameraMode[] = ['cockpit', 'tcam', 'chase']

export function cycleCameraMode(): CameraMode {
  const idx = CAMERA_ORDER.indexOf(scrollTelemetry.cameraMode)
  const next = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length]
  scrollTelemetry.cameraMode = next
  cameraModeListeners.forEach((fn) => fn(next))
  return next
}

export function resetLapTelemetry() {
  scrollTelemetry.lapTimeMs = 0
  scrollTelemetry.topSpeedMph = 0
  scrollTelemetry.lapRunning = false
  scrollTelemetry.lapFinished = false
  scrollTelemetry.ersBattery = 100
  scrollTelemetry.circuitSector = 1
}

type NearbyProjectListener = (index: number) => void
const nearbyProjectListeners = new Set<NearbyProjectListener>()

export function subscribeNearbyProject(listener: NearbyProjectListener): () => void {
  nearbyProjectListeners.add(listener)
  return () => {
    nearbyProjectListeners.delete(listener)
  }
}

export function setNearbyProjectIndex(index: number) {
  if (scrollTelemetry.nearbyProjectIndex === index) return
  scrollTelemetry.nearbyProjectIndex = index
  nearbyProjectListeners.forEach((fn) => fn(index))
}

/** Consistent Albert Park spline position (0..1) scattering 3D project billboards across the full circuit */
export function getProjectTrackT(index: number, total: number): number {
  if (total <= 1) return 0.45
  return 0.14 + (index / (total - 1)) * 0.76
}

export function triggerWarpBoost(amount = 0.85) {
  scrollTelemetry.warpBoost = Math.max(scrollTelemetry.warpBoost, amount)
}
