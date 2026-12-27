/**
 * SINGLE SOURCE OF TRUTH for every station of the explorable pit-garage hub.
 * Camera poses, hotspot hit-volumes, panel placement and car state all live here, so the
 * hotspot click, checklist HUD, guided-tour scroll, hash deep links and keyboard list all
 * reuse exactly the same poses.
 *
 * World units are metres. Garage floor is y = 0, bay spans x ∈ [-5.05, 3.1], z ∈ [-4.43, 5.4].
 */
export type Vec3 = [number, number, number]

export type StationId =
  | 'overview'
  | 'about'
  | 'projects'
  | 'experience'
  | 'skills'
  | 'contact'
  | 'door'

/** The five discoverable sections shown in the Mechanic's checklist */
export type SectionStationId = Exclude<StationId, 'overview' | 'door'>

export type CarState = 'idle' | 'setup' | 'rev'

export interface CameraPose {
  position: Vec3
  target: Vec3
  fov: number
}

export interface HotspotConfig {
  /** World-space centre of the (invisible, oversized) hit volume */
  center: Vec3
  /** Box size of the hit volume */
  size: Vec3
  /** Mono label that follows the pointer on hover */
  cursorLabel: string
  /** Named 3D empty attached to the target object for world-to-screen anchor projection */
  anchorName?: string
}

export interface PanelConfig {
  /** `screen` = accessible DOM panel beside the object; `world` = diegetic drei <Html> */
  placement: 'screen' | 'world'
  side: 'left' | 'right'
}

export interface StationConfig {
  id: StationId
  label: string
  kicker: string
  title: string
  description: string
  /** Engineer-radio hint shown for undiscovered stations */
  hint: string
  hotspotObjectId: string | null
  hotspot: HotspotConfig | null
  cameraPose: CameraPose
  contentPanel: PanelConfig
  carState: CarState
  /** Named enter/exit animations resolved by the scene (null = none yet) */
  enterAnimation: string | null
  exitAnimation: string | null
}

export const STATIONS: StationConfig[] = [
  {
    id: 'overview',
    label: 'Garage',
    kicker: 'PIT BAY 01 // OVERVIEW',
    title: 'The Garage',
    description: 'Look around and click an object to explore.',
    hint: '',
    hotspotObjectId: null,
    hotspot: null,
    cameraPose: {
      position: [-1.95, 1.42, 4.05],
      target: [0.15, 0.92, -1.45],
      fov: 46,
    },
    contentPanel: { placement: 'screen', side: 'right' },
    carState: 'idle',
    enterAnimation: null,
    exitAnimation: null,
  },
  {
    id: 'about',
    label: 'About',
    kicker: 'SECTOR 01 // DRIVER LOCKER',
    title: 'Driver Profile',
    description: 'Helmet, locker and the person behind #19.',
    hint: 'Check out the helmet on the stand.',
    hotspotObjectId: 'helmet-stand',
    hotspot: {
      center: [2.57, 1.28, 2.21],
      size: [1.0, 1.2, 1.2],
      cursorLabel: 'ABOUT // DRIVER LOCKER',
      anchorName: 'ANCHOR_helmet_about',
    },
    cameraPose: {
      position: [0.7, 1.55, 4.0],
      target: [2.55, 1.2, 2.25],
      fov: 38,
    },
    contentPanel: { placement: 'screen', side: 'left' },
    carState: 'idle',
    enterAnimation: 'helmetTurn',
    exitAnimation: 'helmetReset',
  },
  {
    id: 'projects',
    label: 'Projects',
    kicker: 'SECTOR 02 // PIT WALL',
    title: 'Project Garage',
    description: 'Every build, live on the pit-wall display.',
    hint: 'Try the project display on the pit wall.',
    hotspotObjectId: null,
    hotspot: null,
    cameraPose: {
      position: [-1.95, 1.42, 4.05],
      target: [0.15, 0.92, -1.45],
      fov: 46,
    },
    contentPanel: { placement: 'screen', side: 'right' },
    carState: 'idle',
    enterAnimation: 'monitorsWake',
    exitAnimation: 'monitorsSleep',
  },
  {
    id: 'experience',
    label: 'Career',
    kicker: 'SECTOR 03 // TIMING SCREEN',
    title: 'Career // Timing Screen',
    description: 'Every stint, timed. Hover the track map or the timing tower.',
    hint: 'Look up at the timing screen on the right wall.',
    hotspotObjectId: 'career-board',
    hotspot: {
      center: [2.76, 2.98, -1.65],
      size: [0.55, 1.35, 5.0],
      cursorLabel: 'CAREER // TIMING SCREEN',
      anchorName: 'ANCHOR_board_career',
    },
    cameraPose: {
      position: [-1.25, 1.85, -1.65],
      target: [2.76, 2.95, -1.65],
      fov: 46,
    },
    contentPanel: { placement: 'screen', side: 'right' },
    carState: 'idle',
    enterAnimation: 'boardPowerOn',
    exitAnimation: null,
  },
  {
    id: 'skills',
    label: 'Skills',
    kicker: 'SECTOR 04 // TIRE RACK',
    title: 'Compound & Tech Stack',
    description: 'Inspect the tire rack compounds and engineering stack.',
    hint: 'Check out the tire rack on the left wall.',
    hotspotObjectId: 'tire-rack',
    hotspot: {
      center: [-4.35, 1.0, 2.95],
      size: [1.25, 1.95, 1.95],
      cursorLabel: 'SKILLS // TIRE RACK',
      anchorName: 'ANCHOR_tire_rack_skills',
    },
    cameraPose: {
      position: [-1.45, 1.25, 2.95],
      target: [-4.45, 0.98, 2.95],
      fov: 42,
    },
    contentPanel: { placement: 'screen', side: 'right' },
    carState: 'idle',
    enterAnimation: null,
    exitAnimation: null,
  },
  {
    id: 'contact',
    label: 'Contact',
    kicker: 'SECTOR 05 // TEAM RADIO',
    title: 'Team Radio',
    description: 'Press the button. Box box.',
    hint: 'Press the team radio.',
    hotspotObjectId: 'radio-box',
    hotspot: {
      center: [-4.68, 1.2, -0.86],
      size: [0.9, 0.8, 1.0],
      cursorLabel: 'CONTACT // TEAM RADIO',
      anchorName: 'ANCHOR_radio_contact',
    },
    cameraPose: {
      position: [-2.3, 1.55, 0.85],
      target: [-4.68, 1.15, -0.86],
      fov: 40,
    },
    contentPanel: { placement: 'screen', side: 'right' },
    carState: 'idle',
    enterAnimation: 'radioGlow',
    exitAnimation: 'radioIdle',
  },
  {
    id: 'door',
    label: 'Garage door',
    kicker: 'EXIT // PIT LANE',
    title: 'Garage Door',
    description: 'Roll the door up and take the car out on track.',
    hint: 'Pull the handle on the garage door.',
    hotspotObjectId: 'garage-door',
    hotspot: {
      center: [0, 1.9, -4.28],
      size: [4.7, 3.85, 0.55],
      cursorLabel: 'GARAGE DOOR // TRACK',
      anchorName: 'ANCHOR_door_track',
    },
    cameraPose: {
      position: [0, 1.65, -0.35],
      target: [0, 1.85, -4.36],
      fov: 48,
    },
    contentPanel: { placement: 'screen', side: 'right' },
    carState: 'idle',
    enterAnimation: 'doorHandle',
    exitAnimation: 'doorClose',
  },
]

export const STATION_BY_ID = Object.fromEntries(
  STATIONS.map((station) => [station.id, station]),
) as Record<StationId, StationConfig>

/** Checklist / keyboard order (matches the spec: About, Projects, Career, Skills, Contact) */
export const CHECKLIST_IDS: SectionStationId[] = [
  'about',
  'projects',
  'experience',
  'skills',
  'contact',
]

/** Order in which the guided tour (scroll) visits the stations */
export const GUIDED_ORDER: StationId[] = [
  'overview',
  'about',
  'projects',
  'experience',
  'skills',
  'contact',
]

/** Which undiscovered station the engineer-radio hint prefers first */
export const HINT_PRIORITY: SectionStationId[] = [
  'projects',
  'about',
  'skills',
  'experience',
  'contact',
]

export const HASH_TO_STATION: Record<string, StationId> = {
  '#about': 'about',
  '#projects': 'projects',
  '#experience': 'experience',
  '#career': 'experience',
  '#skills': 'skills',
  '#contact': 'contact',
  '#door': 'door',
  '#track': 'door',
}

export function isSectionStation(id: StationId): id is SectionStationId {
  return id !== 'overview' && id !== 'door'
}

/**
 * 6-Shot Scroll-Driven Hero Cinematic Sequence around the RB22 in the Pit Garage.
 * Interpolated along two CatmullRomCurve3 splines (position & lookAt), staying strictly
 * inside GARAGE_BOUNDS and handing off at 100% to the exact Projects station pose.
 */
export interface HeroShotConfig {
  id: string
  kicker: string
  /** Scroll range [start, end] in 0..1 */
  start: number
  end: number
  position: Vec3
  target: Vec3
  fov: number
  dofFocus: number
  dofBokeh: number
  lightSweep: boolean
  lightsOn: boolean
}

export const HERO_SEQUENCE_SHOTS: HeroShotConfig[] = [
  {
    id: 'shot-01',
    kicker: 'SHOT 01 // PIT BAY 01',
    start: 0.0,
    end: 0.12,
    position: [-1.95, 1.42, 4.05],
    target: [0.15, 0.92, -1.45],
    fov: 45,
    dofFocus: 5.2,
    dofBokeh: 0.0,
    lightSweep: false,
    lightsOn: false,
  },
  {
    id: 'shot-02',
    kicker: 'SHOT 02 // FRONT WING MACRO',
    start: 0.12,
    end: 0.28,
    position: [-1.25, 0.34, 2.35],
    target: [-0.25, 0.24, 0.72],
    fov: 32,
    dofFocus: 1.9,
    dofBokeh: 2.2,
    lightSweep: true,
    lightsOn: false,
  },
  {
    id: 'shot-03',
    kicker: 'SHOT 03 // SIDE PROFILE',
    start: 0.28,
    end: 0.45,
    position: [-2.85, 0.88, -0.35],
    target: [0.45, 0.56, -1.15],
    fov: 27,
    dofFocus: 3.4,
    dofBokeh: 1.4,
    lightSweep: false,
    lightsOn: true,
  },
  {
    id: 'shot-04',
    kicker: 'SHOT 04 // COCKPIT & HALO',
    start: 0.45,
    end: 0.6,
    position: [-0.15, 1.42, -2.15],
    target: [1.55, 1.45, -1.55],
    fov: 38,
    dofFocus: 2.6,
    dofBokeh: 1.1,
    lightSweep: false,
    lightsOn: true,
  },
  {
    id: 'shot-05',
    kicker: 'SHOT 05 // PIT BAY OVERVIEW',
    start: 0.6,
    end: 0.75,
    position: [-2.15, 2.85, -3.55],
    target: [0.35, 0.65, -1.1],
    fov: 54,
    dofFocus: 5.0,
    dofBokeh: 0.0,
    lightSweep: false,
    lightsOn: true,
  },
  {
    id: 'shot-06',
    kicker: 'SHOT 06 // CAREER TIMING SCREEN',
    start: 0.75,
    end: 1.0,
    // Tilts up from the car toward the right-wall board; exact handoff to STATION_BY_ID.experience.cameraPose
    position: [-1.25, 1.85, -1.65],
    target: [2.76, 2.95, -1.65],
    fov: 46,
    dofFocus: 3.8,
    dofBokeh: 0.0,
    lightSweep: false,
    lightsOn: true,
  },
]

export function getHeroShotForProgress(p: number): HeroShotConfig {
  const clamped = Math.max(0, Math.min(1, p))
  for (let i = HERO_SEQUENCE_SHOTS.length - 1; i >= 0; i -= 1) {
    if (clamped >= HERO_SEQUENCE_SHOTS[i].start) return HERO_SEQUENCE_SHOTS[i]
  }
  return HERO_SEQUENCE_SHOTS[0]
}
