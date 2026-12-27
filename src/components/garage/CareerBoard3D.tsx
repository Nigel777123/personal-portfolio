import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CanvasTexture,
  Color,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { QualityPreset } from '../../config/qualityTiers'
import { TIMING_BOARD_SPEC } from '../../config/scene.layout'
import { EXPERIENCE_KEY, getExperience } from '../../data/experience'
import { flyTo } from '../../state/garageActions'
import { garageFlags, getGarageState, useGarage } from '../../state/garageStore'
import type { ExperienceItem } from '../../types'
import {
  buildCareerModel,
  COMPOUND_STYLE,
  formatGap,
  sectorOf,
  type CareerModel,
  type SectorTone,
} from '../../utils/careerData'
import { getTrack, TRACK_VIEW } from '../../utils/trackGeometry'

const BOOT_SESSION_KEY = 'career_board_booted'
const BOOT_LINES = [
  'NF TIMING SYSTEMS v1.9',
  'LINK OK // TELEMETRY SYNCED',
  'LOADING CAREER DATA...',
]

const TONE_COLOR: Record<SectorTone, string> = {
  purple: '#a855f7',
  green: '#22c55e',
  yellow: '#facc15',
}

const CANVAS_W = 2048
const CANVAS_H = 480

interface BootRenderState {
  /** 0 = black standby, 1 = CRT line, 2 = boot console, 3 = live timing screen */
  stage: number
  lineScaleY: number
  lineAlpha: number
  flashAlpha: number
  bootChars: number
  bootProgress: number
  revealAlpha: number
  lapU: number
  tickerOffset: number
}

function playBoardPowerSound(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(180, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.14)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.24)
    osc.onended = () => {
      ctx.close().catch(() => {})
    }
  } catch {
    // ignore audio errors
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

/**
 * High-DPI 2048x480 F1 Broadcast Timing Screen rendered directly to WebGL CanvasTexture:
 * - Zero CSS3D depth/bleed bugs, razor-sharp 8x anisotropic filtering at oblique angles
 * - Full 3-zone layout (Track Map + moving car dot, Timing Tower, Derived Telemetry) + Ticker
 * - Renders CRT power-on line, soft flash, and boot console text natively on the screen
 */
function renderTimingScreenCanvas(
  ctx: CanvasRenderingContext2D,
  model: CareerModel,
  boot: BootRenderState,
) {
  const W = CANVAS_W
  const H = CANVAS_H

  // Base carbon screen
  ctx.fillStyle = '#05070b'
  ctx.fillRect(0, 0, W, H)

  // Standby / Boot stages
  if (boot.stage === 0) {
    // Subtle standby dot
    ctx.fillStyle = 'rgba(225, 6, 0, 0.35)'
    ctx.font = '700 18px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillText('NF TIMING // STANDBY — CLICK TO POWER ON', W / 2, H / 2 + 6)
    ctx.textAlign = 'left'
    return
  }

  if (boot.stage < 3) {
    if (boot.lineAlpha > 0.01) {
      const lh = Math.max(4, H * boot.lineScaleY)
      ctx.fillStyle = `rgba(220, 228, 238, ${boot.lineAlpha.toFixed(3)})`
      ctx.fillRect(0, (H - lh) * 0.5, W, lh)
    }
    if (boot.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(180, 188, 198, ${boot.flashAlpha.toFixed(3)})`
      ctx.fillRect(0, 0, W, H)
    }
    if (boot.stage === 2) {
      // Subtle scanlines during boot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)'
      for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2)

      const full = BOOT_LINES.join('\n')
      const slice = full.slice(0, Math.round(boot.bootChars))
      const lines = slice.split('\n')
      ctx.fillStyle = '#d4ff00'
      ctx.font = '700 30px "JetBrains Mono", monospace'
      lines.forEach((line, idx) => {
        ctx.fillText(`> ${line}`, 84, 130 + idx * 54)
      })

      // Boot progress bar
      const barX = 84
      const barY = H - 104
      const barW = W - 168
      const barH = 16
      ctx.strokeStyle = 'rgba(212, 255, 0, 0.55)'
      ctx.lineWidth = 2
      ctx.strokeRect(barX, barY, barW, barH)
      ctx.fillStyle = '#d4ff00'
      ctx.fillRect(barX + 2, barY + 2, (barW - 4) * Math.max(0, Math.min(1, boot.bootProgress)), barH - 4)
    }
    return
  }

  // ---- LIVE F1 BROADCAST TIMING SCREEN ----
  ctx.save()
  ctx.globalAlpha = Math.max(0, Math.min(1, boot.revealAlpha))

  // Radial studio carbon backdrop + micro technical grid
  const bg = ctx.createRadialGradient(W * 0.5, 0, 40, W * 0.5, H * 0.4, W * 0.65)
  bg.addColorStop(0, '#18202c')
  bg.addColorStop(0.65, '#090c12')
  bg.addColorStop(1, '#05070a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = 'rgba(255,255,255,0.028)'
  ctx.lineWidth = 1
  for (let x = 0; x < W; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 0; y < H; y += 32) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  // ---- TOP HEADER BAR (54px) ----
  const headGrad = ctx.createLinearGradient(0, 0, W * 0.65, 0)
  headGrad.addColorStop(0, 'rgba(225, 6, 0, 0.34)')
  headGrad.addColorStop(0.45, 'rgba(225, 6, 0, 0.06)')
  headGrad.addColorStop(1, 'rgba(10, 13, 19, 0.9)')
  ctx.fillStyle = headGrad
  ctx.fillRect(0, 0, W, 54)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fillRect(0, 53, W, 1)

  // Red vertical stripe + title
  ctx.fillStyle = '#e10600'
  ctx.fillRect(24, 14, 7, 26)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 22px "Orbitron", ui-sans-serif, sans-serif'
  ctx.fillText('CAREER // TIMING SCREEN', 44, 35)

  // NF #19 pill
  drawRoundedRect(ctx, 430, 14, 96, 26, 4)
  ctx.fillStyle = 'rgba(225, 6, 0, 0.85)'
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 13px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText('NF #19', 478, 31)
  ctx.textAlign = 'left'

  // Right header telemetry status
  ctx.textAlign = 'right'
  ctx.fillStyle = '#94a3b8'
  ctx.font = '600 15px "JetBrains Mono", monospace'
  ctx.fillText(
    `LAP 1/1   ·   ${model.roles.length} STINT${model.roles.length === 1 ? '' : 'S'}   ·`,
    W - 115,
    33,
  )
  ctx.fillStyle = '#d4ff00'
  ctx.beginPath()
  ctx.arc(W - 96, 27, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = '700 15px "JetBrains Mono", monospace'
  ctx.fillText(model.hasOngoing ? 'LIVE' : 'FINAL', W - 26, 33)
  ctx.textAlign = 'left'

  // Active corner from car lapU
  const { roles, cornerCount } = model
  const activeCorner =
    roles.length > 0
      ? Math.min(cornerCount, Math.max(1, Math.floor(boot.lapU * cornerCount) + 1))
      : 1

  // ---- 3 RECESSED ZONE CARDS ----
  const bodyY = 68
  const bodyH = 356
  const leftX = 24
  const leftW = 580
  const midX = leftX + leftW + 20
  const midW = 860
  const rightX = midX + midW + 20
  const rightW = W - rightX - 24

  for (const [cx, cw] of [
    [leftX, leftW],
    [midX, midW],
    [rightX, rightW],
  ]) {
    drawRoundedRect(ctx, cx, bodyY, cw, bodyH, 10)
    ctx.fillStyle = 'rgba(11, 15, 22, 0.82)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  // ---- ZONE 1 (LEFT): F1 CIRCUIT TRACK MAP ----
  ctx.fillStyle = '#94a3b8'
  ctx.font = '700 13px "JetBrains Mono", monospace'
  ctx.fillText('TRACK MAP', leftX + 18, bodyY + 26)
  ctx.fillStyle = '#d4ff00'
  ctx.textAlign = 'right'
  ctx.fillText('LAP REPLAY', leftX + leftW - 18, bodyY + 26)
  ctx.textAlign = 'left'

  const track = getTrack()
  const mapOffX = leftX + 16
  const mapOffY = bodyY + 38
  const mapScaleX = (leftW - 32) / TRACK_VIEW.width
  const mapScaleY = (bodyH - 52) / TRACK_VIEW.height
  const mapScale = Math.min(mapScaleX, mapScaleY)
  const mapCenterOffX = mapOffX + ((leftW - 32) - TRACK_VIEW.width * mapScale) * 0.5
  const mapCenterOffY = mapOffY + ((bodyH - 52) - TRACK_VIEW.height * mapScale) * 0.5

  const toMap = (u: number) => {
    const p = track.pointAt(u)
    return { x: mapCenterOffX + p.x * mapScale, y: mapCenterOffY + p.y * mapScale }
  }

  // Track tarmac outer stroke
  ctx.beginPath()
  for (let i = 0; i <= 160; i += 1) {
    const pt = toMap(i / 160)
    if (i === 0) ctx.moveTo(pt.x, pt.y)
    else ctx.lineTo(pt.x, pt.y)
  }
  ctx.closePath()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 14
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Colored sector segments
  const cornerMap = new Map<number, typeof roles>()
  for (const r of roles) {
    const list = cornerMap.get(r.corner) ?? []
    list.push(r)
    cornerMap.set(r.corner, list)
  }
  const corners = Array.from(cornerMap.entries()).sort((a, b) => a[0] - b[0])
  corners.forEach(([corner, list], idx) => {
    const u0 = (corner - 1) / Math.max(1, cornerCount)
    const u1 = idx < corners.length - 1 ? (corners[idx + 1][0] - 1) / Math.max(1, cornerCount) : 1
    const lead = list[list.length - 1]
    ctx.beginPath()
    const steps = 40
    for (let s = 0; s <= steps; s += 1) {
      const pt = toMap(u0 + ((u1 - u0) * s) / steps)
      if (s === 0) ctx.moveTo(pt.x, pt.y)
      else ctx.lineTo(pt.x, pt.y)
    }
    ctx.strokeStyle = TONE_COLOR[lead.tone]
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.stroke()
  })

  // Crisp white racing centerline
  ctx.beginPath()
  for (let i = 0; i <= 160; i += 1) {
    const pt = toMap(i / 160)
    if (i === 0) ctx.moveTo(pt.x, pt.y)
    else ctx.lineTo(pt.x, pt.y)
  }
  ctx.closePath()
  ctx.strokeStyle = 'rgba(255,255,255,0.68)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Corner markers
  for (const [corner, list] of corners) {
    const u = (corner - 1) / Math.max(1, cornerCount)
    const pt = toMap(u)
    const lead = list[list.length - 1]
    const isAct = corner === activeCorner

    if (isAct) {
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, 17, 0, Math.PI * 2)
      ctx.strokeStyle = '#e10600'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, isAct ? 12 : 10, 0, Math.PI * 2)
    ctx.fillStyle = TONE_COLOR[lead.tone]
    ctx.fill()
    ctx.strokeStyle = '#06080b'
    ctx.lineWidth = 2.5
    ctx.stroke()

    ctx.fillStyle = '#06080b'
    ctx.font = '800 12px "Orbitron", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(String(corner), pt.x, pt.y + 4)
    if (lead.ongoing && lead.chronoIndex === roles.length - 1) {
      ctx.fillStyle = '#d4ff00'
      ctx.font = '800 12px "Orbitron", sans-serif'
      ctx.fillText('NOW', pt.x + 26, pt.y - 12)
    }
  }
  ctx.textAlign = 'left'

  // Glowing moving car dot
  const carPt = toMap(boot.lapU)
  ctx.beginPath()
  ctx.arc(carPt.x, carPt.y, 15, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(212, 255, 0, 0.25)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(carPt.x, carPt.y, 6.5, 0, Math.PI * 2)
  ctx.fillStyle = '#d4ff00'
  ctx.fill()

  // ---- ZONE 2 (CENTER): F1 BROADCAST TIMING TOWER ----
  ctx.fillStyle = '#94a3b8'
  ctx.font = '700 13px "JetBrains Mono", monospace'
  ctx.fillText('TIMING TOWER', midX + 18, bodyY + 26)
  ctx.fillStyle = '#d4ff00'
  ctx.textAlign = 'right'
  ctx.fillText('LATEST FIRST', midX + midW - 18, bodyY + 26)
  ctx.textAlign = 'left'

  // Column headers
  const colY = bodyY + 52
  ctx.fillStyle = '#64748b'
  ctx.font = '700 12px "JetBrains Mono", monospace'
  ctx.fillText('POS', midX + 20, colY)
  ctx.fillText('TRN', midX + 78, colY)
  ctx.fillText('ROLE // ORG', midX + 132, colY)
  ctx.fillText('DATES', midX + 545, colY)
  ctx.fillText('TYRE', midX + 706, colY)
  ctx.textAlign = 'right'
  ctx.fillText('GAP', midX + midW - 20, colY)
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  ctx.fillRect(midX + 16, colY + 9, midW - 32, 1)

  const ranked = [...roles].reverse().slice(0, 5)
  ranked.forEach((role, i) => {
    const ry = colY + 20 + i * 54
    const isAct = role.corner === activeCorner

    drawRoundedRect(ctx, midX + 16, ry, midW - 32, 46, 6)
    ctx.fillStyle = isAct
      ? 'rgba(225, 6, 0, 0.24)'
      : i % 2 === 0
        ? 'rgba(255, 255, 255, 0.03)'
        : 'rgba(255, 255, 255, 0.015)'
    ctx.fill()

    if (isAct) {
      ctx.fillStyle = '#e10600'
      ctx.fillRect(midX + 16, ry, 4, 46)
    }

    // Position badge
    drawRoundedRect(ctx, midX + 26, ry + 10, 38, 26, 4)
    ctx.fillStyle = i === 0 ? '#e10600' : 'rgba(255,255,255,0.09)'
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '800 14px "Orbitron", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`P${i + 1}`, midX + 45, ry + 28)
    ctx.textAlign = 'left'

    // Turn
    ctx.fillStyle = isAct ? '#d4ff00' : '#94a3b8'
    ctx.font = '700 14px "JetBrains Mono", monospace'
    ctx.fillText(`T${role.corner}`, midX + 78, ry + 28)

    // Role + Org
    ctx.fillStyle = '#f8fafc'
    ctx.font = '700 15px "Orbitron", sans-serif'
    const titleStr = role.title.toUpperCase().slice(0, 26)
    ctx.fillText(titleStr, midX + 132, ry + 21)

    if (role.ongoing) {
      const tw = ctx.measureText(titleStr).width
      drawRoundedRect(ctx, midX + 142 + tw, ry + 8, 40, 17, 3)
      ctx.fillStyle = '#d4ff00'
      ctx.fill()
      ctx.fillStyle = '#05070b'
      ctx.font = '800 10px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText('DRS', midX + 162 + tw, ry + 20)
      ctx.textAlign = 'left'
    }

    ctx.fillStyle = '#94a3b8'
    ctx.font = '500 13px "JetBrains Mono", monospace'
    ctx.fillText((role.org || '—').slice(0, 32), midX + 132, ry + 39)

    // Dates
    ctx.fillStyle = '#cbd5e1'
    ctx.font = '600 13px "JetBrains Mono", monospace'
    ctx.fillText((role.period || '—').slice(0, 16), midX + 545, ry + 28)

    // Pirelli compound circle
    const comp = COMPOUND_STYLE[role.compound]
    ctx.beginPath()
    ctx.arc(midX + 722, ry + 23, 13, 0, Math.PI * 2)
    ctx.fillStyle = '#090b10'
    ctx.fill()
    ctx.strokeStyle = comp.color
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = comp.color
    ctx.font = '800 11px "Orbitron", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(comp.label, midX + 722, ry + 27)
    ctx.textAlign = 'left'

    // Gap
    ctx.textAlign = 'right'
    ctx.fillStyle = role.overlapsPrev ? '#d4ff00' : '#94a3b8'
    ctx.font = '600 12px "JetBrains Mono", monospace'
    ctx.fillText(formatGap(role.gapMonths, role.overlapsPrev), midX + midW - 24, ry + 28)
    ctx.textAlign = 'left'
  })

  // ---- ZONE 3 (RIGHT): DERIVED INTENSITY TELEMETRY ----
  ctx.fillStyle = '#94a3b8'
  ctx.font = '700 13px "JetBrains Mono", monospace'
  ctx.fillText('INTENSITY (DERIVED)', rightX + 18, bodyY + 26)
  ctx.fillStyle = '#d4ff00'
  ctx.textAlign = 'right'
  ctx.fillText('TELEMETRY', rightX + rightW - 18, bodyY + 26)
  ctx.textAlign = 'left'

  const chartX = rightX + 18
  const chartY = bodyY + 46
  const chartW = rightW - 36
  const chartH = 156

  // Oscilloscope grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'
  ctx.lineWidth = 1
  for (let i = 0; i <= 4; i += 1) {
    const gy = chartY + (chartH * i) / 4
    ctx.beginPath()
    ctx.moveTo(chartX, gy)
    ctx.lineTo(chartX + chartW, gy)
    ctx.stroke()
  }

  // Intensity trace curve
  const tracePts = corners.map(([corner, list]) => {
    const u = (corner - 1) / Math.max(1, cornerCount)
    const peak = Math.max(...list.map((r) => r.intensity))
    return { x: chartX + u * chartW, y: chartY + chartH - 12 - peak * (chartH - 28) }
  })
  const firstY = tracePts[0]?.y ?? chartY + chartH - 16
  const lastY = tracePts[tracePts.length - 1]?.y ?? chartY + chartH - 16
  const allPts = [{ x: chartX, y: firstY }, ...tracePts.slice(1), { x: chartX + chartW, y: lastY }]

  ctx.beginPath()
  allPts.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(pt.x, pt.y)
    else ctx.lineTo(pt.x, pt.y)
  })
  ctx.lineTo(chartX + chartW, chartY + chartH)
  ctx.lineTo(chartX, chartY + chartH)
  ctx.closePath()
  const fillGrad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH)
  fillGrad.addColorStop(0, 'rgba(212, 255, 0, 0.36)')
  fillGrad.addColorStop(1, 'rgba(212, 255, 0, 0)')
  ctx.fillStyle = fillGrad
  ctx.fill()

  ctx.beginPath()
  allPts.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(pt.x, pt.y)
    else ctx.lineTo(pt.x, pt.y)
  })
  ctx.strokeStyle = '#d4ff00'
  ctx.lineWidth = 3
  ctx.stroke()

  // Live red playhead
  const playX = chartX + boot.lapU * chartW
  ctx.beginPath()
  ctx.moveTo(playX, chartY)
  ctx.lineTo(playX, chartY + chartH)
  ctx.strokeStyle = '#e10600'
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Throttle & Brake bar meters
  const maxDur = Math.max(1, ...roles.map((r) => r.durationMonths ?? 0))
  const maxGap = Math.max(1, ...roles.map((r) => (r.gapMonths && r.gapMonths > 0 ? r.gapMonths : 0)))
  const barsX = chartX + 94
  const barsW = chartW - 94
  const barGap = 6
  const barW = Math.max(8, (barsW - barGap * Math.max(0, corners.length - 1)) / Math.max(1, corners.length))

  // Throttle row
  const thY = chartY + chartH + 26
  ctx.fillStyle = '#94a3b8'
  ctx.font = '700 12px "JetBrains Mono", monospace'
  ctx.fillText('THROTTLE', chartX, thY + 26)
  corners.forEach(([corner, list], i) => {
    const val = Math.max(
      ...list.map((r) =>
        r.ongoing ? 1 : r.durationMonths ? 0.25 + 0.75 * (r.durationMonths / maxDur) : 0.25,
      ),
    )
    const bh = Math.round(32 * val)
    const bx = barsX + i * (barW + barGap)
    ctx.fillStyle = corner === activeCorner ? '#d4ff00' : 'rgba(212, 255, 0, 0.55)'
    ctx.fillRect(bx, thY + 32 - bh, barW, bh)
  })

  // Brake row
  const brY = thY + 46
  ctx.fillStyle = '#94a3b8'
  ctx.fillText('BRAKE', chartX, brY + 26)
  corners.forEach(([corner, list], i) => {
    const gap = Math.max(0, ...list.map((r) => r.gapMonths ?? 0))
    const val = gap > 0 ? 0.18 + 0.82 * Math.min(1, gap / maxGap) : 0.08
    const bh = Math.round(32 * val)
    const bx = barsX + i * (barW + barGap)
    ctx.fillStyle = corner === activeCorner ? '#e10600' : 'rgba(225, 6, 0, 0.58)'
    ctx.fillRect(bx, brY + 32 - bh, barW, bh)
  })

  ctx.fillStyle = '#64748b'
  ctx.font = '600 11px "JetBrains Mono", monospace'
  ctx.fillText('CLICK SCREEN TO ZOOM & INSPECT STINTS', chartX, bodyY + bodyH - 12)

  // ---- BOTTOM TICKER BAR (42px) ----
  const tickY = H - 42
  ctx.fillStyle = 'rgba(12, 14, 20, 0.96)'
  ctx.fillRect(0, tickY, W, 42)
  ctx.fillStyle = 'rgba(225, 6, 0, 0.65)'
  ctx.fillRect(0, tickY, W, 2)

  // F1 LIVE pill on left
  ctx.fillStyle = '#e10600'
  ctx.fillRect(0, tickY + 2, 114, 40)
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 14px "Orbitron", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('F1 LIVE', 57, tickY + 27)
  ctx.textAlign = 'left'

  const cur = model.currentRole
  const tickerStr = `LAP 1/1   //   ${cur ? `SECTOR ${sectorOf(cur, cornerCount)}   //   CURRENT: ${cur.title.toUpperCase()}${cur.org ? ` @ ${cur.org.toUpperCase()}` : ''}   //   ` : ''}STINTS: ${roles.length}${model.hasOngoing ? '   //   DRS ENABLED' : ''}   //   CLICK BOARD FOR FULL INTERACTIVE TELEMETRY      `
  ctx.save()
  ctx.beginPath()
  ctx.rect(122, tickY + 2, W - 122, 40)
  ctx.clip()
  ctx.fillStyle = '#e2e8f0'
  ctx.font = '700 15px "JetBrains Mono", monospace'
  const tw = Math.max(600, ctx.measureText(tickerStr).width)
  const ox = 132 - (boot.tickerOffset % tw)
  ctx.fillText(tickerStr, ox, tickY + 27)
  ctx.fillText(tickerStr, ox + tw, tickY + 27)
  ctx.restore()

  ctx.restore()
}

/**
 * Physical ultra-wide CAREER // TIMING SCREEN mounted on the right wall of the pit garage.
 * Renders a crisp, real WebGL 2048x480 live CanvasTexture directly onto the 3D screen mesh
 * (proper 3D depth-testing, 8x anisotropic filtering, zero CSS3D Z-bleed or oblique blur),
 * with a skippable GSAP TV power-on animation and click-to-zoom into the interactive DOM CareerOverlay.
 */
export function CareerBoard3D({
  preset,
  soundEnabled = false,
}: {
  preset: QualityPreset
  soundEnabled?: boolean
}) {
  const gl = useThree((s) => s.gl)
  const { active } = useGarage()
  const [items, setItems] = useState<ExperienceItem[]>(() => getExperience())

  useEffect(() => {
    const sync = () => setItems(getExperience())
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === EXPERIENCE_KEY) sync()
    }
    window.addEventListener('storage', onStorage)
    sync()
    return () => window.removeEventListener('storage', onStorage)
  }, [active])

  const model = useMemo(() => buildCareerModel(items), [items])

  const screenAsset = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = CANVAS_W
    canvas.height = CANVAS_H
    const ctx = canvas.getContext('2d')!
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
    texture.generateMipmaps = true
    texture.minFilter = LinearMipmapLinearFilter
    texture.magFilter = LinearFilter
    return { canvas, ctx, texture }
  }, [gl])

  const screenAssetRef = useRef(screenAsset)

  useEffect(() => {
    screenAssetRef.current = screenAsset
    return () => screenAsset.texture.dispose()
  }, [screenAsset])

  const hingeRef = useRef<Group>(null)
  const ledLeftMatRef = useRef<MeshStandardMaterial>(null)
  const ledRightMatRef = useRef<MeshStandardMaterial>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)

  const bootRef = useRef<BootRenderState>({
    stage: 0,
    lineScaleY: 0.005,
    lineAlpha: 0,
    flashAlpha: 0,
    bootChars: 0,
    bootProgress: 0,
    revealAlpha: 0,
    lapU: 0,
    tickerOffset: 0,
  })

  const stateRef = useRef({
    triggered: false,
    finished: false,
    inViewSec: 0,
    drawAcc: 0,
    dirty: true,
    scratchCenter: new Vector3(...TIMING_BOARD_SPEC.restCenter),
    scratchProj: new Vector3(),
  })

  const redraw = useCallback(() => {
    const asset = screenAssetRef.current
    renderTimingScreenCanvas(asset.ctx, model, bootRef.current)
    asset.texture.needsUpdate = true
    stateRef.current.dirty = false
  }, [model])

  useEffect(() => {
    stateRef.current.dirty = true
  }, [model])

  const setLedsLive = useCallback((live: boolean) => {
    const c = new Color(live ? '#22c55e' : '#e10600')
    ;[ledLeftMatRef.current, ledRightMatRef.current].forEach((m) => {
      if (!m) return
      m.color.copy(c)
      m.emissive.copy(c)
      m.emissiveIntensity = live ? 2.4 : 1.5
    })
  }, [])

  const finishImmediately = useCallback(() => {
    timelineRef.current?.kill()
    timelineRef.current = null
    stateRef.current.triggered = true
    stateRef.current.finished = true
    if (hingeRef.current) hingeRef.current.rotation.x = TIMING_BOARD_SPEC.restTilt
    setLedsLive(true)
    bootRef.current.stage = 3
    bootRef.current.revealAlpha = 1
    bootRef.current.lineAlpha = 0
    bootRef.current.flashAlpha = 0
    redraw()
    try {
      window.sessionStorage.setItem(BOOT_SESSION_KEY, '1')
    } catch {
      // ignore
    }
  }, [setLedsLive, redraw])

  const triggerPowerOn = useCallback(() => {
    if (stateRef.current.triggered) return
    stateRef.current.triggered = true

    let alreadyPlayed = false
    try {
      alreadyPlayed = window.sessionStorage.getItem(BOOT_SESSION_KEY) === '1'
    } catch {
      // ignore
    }

    const reduced = garageFlags.reduceMotion || preset.tier === 'low'
    const hinge = hingeRef.current
    const b = bootRef.current

    if (reduced) {
      if (hinge) hinge.rotation.x = TIMING_BOARD_SPEC.restTilt
      setLedsLive(true)
      b.stage = 3
      b.revealAlpha = 0
      const tl = gsap.timeline({ onComplete: finishImmediately })
      tl.to(b, {
        revealAlpha: 1,
        duration: 0.3,
        ease: 'power2.out',
        onUpdate: () => {
          stateRef.current.dirty = true
        },
      })
      timelineRef.current = tl
      return
    }

    playBoardPowerSound(soundEnabled)

    if (alreadyPlayed) {
      b.stage = 3
      b.revealAlpha = 0
      const tl = gsap.timeline({ onComplete: finishImmediately })
      if (hinge) {
        tl.to(hinge.rotation, { x: TIMING_BOARD_SPEC.restTilt, duration: 0.45, ease: 'power3.out' }, 0)
      }
      tl.call(() => setLedsLive(true), [], 0.2)
      tl.to(
        b,
        {
          revealAlpha: 1,
          duration: 0.38,
          ease: 'power2.out',
          onUpdate: () => {
            stateRef.current.dirty = true
          },
        },
        0.2,
      )
      timelineRef.current = tl
      return
    }

    // Full ~3.4s TV power-on choreography: hinge open -> CRT expand -> boot console -> live screen
    const fullBootLen = BOOT_LINES.join('\n').length
    const tl = gsap.timeline({ onComplete: finishImmediately })

    if (hinge) {
      hinge.rotation.x = TIMING_BOARD_SPEC.stowedTilt
      tl.to(hinge.rotation, { x: TIMING_BOARD_SPEC.overshootTilt, duration: 0.8, ease: 'power2.out' }, 0)
      tl.to(hinge.rotation, { x: TIMING_BOARD_SPEC.restTilt, duration: 0.3, ease: 'sine.out' }, 0.8)
    }
    tl.call(() => setLedsLive(true), [], 0.8)

    // CRT white line expansion + single soft-gray flash
    tl.call(
      () => {
        b.stage = 1
        b.lineAlpha = 0.92
        b.lineScaleY = 0.006
        stateRef.current.dirty = true
      },
      [],
      0.9,
    )
    tl.to(
      b,
      {
        lineScaleY: 1,
        duration: 0.24,
        ease: 'power2.out',
        onUpdate: () => {
          stateRef.current.dirty = true
        },
      },
      0.95,
    )
    tl.to(
      b,
      {
        lineAlpha: 0,
        flashAlpha: 0.32,
        duration: 0.1,
        onUpdate: () => {
          stateRef.current.dirty = true
        },
      },
      1.18,
    )
    tl.to(
      b,
      {
        flashAlpha: 0,
        duration: 0.18,
        onUpdate: () => {
          stateRef.current.dirty = true
        },
      },
      1.28,
    )

    // Boot console text + progress bar
    tl.call(
      () => {
        b.stage = 2
        b.bootChars = 0
        b.bootProgress = 0
        stateRef.current.dirty = true
      },
      [],
      1.35,
    )
    tl.to(
      b,
      {
        bootChars: fullBootLen,
        bootProgress: 1,
        duration: 1.0,
        ease: 'none',
        onUpdate: () => {
          stateRef.current.dirty = true
        },
      },
      1.36,
    )

    // Live F1 Timing Screen fade in
    tl.call(
      () => {
        b.stage = 3
        b.revealAlpha = 0
        stateRef.current.dirty = true
      },
      [],
      2.48,
    )
    tl.to(
      b,
      {
        revealAlpha: 1,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate: () => {
          stateRef.current.dirty = true
        },
      },
      2.5,
    )

    timelineRef.current = tl
  }, [finishImmediately, setLedsLive, soundEnabled, preset.tier])

  // Trigger immediately when Career station is selected
  useEffect(() => {
    if (active === 'experience') triggerPowerOn()
  }, [active, triggerPowerOn])

  useEffect(() => {
    return () => {
      timelineRef.current?.kill()
    }
  }, [])

  // Initial pose & standby render
  useEffect(() => {
    let alreadyPlayed = false
    try {
      alreadyPlayed = window.sessionStorage.getItem(BOOT_SESSION_KEY) === '1'
    } catch {
      // ignore
    }
    if (hingeRef.current) {
      hingeRef.current.rotation.x =
        garageFlags.reduceMotion || alreadyPlayed
          ? TIMING_BOARD_SPEC.restTilt
          : TIMING_BOARD_SPEC.stowedTilt
    }
    if (alreadyPlayed) {
      finishImmediately()
    } else {
      redraw()
    }
  }, [finishImmediately, redraw])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const s = stateRef.current
    const g = getGarageState()

    // Check if board is in camera view during Explore to auto-boot after 1s
    s.scratchProj.copy(s.scratchCenter).project(state.camera)
    const visible =
      s.scratchProj.z > -1 &&
      s.scratchProj.z < 1 &&
      Math.abs(s.scratchProj.x) <= 1.05 &&
      Math.abs(s.scratchProj.y) <= 1.05

    if (!s.triggered && g.mode === 'explore') {
      if (visible) {
        s.inViewSec += dt
        if (s.inViewSec >= 1.0) triggerPowerOn()
      } else {
        s.inViewSec = Math.max(0, s.inViewSec - dt * 2)
      }
    }

    // Advance live car lap dot + ticker smoothly (~18fps redraw only when visible & live)
    if (bootRef.current.stage === 3 && visible && !garageFlags.reduceMotion) {
      bootRef.current.lapU = (bootRef.current.lapU + dt * 0.09) % 1
      bootRef.current.tickerOffset += dt * 46
      s.drawAcc += dt
      if (s.drawAcc >= 0.055) {
        s.drawAcc = 0
        s.dirty = true
      }
    }

    if (s.dirty) {
      redraw()
    }
  })

  const {
    width,
    height,
    screenWidth,
    screenHeight,
    frameDepth,
    hingeY,
    wallOffset,
    wallX,
    centerZ,
    ceilingY,
  } = TIMING_BOARD_SPEC

  const hangerLen = Math.max(0.05, ceilingY - hingeY)
  const hangerX = width * 0.38

  const handleBoardClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    if (!stateRef.current.finished && stateRef.current.triggered) {
      finishImmediately()
      return
    }
    triggerPowerOn()
    if (getGarageState().active !== 'experience') {
      flyTo('experience')
    }
  }

  return (
    <group name="PROP_timingBoard" position={[wallX, 0, centerZ]} rotation={[0, -Math.PI / 2, 0]}>
      {/* Fixed ceiling hanger rods + right-wall anchor brackets */}
      {[-hangerX, hangerX].map((x, idx) => (
        <group key={idx} position={[x, 0, 0]}>
          <mesh position={[0, ceilingY - 0.015, wallOffset]}>
            <boxGeometry args={[0.16, 0.03, 0.16]} />
            <meshStandardMaterial color="#161820" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0, hingeY + hangerLen * 0.5, wallOffset]}>
            <cylinderGeometry args={[0.022, 0.022, hangerLen, 12]} />
            <meshStandardMaterial color="#20242e" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, hingeY, wallOffset * 0.5]}>
            <boxGeometry args={[0.08, 0.08, wallOffset]} />
            <meshStandardMaterial color="#181b24" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0, hingeY, 0.015]}>
            <boxGeometry args={[0.2, 0.22, 0.03]} />
            <meshStandardMaterial color="#14161e" metalness={0.85} roughness={0.38} />
          </mesh>
        </group>
      ))}

      {/* Top horizontal hinge axle bar */}
      <mesh position={[0, hingeY, wallOffset]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.028, 0.028, width * 0.84, 14]} />
        <meshStandardMaterial color="#222630" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Hinged Timing Board Assembly */}
      <group ref={hingeRef} position={[0, hingeY, wallOffset]}>
        <object3D name="ANCHOR_board_career" position={[0, -height * 0.5, frameDepth * 0.5 + 0.04]} />

        {/* Sleek dark-anodized steel TV chassis */}
        <mesh position={[0, -height * 0.5, 0]} castShadow receiveShadow onClick={handleBoardClick}>
          <boxGeometry args={[width, height, frameDepth]} />
          <meshStandardMaterial color="#0e1016" metalness={0.78} roughness={0.32} />
        </mesh>

        {/* Reused F1 red top & bottom trim bars */}
        <mesh position={[0, -0.02, frameDepth * 0.5 + 0.005]}>
          <boxGeometry args={[width + 0.02, 0.04, 0.02]} />
          <meshStandardMaterial color="#e10600" metalness={0.55} roughness={0.34} />
        </mesh>
        <mesh position={[0, -height + 0.02, frameDepth * 0.5 + 0.005]}>
          <boxGeometry args={[width + 0.02, 0.04, 0.02]} />
          <meshStandardMaterial color="#e10600" metalness={0.55} roughness={0.34} />
        </mesh>

        {/* Brushed-metal thin side bezels */}
        <mesh position={[-width * 0.5 + 0.025, -height * 0.5, frameDepth * 0.5 + 0.003]}>
          <boxGeometry args={[0.05, height, 0.018]} />
          <meshStandardMaterial color="#1a1e28" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[width * 0.5 - 0.025, -height * 0.5, frameDepth * 0.5 + 0.003]}>
          <boxGeometry args={[0.05, height, 0.018]} />
          <meshStandardMaterial color="#1a1e28" metalness={0.82} roughness={0.3} />
        </mesh>

        {/* Standby (red) / Live (green) status LEDs */}
        <mesh position={[-width * 0.5 + 0.14, -height + 0.02, frameDepth * 0.5 + 0.018]}>
          <sphereGeometry args={[0.015, 12, 12]} />
          <meshStandardMaterial
            ref={ledLeftMatRef}
            color="#e10600"
            emissive="#e10600"
            emissiveIntensity={1.5}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[width * 0.5 - 0.14, -height + 0.02, frameDepth * 0.5 + 0.018]}>
          <sphereGeometry args={[0.015, 12, 12]} />
          <meshStandardMaterial
            ref={ledRightMatRef}
            color="#e10600"
            emissive="#e10600"
            emissiveIntensity={1.5}
            toneMapped={false}
          />
        </mesh>

        {/* Razor-sharp live 2048x480 WebGL CanvasTexture screen (proper 3D depth-testing!) */}
        <mesh position={[0, -height * 0.5, frameDepth * 0.5 + 0.004]} onClick={handleBoardClick}>
          <planeGeometry args={[screenWidth, screenHeight]} />
          <meshBasicMaterial map={screenAsset.texture} toneMapped={false} />
        </mesh>

        {/* Subtle specular glass reflection layer */}
        <mesh position={[0, -height * 0.5, frameDepth * 0.5 + 0.008]}>
          <planeGeometry args={[screenWidth, screenHeight]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.045}
            roughness={0.1}
            metalness={0.1}
            clearcoat={0.7}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}
