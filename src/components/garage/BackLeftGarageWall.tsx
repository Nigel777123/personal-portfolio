import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  Group,
  LinearFilter,
  SRGBColorSpace,
} from 'three'
import {
  GARAGE_WALL_CONFIG,
  type PlaqueIcon,
  type WallPlaqueItem,
} from '../../config/garageWall.config'
import type { QualityPreset } from '../../config/qualityTiers'
import { GARAGE_WALLS } from '../../config/scene.layout'
import { getDriverProfile } from '../../data/profile'
import { setGarageLabel } from '../../state/garageCursorLabel'
import { garageFlags, getGarageState, useGarage } from '../../state/garageStore'

/** Optional tiny metallic click SFX for the interactive wall wrench (OFF by default) */
function playWrenchClickSfx(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1420, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.045)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.055)
    window.setTimeout(() => ctx.close(), 120)
  } catch {
    // Ignore autoplay blocks
  }
}

/**
 * 1. Shadow-board pegboard texture (<= 1024px):
 * Perforated dark charcoal panel, painted dark-grey tool silhouettes (wrench, torque wrench,
 * pliers, screwdriver, tape measure, drill), and mono stencil "TOOL WALL // BAY 01".
 */
function createPegboardTexture(bayLabel: string): CanvasTexture {
  const w = 1024
  const h = 768
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Matte steel-grey pegboard base
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#262a33')
  bg.addColorStop(1, '#1c2028')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle perforated peg-hole grid
  ctx.fillStyle = 'rgba(7, 9, 13, 0.72)'
  for (let y = 96; y < h - 36; y += 34) {
    for (let x = 36; x < w - 36; x += 34) {
      ctx.beginPath()
      ctx.arc(x, y, 4.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Top header stencil band
  ctx.fillStyle = 'rgba(10, 12, 16, 0.85)'
  ctx.fillRect(0, 0, w, 74)
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(0, 70, w, 4)

  ctx.fillStyle = '#e5e7eb'
  ctx.font = '700 28px "JetBrains Mono", monospace'
  ctx.textBaseline = 'middle'
  ctx.fillText(`TOOL WALL // ${bayLabel.toUpperCase()}`, 32, 38)

  ctx.fillStyle = '#9ca3af'
  ctx.font = '600 18px "JetBrains Mono", monospace'
  ctx.textAlign = 'right'
  ctx.fillText('SHADOW BOARD // 5S', w - 32, 38)
  ctx.textAlign = 'left'

  // Painted dark-grey "missing tool" silhouette outlines
  ctx.fillStyle = 'rgba(12, 14, 19, 0.78)'
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'
  ctx.lineWidth = 3

  // Silhouette 1 (left): Combination Wrench
  ctx.save()
  ctx.translate(155, 390)
  ctx.beginPath()
  ctx.roundRect(-16, -150, 32, 300, 10)
  ctx.arc(0, -162, 34, 0.35, Math.PI * 2 - 0.35)
  ctx.arc(0, 160, 28, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Silhouette 2: Torque Wrench (tall)
  ctx.save()
  ctx.translate(320, 405)
  ctx.beginPath()
  ctx.roundRect(-15, -210, 30, 400, 8)
  ctx.roundRect(-24, 110, 48, 105, 10)
  ctx.roundRect(-28, -230, 56, 42, 10)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Silhouette 3: Pliers
  ctx.save()
  ctx.translate(485, 360)
  ctx.beginPath()
  ctx.moveTo(-18, -110)
  ctx.lineTo(-4, -170)
  ctx.lineTo(4, -170)
  ctx.lineTo(18, -110)
  ctx.lineTo(48, 120)
  ctx.lineTo(24, 126)
  ctx.lineTo(0, -15)
  ctx.lineTo(-24, 126)
  ctx.lineTo(-48, 120)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Silhouette 4: Screwdriver
  ctx.save()
  ctx.translate(640, 370)
  ctx.beginPath()
  ctx.roundRect(-22, -145, 44, 115, 14)
  ctx.roundRect(-7, -30, 14, 195, 4)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Silhouette 5 (top-right): Tape Measure
  ctx.save()
  ctx.translate(835, 255)
  ctx.beginPath()
  ctx.roundRect(-62, -56, 124, 112, 26)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Silhouette 6 (bottom-right): Cordless Drill outline (pairs with Drill_00 on bench below)
  ctx.save()
  ctx.translate(835, 515)
  ctx.beginPath()
  ctx.roundRect(-95, -62, 190, 62, 16)
  ctx.roundRect(-28, -4, 52, 126, 14)
  ctx.roundRect(-48, 108, 92, 34, 8)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Tiny stencil labels beneath silhouettes
  ctx.fillStyle = 'rgba(203, 213, 225, 0.55)'
  ctx.font = '600 15px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText('19MM', 155, 625)
  ctx.fillText('TORQUE', 320, 650)
  ctx.fillText('PLIERS', 485, 540)
  ctx.fillText('DRIVER', 640, 580)
  ctx.fillText('TAPE', 835, 345)
  ctx.fillText('DRILL', 835, 690)

  // Soft perimeter shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.lineWidth = 14
  ctx.strokeRect(7, 7, w - 14, h - 14)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** Draws a crisp vector icon onto a plaque canvas */
function drawPlaqueIcon(ctx: CanvasRenderingContext2D, icon: PlaqueIcon, cx: number, cy: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = '#d4ff00'
  ctx.fillStyle = 'rgba(212, 255, 0, 0.14)'
  ctx.lineWidth = 4

  if (icon === 'trophy') {
    ctx.beginPath()
    ctx.moveTo(-26, -26)
    ctx.lineTo(26, -26)
    ctx.quadraticCurveTo(24, 14, 0, 18)
    ctx.quadraticCurveTo(-24, 14, -26, -26)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, 18)
    ctx.lineTo(0, 34)
    ctx.moveTo(-18, 34)
    ctx.lineTo(18, 34)
    ctx.stroke()
  } else if (icon === 'medal') {
    ctx.beginPath()
    ctx.moveTo(-16, -34)
    ctx.lineTo(-4, -8)
    ctx.moveTo(16, -34)
    ctx.lineTo(4, -8)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 12, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.roundRect(-28, -22, 56, 42, 6)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-16, -6)
    ctx.lineTo(16, -6)
    ctx.moveTo(-16, 6)
    ctx.lineTo(8, 6)
    ctx.stroke()
  }
  ctx.restore()
}

/** 2. Framed Achievement Plaque texture (512×640) */
function createPlaqueTexture(item: WallPlaqueItem, index: number): CanvasTexture {
  const w = 512
  const h = 640
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#12151d')
  bg.addColorStop(1, '#0a0c11')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle top F1 red pinstripe
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(28, 28, w - 56, 6)

  // Inner matte border
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, w - 48, h - 48)

  // Podium index tag
  ctx.fillStyle = '#9ca3af'
  ctx.font = '600 20px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(`PODIUM // 0${index + 1}`, w * 0.5, 84)

  // Icon badge
  drawPlaqueIcon(ctx, item.icon, w * 0.5, 195)

  // Title (auto-wrap up to 2 lines)
  ctx.fillStyle = '#f5f5f5'
  ctx.font = '800 32px "Orbitron", sans-serif'
  const words = item.title.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word
    if (ctx.measureText(test).width > w - 84 && cur) {
      lines.push(cur)
      cur = word
    } else {
      cur = test
    }
  }
  if (cur) lines.push(cur)
  lines.slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, w * 0.5, 320 + i * 44)
  })

  // Subtitle
  ctx.fillStyle = '#a1a1aa'
  ctx.font = '600 22px "Rajdhani", sans-serif'
  ctx.fillText(item.subtitle, w * 0.5, 445)

  // Divider + date
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(w * 0.3, 500, w * 0.4, 2)

  ctx.fillStyle = '#d4ff00'
  ctx.font = '700 22px "JetBrains Mono", monospace'
  ctx.fillText(item.date, w * 0.5, 558)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** 3. Cork / Pin Board texture (1024×712) with lived-in slightly rotated pinned items & soft shadows */
function createCorkboardTexture(photoImg?: HTMLImageElement | null): CanvasTexture {
  const w = 1024
  const h = 712
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Warm natural cork base
  ctx.fillStyle = '#7c5838'
  ctx.fillRect(0, 0, w, h)

  // Mottled cork grain noise
  for (let i = 0; i < 4200; i += 1) {
    const x = ((i * 197) % w)
    const y = ((i * 313) % h)
    const r = 1 + (i % 4)
    ctx.fillStyle = i % 3 === 0 ? 'rgba(42,26,14,0.22)' : 'rgba(196,154,108,0.18)'
    ctx.fillRect(x, y, r * 1.4, r)
  }

  // Subtle vignette around board frame
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.65)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(18,10,5,0.42)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, w, h)

  const { eventFlyer, photo, stickyNote } = GARAGE_WALL_CONFIG.corkboard

  // Item A (left): Torn event/gig flyer
  ctx.save()
  ctx.translate(225, 340)
  ctx.rotate(-0.065)
  ctx.shadowColor = 'rgba(0,0,0,0.48)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetX = 6
  ctx.shadowOffsetY = 10
  ctx.fillStyle = '#14161f'
  ctx.beginPath()
  ctx.moveTo(-145, -210)
  ctx.lineTo(145, -206)
  ctx.lineTo(142, 195)
  ctx.lineTo(95, 206)
  ctx.lineTo(40, 192)
  ctx.lineTo(-22, 208)
  ctx.lineTo(-88, 194)
  ctx.lineTo(-148, 204)
  ctx.closePath()
  ctx.fill()
  ctx.shadowColor = 'transparent'

  // Flyer accent header
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(-145, -210, 290, 56)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 17px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(eventFlyer.kicker, 0, -176)

  ctx.fillStyle = '#d4ff00'
  ctx.font = '800 28px "Orbitron", sans-serif'
  ctx.fillText(eventFlyer.title, 0, -45)

  ctx.fillStyle = '#e4e4e7'
  ctx.font = '600 20px "Rajdhani", sans-serif'
  ctx.fillText(eventFlyer.subtitle, 0, 25)

  ctx.fillStyle = '#9ca3af'
  ctx.font = '600 18px "JetBrains Mono", monospace'
  ctx.fillText(eventFlyer.date, 0, 130)
  ctx.restore()

  // Item B (top-right): Photo with masking-tape corners
  ctx.save()
  ctx.translate(710, 235)
  ctx.rotate(0.045)
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetX = 5
  ctx.shadowOffsetY = 9
  ctx.fillStyle = '#ece9e1'
  ctx.fillRect(-175, -135, 350, 270)
  ctx.shadowColor = 'transparent'

  // Photo inner frame
  ctx.fillStyle = '#1b1f29'
  ctx.fillRect(-155, -115, 310, 196)
  if (photoImg && photoImg.complete && photoImg.naturalWidth > 0) {
    ctx.drawImage(photoImg, -155, -115, 310, 196)
  } else {
    ctx.strokeStyle = 'rgba(212,255,0,0.45)'
    ctx.setLineDash([8, 6])
    ctx.lineWidth = 2
    ctx.strokeRect(-142, -102, 284, 170)
    ctx.setLineDash([])
    ctx.fillStyle = '#e5e7eb'
    ctx.font = '700 22px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillText('[ADD PHOTO]', 0, -12)
  }
  ctx.fillStyle = '#27272a'
  ctx.font = '600 17px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(photo.caption, 0, 112)

  // Translucent masking tape corners
  ctx.fillStyle = 'rgba(232, 220, 185, 0.72)'
  ctx.save()
  ctx.translate(-158, -118)
  ctx.rotate(-0.6)
  ctx.fillRect(-34, -12, 68, 24)
  ctx.restore()
  ctx.save()
  ctx.translate(158, -118)
  ctx.rotate(0.55)
  ctx.fillRect(-34, -12, 68, 24)
  ctx.restore()
  ctx.restore()

  // Item C (bottom-right): Handwritten-style sticky note
  ctx.save()
  ctx.translate(650, 520)
  ctx.rotate(-0.08)
  ctx.shadowColor = 'rgba(0,0,0,0.4)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetX = 4
  ctx.shadowOffsetY = 8
  ctx.fillStyle = '#facc15'
  ctx.fillRect(-135, -112, 270, 224)
  ctx.shadowColor = 'transparent'

  // Slight top adhesive shading
  ctx.fillStyle = 'rgba(0,0,0,0.06)'
  ctx.fillRect(-135, -112, 270, 26)

  ctx.fillStyle = '#18181b'
  ctx.font = 'italic 700 22px "Rajdhani", sans-serif'
  ctx.textAlign = 'center'
  stickyNote.lines.forEach((ln, i) => {
    ctx.fillText(ln, 0, -34 + i * 36)
  })
  ctx.font = '700 16px "JetBrains Mono", monospace'
  ctx.fillStyle = '#3f3f46'
  ctx.fillText(stickyNote.signature, 36, 86)
  ctx.restore()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** 4. Digital Pit-Wall LED Clock renderer (updated once per minute — zero per-frame work) */
function renderDigitalClockCanvas(ctx: CanvasRenderingContext2D, city: string) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height

  ctx.fillStyle = '#07090d'
  ctx.fillRect(0, 0, w, h)

  // Subtle LED dot-matrix border
  ctx.strokeStyle = 'rgba(225, 6, 0, 0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, w - 16, h - 16)

  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  let tz = 'IST'
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(now)
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value
    if (tzPart && tzPart.length <= 6) tz = tzPart.toUpperCase()
  } catch {
    // Fallback IST
  }

  ctx.fillStyle = '#e10600'
  ctx.font = '800 94px "Orbitron", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${hh}:${mm}`, w * 0.5, h * 0.44)

  ctx.fillStyle = '#d4ff00'
  ctx.font = '700 24px "JetBrains Mono", monospace'
  ctx.fillText(`LOCAL TIME // ${city.toUpperCase()} (${tz})`, w * 0.5, h * 0.82)
}

/** Analog engraved steel plate ("LOCAL TIME // MUMBAI") */
function createClockPlateTexture(city: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#12151c'
  ctx.fillRect(0, 0, 512, 96)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 3
  ctx.strokeRect(6, 6, 500, 84)
  ctx.fillStyle = '#e5e7eb'
  ctx.font = '700 28px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`LOCAL TIME // ${city.toUpperCase()}`, 256, 48)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** 5. Slim Top Banner Strip texture (1024×96) pulling driver name/number from profile.ts */
function createTopBannerTexture(line: string): CanvasTexture {
  const w = 1024
  const h = 96
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#0c0f15'
  ctx.fillRect(0, 0, w, h)

  // Left red accent bar & bottom thin stripe
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(0, 0, 14, h)
  ctx.fillRect(0, h - 4, w, 4)

  ctx.fillStyle = '#f5f5f5'
  ctx.font = '800 32px "Orbitron", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(line, w * 0.5, h * 0.5)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/**
 * Decorative personal detail mounted flush to the back-left garage wall
 * (`GARAGE_WALLS.left.coord = -5.02`, above the tool benches, drill, team radio, and tool chest).
 * Non-blocking, excluded from Mechanic's Checklist and navigation.
 */
export function BackLeftGarageWall({ preset }: { preset: QualityPreset }) {
  const { clockModeOverride } = useGarage()
  const activeClockMode = clockModeOverride ?? GARAGE_WALL_CONFIG.clockMode
  const profile = useMemo(() => getDriverProfile(), [])
  const isLow = preset.tier === 'low'

  const pegTex = useMemo(() => createPegboardTexture(profile.bay), [profile.bay])
  const plaqueTextures = useMemo(
    () => GARAGE_WALL_CONFIG.plaques.slice(0, 3).map((p, i) => createPlaqueTexture(p, i)),
    [],
  )
  const corkTex = useMemo(() => createCorkboardTexture(null), [])
  const corkTexRef = useRef(corkTex)
  useEffect(() => {
    corkTexRef.current = corkTex
  }, [corkTex])

  // Optional real photo load for the corkboard slot if user supplies photo.imageUrl
  useEffect(() => {
    const url = GARAGE_WALL_CONFIG.corkboard.photo.imageUrl.trim()
    if (!url) return
    let active = true
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (!active) return
      const updated = createCorkboardTexture(img)
      const oldCanvas = corkTexRef.current.image as HTMLCanvasElement
      const ctx = oldCanvas.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, oldCanvas.width, oldCanvas.height)
        ctx.drawImage(updated.image as HTMLCanvasElement, 0, 0)
        corkTexRef.current.needsUpdate = true
      }
      updated.dispose()
    }
    img.src = url
    return () => {
      active = false
    }
  }, [])

  // Digital clock canvas (updated once per minute, never per-frame)
  const clockAsset = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 224
    const ctx = canvas.getContext('2d')!
    renderDigitalClockCanvas(ctx, GARAGE_WALL_CONFIG.clockCity)
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.minFilter = LinearFilter
    tex.magFilter = LinearFilter
    tex.needsUpdate = true
    return { ctx, tex }
  }, [])
  const clockAssetRef = useRef(clockAsset)
  useEffect(() => {
    clockAssetRef.current = clockAsset
  }, [clockAsset])

  useEffect(() => {
    if (activeClockMode !== 'digital') return
    const id = window.setInterval(() => {
      renderDigitalClockCanvas(clockAssetRef.current.ctx, GARAGE_WALL_CONFIG.clockCity)
      clockAssetRef.current.tex.needsUpdate = true
    }, 60_000)
    return () => window.clearInterval(id)
  }, [activeClockMode])

  const clockPlateTex = useMemo(
    () => createClockPlateTexture(GARAGE_WALL_CONFIG.clockCity),
    [],
  )

  const bannerText = useMemo(() => {
    const suffix = GARAGE_WALL_CONFIG.bannerSuffix.trim()
    return `${profile.fullName.toUpperCase()} // #${profile.number}${suffix ? ` // ${suffix}` : ''}`
  }, [profile.fullName, profile.number])
  const bannerTex = useMemo(() => createTopBannerTexture(bannerText), [bannerText])

  // Dispose all procedural textures on unmount
  useEffect(() => {
    return () => {
      pegTex.dispose()
      plaqueTextures.forEach((t) => t.dispose())
      corkTex.dispose()
      clockAsset.tex.dispose()
      clockPlateTex.dispose()
      bannerTex.dispose()
    }
  }, [pegTex, plaqueTextures, corkTex, clockAsset, clockPlateTex, bannerTex])

  // Interactive easter-egg refs (zero React state per frame)
  const wrenchRef = useRef<Group>(null)
  const wrenchVelRef = useRef(0)
  const torqueTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (torqueTimerRef.current) window.clearTimeout(torqueTimerRef.current)
    }
  }, [])

  useFrame((_, delta) => {
    if (wrenchVelRef.current > 0.04 && wrenchRef.current) {
      const dt = Math.min(delta, 0.05)
      if (garageFlags.reduceMotion) {
        wrenchVelRef.current = 0
        wrenchRef.current.rotation.z = 0
      } else {
        wrenchRef.current.rotation.z += wrenchVelRef.current * dt
        wrenchVelRef.current *= Math.exp(-3.4 * dt)
        if (wrenchVelRef.current <= 0.06) {
          wrenchVelRef.current = 0
        }
      }
    }
  })

  const onWrenchClick = (e: ThreeEvent<MouseEvent>) => {
    if (getGarageState().panelOpen) return
    e.stopPropagation()
    if (!garageFlags.reduceMotion) {
      wrenchVelRef.current = 18
    }
    playWrenchClickSfx(GARAGE_WALL_CONFIG.toolSoundEnabled)
    setGarageLabel('19MM WRENCH // CLICK!')
    if (torqueTimerRef.current) window.clearTimeout(torqueTimerRef.current)
    torqueTimerRef.current = window.setTimeout(() => setGarageLabel(null), 1200)
  }

  const onTorqueClick = (e: ThreeEvent<MouseEvent>) => {
    if (getGarageState().panelOpen) return
    e.stopPropagation()
    setGarageLabel('TORQUE: ENOUGH')
    if (torqueTimerRef.current) window.clearTimeout(torqueTimerRef.current)
    torqueTimerRef.current = window.setTimeout(() => setGarageLabel(null), 2200)
  }

  const plaques = GARAGE_WALL_CONFIG.plaques.slice(0, 3)

  return (
    /* Mounted flush to GARAGE_WALLS.left.coord (-5.02), facing +X into the garage bay.
       With rotation.y = +PI/2: local +X maps to world -Z (left-to-right across the wall),
       local +Z maps to world +X (outward from the wall into the garage). */
    <group
      name="PROP_backLeftWall"
      position={[GARAGE_WALLS.left.coord + 0.008, 0, 0]}
      rotation={[0, Math.PI / 2, 0]}
    >
      {/* Dedicated soft low-intensity wall wash light (cheap, no shadow map) */}
      {!isLow && (
        <pointLight
          position={[0.8, 2.85, 1.35]}
          intensity={3.2}
          distance={5.5}
          decay={2}
          color="#f4f7fb"
        />
      )}

      {/* ====================================================================
          1. SHADOW-BOARD TOOL PANEL (left section, above Drill_00 & Bench 0)
             worldZ ∈ [+0.05, +1.35] -> localX = -0.70, y = 2.04
         ==================================================================== */}
      <group position={[-0.7, 2.04, 0]}>
        {!isLow && (
          /* Recessed steel perimeter frame */
          <mesh position={[0, 0, 0.012]}>
            <boxGeometry args={[1.34, 0.99, 0.024]} />
            <meshStandardMaterial color="#151820" metalness={0.8} roughness={0.38} />
          </mesh>
        )}
        <mesh position={[0, 0, isLow ? 0.006 : 0.025]}>
          <planeGeometry args={[1.3, 0.95]} />
          <meshStandardMaterial map={pegTex} roughness={0.62} metalness={0.28} />
        </mesh>

        {/* Grounded metal pegs & 3D hanging tools on medium/high */}
        {!isLow && (
          <group position={[0, 0, 0.026]}>
            {/* Hanging 19mm Combination Wrench (interactive spin easter egg) */}
            <group
              ref={wrenchRef}
              position={[-0.455, -0.02, 0.022]}
              onPointerOver={(e) => {
                if (getGarageState().panelOpen) return
                e.stopPropagation()
                setGarageLabel('19MM WRENCH // SPIN')
              }}
              onPointerOut={() => setGarageLabel(null)}
              onClick={onWrenchClick}
            >
              {/* Mounting peg */}
              <mesh position={[0, 0.16, -0.014]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.006, 0.006, 0.028, 8]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.028, 0.34, 0.012]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.014, 14]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} />
              </mesh>
            </group>

            {/* Hanging Torque Wrench (interactive "Torque: enough" tooltip easter egg) */}
            <group
              position={[-0.245, -0.03, 0.022]}
              onPointerOver={(e) => {
                if (getGarageState().panelOpen) return
                e.stopPropagation()
                setGarageLabel('TORQUE WRENCH // INSPECT')
              }}
              onPointerOut={() => setGarageLabel(null)}
              onClick={onTorqueClick}
            >
              <mesh position={[0, 0.21, -0.014]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.006, 0.006, 0.028, 8]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.04, 0]}>
                <cylinderGeometry args={[0.013, 0.013, 0.38, 12]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.22} />
              </mesh>
              {/* Red knurled grip */}
              <mesh position={[0, -0.18, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.13, 12]} />
                <meshStandardMaterial color="#c8102e" metalness={0.25} roughness={0.55} />
              </mesh>
              {/* Ratchet head */}
              <mesh position={[0, 0.23, 0]}>
                <boxGeometry args={[0.052, 0.044, 0.024]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.26} />
              </mesh>
            </group>

            {/* Hanging Screwdriver (grounded on peg) */}
            <group position={[0.16, -0.01, 0.02]}>
              <mesh position={[0, 0.14, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.005, 0.005, 0.024, 8]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.1, 0]}>
                <cylinderGeometry args={[0.018, 0.016, 0.12, 10]} />
                <meshStandardMaterial color="#e10600" roughness={0.45} metalness={0.15} />
              </mesh>
              <mesh position={[0, -0.05, 0]}>
                <cylinderGeometry args={[0.005, 0.005, 0.19, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>
          </group>
        )}
      </group>

      {/* ====================================================================
          2. FRAMED ACHIEVEMENT PLAQUES (center section, above Radio / Bench 1)
             worldZ ∈ [-1.45, -0.20] -> localX = +0.40, +0.82, +1.24, y = 2.02
         ==================================================================== */}
      <group position={[0.82, 2.02, 0]}>
        {plaques.map((plaque, idx) => {
          const px = (idx - (plaques.length - 1) * 0.5) * 0.42
          return (
            <group key={plaque.id} position={[px, 0, 0]}>
              {!isLow && (
                <mesh position={[0, 0, 0.012]}>
                  <boxGeometry args={[0.38, 0.46, 0.024]} />
                  <meshStandardMaterial color="#272c38" metalness={0.85} roughness={0.3} />
                </mesh>
              )}
              <mesh position={[0, 0, isLow ? 0.006 : 0.025]}>
                <planeGeometry args={[0.34, 0.42]} />
                <meshStandardMaterial
                  map={plaqueTextures[idx]}
                  roughness={0.42}
                  metalness={0.18}
                />
              </mesh>
            </group>
          )
        })}
        {/* Subtle gallery accent light rail above the plaques (medium/high) */}
        {!isLow && (
          <mesh position={[0, 0.28, 0.032]}>
            <boxGeometry args={[1.12, 0.016, 0.025]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#ffe8cc"
              emissiveIntensity={0.95}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>

      {/* ====================================================================
          3. CORK / PIN BOARD (right section, above ToolChest & near Shelf)
             worldZ ∈ [-2.95, -1.70] -> localX = +2.32, y = 2.12
         ==================================================================== */}
      <group position={[2.32, 2.12, 0]}>
        {!isLow && (
          <mesh position={[0, 0, 0.014]}>
            <boxGeometry args={[1.22, 0.86, 0.028]} />
            <meshStandardMaterial color="#1f232c" metalness={0.72} roughness={0.42} />
          </mesh>
        )}
        <mesh position={[0, 0, isLow ? 0.006 : 0.029]}>
          <planeGeometry args={[1.18, 0.82]} />
          <meshStandardMaterial map={corkTex} roughness={0.86} metalness={0.04} />
        </mesh>

        {/* Subtle 3D peelable sticky-note flap for the corkboard toy reaction */}
        <group name="TOY_corkNote" position={[0.16, -0.08, isLow ? 0.01 : 0.032]}>
          <mesh position={[0, -0.09, 0]}>
            <planeGeometry args={[0.26, 0.2]} />
            <meshStandardMaterial color="#facc15" roughness={0.85} transparent opacity={0.18} />
          </mesh>
        </group>

        {/* Tiny emissive pinheads catching the garage light (medium/high) */}
        {!isLow &&
          (
            [
              [-0.34, 0.25, '#e10600'],
              [-0.22, 0.24, '#e10600'],
              [0.24, 0.29, '#d4ff00'],
              [0.16, -0.08, '#38bdf8'],
            ] as const
          ).map(([x, y, col], i) => (
            <mesh key={i} position={[x, y, 0.038]}>
              <sphereGeometry args={[0.011, 8, 8]} />
              <meshStandardMaterial
                color={col}
                emissive={col}
                emissiveIntensity={1.1}
                toneMapped={false}
              />
            </mesh>
          ))}
      </group>

      {/* ====================================================================
          4. CLOCK TREATMENT (at WallClock_00 position: worldZ = -0.30, y = 2.78)
             localX = +0.30
         ==================================================================== */}
      {activeClockMode === 'digital' ? (
        <group position={[0.3, 2.78, 0]}>
          {!isLow && (
            <mesh position={[0, 0, 0.018]}>
              <boxGeometry args={[0.58, 0.26, 0.036]} />
              <meshStandardMaterial color="#11141b" metalness={0.82} roughness={0.32} />
            </mesh>
          )}
          <mesh position={[0, 0, isLow ? 0.008 : 0.037]}>
            <planeGeometry args={[0.54, 0.22]} />
            <meshBasicMaterial map={clockAsset.tex} toneMapped={false} />
          </mesh>
        </group>
      ) : (
        <group position={[0.3, 2.46, 0]}>
          <mesh position={[0, 0, 0.012]}>
            <boxGeometry args={[0.42, 0.08, 0.016]} />
            <meshStandardMaterial color="#272c38" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.021]}>
            <planeGeometry args={[0.4, 0.07]} />
            <meshStandardMaterial map={clockPlateTex} roughness={0.45} metalness={0.35} />
          </mesh>
        </group>
      )}

      {/* ====================================================================
          5. TOP BANNER STRIP (slim F1 sponsor-style personal line near ceiling)
             worldZ ∈ [-2.95, +1.35] -> localX = +0.80, y = 3.42
         ==================================================================== */}
      <group position={[0.8, 3.42, 0]}>
        {!isLow && (
          <mesh position={[0, 0, 0.014]}>
            <boxGeometry args={[4.34, 0.28, 0.028]} />
            <meshStandardMaterial color="#161922" metalness={0.82} roughness={0.34} />
          </mesh>
        )}
        <mesh position={[0, 0, isLow ? 0.006 : 0.029]}>
          <planeGeometry args={[4.28, 0.24]} />
          <meshStandardMaterial
            map={bannerTex}
            emissiveMap={bannerTex}
            emissive="#ffffff"
            emissiveIntensity={0.35}
            roughness={0.45}
            metalness={0.2}
          />
        </mesh>
      </group>
    </group>
  )
}
