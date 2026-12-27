import { useSyncExternalStore } from 'react'

/**
 * Single tunable scene color-grading & post-processing config for the 3D Pit Garage.
 * Committed defaults are calibrated for filmic F1 pit-bay realism without hurting DOM HUD contrast.
 * Live-tunable under `?debug=1` via GarageDebugOverlay.
 */
export interface ColorGradingConfig {
  exposure: number
  contrast: number // +0.08 = +8%
  saturation: number // 0.92
  redSaturation: number // -0.08 = -8% on reds to stop clipping
  shadowTint: string // #0b1a24
  shadowStrength: number // 0.12
  highlightTint: string // #ffe6c9
  highlightStrength: number // 0.08
  blackLift: number // 0.02
  bloomThreshold: number // 0.85
  bloomIntensity: number // 0.35
  bloomRadius: number // 0.6
  vignetteOffset: number // 0.3
  vignetteDarkness: number // 0.55
  grainOpacity: number // 0.035 (3.5%)
  chromaticAberration: number // 0.0006
  useLutOnHigh: boolean
}

export const DEFAULT_COLOR_GRADING: ColorGradingConfig = {
  exposure: 1.05,
  contrast: 0.08,
  saturation: 0.92,
  redSaturation: -0.08,
  shadowTint: '#0b1a24',
  shadowStrength: 0.12,
  highlightTint: '#ffe6c9',
  highlightStrength: 0.08,
  blackLift: 0.02,
  bloomThreshold: 0.85,
  bloomIntensity: 0.35,
  bloomRadius: 0.6,
  vignetteOffset: 0.3,
  vignetteDarkness: 0.55,
  grainOpacity: 0.035,
  chromaticAberration: 0.0006,
  useLutOnHigh: true,
}

export const GARAGE_LUT_URL = '/luts/f1_garage_grade.cube'

let gradingState: ColorGradingConfig = { ...DEFAULT_COLOR_GRADING }
const listeners = new Set<() => void>()

export function getColorGrading(): ColorGradingConfig {
  return gradingState
}

export function setColorGrading(patch: Partial<ColorGradingConfig>) {
  gradingState = { ...gradingState, ...patch }
  listeners.forEach((fn) => fn())
}

export function resetColorGrading() {
  gradingState = { ...DEFAULT_COLOR_GRADING }
  listeners.forEach((fn) => fn())
}

export function useColorGrading(): ColorGradingConfig {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getColorGrading,
    getColorGrading,
  )
}
