import { Text } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  RepeatWrapping,
  Shape,
  SpotLight,
  SRGBColorSpace,
} from 'three'
import type { QualityPreset, QualityTier } from '../../config/qualityTiers'
import { GARAGE_FLOOR_Y, LIVING_DOOR_SPEC } from '../../config/scene.layout'
import { getDriverProfile, type DriverProfile } from '../../data/profile'
import { flyTo } from '../../state/garageActions'
import { setGarageLabel } from '../../state/garageCursorLabel'
import { garageFlags, getGarageState, setGarageState, useGarage } from '../../state/garageStore'

/** Optional Web Audio mechanical door rumble (OFF by default, only after user gesture) */
function playDoorMotorSfx(enabled: boolean, opening: boolean) {
  if (!enabled || typeof window === 'undefined') return
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(opening ? 62 : 76, ctx.currentTime)
    osc.frequency.linearRampToValueAtTime(opening ? 88 : 54, ctx.currentTime + 1.8)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.025, ctx.currentTime + 0.15)
    gain.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 1.7)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.1)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 2.15)
    osc.onended = () => ctx.close().catch(() => {})
  } catch {
    // ignore
  }
}

/** Optional Web Audio passing F1 car whoosh (OFF by default) */
function playPassingWhooshSfx(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(340, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(115, ctx.currentTime + 0.75)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.032, ctx.currentTime + 0.25)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.85)
    osc.onended = () => ctx.close().catch(() => {})
  } catch {
    // ignore
  }
}

/** Chamfered/bevelled horizontal slat geometry so seams are real 3D geometry (no 1px line moiré) */
function createBevelledSlatGeometry(width: number, height: number, depth: number): ExtrudeGeometry {
  const hw = depth * 0.5
  const hh = height * 0.5
  const ch = Math.min(0.012, height * 0.08)

  const shape = new Shape()
  shape.moveTo(-hw + ch, -hh)
  shape.lineTo(hw - ch, -hh)
  shape.lineTo(hw, -hh + ch)
  shape.lineTo(hw, hh - ch)
  shape.lineTo(hw - ch, hh)
  shape.lineTo(-hw + ch, hh)
  shape.lineTo(-hw, hh - ch)
  shape.lineTo(-hw, -hh + ch)
  shape.closePath()

  const geo = new ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 1,
  })
  // Rotate so extrusion axis runs along X, centered at origin
  geo.rotateY(Math.PI / 2)
  geo.translate(-width * 0.5, 0, 0)
  geo.computeVertexNormals()
  return geo
}

/** Brushed aluminium anisotropic roughness map (0.45..0.60) + subtle scuff variation */
function createAluminiumRoughnessMap(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgb(132,132,132)'
  ctx.fillRect(0, 0, 512, 128)
  for (let y = 0; y < 128; y += 2) {
    const v = 116 + Math.round(((Math.sin(y * 2.1) + 1) * 0.5) * 34)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(0, y, 512, 2)
  }
  // Soft top/bottom AO darkening inside slat bevel
  const ao = ctx.createLinearGradient(0, 0, 0, 128)
  ao.addColorStop(0, 'rgba(180,180,180,0.45)')
  ao.addColorStop(0.14, 'rgba(180,180,180,0)')
  ao.addColorStop(0.86, 'rgba(180,180,180,0)')
  ao.addColorStop(1, 'rgba(180,180,180,0.45)')
  ctx.fillStyle = ao
  ctx.fillRect(0, 0, 512, 128)

  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

/** Subtle horizontal rib profile normal map for brushed aluminium slats */
function createSlatNormalMap(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  for (let y = 0; y < 128; y += 1) {
    const t = y / 128
    const slope =
      t < 0.09 ? -0.55 : t > 0.91 ? 0.55 : Math.sin(t * Math.PI * 4) * 0.22
    const g = Math.round((0.5 + slope * 0.44) * 255)
    ctx.fillStyle = `rgb(128,${g},246)`
    ctx.fillRect(0, y, 64, 1)
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

interface DoorLiveryMaps {
  albedo: CanvasTexture
  roughness: CanvasTexture
  metalness: CanvasTexture
}

/**
 * Tiered vector-rendered PBR livery maps (4096x2048 high / 2048x1024 medium / 1024x512 low):
 * - Separate albedo, roughness & metalness channels:
 *   - Glossy deeper print-red vinyl (#C8102E, roughness 0.25) with subtle edge wear
 *   - Matte carbon-black "19" numeral & "NF" mark (roughness 0.70)
 *   - Worn-paint bottom hazard stripes (roughness 0.60 with edge chipping)
 *   - High-specular retroreflective edge tape strips (roughness 0.14, metalness 0.85)
 *   - Subtle bottom dirt/dust gradient & baked gap AO bands (minimum 3 texels wide, zero 1px moiré)
 * - Strictly aligned inside slat bands (no text crossing slat seams).
 */
function createDoorLiveryPBR(
  tier: QualityTier,
  profile: DriverProfile,
  maxAniso: number,
): DoorLiveryMaps {
  const W = tier === 'high' ? 4096 : tier === 'medium' ? 2048 : 1024
  const H = W / 2
  const s = W / 2048 // scale factor relative to 2048x1024 design space

  const cAlb = document.createElement('canvas')
  const cRough = document.createElement('canvas')
  const cMetal = document.createElement('canvas')
  cAlb.width = cRough.width = cMetal.width = W
  cAlb.height = cRough.height = cMetal.height = H

  const alb = cAlb.getContext('2d')!
  const rgh = cRough.getContext('2d')!
  const met = cMetal.getContext('2d')!

  // Default PBR values: transparent albedo, aluminium-like roughness (0.52), metalness (0.7)
  alb.clearRect(0, 0, W, H)
  rgh.fillStyle = 'rgb(133,133,133)'
  rgh.fillRect(0, 0, W, H)
  met.fillStyle = 'rgb(178,178,178)'
  met.fillRect(0, 0, W, H)

  const slatH = H / LIVING_DOOR_SPEC.slatCount

  // 1) Sweeping diagonal deeper print-red vinyl (#C8102E) + thin volt-lime edge
  const drawStripePath = (ctx: CanvasRenderingContext2D, x0: number, x1: number, x2: number, x3: number) => {
    ctx.beginPath()
    ctx.moveTo(W * x0, H)
    ctx.lineTo(W * x1, H)
    ctx.lineTo(W * x2, 0)
    ctx.lineTo(W * x3, 0)
    ctx.closePath()
  }

  // Glossy red vinyl (roughness 0.25 -> 64, metalness 0.12 -> 31)
  drawStripePath(alb, 0.58, 0.72, 0.94, 0.8)
  alb.fillStyle = 'rgba(200, 16, 46, 0.92)'
  alb.fill()
  drawStripePath(rgh, 0.58, 0.72, 0.94, 0.8)
  rgh.fillStyle = 'rgb(64,64,64)'
  rgh.fill()
  drawStripePath(met, 0.58, 0.72, 0.94, 0.8)
  met.fillStyle = 'rgb(30,30,30)'
  met.fill()

  // Thin volt-lime accent edge (at least 4+ texels wide)
  drawStripePath(alb, 0.556, 0.57, 0.79, 0.776)
  alb.fillStyle = 'rgba(212, 255, 0, 0.92)'
  alb.fill()
  drawStripePath(rgh, 0.556, 0.57, 0.79, 0.776)
  rgh.fillStyle = 'rgb(72,72,72)'
  rgh.fill()

  // Subtle edge wear / scuffs on vinyl stripe (high & medium tiers)
  if (tier !== 'low') {
    alb.fillStyle = 'rgba(210, 215, 222, 0.14)'
    for (let i = 0; i < 36; i += 1) {
      const sy = ((i * 83) % (H - 120 * s)) + 60 * s
      const frac = 1 - sy / H
      const sx = W * (0.58 + frac * 0.22) + ((i * 47) % 140) * s
      alb.fillRect(sx, sy, (16 + (i % 24)) * s, 3 * s)
    }
  }

  // 2) Large matte carbon-black numeral ("19") with deeper print-red outline (lower-left slats 2..5)
  const numText = profile.number
  const numFont = `900 ${Math.round(310 * s)}px "Orbitron", ui-sans-serif, sans-serif`
  const numX = 148 * s
  const numY = H - slatH * 1.45

  alb.save()
  alb.font = numFont
  alb.lineWidth = Math.max(6, 10 * s)
  alb.strokeStyle = '#C8102E'
  alb.fillStyle = '#12141a'
  alb.strokeText(numText, numX, numY)
  alb.fillText(numText, numX, numY)
  alb.restore()

  // Matte black roughness (0.70 -> 178) & low metalness (0.08 -> 20) for numeral
  rgh.save()
  rgh.font = numFont
  rgh.fillStyle = 'rgb(178,178,178)'
  rgh.fillText(numText, numX, numY)
  rgh.restore()
  met.save()
  met.font = numFont
  met.fillStyle = 'rgb(20,20,20)'
  met.fillText(numText, numX, numY)
  met.restore()

  // 3) Small mono stencil strictly inside a single slat band (slat #1, 12px-equiv padding)
  const stencilBandTop = H - slatH * 2
  const stencilBaseline = stencilBandTop + slatH * 0.64
  alb.fillStyle = '#14171f'
  alb.font = `700 ${Math.round(28 * s)}px "JetBrains Mono", monospace`
  alb.fillText(`${profile.bay} // ${profile.team}`, 152 * s, stencilBaseline)

  // 4) Retroreflective edge safety tape strips (high specular: roughness 0.14 -> 36, metalness 0.85 -> 218)
  const tapeW = 24 * s
  const tapePad = 24 * s
  for (let i = 1; i < LIVING_DOOR_SPEC.slatCount - 1; i += 1) {
    const ty = H - (i + 1) * slatH + slatH * 0.16
    const th = slatH * 0.68
    const color = i % 2 === 0 ? 'rgba(200, 16, 46, 0.9)' : 'rgba(240, 244, 248, 0.9)'
    alb.fillStyle = color
    alb.fillRect(tapePad, ty, tapeW, th)
    alb.fillRect(W - tapePad - tapeW, ty, tapeW, th)

    rgh.fillStyle = 'rgb(36,36,36)'
    rgh.fillRect(tapePad, ty, tapeW, th)
    rgh.fillRect(W - tapePad - tapeW, ty, tapeW, th)

    met.fillStyle = 'rgb(218,218,218)'
    met.fillRect(tapePad, ty, tapeW, th)
    met.fillRect(W - tapePad - tapeW, ty, tapeW, th)
  }

  // 5) Worn-paint hazard stripes strictly inside bottom slat (slat 0, roughness 0.60 -> 153)
  const hazTop = H - slatH + 12 * s
  const hazH = slatH - 24 * s
  alb.save()
  alb.beginPath()
  alb.rect(62 * s, hazTop, W - 124 * s, hazH)
  alb.clip()
  alb.fillStyle = '#13161c'
  alb.fillRect(62 * s, hazTop, W - 124 * s, hazH)
  alb.fillStyle = 'rgba(212, 255, 0, 0.82)'
  const step = 88 * s
  for (let x = -120 * s; x < W + 120 * s; x += step) {
    alb.beginPath()
    alb.moveTo(x, hazTop + hazH)
    alb.lineTo(x + 38 * s, hazTop + hazH)
    alb.lineTo(x + 82 * s, hazTop)
    alb.lineTo(x + 44 * s, hazTop)
    alb.closePath()
    alb.fill()
  }
  // Subtle paint chipping along hazard top edge
  alb.fillStyle = 'rgba(185, 192, 200, 0.32)'
  for (let i = 0; i < 48; i += 1) {
    const cx = (68 + ((i * 89) % 1900)) * s
    alb.fillRect(cx, hazTop + (i % 5) * 2 * s, (8 + (i % 14)) * s, 4 * s)
  }
  alb.restore()

  rgh.fillStyle = 'rgb(153,153,153)'
  rgh.fillRect(62 * s, hazTop, W - 124 * s, hazH)
  met.fillStyle = 'rgb(45,45,45)'
  met.fillRect(62 * s, hazTop, W - 124 * s, hazH)

  // 6) Subtle bottom dirt/dust gradient (slats 0..2)
  const dirt = alb.createLinearGradient(0, H - slatH * 2.4, 0, H)
  dirt.addColorStop(0, 'rgba(18, 16, 14, 0)')
  dirt.addColorStop(1, 'rgba(18, 16, 14, 0.28)')
  alb.fillStyle = dirt
  alb.fillRect(0, H - slatH * 2.4, W, slatH * 2.4)

  // 7) Soft baked AO bands at slat seams (3-5 texels wide, zero 1px aliasing/moiré)
  const aoBandH = Math.max(4, Math.round(7 * s))
  for (let i = 1; i < LIVING_DOOR_SPEC.slatCount; i += 1) {
    const sy = Math.round(i * slatH)
    const g = alb.createLinearGradient(0, sy - aoBandH, 0, sy + aoBandH)
    g.addColorStop(0, 'rgba(4,6,10,0)')
    g.addColorStop(0.5, 'rgba(4,6,10,0.72)')
    g.addColorStop(1, 'rgba(4,6,10,0)')
    alb.fillStyle = g
    alb.fillRect(0, sy - aoBandH, W, aoBandH * 2)
  }

  const finalize = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new CanvasTexture(canvas)
    if (isColor) tex.colorSpace = SRGBColorSpace
    tex.anisotropy = Math.min(16, maxAniso)
    tex.generateMipmaps = true
    tex.minFilter = LinearMipmapLinearFilter
    tex.magFilter = LinearFilter
    tex.needsUpdate = true
    return tex
  }

  return {
    albedo: finalize(cAlb, true),
    roughness: finalize(cRough, false),
    metalness: finalize(cMetal, false),
  }
}

/**
 * Soft frosted daylight window canvas:
 * - Warm white bottom (#f4f0e8) -> cool pale overcast blue top (#bfd3e6), low saturation
 * - Blurred noise frosting + faint distant exterior pit-wall/grandstand silhouette shapes
 * - Passing F1 car silhouette + headlight streak & optional LED ticker mode
 */
function renderFrostedWindowCanvas(
  ctx: CanvasRenderingContext2D,
  passX: number,
  flickerDip: number,
  tickerMode: boolean,
  tickerOffset: number,
  highDetail: boolean,
) {
  const W = 1024
  const H = 192

  if (tickerMode) {
    ctx.fillStyle = '#070a10'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(212, 255, 0, 0.12)'
    for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 2)
    ctx.fillStyle = '#d4ff00'
    ctx.font = '800 56px "JetBrains Mono", monospace'
    const msg = 'NF RACING  //  SYSTEM ONLINE  //  PIT ENTRY OPEN  //  '
    const tw = Math.max(400, ctx.measureText(msg).width)
    const ox = -(tickerOffset % tw)
    ctx.fillText(msg, ox, 116)
    ctx.fillText(msg, ox + tw, 116)
    return
  }

  // Low-saturation soft frosted daylight gradient (warm white bottom -> pale cool blue top)
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#bfd3e6')
  grad.addColorStop(0.52, '#e2e9f0')
  grad.addColorStop(1, '#f4f0e8')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Faint blurred exterior track structures (grandstand roof, catch-fence posts) seen through frosted glass
  ctx.save()
  ctx.fillStyle = 'rgba(72, 86, 104, 0.14)'
  ctx.fillRect(0, H * 0.56, W, H * 0.24)
  ctx.fillStyle = 'rgba(52, 64, 80, 0.12)'
  for (let x = 60; x < W; x += 140) {
    ctx.fillRect(x, H * 0.24, 18, H * 0.56)
  }
  ctx.fillRect(0, H * 0.22, W, 14)
  ctx.restore()

  // Soft frosted glass diffusion grain
  if (highDetail) {
    for (let i = 0; i < 84; i += 1) {
      const rx = (i * 173) % W
      const ry = (i * 59) % H
      const rw = 36 + ((i * 41) % 110)
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(140,158,176,0.06)'
      ctx.fillRect(rx, ry, rw, 12)
    }
  }

  // Passing car silhouette + bright headlight streak behind the frosted glass
  if (passX > -0.35 && passX < 1.35) {
    const cx = passX * W
    const sil = ctx.createRadialGradient(cx, H * 0.64, 12, cx, H * 0.64, 170)
    sil.addColorStop(0, 'rgba(14, 18, 26, 0.72)')
    sil.addColorStop(0.55, 'rgba(20, 26, 36, 0.38)')
    sil.addColorStop(1, 'rgba(20, 26, 36, 0)')
    ctx.fillStyle = sil
    ctx.fillRect(0, 0, W, H)

    const streak = ctx.createLinearGradient(cx - 210, 0, cx + 100, 0)
    streak.addColorStop(0, 'rgba(255,250,240,0)')
    streak.addColorStop(0.65, 'rgba(255,248,232,0.58)')
    streak.addColorStop(0.85, 'rgba(255,255,255,0.88)')
    streak.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = streak
    ctx.fillRect(cx - 210, H * 0.44, 310, 28)
  }

  if (flickerDip > 0.005) {
    ctx.fillStyle = `rgba(12, 16, 22, ${flickerDip.toFixed(3)})`
    ctx.fillRect(0, 0, W, H)
  }

  // Subtle fresnel/inner frame glow vignette
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)'
  ctx.lineWidth = 10
  ctx.strokeRect(5, 5, W - 10, H - 10)
}

/** 4-window soft gobo/cookie texture for floor light spill */
function createWindowGoboTexture(): CanvasTexture {
  const W = 512
  const H = 256
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, W, H)

  ctx.filter = 'blur(12px)'
  ctx.fillStyle = '#e8eef5'
  const gap = 24
  const padX = 36
  const winW = (W - padX * 2 - gap * 3) / 4
  for (let i = 0; i < 4; i += 1) {
    const x = padX + i * (winW + gap)
    ctx.fillRect(x, 78, winW, 100)
  }
  ctx.filter = 'none'

  const tex = new CanvasTexture(canvas)
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** Outside pit-lane + overcast race-day sky horizon backdrop */
function createOutsideBackdropTexture(): CanvasTexture {
  const W = 1024
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.58)
  sky.addColorStop(0, '#8ba8c7')
  sky.addColorStop(0.55, '#cad9e8')
  sky.addColorStop(1, '#f0eee8')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H * 0.58)

  ctx.fillStyle = '#2d333f'
  ctx.fillRect(0, H * 0.48, W, H * 0.12)
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(0, H * 0.56, W, 8)
  ctx.fillStyle = '#e2e8f0'
  ctx.fillRect(0, H * 0.575, W, 10)

  const road = ctx.createLinearGradient(0, H * 0.6, 0, H)
  road.addColorStop(0, '#2a2d34')
  road.addColorStop(1, '#181a20')
  ctx.fillStyle = road
  ctx.fillRect(0, H * 0.6, W, H * 0.4)

  ctx.fillStyle = 'rgba(245, 245, 245, 0.7)'
  ctx.fillRect(0, H * 0.72, W, 6)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function LivingRollerDoor({ preset }: { preset: QualityPreset }) {
  const gl = useThree((s) => s.gl)
  const { active, doorOpen, doorSound, doorTicker } = useGarage()
  const isOpenTarget = doorOpen || active === 'door'
  const profile = useMemo(() => getDriverProfile(), [])

  const {
    width,
    height,
    slatCount,
    slatDepth,
    slatGap,
    wallZ: worldWallZ,
    headerHeight,
    railWidth,
    windowSlatIndex,
    windowCount,
    windowWidth,
    windowHeight,
  } = LIVING_DOOR_SPEC

  const wallZ = 0
  const slatStepY = height / slatCount
  const slatBodyH = slatStepY - slatGap

  const slatGeo = useMemo(
    () => createBevelledSlatGeometry(width, slatBodyH, slatDepth),
    [width, slatBodyH, slatDepth],
  )
  const roughnessMap = useMemo(() => createAluminiumRoughnessMap(), [])
  const normalMap = useMemo(() => createSlatNormalMap(), [])
  const liveryMaps = useMemo(
    () => createDoorLiveryPBR(preset.tier, profile, gl.capabilities.getMaxAnisotropy()),
    [preset.tier, profile, gl],
  )
  const liveryMapsRef = useRef(liveryMaps)
  useEffect(() => {
    liveryMapsRef.current = liveryMaps
  }, [liveryMaps])
  const goboTex = useMemo(() => createWindowGoboTexture(), [])
  const outsideTex = useMemo(() => createOutsideBackdropTexture(), [])

  const slatMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#c6cbd2',
        metalness: 0.72,
        roughness: 0.52,
        roughnessMap,
        normalMap,
        envMapIntensity: preset.tier === 'high' ? 1.4 : 1.0,
      }),
    [roughnessMap, normalMap, preset.tier],
  )

  const winAsset = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 192
    const ctx = canvas.getContext('2d')!
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.minFilter = LinearFilter
    texture.magFilter = LinearFilter
    renderFrostedWindowCanvas(ctx, -1, 0, false, 0, preset.tier !== 'low')
    texture.needsUpdate = true
    return { canvas, ctx, texture }
  }, [preset.tier])

  const winAssetRef = useRef(winAsset)
  useEffect(() => {
    winAssetRef.current = winAsset
    return () => winAsset.texture.dispose()
  }, [winAsset])

  useEffect(() => {
    return () => {
      slatGeo.dispose()
      slatMat.dispose()
      roughnessMap.dispose()
      normalMap.dispose()
      liveryMaps.albedo.dispose()
      liveryMaps.roughness.dispose()
      liveryMaps.metalness.dispose()
      goboTex.dispose()
      outsideTex.dispose()
    }
  }, [slatGeo, slatMat, roughnessMap, normalMap, liveryMaps, goboTex, outsideTex])

  const slatsRef = useRef<InstancedMesh>(null)
  const windowRowRef = useRef<Group>(null)
  const liveryMeshRef = useRef<Mesh>(null)
  const handleRef = useRef<Group>(null)
  const handleMatRef = useRef<MeshStandardMaterial>(null)
  const goboLightRef = useRef<SpotLight>(null)
  const floodLightRef = useRef<SpotLight>(null)
  const goboTargetRef = useRef<Object3D>(null)
  const floorDecalRef = useRef<Mesh>(null)
  const shaftsRef = useRef<Group>(null)
  const signalRedRef = useRef<MeshStandardMaterial>(null)
  const signalGreenRef = useRef<MeshStandardMaterial>(null)
  const signalHaloRef = useRef<Mesh>(null)
  const signalLightRef = useRef<PointLight>(null)
  const motorLedRef = useRef<MeshStandardMaterial>(null)

  const hoveredRef = useRef(false)
  const downRef = useRef({ t: 0, x: 0, y: 0 })
  const animRef = useRef({
    slatP: new Float32Array(slatCount),
    openAmount: 0,
    timeline: null as gsap.core.Timeline | null,
    dummy: new Object3D(),
    nextPassIn: 8,
    passing: false,
    passProgress: -0.4,
    tickerOffset: 0,
    winDrawAcc: 0,
  })

  // Apply subtle per-slat tone variation so slats never look copy-pasted
  useEffect(() => {
    const inst = slatsRef.current
    if (!inst) return
    const c = new Color()
    for (let i = 0; i < slatCount; i += 1) {
      const shade = 0.94 + ((i * 37) % 11) * 0.01 - (i < 2 ? 0.04 : 0)
      c.setRGB(shade, shade * 1.005, shade * 1.015)
      inst.setColorAt(i, c)
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
  }, [slatCount])

  useEffect(() => {
    if (goboLightRef.current && goboTargetRef.current) {
      goboLightRef.current.target = goboTargetRef.current
    }
    if (floodLightRef.current && goboTargetRef.current) {
      floodLightRef.current.target = goboTargetRef.current
    }
  }, [])

  // Staggered 2.2s GSAP roll-up / close animation
  useEffect(() => {
    const a = animRef.current
    a.timeline?.kill()

    const target = isOpenTarget ? 1 : 0
    if (garageFlags.reduceMotion) {
      a.slatP.fill(target)
      a.openAmount = target
      return
    }

    playDoorMotorSfx(doorSound, isOpenTarget)

    const tl = gsap.timeline()
    const proxies = Array.from({ length: slatCount }, (_, i) => ({ v: a.slatP[i] }))
    proxies.forEach((proxy, i) => {
      const order = isOpenTarget ? i : slatCount - 1 - i
      tl.to(
        proxy,
        {
          v: target,
          duration: 1.65,
          ease: 'power2.inOut',
          onUpdate: () => {
            a.slatP[i] = proxy.v
          },
        },
        order * 0.048,
      )
    })
    tl.to(a, { openAmount: target, duration: 2.15, ease: 'power2.inOut' }, 0)
    a.timeline = tl

    return () => {
      tl.kill()
    }
  }, [isOpenTarget, slatCount, doorSound])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const a = animRef.current
    const reduced = garageFlags.reduceMotion
    const hidden = typeof document !== 'undefined' && document.hidden

    // 1) Update 12 instanced bevelled slats along guide curve into header box
    const inst = slatsRef.current
    if (inst) {
      for (let i = 0; i < slatCount; i += 1) {
        const p = a.slatP[i]
        const baseY = GARAGE_FLOOR_Y + slatStepY * (i + 0.5)
        const riseY = baseY + p * (height - slatStepY * 0.3)
        const intoDrum = Math.max(0, (riseY - (GARAGE_FLOOR_Y + height - 0.15)) / 0.45)
        const clampedY = Math.min(GARAGE_FLOOR_Y + height + 0.14, riseY)
        const zCurve = wallZ + Math.min(0.18, intoDrum * 0.16)
        const rattle = !reduced && p > 0.01 && p < 0.99 ? Math.sin(t * 54 + i * 2.1) * 0.004 : 0

        a.dummy.position.set(rattle, clampedY, zCurve)
        a.dummy.rotation.set(intoDrum * 0.55, 0, 0)
        const visScale = riseY > GARAGE_FLOOR_Y + height + 0.22 ? 0.0001 : 1
        a.dummy.scale.set(1, visScale, 1)
        a.dummy.updateMatrix()
        inst.setMatrixAt(i, a.dummy.matrix)
      }
      inst.instanceMatrix.needsUpdate = true
    }

    // 2) Move window row (slat #6) with its slat
    const winP = a.slatP[windowSlatIndex]
    const winY = GARAGE_FLOOR_Y + slatStepY * (windowSlatIndex + 0.5) + winP * (height - slatStepY * 0.3)
    if (windowRowRef.current) {
      windowRowRef.current.position.y = Math.min(GARAGE_FLOOR_Y + height + 0.1, winY)
      windowRowRef.current.visible = winY < GARAGE_FLOOR_Y + height - 0.02
    }

    // 3) Sync livery overlay & pull handle with bottom slat
    const bottomRise = a.slatP[0] * (height - slatStepY * 0.3)
    if (liveryMeshRef.current) {
      const visibleFrac = Math.max(0.001, 1 - bottomRise / height)
      liveryMeshRef.current.visible = visibleFrac > 0.04
      liveryMeshRef.current.scale.y = visibleFrac
      liveryMeshRef.current.position.y =
        GARAGE_FLOOR_Y + bottomRise + (height * visibleFrac) * 0.5
      liveryMapsRef.current.albedo.repeat.set(1, visibleFrac)
      liveryMapsRef.current.albedo.offset.set(0, 1 - visibleFrac)
      liveryMapsRef.current.roughness.repeat.set(1, visibleFrac)
      liveryMapsRef.current.roughness.offset.set(0, 1 - visibleFrac)
      liveryMapsRef.current.metalness.repeat.set(1, visibleFrac)
      liveryMapsRef.current.metalness.offset.set(0, 1 - visibleFrac)
    }

    if (handleRef.current) {
      const hy = GARAGE_FLOOR_Y + 0.98 + bottomRise
      handleRef.current.position.y = hy
      handleRef.current.visible = hy < GARAGE_FLOOR_Y + height - 0.08
    }

    if (handleMatRef.current) {
      const targetEmissive = hoveredRef.current ? 1.4 : 0.18
      handleMatRef.current.emissiveIntensity +=
        (targetEmissive - handleMatRef.current.emissiveIntensity) * Math.min(1, dt * 10)
    }

    // 4) Passing traffic behind frosted windows
    const closedEnough = a.openAmount < 0.08
    let passSweepOffsetX = 0
    let passFlicker = 0

    if (!reduced && !hidden && closedEnough && preset.tier !== 'low' && !doorTicker) {
      if (!a.passing) {
        a.nextPassIn -= dt
        if (a.nextPassIn <= 0) {
          a.passing = true
          a.passProgress = -0.35
          playPassingWhooshSfx(doorSound)
        }
      } else {
        a.passProgress += dt * 1.45
        passSweepOffsetX = (a.passProgress - 0.5) * 1.9
        passFlicker = Math.max(0, 1 - Math.abs(a.passProgress - 0.5) * 3.2) * 0.25
        if (a.passProgress >= 1.35) {
          a.passing = false
          a.passProgress = -1
          a.nextPassIn = 20 + Math.random() * 20
          renderFrostedWindowCanvas(winAssetRef.current.ctx, -1, 0, false, 0, true)
          winAssetRef.current.texture.needsUpdate = true
        }
      }
    }

    if (a.passing || doorTicker) {
      a.tickerOffset += dt * 120
      a.winDrawAcc += dt
      if (a.winDrawAcc >= 0.04) {
        a.winDrawAcc = 0
        renderFrostedWindowCanvas(
          winAssetRef.current.ctx,
          a.passing ? a.passProgress : -1,
          passFlicker,
          doorTicker,
          a.tickerOffset,
          preset.tier !== 'low',
        )
        winAssetRef.current.texture.needsUpdate = true
      }
    }

    // 5) Softer, more natural daylight spill + open-door flood
    const closedFactor = Math.max(0, 1 - a.openAmount * 1.6)
    if (goboLightRef.current) {
      goboLightRef.current.intensity =
        preset.tier === 'low' ? 0 : 7.5 * (1 - passFlicker * 0.85) * closedFactor
    }
    if (goboTargetRef.current) {
      goboTargetRef.current.position.set(passSweepOffsetX, 0, -3.4)
    }
    if (floodLightRef.current) {
      floodLightRef.current.intensity = a.openAmount * 38
    }
    if (floorDecalRef.current) {
      floorDecalRef.current.visible = preset.tier === 'low' && closedFactor > 0.1
    }
    if (shaftsRef.current) {
      shaftsRef.current.visible = preset.tier !== 'low' && closedFactor > 0.08
      shaftsRef.current.position.x = passSweepOffsetX * 0.22
    }

    // 6) Visored Pit-Lane Signal Lamps & glare halo (RED closed / GREEN open, or cosmetic toy override)
    const openNow = a.openAmount > 0.5
    const sigOverride = getGarageState().signalOverride
    const lampState: 'red' | 'green' | 'off' =
      sigOverride !== null ? sigOverride : openNow ? 'green' : 'red'
    if (signalRedRef.current && signalGreenRef.current && signalLightRef.current) {
      signalRedRef.current.emissiveIntensity = lampState === 'red' ? 2.8 : 0.06
      signalGreenRef.current.emissiveIntensity = lampState === 'green' ? 2.8 : 0.06
      signalLightRef.current.intensity = lampState === 'off' ? 0 : 1.6
      signalLightRef.current.color.set(lampState === 'green' ? '#22c55e' : '#e10600')
    }
    if (signalHaloRef.current) {
      signalHaloRef.current.visible = lampState !== 'off'
      signalHaloRef.current.position.y = lampState === 'green' ? -0.12 : 0.12
      const mat = signalHaloRef.current.material as MeshStandardMaterial
      mat.color.set(lampState === 'green' ? '#22c55e' : '#e10600')
      mat.emissive.set(lampState === 'green' ? '#22c55e' : '#e10600')
    }
    if (motorLedRef.current) {
      const moving = a.openAmount > 0.02 && a.openAmount < 0.98
      motorLedRef.current.color.set(moving ? '#facc15' : openNow ? '#22c55e' : '#e10600')
      motorLedRef.current.emissive.set(moving ? '#facc15' : openNow ? '#22c55e' : '#e10600')
    }
  })

  const onDoorDown = (e: ThreeEvent<PointerEvent>) => {
    downRef.current = { t: performance.now(), x: e.clientX, y: e.clientY }
  }
  const onDoorOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    hoveredRef.current = true
    setGarageLabel('GARAGE DOOR // TRACK')
  }
  const onDoorOut = () => {
    hoveredRef.current = false
    setGarageLabel(null)
  }
  const onDoorClick = (e: ThreeEvent<MouseEvent>) => {
    const elapsed = performance.now() - downRef.current.t
    const dist = Math.hypot(e.clientX - downRef.current.x, e.clientY - downRef.current.y)
    if (dist >= 6 || elapsed >= 300) return
    e.stopPropagation()
    const g = getGarageState()
    if (g.active !== 'door') {
      setGarageState({ doorOpen: true })
      flyTo('door')
    } else {
      setGarageState({ doorOpen: !g.doorOpen })
    }
  }

  const windowPitch = (width - 0.52) / windowCount
  const headerCenterY = GARAGE_FLOOR_Y + height + headerHeight * 0.5

  return (
    <group name="PROP_doorHandle" position={[0, 0, worldWallZ]} rotation={[0, Math.PI, 0]}>
      <object3D name="ANCHOR_door_track" position={[0, 1.55, wallZ - 0.1]} />

      {/* Outside Pit-Lane Apron & Overcast Daylight Sky Backdrop */}
      <group position={[0, 0, wallZ + 0.55]}>
        <mesh position={[0, 2.2, 6.5]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[18, 8.5]} />
          <meshBasicMaterial map={outsideTex} toneMapped={false} />
        </mesh>
        <mesh position={[0, GARAGE_FLOOR_Y, 3.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[14, 7.2]} />
          <meshStandardMaterial color="#252830" roughness={0.85} metalness={0.08} />
        </mesh>
      </group>

      {/* Left & Right Steel Guide Rails */}
      {[-width * 0.5 - railWidth * 0.45, width * 0.5 + railWidth * 0.45].map((rx, idx) => (
        <mesh
          key={idx}
          position={[rx, GARAGE_FLOOR_Y + height * 0.5, wallZ - 0.02]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[railWidth, height, 0.12]} />
          <meshStandardMaterial color="#181b22" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}

      {/* Overhead Roller Header Housing Box */}
      <mesh position={[0, headerCenterY, wallZ - 0.06]} castShadow receiveShadow>
        <boxGeometry args={[width + railWidth * 2.2, headerHeight, 0.34]} />
        <meshStandardMaterial color="#12151c" metalness={0.8} roughness={0.36} />
      </mesh>

      {/* Backlit F1 Garage Header Nameplate (mounted cleanly on the visible black fascia above the door) */}
      <group position={[0, 3.34, wallZ - 0.16]} rotation={[0, Math.PI, 0]}>
        {/* Thin brushed-steel outer bezel frame */}
        <mesh position={[0, 0, -0.006]}>
          <boxGeometry args={[3.62, 0.33, 0.016]} />
          <meshStandardMaterial color="#2a2f3c" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Recessed matte-carbon panel */}
        <mesh position={[0, 0, 0.003]}>
          <planeGeometry args={[3.54, 0.29]} />
          <meshStandardMaterial color="#07090d" roughness={0.82} metalness={0.15} />
        </mesh>

        {/* Small mono initial prefix ("N.") */}
        <Text
          position={[-1.48, 0.025, 0.008]}
          fontSize={0.085}
          letterSpacing={0.1}
          anchorX="left"
          anchorY="middle"
          color="#a1a1aa"
        >
          {profile.initial}
        </Text>

        {/* Large backlit uppercase last name ("FERNANDES") — emissive white for soft bloom */}
        <Text
          position={[-1.24, 0.02, 0.008]}
          fontSize={0.175}
          fontWeight={800}
          letterSpacing={0.14}
          anchorX="left"
          anchorY="middle"
        >
          {profile.lastName.toUpperCase()}
          <meshBasicMaterial color={[1.35, 1.38, 1.45]} toneMapped={false} />
        </Text>

        {/* Thin F1 red underline beneath the name */}
        <mesh position={[-0.22, -0.095, 0.007]}>
          <planeGeometry args={[2.52, 0.014]} />
          <meshBasicMaterial color={[1.3, 0.06, 0.08]} toneMapped={false} />
        </mesh>

        {/* Optional country flag chip (default OFF via profile.showCountryFlag) */}
        {profile.showCountryFlag && (
          <group position={[1.08, 0.02, 0.008]}>
            <mesh position={[0, 0.024, 0]}>
              <planeGeometry args={[0.11, 0.024]} />
              <meshBasicMaterial color="#ff9933" />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <planeGeometry args={[0.11, 0.024]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, -0.024, 0]}>
              <planeGeometry args={[0.11, 0.024]} />
              <meshBasicMaterial color="#138808" />
            </mesh>
          </group>
        )}

        {/* Driver number ("#19") in F1 red on the right */}
        <Text
          position={[1.64, 0.02, 0.008]}
          fontSize={0.165}
          fontWeight={800}
          letterSpacing={0.06}
          anchorX="right"
          anchorY="middle"
        >
          {`#${profile.number}`}
          <meshBasicMaterial color={[1.45, 0.08, 0.1]} toneMapped={false} />
        </Text>
      </group>

      {/* Right-side Motor Drive Box with Status LED */}
      <group position={[-width * 0.5 - 0.24, GARAGE_FLOOR_Y + height - 0.35, wallZ - 0.06]}>
        <mesh castShadow>
          <boxGeometry args={[0.26, 0.38, 0.22]} />
          <meshStandardMaterial color="#1a1e28" metalness={0.76} roughness={0.38} />
        </mesh>
        <mesh position={[0.04, 0.1, -0.115]}>
          <sphereGeometry args={[0.016, 10, 10]} />
          <meshStandardMaterial
            ref={motorLedRef}
            color="#e10600"
            emissive="#e10600"
            emissiveIntensity={2.0}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Two-Lamp Visored Pit-Lane Signal Light Unit (left side of door: RED closed / GREEN open) */}
      <group position={[width * 0.5 + 0.34, 1.35, wallZ - 0.08]}>
        <mesh castShadow>
          <boxGeometry args={[0.22, 0.56, 0.15]} />
          <meshStandardMaterial color="#0f1117" metalness={0.78} roughness={0.36} />
        </mesh>

        {/* Curved Hood / Visor over Top RED lamp */}
        <mesh position={[0, 0.12, -0.105]} rotation={[Math.PI / 2, 0, Math.PI]}>
          <cylinderGeometry args={[0.078, 0.078, 0.09, 18, 1, true, 0, Math.PI]} />
          <meshStandardMaterial color="#12141b" metalness={0.75} roughness={0.4} side={DoubleSide} />
        </mesh>
        <mesh position={[0, 0.12, -0.076]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.02, 20]} />
          <meshStandardMaterial
            ref={signalRedRef}
            color="#e10600"
            emissive="#e10600"
            emissiveIntensity={2.8}
            toneMapped={false}
          />
        </mesh>

        {/* Curved Hood / Visor over Bottom GREEN lamp */}
        <mesh position={[0, -0.12, -0.105]} rotation={[Math.PI / 2, 0, Math.PI]}>
          <cylinderGeometry args={[0.078, 0.078, 0.09, 18, 1, true, 0, Math.PI]} />
          <meshStandardMaterial color="#12141b" metalness={0.75} roughness={0.4} side={DoubleSide} />
        </mesh>
        <mesh position={[0, -0.12, -0.076]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.02, 20]} />
          <meshStandardMaterial
            ref={signalGreenRef}
            color="#22c55e"
            emissive="#22c55e"
            emissiveIntensity={0.06}
            toneMapped={false}
          />
        </mesh>

        {/* Soft Emissive Glare Halo */}
        <mesh ref={signalHaloRef} position={[0, 0.12, -0.088]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.11, 20]} />
          <meshStandardMaterial
            color="#e10600"
            emissive="#e10600"
            emissiveIntensity={1.2}
            transparent
            opacity={0.22}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        <pointLight
          ref={signalLightRef}
          position={[0, 0, -0.24]}
          intensity={1.6}
          distance={2.8}
          decay={2}
          color="#e10600"
        />
      </group>

      {/* 12 Instanced Bevelled Brushed-Aluminium Horizontal Slats */}
      <instancedMesh
        ref={slatsRef}
        args={[slatGeo, slatMat, slatCount]}
        castShadow
        receiveShadow
        onPointerDown={onDoorDown}
        onPointerOver={onDoorOver}
        onPointerOut={onDoorOut}
        onClick={onDoorClick}
      />

      {/* Tiered High-Res PBR Livery Overlay (separate albedo, roughness & metalness maps) */}
      <mesh
        ref={liveryMeshRef}
        position={[0, GARAGE_FLOOR_Y + height * 0.5, wallZ - slatDepth * 0.5 - 0.002]}
        rotation={[0, Math.PI, 0]}
      >
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={liveryMaps.albedo}
          roughnessMap={liveryMaps.roughness}
          metalnessMap={liveryMaps.metalness}
          transparent
          roughness={1}
          metalness={1}
          envMapIntensity={1.25}
          depthWrite={false}
        />
      </mesh>

      {/* 4 Deeper-Framed Soft Frosted Daylight Windows on Slat #6 */}
      <group
        ref={windowRowRef}
        position={[0, GARAGE_FLOOR_Y + slatStepY * (windowSlatIndex + 0.5), wallZ - slatDepth * 0.5 - 0.006]}
      >
        {Array.from({ length: windowCount }, (_, i) => {
          const wx = (i - (windowCount - 1) * 0.5) * windowPitch
          return (
            <group key={i} position={[wx, 0, 0]}>
              {/* Outer dark anodized steel bezel */}
              <mesh position={[0, 0, 0.005]}>
                <boxGeometry args={[windowWidth + 0.08, windowHeight + 0.07, 0.032]} />
                <meshStandardMaterial color="#13161e" roughness={0.52} metalness={0.65} />
              </mesh>
              {/* Recessed matte-black rubber gasket seal */}
              <mesh position={[0, 0, -0.012]}>
                <boxGeometry args={[windowWidth + 0.035, windowHeight + 0.032, 0.012]} />
                <meshStandardMaterial color="#090a0d" roughness={0.9} metalness={0.05} />
              </mesh>
              {/* Frosted emissive glass pane (soft bloom pick-up via toneMapped=false) */}
              <mesh position={[0, 0, -0.019]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[windowWidth, windowHeight]} />
                <meshBasicMaterial map={winAsset.texture} toneMapped={false} />
              </mesh>
              {/* Subtle specular glass reflection sheen */}
              <mesh position={[0, 0, -0.022]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[windowWidth, windowHeight]} />
                <meshPhysicalMaterial
                  color="#ffffff"
                  transparent
                  opacity={0.06}
                  roughness={0.15}
                  clearcoat={0.8}
                  depthWrite={false}
                />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* Brushed Pull Handle with Hover Rim Highlight */}
      <group
        ref={handleRef}
        position={[0, GARAGE_FLOOR_Y + 0.98, wallZ - slatDepth * 0.5 - 0.035]}
        onPointerDown={onDoorDown}
        onPointerOver={onDoorOver}
        onPointerOut={onDoorOut}
        onClick={onDoorClick}
      >
        <mesh>
          <boxGeometry args={[0.72, 0.045, 0.045]} />
          <meshStandardMaterial
            ref={handleMatRef}
            color="#d4ff00"
            emissive="#d4ff00"
            emissiveIntensity={0.18}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* Soft Gobo Daylight Spill SpotLight (medium/high) + Open-Door Daylight Flood */}
      <object3D ref={goboTargetRef} position={[0, 0, -3.4]} />
      <spotLight
        ref={goboLightRef}
        position={[0, 2.75, wallZ + 0.6]}
        angle={0.78}
        penumbra={0.75}
        intensity={preset.tier === 'low' ? 0 : 7.5}
        distance={9}
        decay={2}
        color="#e8eef5"
        map={preset.tier === 'low' ? undefined : goboTex}
      />
      <spotLight
        ref={floodLightRef}
        position={[0, 3.2, wallZ + 1.8]}
        angle={1.15}
        penumbra={0.85}
        intensity={0}
        distance={14}
        decay={2}
        color="#f0f4f8"
      />

      {/* Low-tier static floor light-patch decal */}
      <mesh
        ref={floorDecalRef}
        position={[0, GARAGE_FLOOR_Y + 0.004, wallZ - 1.65]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={preset.tier === 'low'}
      >
        <planeGeometry args={[3.6, 1.4]} />
        <meshBasicMaterial
          map={goboTex}
          color="#dce6f2"
          transparent
          opacity={0.14}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Faint Volumetric Window Light Shafts (medium/high) */}
      {preset.tier !== 'low' && (
        <group ref={shaftsRef} position={[0, 1.65, wallZ - 1.15]}>
          {Array.from({ length: windowCount }, (_, i) => {
            const wx = (i - (windowCount - 1) * 0.5) * windowPitch
            return (
              <mesh key={i} position={[wx, 0, 0]} rotation={[0.58, 0, 0]}>
                <planeGeometry args={[windowWidth * 1.05, 2.5]} />
                <meshBasicMaterial
                  color="#e4ecf5"
                  transparent
                  opacity={0.024}
                  side={DoubleSide}
                  blending={AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            )
          })}
        </group>
      )}
    </group>
  )
}
