import gsap from 'gsap'
import { CatmullRomCurve3, Vector3 } from 'three'
import { EXPLORE_EYE_HEIGHT } from '../config/garageCollision'
import { STATION_TO_HASH } from '../config/garageRegistry'
import {
  GUIDED_ORDER,
  isSectionStation,
  STATION_BY_ID,
  type CameraPose,
  type StationId,
} from '../config/garageStations'
import { SCENE_LAYOUT } from '../config/scene.layout'
import { scrollTelemetry } from './scrollTelemetry'

/** Tunable timing config (seconds) for the coordinated "Begin Exploring" car drive-in sequence */
export const DRIVE_IN_TIMING = {
  doorOpenAt: 0.05,
  camStartAt: 0.35,
  camDur: 2.7,
  carDriveAt: 0.55,
  carDriveDur: 1.9,
  brakeDipAt: 2.1,
  brakeDipDur: 0.34,
  reboundDur: 0.24,
  settleDur: 0.26,
  totalDur: 3.08,
  failsafeMs: 4200,
} as const

/** Pre-click resting car pose just outside the closed roller door (facing +Z into the bay) */
export const CAR_OUTSIDE_POSE = {
  x: 0,
  z: -6.85,
  rotY: 0,
} as const

function snapCarParked() {
  garageRig.carX = SCENE_LAYOUT.car.position[0]
  garageRig.carZ = SCENE_LAYOUT.car.position[2]
  garageRig.carRotY = SCENE_LAYOUT.car.rotation[1]
  garageRig.carPitch = 0
  garageRig.carLights = 0
}

function snapCarOutside() {
  garageRig.carX = CAR_OUTSIDE_POSE.x
  garageRig.carZ = CAR_OUTSIDE_POSE.z
  garageRig.carRotY = CAR_OUTSIDE_POSE.rotY
  garageRig.carPitch = 0
  garageRig.carLights = 0
}

/** Optional synthesized low-rumble approach SFX (OFF by default — only fires if user enabled doorSound) */
function playEngineApproachSfx() {
  if (!getGarageState().doorSound || typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(62, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(118, ctx.currentTime + 1.1)
    osc.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + 2.3)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(240, ctx.currentTime)
    gain.gain.setValueAtTime(0.001, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.45)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.4)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 2.45)
    window.setTimeout(() => ctx.close(), 2600)
  } catch {
    // Ignore autoplay restrictions
  }
}

/** Eye-height explore start pose at garage entrance facing the RB22 and right-wall monitors */
export const EXPLORE_START_POSE: CameraPose = {
  position: [-1.4, EXPLORE_EYE_HEIGHT, 3.85],
  target: [0.35, 1.05, -1.35],
  fov: 60,
}
import {
  garageFlags,
  garageRig,
  getGarageState,
  markVisited,
  setGarageState,
} from './garageStore'

let timeline: gsap.core.Timeline | null = null
let failsafeTimer: number | null = null

function clearFailsafe() {
  if (failsafeTimer !== null) {
    window.clearTimeout(failsafeTimer)
    failsafeTimer = null
  }
}

function killTween() {
  clearFailsafe()
  timeline?.kill()
  timeline = null
  gsap.killTweensOf(garageRig)
}

/**
 * Aspect-ratio "fit" helper: keeps the RB22 car and pit-wall monitors cleanly framed across
 * desktop (1920x1080, 1366x768), tablet (768x1024), and portrait mobile (390x844).
 * On portrait screens, raises the aim slightly & widens FOV so car + monitors sit in the
 * upper ~55% of the viewport while hero copy / bottom sheets sit cleanly below.
 */
export function resolvePose(pose: CameraPose): CameraPose {
  if (typeof window === 'undefined') return pose
  const aspect = window.innerWidth / Math.max(1, window.innerHeight)
  if (aspect >= 1.15) return pose

  const [px, py, pz] = pose.position
  const [tx, ty, tz] = pose.target

  if (aspect < 0.85) {
    // Portrait phone / narrow tablet
    const pull = 1 + Math.min(0.45, (0.85 - aspect) * 0.9)
    return {
      position: [
        Math.max(-4.2, Math.min(2.6, tx + (px - tx) * pull)),
        Math.min(2.6, ty + (py - ty) * pull + 0.15),
        Math.min(4.65, tz + (pz - tz) * pull),
      ],
      // Aim slightly lower so car + monitor wall project into the upper half of the screen
      target: [tx + 0.35, Math.max(0.25, ty - 0.32), tz],
      fov: Math.min(58, pose.fov + 9),
    }
  }

  // Square / tablet landscape
  return {
    position: pose.position,
    target: pose.target,
    fov: pose.fov + 4,
  }
}

/** View-offset fractions that keep the focused object clear of the open content panel */
function panelShiftFor(id: StationId): { x: number; y: number } {
  if (id === 'overview' || typeof window === 'undefined') return { x: 0, y: 0 }
  if (window.innerWidth < 768) return { x: 0, y: 0.2 }
  const side = STATION_BY_ID[id].contentPanel.side
  // Positive x moves the rendered scene to the LEFT (panel on the right)
  return { x: side === 'right' ? 0.17 : -0.17, y: 0 }
}

function assignPose(pose: CameraPose) {
  garageRig.px = pose.position[0]
  garageRig.py = pose.position[1]
  garageRig.pz = pose.position[2]
  garageRig.tx = pose.target[0]
  garageRig.ty = pose.target[1]
  garageRig.tz = pose.target[2]
  garageRig.fov = pose.fov
}

/** One-time cinematic push-in once the 3D garage has loaded */
export function playIntro() {
  const pose = resolvePose(STATION_BY_ID.overview.cameraPose)
  killTween()
  if (garageFlags.reduceMotion) {
    snapCarParked()
    assignPose(pose)
    return
  }
  if (getGarageState().mode === 'intro') {
    snapCarOutside()
  }
  gsap.to(garageRig, {
    px: pose.position[0],
    py: pose.position[1],
    pz: pose.position[2],
    tx: pose.target[0],
    ty: pose.target[1],
    tz: pose.target[2],
    fov: pose.fov,
    duration: 2.4,
    ease: 'power3.out',
  })
}

function arrive(id: StationId, instant: boolean) {
  const open = id !== 'overview'
  setGarageState({ flying: false, panelOpen: open })
  if (isSectionStation(id)) markVisited(id)

  const shift = panelShiftFor(id)
  if (instant) {
    garageRig.shiftX = shift.x
    garageRig.shiftY = shift.y
    return
  }
  gsap.to(garageRig, {
    shiftX: shift.x,
    shiftY: shift.y,
    duration: 0.55,
    ease: 'power2.out',
    overwrite: 'auto',
  })
}

function logTransition(action: string, from: string, to: string) {
  if (typeof window === 'undefined') return
  if (new URLSearchParams(window.location.search).get('debug') === '1') {
    console.info(`[GarageFSM] ${action}: ${from} -> ${to}`)
  }
}

function syncUrlHash(id: StationId, pushHistory: boolean) {
  if (typeof window === 'undefined' || !pushHistory) return
  const nextHash = id === 'overview' ? '' : (STATION_TO_HASH[id] ?? '')
  if (window.location.hash === nextHash) return
  const url = `${window.location.pathname}${window.location.search}${nextHash}`
  try {
    window.history.pushState({ station: id }, '', url)
  } catch {
    // ignore history errors in restricted frames
  }
}

/**
 * Fly the camera to a station. Safe to call mid-flight: the running timeline is killed and
 * the new flight starts from wherever the camera currently is.
 */
export function flyTo(id: StationId, options: { instant?: boolean; pushHistory?: boolean } = {}) {
  const prev = getGarageState()
  const pose = resolvePose(STATION_BY_ID[id].cameraPose)
  const instant = options.instant === true || garageFlags.reduceMotion

  killTween()
  // Direct jumps to a station (e.g. Radio Check or #career hash) ensure the car is already parked
  if (id !== 'overview') {
    snapCarParked()
  }
  logTransition('flyTo', `${prev.mode}:${prev.active}`, `explore:${id}`)
  syncUrlHash(id, options.pushHistory !== false)
  setGarageState({ mode: 'explore', active: id, panelOpen: false, flying: !instant })

  if (instant) {
    assignPose(pose)
    garageRig.yaw = 0
    garageRig.pitch = 0
    arrive(id, true)
    return
  }

  const [px, py, pz] = pose.position
  const [tx, ty, tz] = pose.target
  const dist = Math.hypot(px - garageRig.px, py - garageRig.py, pz - garageRig.pz)
  const duration = Math.min(1.6, Math.max(1.0, 0.8 + dist * 0.2))

  timeline = gsap.timeline({ onComplete: () => arrive(id, false) })
  timeline.to(
    garageRig,
    { px, py, pz, tx, ty, tz, yaw: 0, pitch: 0, shiftX: 0, shiftY: 0, duration, ease: 'power3.inOut' },
    0,
  )
  // Slight FOV pull mid-flight for a sense of speed
  timeline.to(garageRig, { fov: pose.fov + 4, duration: duration * 0.45, ease: 'sine.out' }, 0)
  timeline.to(garageRig, { fov: pose.fov, duration: duration * 0.55, ease: 'sine.inOut' }, duration * 0.45)
}

function lockPageScroll(locked: boolean) {
  if (typeof document === 'undefined') return
  if (locked) {
    scrollTelemetry.lenis?.stop()
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
    scrollTelemetry.lenis?.start()
  }
}

export function backToGarage(options: { pushHistory?: boolean } = {}) {
  const pose = resolvePose(EXPLORE_START_POSE)
  const instant = garageFlags.reduceMotion
  killTween()
  logTransition('backToGarage', `${getGarageState().mode}:${getGarageState().active}`, 'explore:overview')
  if (options.pushHistory !== false && typeof window !== 'undefined') {
    try {
      window.history.pushState({ station: 'explore' }, '', `${window.location.pathname}${window.location.search}#explore`)
    } catch {
      // ignore
    }
  }
  setGarageState({ mode: 'explore', active: 'overview', panelOpen: false, flying: !instant })
  if (instant) {
    assignPose(pose)
    garageRig.yaw = 0
    garageRig.pitch = 0
    garageRig.shiftX = 0
    garageRig.shiftY = 0
    setGarageState({ flying: false })
    return
  }
  timeline = gsap.timeline({ onComplete: () => setGarageState({ flying: false }) })
  timeline.to(
    garageRig,
    {
      px: pose.position[0],
      py: pose.position[1],
      pz: pose.position[2],
      tx: pose.target[0],
      ty: pose.target[1],
      tz: pose.target[2],
      fov: pose.fov,
      yaw: 0,
      pitch: 0,
      shiftX: 0,
      shiftY: 0,
      duration: 1.15,
      ease: 'power3.inOut',
    },
    0,
  )
}

/**
 * "BEGIN EXPLORING": Coordinated ~3.1s GSAP master timeline combining:
 * 1) Immediate Hero text exit (`mode: 'transitioning'`)
 * 2) Garage roller door opening (`doorOpen: true`)
 * 3) RB22 car driving in along a CatmullRomCurve3 + nose brake-dip & suspension settle
 * 4) Smooth camera pan/push-in landing pixel-identically on `resolvePose(EXPLORE_START_POSE)`
 * Includes a hard failsafe timeout so rapid clicks or slow model loads can never softlock.
 */
export function enterExplore(options: { instant?: boolean; pushHistory?: boolean } = {}) {
  const prev = getGarageState()
  if (prev.mode === 'transitioning') return
  if (prev.mode === 'explore' && prev.active === 'overview' && !prev.flying) return

  killTween()
  logTransition('enterExplore', `${prev.mode}:${prev.active}`, 'explore:overview')

  garageRig.heroScrollProgress = 0
  if (typeof window !== 'undefined' && window.scrollY > 0) {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  lockPageScroll(true)

  if (options.pushHistory !== false && typeof window !== 'undefined') {
    try {
      window.history.pushState(
        { station: 'explore' },
        '',
        `${window.location.pathname}${window.location.search}#explore`,
      )
    } catch {
      // ignore
    }
  }

  const targetPose = resolvePose(EXPLORE_START_POSE)
  const instant = options.instant === true || garageFlags.reduceMotion

  const finishExplore = () => {
    clearFailsafe()
    snapCarParked()
    assignPose(targetPose)
    garageRig.yaw = 0
    garageRig.pitch = 0
    garageRig.shiftX = 0
    garageRig.shiftY = 0
    garageRig.lightsOn = 0.25
    setGarageState({
      mode: 'explore',
      active: 'overview',
      panelOpen: false,
      flying: false,
      doorOpen: true,
    })
  }

  if (instant) {
    finishExplore()
    return
  }

  setGarageState({ mode: 'transitioning', active: 'overview', panelOpen: false, flying: true })

  // Hard failsafe: guarantees landing in Explore mode even if tab suspends or model loads late
  failsafeTimer = window.setTimeout(() => {
    if (getGarageState().mode === 'transitioning') {
      killTween()
      finishExplore()
    }
  }, DRIVE_IN_TIMING.failsafeMs)

  // Car CatmullRom drive-in path from outside doorway into exact parked SCENE_LAYOUT.car spot
  const parkedX = SCENE_LAYOUT.car.position[0]
  const parkedZ = SCENE_LAYOUT.car.position[2]
  const parkedRotY = SCENE_LAYOUT.car.rotation[1]

  const carCurve = new CatmullRomCurve3([
    new Vector3(garageRig.carX, 0, garageRig.carZ),
    new Vector3(0.02, 0, -4.15),
    new Vector3(0.14, 0, -2.15),
    new Vector3(parkedX, 0, parkedZ),
  ])
  const carScratch = new Vector3()
  const startCarRotY = garageRig.carRotY
  const carProxy = { u: 0 }

  // Camera CatmullRom pan/push-in from current intro pose to portrait-aware EXPLORE_START_POSE
  const startPos = new Vector3(garageRig.px, garageRig.py, garageRig.pz)
  const endPos = new Vector3(...targetPose.position)
  const midPos = startPos.clone().lerp(endPos, 0.5).add(new Vector3(-0.32, 0.16, 0.18))
  const camPosCurve = new CatmullRomCurve3([startPos, midPos, endPos])

  const startTgt = new Vector3(garageRig.tx, garageRig.ty, garageRig.tz)
  const endTgt = new Vector3(...targetPose.target)
  const camScratchP = new Vector3()
  const camScratchT = new Vector3()
  const startFov = garageRig.fov
  const startYaw = garageRig.yaw
  const startPitch = garageRig.pitch
  const camProxy = { u: 0 }

  timeline = gsap.timeline({ onComplete: finishExplore })

  // 1) Open garage roller door early so it clears before the car reaches z = -4.36
  timeline.call(
    () => {
      setGarageState({ doorOpen: true })
      playEngineApproachSfx()
    },
    [],
    DRIVE_IN_TIMING.doorOpenAt,
  )

  // 2) Smooth camera tracking pan/push-in
  timeline.to(
    camProxy,
    {
      u: 1,
      duration: DRIVE_IN_TIMING.camDur,
      ease: 'power2.inOut',
      onUpdate: () => {
        const u = camProxy.u
        camPosCurve.getPointAt(u, camScratchP)
        camScratchT.lerpVectors(startTgt, endTgt, u)
        garageRig.px = camScratchP.x
        garageRig.py = camScratchP.y
        garageRig.pz = camScratchP.z
        garageRig.tx = camScratchT.x
        garageRig.ty = camScratchT.y
        garageRig.tz = camScratchT.z
        garageRig.fov = startFov + (targetPose.fov - startFov) * u
        garageRig.yaw = startYaw * (1 - u)
        garageRig.pitch = startPitch * (1 - u)
        garageRig.shiftX = 0
        garageRig.shiftY = 0
      },
    },
    DRIVE_IN_TIMING.camStartAt,
  )

  // 3) Car accelerates through doorway and curves into parked bay orientation
  timeline.to(
    carProxy,
    {
      u: 1,
      duration: DRIVE_IN_TIMING.carDriveDur,
      ease: 'power3.out',
      onUpdate: () => {
        const u = carProxy.u
        carCurve.getPointAt(u, carScratch)
        garageRig.carX = carScratch.x
        garageRig.carZ = carScratch.z
        // Smooth yaw turn-in during the final 65% inside the bay
        const turnU = Math.max(0, Math.min(1, (u - 0.35) / 0.65))
        const smoothTurn = turnU * turnU * (3 - 2 * turnU)
        garageRig.carRotY = startCarRotY + (parkedRotY - startCarRotY) * smoothTurn
      },
    },
    DRIVE_IN_TIMING.carDriveAt,
  )

  // 4) Approach nose light + rear brake-light flare during entry & braking
  timeline.to(garageRig, { carLights: 1, duration: 0.35, ease: 'power2.out' }, DRIVE_IN_TIMING.carDriveAt)
  timeline.to(garageRig, { lightsOn: 1, duration: 0.22, ease: 'power2.out' }, DRIVE_IN_TIMING.brakeDipAt)
  timeline.to(
    garageRig,
    { carLights: 0, lightsOn: 0.25, duration: 0.65, ease: 'power2.out' },
    DRIVE_IN_TIMING.brakeDipAt + DRIVE_IN_TIMING.brakeDipDur,
  )

  // 5) Believable braking nose dip -> suspension rebound -> flat settle
  timeline.to(
    garageRig,
    { carPitch: 0.026, duration: DRIVE_IN_TIMING.brakeDipDur, ease: 'power2.out' },
    DRIVE_IN_TIMING.brakeDipAt,
  )
  timeline.to(
    garageRig,
    { carPitch: -0.007, duration: DRIVE_IN_TIMING.reboundDur, ease: 'sine.inOut' },
    DRIVE_IN_TIMING.brakeDipAt + DRIVE_IN_TIMING.brakeDipDur,
  )
  timeline.to(
    garageRig,
    { carPitch: 0, duration: DRIVE_IN_TIMING.settleDur, ease: 'power2.out' },
    DRIVE_IN_TIMING.brakeDipAt + DRIVE_IN_TIMING.brakeDipDur + DRIVE_IN_TIMING.reboundDur,
  )
}

/** Exit Explore back to Hero intro pose, re-enabling Lenis and the guided scroll sequence */
export function exitToIntro(options: { pushHistory?: boolean } = {}) {
  const prev = getGarageState()
  killTween()
  logTransition('exitToIntro', `${prev.mode}:${prev.active}`, 'intro:overview')

  if (typeof document !== 'undefined' && document.pointerLockElement) {
    document.exitPointerLock()
  }
  lockPageScroll(false)

  if (options.pushHistory !== false && typeof window !== 'undefined') {
    try {
      window.history.pushState({ station: 'intro' }, '', `${window.location.pathname}${window.location.search}`)
    } catch {
      // ignore
    }
  }

  const heroPose = resolvePose(STATION_BY_ID.overview.cameraPose)
  setGarageState({
    mode: 'intro',
    active: 'overview',
    panelOpen: false,
    flying: false,
    freeLook: false,
    doorOpen: false,
  })

  if (garageFlags.reduceMotion) {
    snapCarParked()
    assignPose(heroPose)
    garageRig.yaw = 0
    garageRig.pitch = 0
    garageRig.shiftX = 0
    garageRig.shiftY = 0
    return
  }

  snapCarOutside()

  gsap.to(garageRig, {
    px: heroPose.position[0],
    py: heroPose.position[1],
    pz: heroPose.position[2],
    tx: heroPose.target[0],
    ty: heroPose.target[1],
    tz: heroPose.target[2],
    fov: heroPose.fov,
    yaw: 0,
    pitch: 0,
    shiftX: 0,
    shiftY: 0,
    duration: 1.1,
    ease: 'power3.inOut',
  })
}

/** Switch between the two experiences (Guided scroll tour / Explore hotspots) */
export function setGarageMode(mode: 'explore' | 'guided') {
  const current = getGarageState().mode
  if (mode === current) return

  if (mode === 'guided') {
    killTween()
    garageRig.yaw = 0
    garageRig.pitch = 0
    garageRig.guidedT = 0
    gsap.to(garageRig, { shiftX: 0, shiftY: 0, duration: 0.3, overwrite: 'auto' })
    setGarageState({ mode: 'guided', active: 'overview', panelOpen: false, flying: false })
    return
  }
  flyTo('overview')
}

// ---- Guided tour pose sampling (allocation-free per frame) ----

let guidedPoses: CameraPose[] | null = null
export function invalidateGuidedPoses() {
  guidedPoses = null
}

const guidedScratch = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, fov: 44 }

export function sampleGuidedPose(t: number) {
  if (!guidedPoses) {
    guidedPoses = GUIDED_ORDER.map((id) => resolvePose(STATION_BY_ID[id].cameraPose))
  }
  const last = guidedPoses.length - 1
  const clamped = Math.min(last, Math.max(0, t))
  const i = Math.min(last - 1, Math.floor(clamped))
  const f = clamped - i
  const e = f * f * (3 - 2 * f)
  const a = guidedPoses[i]
  const b = guidedPoses[i + 1]

  guidedScratch.px = a.position[0] + (b.position[0] - a.position[0]) * e
  guidedScratch.py = a.position[1] + (b.position[1] - a.position[1]) * e
  guidedScratch.pz = a.position[2] + (b.position[2] - a.position[2]) * e
  guidedScratch.tx = a.target[0] + (b.target[0] - a.target[0]) * e
  guidedScratch.ty = a.target[1] + (b.target[1] - a.target[1]) * e
  guidedScratch.tz = a.target[2] + (b.target[2] - a.target[2]) * e
  guidedScratch.fov = a.fov + (b.fov - a.fov) * e
  return guidedScratch
}
