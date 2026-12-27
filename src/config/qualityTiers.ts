export type QualityTier = 'low' | 'medium' | 'high'

export interface QualityPreset {
  tier: QualityTier
  dpr: [number, number]
  antialias: boolean
  shadows: boolean
  shadowMapSize: number
  reflectorRes: number // 0 = plain roughness floor (no reflector)
  dustCount: number
  lightShafts: boolean
  postProcessing: boolean
  bloomIntensity: number
  dofEnabled: boolean
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  low: {
    tier: 'low',
    dpr: [1, 1],
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    reflectorRes: 0,
    dustCount: 0,
    lightShafts: false,
    postProcessing: false,
    bloomIntensity: 0,
    dofEnabled: false,
  },
  medium: {
    tier: 'medium',
    dpr: [1, 1.5],
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    reflectorRes: 256,
    dustCount: 45,
    lightShafts: true,
    postProcessing: true,
    bloomIntensity: 0.35,
    dofEnabled: false,
  },
  high: {
    tier: 'high',
    dpr: [1, 2],
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    reflectorRes: 512,
    dustCount: 95,
    lightShafts: true,
    postProcessing: true,
    bloomIntensity: 0.45,
    dofEnabled: true,
  },
}

/** Auto-selects initial quality tier based on device capability, portrait viewport & Reduce Effects */
export function detectInitialQualityTier(reduceEffects: boolean): QualityTier {
  if (reduceEffects || typeof window === 'undefined') return 'low'
  const isPortraitMobile = window.innerWidth < 768
  const cores = navigator.hardwareConcurrency ?? 4
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8
  if (isPortraitMobile) return cores >= 6 && mem >= 4 ? 'medium' : 'low'
  if (cores >= 8 && mem >= 8) return 'high'
  if (cores >= 4 && mem >= 4) return 'medium'
  return 'low'
}
