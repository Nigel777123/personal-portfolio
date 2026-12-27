import { useFrame } from '@react-three/fiber'
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  LUT,
  Noise,
  SMAA,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing'
import { BlendFunction, Effect, ToneMappingMode } from 'postprocessing'
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react'
import {
  ClampToEdgeWrapping,
  Color,
  Data3DTexture,
  FloatType,
  LinearFilter,
  RGBAFormat,
  Uniform,
  Vector2,
} from 'three'
import {
  GARAGE_LUT_URL,
  getColorGrading,
  useColorGrading,
} from '../../config/colorGrading'
import type { QualityPreset } from '../../config/qualityTiers'
import { garageFlags, garageRig } from '../../state/garageStore'

/**
 * Custom Lift / Gamma / Gain + selective red-desaturation filmic color grade shader.
 * Used directly on MEDIUM tier (and on HIGH tier if LUT is toggled off in ?debug=1).
 * All parameters are updated via uniforms in useFrame — zero React re-renders per frame.
 */
const LIFT_GAMMA_GAIN_FRAGMENT = /* glsl */ `
uniform float uContrast;
uniform float uSaturation;
uniform float uRedSaturation;
uniform float uBlackLift;
uniform vec3 uShadowTint;
uniform float uShadowStrength;
uniform vec3 uHighlightTint;
uniform float uHighlightStrength;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = clamp(inputColor.rgb, 0.0, 1.0);

  // 1) Lift blacks slightly so shadow detail is never crushed
  c = c * (1.0 - uBlackLift) + vec3(uBlackLift);

  // 2) Contrast around 0.5 pivot
  c = clamp((c - 0.5) * (1.0 + uContrast) + 0.5, 0.0, 1.0);

  // 3) Cool shadows / warm highlights split-toning
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float shadowMask = pow(clamp(1.0 - luma, 0.0, 1.0), 1.6);
  float highlightMask = pow(clamp(luma, 0.0, 1.0), 1.6);

  c = mix(c, c * (vec3(0.75) + uShadowTint * 0.85) + uShadowTint * 0.12, shadowMask * uShadowStrength);
  c = mix(c, c * uHighlightTint, highlightMask * uHighlightStrength);

  // 4) Overall saturation + selective red desaturation (preserves lime accents, prevents red clip)
  float luma2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float redDominance = clamp((c.r - max(c.g, c.b)) * 2.2, 0.0, 1.0);
  float effectiveSat = uSaturation + uRedSaturation * redDominance;
  c = mix(vec3(luma2), c, effectiveSat);

  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}
`

class LiftGammaGainEffectImpl extends Effect {
  constructor() {
    const cfg = getColorGrading()
    const shadowCol = new Color(cfg.shadowTint)
    const highCol = new Color(cfg.highlightTint)
    super('LiftGammaGainEffect', LIFT_GAMMA_GAIN_FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform<unknown>>([
        ['uContrast', new Uniform(cfg.contrast)],
        ['uSaturation', new Uniform(cfg.saturation)],
        ['uRedSaturation', new Uniform(cfg.redSaturation)],
        ['uBlackLift', new Uniform(cfg.blackLift)],
        ['uShadowTint', new Uniform(shadowCol)],
        ['uShadowStrength', new Uniform(cfg.shadowStrength)],
        ['uHighlightTint', new Uniform(highCol)],
        ['uHighlightStrength', new Uniform(cfg.highlightStrength)],
      ]),
    })
  }

  syncFromConfig() {
    const cfg = getColorGrading()
    const u = this.uniforms
    ;(u.get('uContrast') as Uniform<number>).value = cfg.contrast
    ;(u.get('uSaturation') as Uniform<number>).value = cfg.saturation
    ;(u.get('uRedSaturation') as Uniform<number>).value = cfg.redSaturation
    ;(u.get('uBlackLift') as Uniform<number>).value = cfg.blackLift
    ;(u.get('uShadowTint') as Uniform<Color>).value.set(cfg.shadowTint)
    ;(u.get('uShadowStrength') as Uniform<number>).value = cfg.shadowStrength
    ;(u.get('uHighlightTint') as Uniform<Color>).value.set(cfg.highlightTint)
    ;(u.get('uHighlightStrength') as Uniform<number>).value = cfg.highlightStrength
  }
}

const LiftGammaGain = forwardRef<LiftGammaGainEffectImpl>(function LiftGammaGain(_, ref) {
  const effect = useMemo(() => new LiftGammaGainEffectImpl(), [])

  useEffect(() => {
    return () => {
      effect.dispose()
    }
  }, [effect])

  useFrame(() => {
    effect.syncFromConfig()
  })

  return <primitive ref={ref} object={effect} />
})

/** Parses a standard Adobe `.cube` 3D LUT into a Three.js Data3DTexture */
function parseCubeLut(text: string): Data3DTexture | null {
  const lines = text.split(/\r?\n/)
  let size = 0
  const values: number[] = []

  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10)
      continue
    }
    if (line.startsWith('TITLE') || line.startsWith('DOMAIN_')) continue
    const parts = line.split(/\s+/)
    if (parts.length >= 3) {
      const r = Number(parts[0])
      const g = Number(parts[1])
      const b = Number(parts[2])
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        values.push(r, g, b, 1.0)
      }
    }
  }

  if (size <= 0 || values.length !== size * size * size * 4) return null

  const data = new Float32Array(values)
  const tex = new Data3DTexture(data, size, size, size)
  tex.format = RGBAFormat
  tex.type = FloatType
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.wrapS = ClampToEdgeWrapping
  tex.wrapT = ClampToEdgeWrapping
  tex.wrapR = ClampToEdgeWrapping
  tex.unpackAlignment = 1
  tex.needsUpdate = true
  return tex
}

/**
 * Whole-scene post-processing & filmic color grading pipeline:
 * - HIGH:   SMAA + HDR Bloom + ACES Filmic + 3D .cube LUT (or live Lift/Gamma/Gain) + Vignette + Film Grain + subtle velocity-scaled CA
 * - MEDIUM: SMAA + HDR Bloom + ACES Filmic + Lift/Gamma/Gain shader + Vignette
 * - LOW / Reduce effects: Skips EffectComposer completely; relies on native ACES Filmic tone mapping + exposure.
 */
export function GaragePostProcessing({ preset }: { preset: QualityPreset }) {
  const grading = useColorGrading()
  const [lutTex, setLutTex] = useState<Data3DTexture | null>(null)
  const caOffset = useMemo(() => new Vector2(grading.chromaticAberration, grading.chromaticAberration), [grading.chromaticAberration])
  const caOffsetRef = useRef(caOffset)
  const prevCamRef = useRef({ px: garageRig.px, pz: garageRig.pz })

  useEffect(() => {
    caOffsetRef.current = caOffset
  }, [caOffset])

  // Load 17^3 .cube LUT only on High tier when LUT mode is enabled
  const shouldLoadLut = preset.tier === 'high' && preset.postProcessing && !garageFlags.reduceMotion && grading.useLutOnHigh

  useEffect(() => {
    if (!shouldLoadLut) return
    let cancelled = false
    let loadedTex: Data3DTexture | null = null

    fetch(GARAGE_LUT_URL)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('LUT fetch failed'))))
      .then((text) => {
        if (cancelled) return
        const tex = parseCubeLut(text)
        if (tex) {
          loadedTex = tex
          setLutTex(tex)
        }
      })
      .catch(() => {
        // Silently fall back to LiftGammaGainEffect shader
      })

    return () => {
      cancelled = true
      if (loadedTex) {
        loadedTex.dispose()
      }
      setLutTex(null)
    }
  }, [shouldLoadLut])

  // Sync renderer exposure & subtle velocity-scaled chromatic aberration without React re-renders
  useFrame((state, delta) => {
    const cfg = getColorGrading()
    const targetExp = cfg.exposure
    if (Math.abs(state.gl.toneMappingExposure - targetExp) > 0.001) {
      state.gl.toneMappingExposure = targetExp
    }

    if (preset.tier === 'high') {
      const dt = Math.max(0.001, Math.min(delta, 0.05))
      const dx = garageRig.px - prevCamRef.current.px
      const dz = garageRig.pz - prevCamRef.current.pz
      prevCamRef.current.px = garageRig.px
      prevCamRef.current.pz = garageRig.pz
      const speed = Math.hypot(dx, dz) / dt
      const velBoost = Math.min(0.0007, speed * 0.00018)
      const amount = cfg.chromaticAberration + velBoost
      caOffsetRef.current.set(amount, amount * 0.85)
    }
  })

  if (!preset.postProcessing || garageFlags.reduceMotion) {
    return null
  }

  const isHigh = preset.tier === 'high'
  const useLut = isHigh && grading.useLutOnHigh && lutTex !== null

  if (isHigh) {
    return (
      <EffectComposer multisampling={0}>
        <SMAA />
        <Bloom
          mipmapBlur
          luminanceThreshold={grading.bloomThreshold}
          intensity={grading.bloomIntensity}
          radius={grading.bloomRadius}
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        {useLut ? (
          <LUT lut={lutTex} tetrahedralInterpolation />
        ) : (
          <LiftGammaGain />
        )}
        <Vignette offset={grading.vignetteOffset} darkness={grading.vignetteDarkness} />
        <Noise
          premultiply
          opacity={grading.grainOpacity}
          blendFunction={BlendFunction.SOFT_LIGHT}
        />
        <ChromaticAberration
          offset={caOffset}
          radialModulation={false}
          modulationOffset={0}
        />
      </EffectComposer>
    )
  }

  // Medium tier: SMAA + Bloom + ACES Filmic + Lift/Gamma/Gain + Vignette (no grain/CA/LUT)
  return (
    <EffectComposer multisampling={0}>
      <SMAA />
      <Bloom
        mipmapBlur
        luminanceThreshold={grading.bloomThreshold}
        intensity={grading.bloomIntensity}
        radius={grading.bloomRadius}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <LiftGammaGain />
      <Vignette offset={grading.vignetteOffset} darkness={grading.vignetteDarkness} />
    </EffectComposer>
  )
}
