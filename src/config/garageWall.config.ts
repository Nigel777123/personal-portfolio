/**
 * Single editable config for decorative personal detail on the back-left garage wall
 * (above the tool benches, drill, team radio, and tool chest).
 *
 * Edit any placeholder marked `[ADD ...]` here without touching 3D scene code.
 * Decorative only — never appears in the Mechanic's Checklist or site navigation.
 */

export type PlaqueIcon = 'trophy' | 'medal' | 'certificate'

export interface WallPlaqueItem {
  id: string
  icon: PlaqueIcon
  title: string
  subtitle: string
  date: string
}

export interface CorkEventFlyer {
  kicker: string
  title: string
  subtitle: string
  date: string
}

export interface CorkPhotoSlot {
  /** Optional public image path (e.g. '/images/garage-memory.jpg'). Leave empty for [ADD PHOTO] placeholder. */
  imageUrl: string
  caption: string
}

export interface CorkStickyNote {
  lines: string[]
  signature: string
}

export interface GarageWallConfig {
  /** 'digital' = slim pit-wall LED clock (local time, updates once/min); 'analog' = keeps GLB clock + engraved plate */
  clockMode: 'digital' | 'analog'
  /** Label shown beneath the clock (e.g. 'MUMBAI') */
  clockCity: string
  /** Optional suffix appended to the top banner (name & #number come from src/data/profile.ts) */
  bannerSuffix: string
  /** Optional subtle metallic click SFX when clicking the hanging wrench (OFF by default) */
  toolSoundEnabled: boolean
  /** Center section: 2-3 framed achievement plaques */
  plaques: WallPlaqueItem[]
  /** Right section: lived-in cork/pin board items */
  corkboard: {
    eventFlyer: CorkEventFlyer
    photo: CorkPhotoSlot
    stickyNote: CorkStickyNote
  }
}

export const GARAGE_WALL_CONFIG: GarageWallConfig = {
  clockMode: 'digital',
  clockCity: 'MUMBAI',
  bannerSuffix: '[ADD TAGLINE OR EST. YEAR]',
  toolSoundEnabled: false,
  plaques: [
    {
      id: 'plaque-1',
      icon: 'trophy',
      title: '[ADD ACHIEVEMENT]',
      subtitle: '[ADD HACKATHON OR AWARD]',
      date: '[YYYY]',
    },
    {
      id: 'plaque-2',
      icon: 'medal',
      title: '[ADD ACHIEVEMENT]',
      subtitle: '[ADD COMPETITION OR ROLE]',
      date: '[YYYY]',
    },
    {
      id: 'plaque-3',
      icon: 'certificate',
      title: '[ADD CERTIFICATION]',
      subtitle: '[ADD ISSUER OR MILESTONE]',
      date: '[YYYY]',
    },
  ],
  corkboard: {
    eventFlyer: {
      kicker: 'LIVE SET // CAMPUS FEST',
      title: '[ADD EVENT NAME]',
      subtitle: '[ADD VENUE OR ROLE]',
      date: '[ADD DATE]',
    },
    photo: {
      imageUrl: '',
      caption: '[ADD PHOTO CAPTION]',
    },
    stickyNote: {
      lines: ['[ADD A SHORT', 'PERSONAL NOTE', 'IN YOUR VOICE]'],
      signature: '— NF #19',
    },
  },
}
