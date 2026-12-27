export type CarState =
  | 'grid-idle'
  | 'pit-stop'
  | 'garage-orbit'
  | 'pit-wall-lock'
  | 'corner-apex'
  | 'podium-stop'

export type ContentSide = 'left' | 'right'

export interface StationCameraPose {
  /** Offset along track tangent (+ forward ahead of car, - behind car) */
  forward: number
  /** Offset along track right vector (+ right, - left) */
  lateral: number
  /** Height offset above asphalt */
  height: number
  /** LookAt offset along track tangent */
  lookForward: number
  /** LookAt lateral offset */
  lookLateral: number
  /** LookAt height offset */
  lookHeight: number
  /** Base field of view at this station */
  fov: number
  /** Optional slow camera orbit speed in rad/s (used in Skills garage) */
  orbitSpeed?: number
  /** Optional orbit radius in meters */
  orbitRadius?: number
}

export interface StationConfig {
  id: 'home' | 'about' | 'skills' | 'projects' | 'experience' | 'contact'
  index: number
  sectorCode: string
  kicker: string
  label: string
  title: string
  description: string
  scrollStart: number
  scrollEnd: number
  curveT: number
  carState: CarState
  contentSide: ContentSide
  gear: number
  cameraPose: StationCameraPose
}

/** Exact 1:1 racing-groove waypoints traced from public/models/melbourne.glb (Pit Straight -> Turn 1 Jones -> Turn 2 Brabham -> Turn 3 approach). */
export const ALBERT_PARK_WAYPOINTS: [number, number, number][] = [
  [-20.08, -124.05, 550.08],
  [-40.28, -124.02, 530.69],
  [-60.5, -124.12, 511.29],
  [-80.65, -124.23, 491.85],
  [-100.82, -124.39, 472.43],
  [-121.03, -124.53, 453.05],
  [-141.22, -124.68, 433.65],
  [-161.41, -124.81, 414.25],
  [-181.59, -124.95, 394.84],
  [-201.78, -125.08, 375.43],
  [-221.98, -125.19, 356.03],
  [-242.16, -125.39, 336.6],
  [-262.33, -125.5, 317.19],
  [-282.5, -125.57, 297.76],
  [-302.75, -125.53, 278.43],
  [-322.98, -125.44, 259.06],
  [-342.97, -125.27, 239.46],
  [-362.79, -125.1, 219.68],
  [-379.29, -125.04, 197.05],
  [-375.29, -124.92, 169.25],
  [-364.72, -124.84, 143.32],
  [-361.68, -124.76, 115.49],
  [-364.69, -124.69, 87.61],
  [-374.84, -124.62, 61.51],
  [-391.18, -124.52, 38.76],
  [-411.11, -124.4, 19.1],
  [-432.24, -124.34, 0.73],
  [-453.2, -124.33, -17.83],
  [-473.86, -124.25, -36.75],
  [-494.01, -124.17, -56.2],
  [-513.55, -124.13, -76.25],
  [-532.67, -124.14, -96.75],
]

/**
 * Single source of truth for every station along the Albert Park Circuit (Melbourne).
 * Between stations (scrollEnd -> next.scrollStart) the car sprints fast in FPP;
 * inside [scrollStart..scrollEnd] it slows & dwells so content is crisp and readable.
 */
export const STATIONS: StationConfig[] = [
  {
    id: 'home',
    index: 0,
    sectorCode: 'SECTOR 01',
    kicker: 'SECTOR 01 // STARTING GRID',
    label: 'Grid',
    title: 'Nigel Fernandes',
    description: 'Starting grid launch on the Albert Park main straight.',
    scrollStart: 0.0,
    scrollEnd: 0.13,
    curveT: 0.015,
    carState: 'grid-idle',
    contentSide: 'left',
    gear: 1,
    cameraPose: {
      forward: 4.6,
      lateral: -2.1,
      height: 1.32,
      lookForward: -0.3,
      lookLateral: 0.65,
      lookHeight: 0.56,
      fov: 46,
    },
  },
  {
    id: 'about',
    index: 1,
    sectorCode: 'SECTOR 02',
    kicker: 'SECTOR 02 // PIT LANE ENTRY',
    label: 'About',
    title: 'Driver Profile',
    description: 'Pulling into the pit box — engineering DNA, bio, and quick telemetry facts.',
    scrollStart: 0.18,
    scrollEnd: 0.3,
    curveT: 0.14,
    carState: 'pit-stop',
    contentSide: 'right',
    gear: 2,
    cameraPose: {
      forward: 3.8,
      lateral: 2.6,
      height: 1.45,
      lookForward: 0.1,
      lookLateral: -0.75,
      lookHeight: 0.62,
      fov: 48,
    },
  },
  {
    id: 'skills',
    index: 2,
    sectorCode: 'SECTOR 03',
    kicker: 'SECTOR 03 // INSIDE THE GARAGE',
    label: 'Skills',
    title: 'Car Telemetry & Stack',
    description: 'Inspecting the parked car — interactive component hotspots mapped to core skills.',
    scrollStart: 0.35,
    scrollEnd: 0.49,
    curveT: 0.22,
    carState: 'garage-orbit',
    contentSide: 'left',
    gear: 3,
    cameraPose: {
      forward: 2.9,
      lateral: -3.2,
      height: 1.55,
      lookForward: 0.0,
      lookLateral: 0.65,
      lookHeight: 0.55,
      fov: 46,
      orbitSpeed: 0.18,
      orbitRadius: 4.3,
    },
  },
  {
    id: 'projects',
    index: 3,
    sectorCode: 'SECTOR 04',
    kicker: 'SECTOR 04 // PIT WALL STRAIGHT',
    label: 'Projects',
    title: 'Project Garage',
    description: 'Trackside LED boards and overhead gantry showcasing engineered builds.',
    scrollStart: 0.54,
    scrollEnd: 0.69,
    curveT: 0.45,
    carState: 'pit-wall-lock',
    contentSide: 'right',
    gear: 4,
    cameraPose: {
      forward: -0.35,
      lateral: 0.0,
      height: 1.08,
      lookForward: 14.0,
      lookLateral: -1.2,
      lookHeight: 1.15,
      fov: 54,
    },
  },
  {
    id: 'experience',
    index: 4,
    sectorCode: 'SECTOR 05',
    kicker: 'SECTOR 05 // JONES & BRABHAM CORNERS',
    label: 'Career',
    title: 'Career Grand Prix',
    description: 'Taking each numbered corner with banked apex telemetry and role stints.',
    scrollStart: 0.74,
    scrollEnd: 0.87,
    curveT: 0.72,
    carState: 'corner-apex',
    contentSide: 'left',
    gear: 5,
    cameraPose: {
      forward: -0.4,
      lateral: 0.0,
      height: 1.08,
      lookForward: 16.0,
      lookLateral: 1.4,
      lookHeight: 0.95,
      fov: 58,
    },
  },
  {
    id: 'contact',
    index: 5,
    sectorCode: 'SECTOR 06',
    kicker: 'SECTOR 06 // PODIUM FINISH',
    label: 'Contact',
    title: 'Team Radio',
    description: 'Chequered flag arrival — decelerating to zero in front of the podium.',
    scrollStart: 0.91,
    scrollEnd: 1.0,
    curveT: 0.95,
    carState: 'podium-stop',
    contentSide: 'right',
    gear: 6,
    cameraPose: {
      forward: 4.2,
      lateral: 2.3,
      height: 1.42,
      lookForward: -0.2,
      lookLateral: -0.65,
      lookHeight: 0.62,
      fov: 48,
    },
  },
]

const SPRINT_POSE: StationCameraPose = {
  forward: -0.35,
  lateral: 0,
  height: 1.06,
  lookForward: 18,
  lookLateral: 0,
  lookHeight: 0.88,
  fov: 68,
}

export interface JourneySample {
  carT: number
  stationIndex: number
  station: StationConfig
  /** 0 = parked/dwelling at station, 1 = full sprint between stations */
  sprintFactor: number
  /** True when decelerating into a station (illuminates rear brake light) */
  isBraking: boolean
  /** 0..1 progress within the current station dwell */
  dwellProgress: number
  pose: StationCameraPose
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

function lerpPose(a: StationCameraPose, b: StationCameraPose, t: number): StationCameraPose {
  return {
    forward: lerp(a.forward, b.forward, t),
    lateral: lerp(a.lateral, b.lateral, t),
    height: lerp(a.height, b.height, t),
    lookForward: lerp(a.lookForward, b.lookForward, t),
    lookLateral: lerp(a.lookLateral, b.lookLateral, t),
    lookHeight: lerp(a.lookHeight, b.lookHeight, t),
    fov: lerp(a.fov, b.fov, t),
    orbitSpeed: lerp(a.orbitSpeed ?? 0, b.orbitSpeed ?? 0, t),
    orbitRadius: lerp(a.orbitRadius ?? 0, b.orbitRadius ?? 0, t),
  }
}

/**
 * Maps normalized document scroll progress [0..1] to car spline position,
 * eased dwell/sprint speed, braking state, and interpolated camera pose.
 */
export function sampleTrackJourney(rawProgress: number): JourneySample {
  const p = Math.max(0, Math.min(1, rawProgress))

  for (let i = 0; i < STATIONS.length; i += 1) {
    const st = STATIONS[i]
    // Inside station dwell window
    if (p >= st.scrollStart && p <= st.scrollEnd) {
      const dwellProgress =
        st.scrollEnd > st.scrollStart ? (p - st.scrollStart) / (st.scrollEnd - st.scrollStart) : 0
      // Subtle forward creep during Projects & Experience dwells so boards/corners glide past
      const creep =
        st.id === 'projects' ? dwellProgress * 0.14 : st.id === 'experience' ? dwellProgress * 0.12 : 0
      return {
        carT: Math.min(0.96, st.curveT + creep),
        stationIndex: i,
        station: st,
        sprintFactor: st.id === 'projects' || st.id === 'experience' ? 0.28 : 0,
        isBraking: dwellProgress < 0.14 && i > 0,
        dwellProgress,
        pose: st.cameraPose,
      }
    }

    // In sprint transition between station i and station i+1
    const next = STATIONS[i + 1]
    if (next && p > st.scrollEnd && p < next.scrollStart) {
      const span = Math.max(0.0001, next.scrollStart - st.scrollEnd)
      const u = (p - st.scrollEnd) / span
      const eased = smoothstep(u)
      const startCreep = st.id === 'projects' ? 0.14 : st.id === 'experience' ? 0.12 : 0
      const carT = lerp(st.curveT + startCreep, next.curveT, eased)
      // Bell-curve sprint intensity peaking mid-straight, braking in last 25%
      const sprintBell = Math.sin(u * Math.PI)
      const pose =
        u < 0.5
          ? lerpPose(st.cameraPose, SPRINT_POSE, smoothstep(u * 2))
          : lerpPose(SPRINT_POSE, next.cameraPose, smoothstep((u - 0.5) * 2))

      return {
        carT,
        stationIndex: u < 0.5 ? i : i + 1,
        station: u < 0.5 ? st : next,
        sprintFactor: sprintBell,
        isBraking: u > 0.72,
        dwellProgress: 0,
        pose,
      }
    }
  }

  const last = STATIONS[STATIONS.length - 1]
  return {
    carT: last.curveT,
    stationIndex: STATIONS.length - 1,
    station: last,
    sprintFactor: 0,
    isBraking: false,
    dwellProgress: 1,
    pose: last.cameraPose,
  }
}

export function getStationScrollFraction(stationId: string): number {
  const found = STATIONS.find((s) => s.id === stationId)
  if (!found) return 0
  // Land slightly inside the station dwell so its panel is 100% framed
  return found.scrollStart + (found.scrollEnd - found.scrollStart) * 0.15
}
