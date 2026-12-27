import { useSyncExternalStore } from 'react'
import type { EasterEggId, ToyId } from '../config/garageRegistry'
import { isSectionStation, STATION_BY_ID, type SectionStationId, type StationId } from '../config/garageStations'

/**
 * Low-frequency garage UI state (mode, active station, panel open, discovered sections).
 * Changes only on user intent, so React may subscribe to it.
 * Per-frame values (camera rig, hover) live in `garageRig` / refs and NEVER trigger renders.
 */
export type GarageMode = 'intro' | 'transitioning' | 'explore' | 'guided'

export interface GarageState {
  mode: GarageMode
  active: StationId
  panelOpen: boolean
  flying: boolean
  /** 3D scene finished loading and the intro push-in can play */
  ready: boolean
  visited: SectionStationId[]
  /** Active project index on the pit-wall monitor wall */
  selectedProjectIndex: number
  /** Active experience index on the tyre stack */
  selectedExperienceIndex: number
  /** Active skill category in Car Setup Mode */
  selectedSkillCategory: string
  /** True when the garage door is rolled up */
  doorOpen: boolean
  /** Optional mechanical/whoosh SFX for the living garage door (OFF by default) */
  doorSound: boolean
  /** Optional LED ticker mode for the door windows (OFF by default) */
  doorTicker: boolean
  /** Discovered easter eggs (persisted in sessionStorage, hidden in UI until >= 1 found) */
  foundEggs: EasterEggId[]
  /** Discovered secondary toy props (persisted in sessionStorage, never affects checklist) */
  foundToys: ToyId[]
  /** Runtime wall-clock mode override toggled by the wall-clock toy (null = use config default) */
  clockModeOverride: 'digital' | 'analog' | null
  /** Cosmetic pit-lane signal light override toggled by the signal toy (auto-reverts after 8s) */
  signalOverride: 'red' | 'green' | 'off' | null
  /** Optional Pointer Lock free-look mode toggled from the ? controls menu */
  freeLook: boolean
}

const VISITED_KEY = 'garage_visited'
const EGGS_KEY = 'garage_eggs'
const TOYS_KEY = 'garage_toys'

function readToys(): ToyId[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(TOYS_KEY)
    return raw ? (JSON.parse(raw) as ToyId[]) : []
  } catch {
    return []
  }
}

function readEggs(): EasterEggId[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(EGGS_KEY)
    return raw ? (JSON.parse(raw) as EasterEggId[]) : []
  } catch {
    return []
  }
}

function readVisited(): SectionStationId[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(VISITED_KEY)
    const parsed = raw ? (JSON.parse(raw) as string[]) : []
    return parsed.filter(
      (id): id is SectionStationId => id in STATION_BY_ID && isSectionStation(id as StationId),
    )
  } catch {
    return []
  }
}

let state: GarageState = {
  mode: 'intro',
  active: 'overview',
  panelOpen: false,
  flying: false,
  ready: false,
  visited: readVisited(),
  selectedProjectIndex: 0,
  selectedExperienceIndex: 0,
  selectedSkillCategory: 'Frontend',
  doorOpen: false,
  doorSound: false,
  doorTicker: false,
  foundEggs: readEggs(),
  foundToys: readToys(),
  clockModeOverride: null,
  signalOverride: null,
  freeLook: false,
}

const listeners = new Set<() => void>()

export function getGarageState(): GarageState {
  return state
}

export function setGarageState(patch: Partial<GarageState>) {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}

export function subscribeGarage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useGarage(): GarageState {
  return useSyncExternalStore(subscribeGarage, getGarageState, getGarageState)
}

export function markVisited(id: SectionStationId) {
  if (state.visited.includes(id)) return
  const next = [...state.visited, id]
  try {
    window.sessionStorage.setItem(VISITED_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  setGarageState({ visited: next })
}

export function markEggFound(id: EasterEggId) {
  if (state.foundEggs.includes(id)) return
  const next = [...state.foundEggs, id]
  try {
    window.sessionStorage.setItem(EGGS_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  setGarageState({ foundEggs: next })
}

export function markToyFound(id: ToyId) {
  if (state.foundToys.includes(id)) return
  const next = [...state.foundToys, id]
  try {
    window.sessionStorage.setItem(TOYS_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  setGarageState({ foundToys: next })
}

const toyListeners = new Set<(id: ToyId) => void>()

export function subscribeToyTrigger(listener: (id: ToyId) => void): () => void {
  toyListeners.add(listener)
  return () => {
    toyListeners.delete(listener)
  }
}

export function dispatchToyTrigger(id: ToyId) {
  toyListeners.forEach((fn) => fn(id))
}

/** Mutable per-frame interaction refs (keyboard-focus highlight, never triggers React renders) */
export const garageInteractionRef = {
  keyboardFocusStation: null as StationId | null,
}

/** Runtime flags written by the hub UI, read per-frame by the rig (no renders) */
export const garageFlags = {
  reduceMotion: false,
  coarsePointer: false,
}

/**
 * Mutable camera rig targets. GSAP tweens these directly; `GarageCameraRig` reads them in
 * `useFrame`. `yaw` / `pitch` are look-around TARGETS (radians) written by drag handlers.
 */
export const garageRig = {
  px: -2.45,
  py: 1.58,
  pz: 4.45,
  tx: -0.85,
  ty: 0.65,
  tz: -1.35,
  fov: 44,
  yaw: 0,
  pitch: 0,
  /** Panel-driven view offset, fraction of viewport width / height */
  shiftX: 0,
  shiftY: 0,
  /** Float index into GUIDED_ORDER, driven by ScrollTrigger in guided mode */
  guidedT: 0,
  /** Normalized 0..1 progress through the 6-shot hero scroll sequence */
  heroScrollProgress: 0,
  /** Current shot DOF focus distance & bokeh amount (for post-processing) */
  dofFocus: 5.0,
  dofBokeh: 0,
  /** Sweeping front-wing light bar intensity 0..1 (Shot 2) */
  lightSweep: 0,
  /** Car rear rain-light & headlight emissive ramp 0..1 (Shot 3+) */
  lightsOn: 0,
  /** Mobile on-screen forward (+1) / back (-1) move input */
  mobileMoveDir: 0,
  /** Wheel dolly velocity impulse */
  wheelDollyVel: 0,
  /** Live RB22 car transform driven by the Begin Exploring drive-in timeline (zero React state) */
  carX: 0,
  carZ: -6.85,
  carRotY: 0,
  carPitch: 0,
  /** 0..1 approach nose light / LED intensity during drive-in */
  carLights: 0,
}
