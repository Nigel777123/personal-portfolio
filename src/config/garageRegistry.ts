import { STATION_BY_ID, type CameraPose, type PanelConfig, type StationId, type Vec3 } from './garageStations'

export type EasterEggId = 'egg-extinguisher' | 'egg-wrench' | 'egg-crates'

export type ToyId =
  | 'toy-clock'
  | 'toy-drill'
  | 'toy-spray'
  | 'toy-headphones'
  | 'toy-toolbox'
  | 'toy-tyre'
  | 'toy-jackstand'
  | 'toy-extinguisher'
  | 'toy-wrench'
  | 'toy-stool'
  | 'toy-signal'
  | 'toy-cans'
  | 'toy-corkboard'

export type ToyReactionType =
  | 'clockToggle'
  | 'drillSpin'
  | 'sprayPuff'
  | 'headphoneBob'
  | 'drawerCycle'
  | 'tyreRoll'
  | 'jackToggle'
  | 'foamPuff'
  | 'wrenchFlip'
  | 'stoolSpin'
  | 'signalCycle'
  | 'canWobble'
  | 'corkPeel'

export interface ToyEntry {
  id: ToyId
  /** Short verb-style hover label (e.g. "Spin it", "Spray") */
  label: string
  /** Accessible action description for keyboard buttons */
  ariaLabel: string
  hitNodes: string[]
  hitBoxes: InteractiveHitBox[]
  anchorNode: string
  reaction: ToyReactionType
  cooldownMs: number
}

export type InteractiveId =
  | 'car-skills'
  | 'board-career'
  | 'cabinet-about'
  | 'radio-contact'
  | 'door-tour'
  | EasterEggId

export interface InteractiveHitBox {
  name: string
  center: Vec3
  size: Vec3
  /** Optional part-level skill category or screen index */
  partTag?: string
}

export interface InteractiveEntry {
  id: InteractiveId
  section: StationId | 'easter-egg'
  label: string
  ariaLabel: string
  hash?: string
  hitNodes: string[]
  hitBoxes: InteractiveHitBox[]
  anchorNode: string
  cameraPose: CameraPose | null
  hoverStyle: 'outline' | 'emissive'
  panel: PanelConfig | null
  tags: string[]
  /** Marks procedural stand-ins until replaced by licensed GLBs */
  todoReplaceWithGlb?: boolean
}

/**
 * SINGLE INTERACTIVE OBJECT REGISTRY for the pit garage.
 * References existing prop coordinates without moving any prop in `scene.layout.ts`.
 */
export const INTERACTIVE_REGISTRY: InteractiveEntry[] = [
  {
    id: 'cabinet-about',
    section: 'about',
    label: 'ABOUT // DRIVER LOCKER',
    ariaLabel: 'Open About, driver helmet and locker',
    hash: '#about',
    hitNodes: ['HIT_about'],
    hitBoxes: [{ name: 'HIT_about', center: [2.57, 1.28, 2.21], size: [1.15, 1.35, 1.35] }],
    anchorNode: 'ANCHOR_helmet_about',
    cameraPose: STATION_BY_ID.about.cameraPose,
    hoverStyle: 'outline',
    panel: STATION_BY_ID.about.contentPanel,
    tags: ['about', 'driver', 'profile'],
    todoReplaceWithGlb: true, // TODO_REPLACE_WITH_GLB: helmet stand + locker
  },
  {
    id: 'board-career',
    section: 'experience',
    label: 'CAREER // TIMING SCREEN',
    ariaLabel: 'Open Career, timing screen on the right wall',
    hash: '#career',
    hitNodes: ['HIT_experience'],
    hitBoxes: [{ name: 'HIT_experience', center: [2.76, 2.98, -1.65], size: [0.55, 1.35, 5.0] }],
    anchorNode: 'ANCHOR_board_career',
    cameraPose: STATION_BY_ID.experience.cameraPose,
    hoverStyle: 'outline',
    panel: STATION_BY_ID.experience.contentPanel,
    tags: ['career', 'experience', 'timing', 'telemetry'],
  },
  {
    id: 'car-skills',
    section: 'skills',
    label: 'SKILLS // TIRE RACK',
    ariaLabel: 'Open Skills, pit garage tire rack',
    hash: '#skills',
    hitNodes: ['HIT_skills', 'HIT_rack_frontend', 'HIT_rack_backend', 'HIT_rack_design', 'HIT_rack_creative'],
    hitBoxes: [
      { name: 'HIT_skills', center: [-4.35, 1.0, 2.95], size: [1.3, 1.95, 1.95] },
      { name: 'HIT_rack_frontend', center: [-4.1, 1.48, 2.5], size: [0.55, 0.65, 0.85], partTag: 'Frontend' },
      { name: 'HIT_rack_backend', center: [-4.1, 1.48, 3.35], size: [0.55, 0.65, 0.85], partTag: 'Backend' },
      { name: 'HIT_rack_design', center: [-4.1, 0.68, 2.5], size: [0.55, 0.65, 0.85], partTag: 'Design' },
      { name: 'HIT_rack_creative', center: [-4.1, 0.68, 3.35], size: [0.55, 0.65, 0.85], partTag: 'Creative Tech' },
    ],
    anchorNode: 'ANCHOR_tire_rack_skills',
    cameraPose: STATION_BY_ID.skills.cameraPose,
    hoverStyle: 'outline',
    panel: STATION_BY_ID.skills.contentPanel,
    tags: ['skills', 'tire-rack', 'telemetry'],
  },
  {
    id: 'radio-contact',
    section: 'contact',
    label: 'CONTACT // TEAM RADIO',
    ariaLabel: 'Open Contact, team radio console',
    hash: '#contact',
    hitNodes: ['HIT_contact'],
    hitBoxes: [{ name: 'HIT_contact', center: [-4.68, 1.24, -0.86], size: [1.05, 0.9, 1.15] }],
    anchorNode: 'ANCHOR_radio_contact',
    cameraPose: STATION_BY_ID.contact.cameraPose,
    hoverStyle: 'emissive',
    panel: STATION_BY_ID.contact.contentPanel,
    tags: ['contact', 'radio', 'social'],
    todoReplaceWithGlb: true, // TODO_REPLACE_WITH_GLB: radio box + headset
  },
  {
    id: 'door-tour',
    section: 'door',
    label: 'GARAGE DOOR // TRACK',
    ariaLabel: 'Open Garage Door, roll up shutter and enter track',
    hash: '#track',
    hitNodes: ['HIT_door'],
    hitBoxes: [{ name: 'HIT_door', center: [0, 1.9, -4.28], size: [4.7, 3.85, 0.55] }],
    anchorNode: 'ANCHOR_door_track',
    cameraPose: STATION_BY_ID.door.cameraPose,
    hoverStyle: 'outline',
    panel: STATION_BY_ID.door.contentPanel,
    tags: ['door', 'tour', 'track'],
  },
  // ---- Easter Eggs (existing GLB props, no prop movement) ----
  {
    id: 'egg-extinguisher',
    section: 'easter-egg',
    label: 'FIRE EXTINGUISHER // PULL PIN',
    ariaLabel: 'Trigger fire extinguisher easter egg',
    hitNodes: ['HIT_egg_extinguisher'],
    hitBoxes: [{ name: 'HIT_egg_extinguisher', center: [2.92, 0.36, 0.05], size: [0.55, 0.8, 0.5] }],
    anchorNode: 'Extinguisher_00',
    cameraPose: null,
    hoverStyle: 'emissive',
    panel: null,
    tags: ['easter-egg'],
  },
  {
    id: 'egg-wrench',
    section: 'easter-egg',
    label: 'PIT WRENCH // SPIN',
    ariaLabel: 'Spin pit wrench easter egg',
    hitNodes: ['HIT_egg_wrench'],
    hitBoxes: [{ name: 'HIT_egg_wrench', center: [-0.94, 0.08, 1.45], size: [0.55, 0.25, 0.5] }],
    anchorNode: 'WrenchComb_00',
    cameraPose: null,
    hoverStyle: 'emissive',
    panel: null,
    tags: ['easter-egg'],
  },
  {
    id: 'egg-crates',
    section: 'easter-egg',
    label: 'TOOLBOX // SHAKE',
    ariaLabel: 'Wobble pit toolbox easter egg',
    hitNodes: ['HIT_egg_crates'],
    hitBoxes: [{ name: 'HIT_egg_crates', center: [-3.97, 0.22, 0.15], size: [0.5, 0.45, 0.6] }],
    anchorNode: 'Toolbox_00',
    cameraPose: null,
    hoverStyle: 'emissive',
    panel: null,
    tags: ['easter-egg'],
  },
]

export const STATION_TO_HASH: Partial<Record<StationId, string>> = {
  about: '#about',
  projects: '#projects',
  experience: '#career',
  skills: '#skills',
  contact: '#contact',
  door: '#track',
}

export const EASTER_EGG_COUNT = 3

/**
 * Secondary interactive "toy" props — strictly separate from the 5 main sections and Garage Door.
 * Never open panels, never move the camera, and never affect visited/checklist state.
 */
export const TOY_REGISTRY: ToyEntry[] = [
  {
    id: 'toy-clock',
    label: 'Switch clock',
    ariaLabel: 'Toggle wall clock between analog and digital pit timing',
    hitNodes: ['HIT_toy_clock'],
    hitBoxes: [{ name: 'HIT_toy_clock', center: [-4.95, 2.78, -0.3], size: [0.25, 0.38, 0.65] }],
    anchorNode: 'WallClock_00',
    reaction: 'clockToggle',
    cooldownMs: 600,
  },
  {
    id: 'toy-drill',
    label: 'Rev drill',
    ariaLabel: 'Spin up the cordless drill on the bench',
    hitNodes: ['HIT_toy_drill'],
    hitBoxes: [{ name: 'HIT_toy_drill', center: [-4.71, 1.12, 0.82], size: [0.35, 0.35, 0.4] }],
    anchorNode: 'Drill_00',
    reaction: 'drillSpin',
    cooldownMs: 850,
  },
  {
    id: 'toy-spray',
    label: 'Spray',
    ariaLabel: 'Spray a puff from the lube spray can',
    hitNodes: ['HIT_toy_spray'],
    hitBoxes: [{ name: 'HIT_toy_spray', center: [-4.85, 1.12, 0.25], size: [0.26, 0.34, 0.26] }],
    anchorNode: 'LubeSpray_00',
    reaction: 'sprayPuff',
    cooldownMs: 750,
  },
  {
    id: 'toy-headphones',
    label: 'Nod headset',
    ariaLabel: 'Make the pit headset bob to the beat',
    hitNodes: ['HIT_toy_headphones'],
    hitBoxes: [{ name: 'HIT_toy_headphones', center: [-4.45, 1.15, -1.35], size: [0.32, 0.35, 0.32] }],
    anchorNode: 'PROP_radioBox',
    reaction: 'headphoneBob',
    cooldownMs: 900,
  },
  {
    id: 'toy-toolbox',
    label: 'Open drawers',
    ariaLabel: 'Slide the red tool chest drawers open or shut',
    hitNodes: ['HIT_toy_toolbox'],
    hitBoxes: [{ name: 'HIT_toy_toolbox', center: [-4.76, 1.28, -2.45], size: [0.5, 0.52, 0.82] }],
    anchorNode: 'ToolChest_00',
    reaction: 'drawerCycle',
    cooldownMs: 650,
  },
  {
    id: 'toy-tyre',
    label: 'Roll tyre',
    ariaLabel: 'Spin and roll the loose pit tyre',
    hitNodes: ['HIT_toy_tyre'],
    hitBoxes: [{ name: 'HIT_toy_tyre', center: [-3.92, 0.35, 2.05], size: [0.65, 0.65, 0.65] }],
    anchorNode: 'PROP_tireRack',
    reaction: 'tyreRoll',
    cooldownMs: 950,
  },
  {
    id: 'toy-jackstand',
    label: 'Raise jack',
    ariaLabel: 'Raise or lower the pit jack stand',
    hitNodes: ['HIT_toy_jackstand'],
    hitBoxes: [{ name: 'HIT_toy_jackstand', center: [-2.68, 0.24, -4.1], size: [0.42, 0.55, 0.42] }],
    anchorNode: 'JackStand_00',
    reaction: 'jackToggle',
    cooldownMs: 700,
  },
  {
    id: 'toy-extinguisher',
    label: 'Pull pin',
    ariaLabel: 'Trigger a foam puff from the fire extinguisher',
    hitNodes: ['HIT_toy_extinguisher'],
    hitBoxes: [{ name: 'HIT_toy_extinguisher', center: [2.92, 0.36, 0.05], size: [0.5, 0.78, 0.48] }],
    anchorNode: 'Extinguisher_00',
    reaction: 'foamPuff',
    cooldownMs: 950,
  },
  {
    id: 'toy-wrench',
    label: 'Flip wrench',
    ariaLabel: 'Flip the pit wrench on the garage floor',
    hitNodes: ['HIT_toy_wrench'],
    hitBoxes: [{ name: 'HIT_toy_wrench', center: [-0.94, 0.08, 1.45], size: [0.55, 0.28, 0.5] }],
    anchorNode: 'WrenchComb_00',
    reaction: 'wrenchFlip',
    cooldownMs: 850,
  },
  {
    id: 'toy-stool',
    label: 'Spin it',
    ariaLabel: 'Spin the mechanic stool',
    hitNodes: ['HIT_toy_stool'],
    hitBoxes: [{ name: 'HIT_toy_stool', center: [-3.9, 0.38, -1.55], size: [0.56, 0.76, 0.56] }],
    anchorNode: 'Stool_00',
    reaction: 'stoolSpin',
    cooldownMs: 900,
  },
  {
    id: 'toy-signal',
    label: 'Cycle light',
    ariaLabel: 'Cycle the pit-lane signal light',
    hitNodes: ['HIT_toy_signal'],
    hitBoxes: [{ name: 'HIT_toy_signal', center: [-2.61, 1.35, -4.28], size: [0.38, 0.68, 0.34] }],
    anchorNode: 'PROP_doorHandle',
    reaction: 'signalCycle',
    cooldownMs: 550,
  },
  {
    id: 'toy-cans',
    label: 'Nudge cans',
    ariaLabel: 'Nudge the oil tins and jerrycan',
    hitNodes: ['HIT_toy_cans'],
    hitBoxes: [{ name: 'HIT_toy_cans', center: [2.62, 0.18, -0.39], size: [0.52, 0.42, 0.55] }],
    anchorNode: 'OilTin_00',
    reaction: 'canWobble',
    cooldownMs: 650,
  },
  {
    id: 'toy-corkboard',
    label: 'Peek note',
    ariaLabel: 'Peel back a pinned note on the corkboard',
    hitNodes: ['HIT_toy_corkboard'],
    hitBoxes: [{ name: 'HIT_toy_corkboard', center: [-4.94, 2.12, -2.32], size: [0.22, 0.84, 1.2] }],
    anchorNode: 'PROP_backLeftWall',
    reaction: 'corkPeel',
    cooldownMs: 650,
  },
]
