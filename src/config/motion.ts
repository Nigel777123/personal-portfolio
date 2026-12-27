import type { Transition, Variants } from 'framer-motion'

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1]

export const DURATION = {
  fast: 0.18,
  base: 0.5,
  slow: 0.68,
} as const

export const defaultTransition: Transition = {
  duration: DURATION.base,
  ease: EASE_OUT_EXPO,
}

export const VIEWPORT_ONCE = {
  once: true,
  margin: '-60px',
} as const

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.base, ease: EASE_OUT_EXPO },
  },
}

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: DURATION.fast, ease: 'easeOut' },
  },
}

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: DURATION.base, ease: EASE_OUT_EXPO },
  },
}

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.04,
    },
  },
}

export const reducedMotionFade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.01 } },
}

export const MOTION = {
  ease: {
    expoOut: 'power3.out',
    expoInOut: 'power3.inOut',
    smooth: 'power2.out',
    linear: 'none',
  },
  duration: {
    fast: 0.22,
    base: 0.55,
    slow: 0.85,
    warp: 1.15,
  },
  camera: {
    baseFov: 56,
    maxFov: 72,
    maxRollRad: (2.8 * Math.PI) / 180, // capped under 3 deg for comfort
    parallaxStrength: 0.45,
  },
} as const

export interface SectorMeta {
  id: string
  index: number
  code: string
  label: string
  gear: number
  /** Normalized progress along the 3D camera curve [0..1] */
  curveT: number
}

export const SECTORS: SectorMeta[] = [
  { id: 'home', index: 0, code: 'S01', label: 'Pit Lane', gear: 1, curveT: 0.0 },
  { id: 'about', index: 1, code: 'S02', label: 'The Driver', gear: 2, curveT: 0.24 },
  { id: 'projects', index: 2, code: 'S03', label: 'Garage', gear: 3, curveT: 0.48 },
  { id: 'experience', index: 3, code: 'S04', label: 'Circuit', gear: 5, curveT: 0.74 },
  { id: 'contact', index: 4, code: 'S05', label: 'Podium', gear: 6, curveT: 0.96 },
]
