import { Code2, ExternalLink } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ALBERT_PARK_WAYPOINTS } from '../../config/stations'
import { getProjects } from '../../data/projects'
import {
  cycleCameraMode,
  getProjectTrackT,
  resetLapTelemetry,
  scrollTelemetry,
  setRaceMode,
  setWorldActive as setWorldZoneActive,
  subscribeCameraMode,
  subscribeNearbyProject,
  subscribeRaceMode,
  subscribeWorldActive,
  triggerWarpBoost,
  type CameraMode,
} from '../../state/scrollTelemetry'
import { f1EngineAudio } from '../../utils/f1EngineAudio'

const DIAL_RADIUS = 44
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS
const ARC_FRACTION = 260 / 360
const ARC_LENGTH = DIAL_CIRCUMFERENCE * ARC_FRACTION
const INNER_RADIUS = 36
const INNER_CIRCUMFERENCE = 2 * Math.PI * INNER_RADIUS
const INNER_ARC_LENGTH = INNER_CIRCUMFERENCE * ARC_FRACTION
const SHIFT_LEDS = 15

function formatLapTime(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms))
  const mins = Math.floor(clamped / 60000)
  const secs = Math.floor((clamped % 60000) / 1000)
  const millis = clamped % 1000
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

/** Projects ALBERT_PARK_WAYPOINTS into a normalized 120x120 SVG minimap path + point sampler */
function buildAlbertParkMinimap() {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, , z] of ALBERT_PARK_WAYPOINTS) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  const pad = 14
  const size = 120 - pad * 2
  const span = Math.max(1, maxX - minX, maxZ - minZ)
  const offsetX = pad + (size - ((maxX - minX) / span) * size) * 0.5
  const offsetY = pad + (size - ((maxZ - minZ) / span) * size) * 0.5

  const pts = ALBERT_PARK_WAYPOINTS.map(([x, , z]) => ({
    x: offsetX + ((x - minX) / span) * size,
    y: offsetY + ((maxZ - z) / span) * size,
  }))

  const d = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')

  const samplePoint = (t: number) => {
    const clamped = Math.max(0, Math.min(1, t))
    const f = clamped * (pts.length - 1)
    const i0 = Math.floor(f)
    const i1 = Math.min(pts.length - 1, i0 + 1)
    const frac = f - i0
    return {
      x: pts[i0].x + (pts[i1].x - pts[i0].x) * frac,
      y: pts[i0].y + (pts[i1].y - pts[i0].y) * frac,
    }
  }

  return { d, start: pts[0], finish: pts[pts.length - 1], samplePoint }
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  cockpit: 'COCKPIT',
  tcam: 'T-CAM',
  chase: 'CHASE',
}

/**
 * Full F1 Racing Game HUD active when the car enters the Albert Park racetrack (#world-zone):
 * - Top-Left: Live F1 Timing Tower (POS, LAP, Stopwatch, S1/S2/S3, DRS, BEST)
 * - Top-Right: Live Albert Park Circuit Minimap + Game Controls (Race Mode, Camera, Audio, Restart)
 * - Bottom-Center: F1 Halo Telemetry Cluster (BATT %, 15-LED Shift Bar, Gear, HARVESTING/OVERTAKE, MPH & RPM)
 * - Center-Top: Chequered Flag Lap Complete Banner
 */
export function RacetrackTelemetryHUD({ disabled }: { disabled: boolean }) {
  const [worldActive, setWorldActive] = useState(() => scrollTelemetry.inWorldZone)
  const [raceMode, setRaceModeState] = useState(() => scrollTelemetry.raceMode)
  const [cameraMode, setCameraModeState] = useState<CameraMode>(() => scrollTelemetry.cameraMode)
  const [audioOn, setAudioOn] = useState(() => scrollTelemetry.audioEnabled)
  const [nearbyProjectIdx, setNearbyProjectIdx] = useState(() => scrollTelemetry.nearbyProjectIndex)
  const [finishBanner, setFinishBanner] = useState<{
    lapMs: number
    bestMs: number | null
    topMph: number
  } | null>(null)

  const projects = useMemo(() => getProjects(), [])
  const minimap = useMemo(() => buildAlbertParkMinimap(), [])

  // Bottom-center Halo Cluster refs
  const battArcRef = useRef<SVGCircleElement>(null)
  const battTextRef = useRef<HTMLSpanElement>(null)
  const gearTextRef = useRef<HTMLSpanElement>(null)
  const modeTextRef = useRef<HTMLSpanElement>(null)
  const overtakeBtnRef = useRef<HTMLButtonElement>(null)
  const mphTextRef = useRef<HTMLSpanElement>(null)
  const rpmTextRef = useRef<HTMLSpanElement>(null)
  const rpmArcRef = useRef<SVGCircleElement>(null)
  const pedalArcRef = useRef<SVGCircleElement>(null)
  const ledRefs = useRef<(HTMLSpanElement | null)[]>([])

  // Top-left Timing Tower & Top-right Minimap refs
  const lapTimeRef = useRef<HTMLSpanElement>(null)
  const lapNumRef = useRef<HTMLSpanElement>(null)
  const bestLapRef = useRef<HTMLSpanElement>(null)
  const drsBadgeRef = useRef<HTMLSpanElement>(null)
  const sectorRefs = useRef<(HTMLSpanElement | null)[]>([])
  const mapDotRef = useRef<SVGGElement>(null)
  const wasFinishedRef = useRef(false)

  useEffect(() => {
    const unsubWorld = subscribeWorldActive((active) => {
      setWorldActive(active)
      if (!active) {
        setRaceMode(false)
        f1EngineAudio.update(3982, 0, false, 0)
      }
    })
    const unsubRace = subscribeRaceMode(setRaceModeState)
    const unsubCam = subscribeCameraMode(setCameraModeState)
    const unsubProj = subscribeNearbyProject(setNearbyProjectIdx)
    return () => {
      unsubWorld()
      unsubRace()
      unsubCam()
      unsubProj()
    }
  }, [])

  useEffect(() => {
    if (disabled || !worldActive) return

    let raf = 0

    const update = () => {
      const batt = Math.max(0, Math.min(100, scrollTelemetry.ersBattery))
      const battFrac = batt / 100
      const rpmNorm = Math.max(0, Math.min(1, scrollTelemetry.rpmNormalized))
      const mph = Math.round(scrollTelemetry.speedMph)
      const rpm = Math.round(scrollTelemetry.rpm)
      const gear = scrollTelemetry.gearLabel
      const mode = scrollTelemetry.ersMode
      const overtake = scrollTelemetry.overtakeActive && batt > 1
      const throttle = scrollTelemetry.throttle
      const brake = scrollTelemetry.brake

      // 1) Left dial: ERS Battery
      if (battArcRef.current) {
        battArcRef.current.style.strokeDashoffset = `${ARC_LENGTH * (1 - battFrac)}`
        battArcRef.current.style.stroke =
          batt < 15 ? '#ef4444' : batt < 35 ? '#f59e0b' : '#dcf836'
      }
      if (battTextRef.current) {
        battTextRef.current.textContent = `${Math.round(batt)}%`
      }

      // 2) Center column: Gear + ERS Mode + Overtake
      if (gearTextRef.current) gearTextRef.current.textContent = gear
      if (modeTextRef.current) {
        modeTextRef.current.textContent = mode
        modeTextRef.current.style.color =
          mode === 'OVERTAKE'
            ? '#dcf836'
            : mode === 'DEPLOYING'
              ? '#38bdf8'
              : 'rgba(244, 244, 245, 0.82)'
      }
      if (overtakeBtnRef.current) {
        overtakeBtnRef.current.dataset.active = overtake ? 'true' : 'false'
      }

      // 3) Right dial: MPH, RPM, RPM arc & pedal inner ring
      if (mphTextRef.current) mphTextRef.current.textContent = String(mph)
      if (rpmTextRef.current) rpmTextRef.current.textContent = String(rpm)
      if (rpmArcRef.current) {
        rpmArcRef.current.style.strokeDashoffset = `${ARC_LENGTH * (1 - rpmNorm)}`
        rpmArcRef.current.style.stroke =
          rpmNorm > 0.88
            ? '#d946ef'
            : rpmNorm > 0.68
              ? '#e10600'
              : rpmNorm > 0.42
                ? '#dcf836'
                : '#22c55e'
      }
      if (pedalArcRef.current) {
        const pedalVal = brake > 0.05 ? brake : throttle
        pedalArcRef.current.style.strokeDashoffset = `${INNER_ARC_LENGTH * (1 - pedalVal)}`
        pedalArcRef.current.style.stroke = brake > 0.05 ? '#ef4444' : '#22c55e'
        pedalArcRef.current.style.opacity = pedalVal > 0.03 ? '0.9' : '0.18'
      }

      // 4) Top 15-LED shift strip
      const litCount = Math.round(rpmNorm * SHIFT_LEDS)
      for (let i = 0; i < SHIFT_LEDS; i += 1) {
        const el = ledRefs.current[i]
        if (el) el.style.opacity = i < litCount ? '1' : '0.14'
      }

      // 5) Timing Tower: Lap stopwatch, sectors, DRS, Best Lap
      if (lapTimeRef.current) {
        lapTimeRef.current.textContent = formatLapTime(scrollTelemetry.lapTimeMs)
      }
      if (lapNumRef.current) {
        lapNumRef.current.textContent = `LAP ${scrollTelemetry.lapCount}`
      }
      if (bestLapRef.current) {
        bestLapRef.current.textContent =
          scrollTelemetry.bestLapMs !== null ? formatLapTime(scrollTelemetry.bestLapMs) : '--:--.---'
      }
      if (drsBadgeRef.current) {
        drsBadgeRef.current.dataset.active = scrollTelemetry.drsActive ? 'true' : 'false'
      }
      for (let s = 1; s <= 3; s += 1) {
        const el = sectorRefs.current[s - 1]
        if (!el) continue
        el.dataset.state =
          scrollTelemetry.circuitSector > s
            ? 'done'
            : scrollTelemetry.circuitSector === s
              ? 'active'
              : 'idle'
      }

      // 6) Live Albert Park Minimap marker
      if (mapDotRef.current) {
        const pt = minimap.samplePoint(scrollTelemetry.carSplineT)
        mapDotRef.current.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`)
      }

      // 7) Sync audio state if toggled via M key
      if (scrollTelemetry.audioEnabled !== audioOn) {
        setAudioOn(scrollTelemetry.audioEnabled)
      }

      // 8) Chequered flag banner on lap finish
      if (scrollTelemetry.lapFinished && !wasFinishedRef.current) {
        wasFinishedRef.current = true
        setFinishBanner({
          lapMs: scrollTelemetry.lastLapMs ?? scrollTelemetry.lapTimeMs,
          bestMs: scrollTelemetry.bestLapMs,
          topMph: scrollTelemetry.topSpeedMph,
        })
      } else if (!scrollTelemetry.lapFinished && wasFinishedRef.current) {
        wasFinishedRef.current = false
        setFinishBanner(null)
      }

      raf = requestAnimationFrame(update)
    }

    raf = requestAnimationFrame(update)
    return () => cancelAnimationFrame(raf)
  }, [disabled, worldActive, minimap, audioOn])

  if (disabled || !worldActive) return null

  const handleRestartLap = () => {
    resetLapTelemetry()
    scrollTelemetry.lapCount += 1
    setFinishBanner(null)
    wasFinishedRef.current = false
    if (scrollTelemetry.lenis) {
      scrollTelemetry.lenis.scrollTo(scrollTelemetry.worldStartY, { duration: 0.9 })
    } else {
      window.scrollTo({ top: scrollTelemetry.worldStartY, behavior: 'smooth' })
    }
  }

  const handleToggleAudio = () => {
    const next = !scrollTelemetry.audioEnabled
    const enabled = f1EngineAudio.setEnabled(next)
    scrollTelemetry.audioEnabled = enabled
    setAudioOn(enabled)
  }

  const handleWarpToBay = (index: number) => {
    const targetT = getProjectTrackT(index, projects.length)
    // Invert carT = 0.015 + ((worldProgress - 0.14) / 0.86) * 0.945, stopping ~18m before the billboard so it fills the windshield cleanly
    const viewT = Math.max(0.05, targetT - 0.025)
    const raceFraction = Math.max(0, Math.min(1, (viewT - 0.015) / 0.945))
    const targetWorldProgress = 0.14 + raceFraction * 0.86
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const worldStartY = scrollTelemetry.worldStartY
    const targetY = worldStartY + targetWorldProgress * Math.max(1, maxScroll - worldStartY)
    triggerWarpBoost(0.65)
    if (scrollTelemetry.lenis) {
      scrollTelemetry.lenis.scrollTo(targetY, { duration: 1.15 })
    } else {
      window.scrollTo({ top: targetY, behavior: 'smooth' })
    }
  }

  const nearbyProject = nearbyProjectIdx >= 0 ? projects[nearbyProjectIdx] ?? null : null

  const startOvertake = () => {
    scrollTelemetry.overtakeActive = true
  }
  const stopOvertake = () => {
    scrollTelemetry.overtakeActive = false
  }

  return (
    <div
      style={{ opacity: 'var(--world-opacity, 0)' }}
      className="pointer-events-none fixed inset-0 z-[var(--z-hud)] transition-opacity duration-200"
      role="region"
      aria-label="F1 Racetrack Game HUD"
    >
      {/* TOP-LEFT: F1 BROADCAST TIMING TOWER */}
      <div className="fixed top-3 left-3 flex flex-col gap-1.5 sm:top-4 sm:left-4">
        <div className="overflow-hidden rounded-lg border border-white/15 bg-[#090b10]/72 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#e10600]/90 px-2.5 py-1 font-mono-data text-[10px] font-bold uppercase tracking-[0.14em] text-white">
            <span>ALBERT PARK</span>
            <span ref={lapNumRef}>LAP 1</span>
          </div>

          <div className="px-2.5 py-2">
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-mono-data text-[10px] font-bold text-zinc-400">POS</span>
              <span className="font-display text-sm font-black text-white">P1</span>
              <span
                ref={lapTimeRef}
                className="font-mono-data text-sm font-bold tabular-nums text-white sm:text-base"
              >
                00:00.000
              </span>
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/10 pt-1.5">
              <div className="flex items-center gap-1">
                {(['S1', 'S2', 'S3'] as const).map((label, idx) => (
                  <span
                    key={label}
                    ref={(el) => {
                      sectorRefs.current[idx] = el
                    }}
                    data-state="idle"
                    className="rounded px-1.5 py-0.5 font-mono-data text-[9px] font-bold text-zinc-500 bg-white/5 data-[state=active]:bg-[#dcf836]/20 data-[state=active]:text-[#dcf836] data-[state=done]:bg-[#22c55e]/25 data-[state=done]:text-[#4ade80]"
                  >
                    {label}
                  </span>
                ))}
              </div>

              <span
                ref={drsBadgeRef}
                data-active="false"
                className="rounded border border-white/15 px-1.5 py-0.5 font-mono-data text-[9px] font-black tracking-wider text-zinc-500 transition-colors data-[active=true]:border-[#22c55e] data-[active=true]:bg-[#22c55e]/20 data-[active=true]:text-[#4ade80] data-[active=true]:shadow-[0_0_10px_rgba(34,197,94,0.45)]"
              >
                DRS
              </span>
            </div>

            <div className="mt-1 flex items-center justify-between font-mono-data text-[9px] text-zinc-400">
              <span>BEST</span>
              <span ref={bestLapRef} className="tabular-nums text-[#d946ef]">
                --:--.---
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* TOP-RIGHT: LIVE ALBERT PARK MINIMAP + GAME CONTROLS */}
      <div className="fixed top-3 right-3 flex flex-col items-end gap-2 sm:top-4 sm:right-4">
        <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !raceMode
              setRaceMode(next)
              if (!next) {
                setWorldZoneActive(false)
                document.documentElement.style.setProperty('--world-opacity', '0')
              }
            }}
            className={`cursor-pointer rounded-md border px-2.5 py-1.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur-md transition-all ${
              raceMode
                ? 'border-[#e10600] bg-[#e10600]/85 text-white shadow-[0_0_18px_rgba(225,6,0,0.45)]'
                : 'border-white/15 bg-[#090b10]/72 text-zinc-200 hover:border-white/40 hover:text-white'
            }`}
          >
            {raceMode ? 'EXIT TRACK' : 'RACE VIEW [TAB]'}
          </button>

          <button
            type="button"
            onClick={() => cycleCameraMode()}
            className="cursor-pointer rounded-md border border-white/15 bg-[#090b10]/72 px-2.5 py-1.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-200 backdrop-blur-md transition-colors hover:border-white/40 hover:text-white"
          >
            CAM: {CAMERA_LABELS[cameraMode]} [C]
          </button>

          <button
            type="button"
            onClick={handleToggleAudio}
            className={`cursor-pointer rounded-md border px-2.5 py-1.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur-md transition-colors ${
              audioOn
                ? 'border-[#dcf836]/70 bg-[#dcf836]/15 text-[#ecff6b]'
                : 'border-white/15 bg-[#090b10]/72 text-zinc-400 hover:border-white/40 hover:text-white'
            }`}
          >
            SFX: {audioOn ? 'ON' : 'OFF'} [M]
          </button>
        </div>

        {/* Live SVG Albert Park Track Map */}
        <div className="hidden rounded-lg border border-white/12 bg-[#090b10]/65 p-1.5 backdrop-blur-md sm:block">
          <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden="true">
            <path
              d={minimap.d}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={minimap.d}
              fill="none"
              stroke="rgba(255,255,255,0.7)"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx={minimap.start.x} cy={minimap.start.y} r="3" fill="#22c55e" />
            <circle cx={minimap.finish.x} cy={minimap.finish.y} r="3" fill="#e10600" />
            <g ref={mapDotRef} transform={`translate(${minimap.start.x} ${minimap.start.y})`}>
              <circle r="7" fill="rgba(220,248,54,0.28)" />
              <circle r="3.6" fill="#dcf836" stroke="#090b10" strokeWidth="1.2" />
            </g>
          </svg>
        </div>
      </div>

      {/* CENTER-TOP: CHEQUERED FLAG LAP COMPLETE BANNER */}
      {finishBanner && (
        <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2">
          <div className="flex flex-col items-center rounded-xl border border-[#dcf836]/45 bg-[#090b10]/88 px-6 py-4 text-center shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-md">
            <span className="font-mono-data text-[10px] font-bold uppercase tracking-[0.22em] text-[#dcf836]">
              CHEQUERED FLAG // ALBERT PARK
            </span>
            <span className="mt-1 font-display text-2xl font-black tabular-nums text-white sm:text-3xl">
              {formatLapTime(finishBanner.lapMs)}
            </span>
            <div className="mt-1.5 flex items-center gap-4 font-mono-data text-[11px] text-zinc-300">
              <span>TOP SPEED: {finishBanner.topMph} MPH</span>
              {finishBanner.bestMs !== null && (
                <span className="text-[#d946ef]">BEST: {formatLapTime(finishBanner.bestMs)}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleRestartLap}
              className="mt-3 cursor-pointer rounded-full border border-[#e10600] bg-[#e10600] px-4 py-1.5 font-mono-data text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-transform hover:scale-105"
            >
              NEW LAP [R]
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT: TRACKSIDE PROJECT INSPECTOR + BAY WARP STRIP */}
      {projects.length > 0 && (
        <div className="pointer-events-auto fixed right-3 bottom-3 hidden w-72 flex-col items-end gap-2 sm:right-4 sm:bottom-4 lg:flex">
          {nearbyProject && (
            <div className="w-full overflow-hidden rounded-xl border border-[#dcf836]/45 bg-[#090b10]/85 p-3.5 shadow-[0_16px_42px_rgba(0,0,0,0.72)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-[#e10600] px-1.5 py-0.5 font-mono-data text-[9px] font-bold uppercase tracking-[0.14em] text-white">
                  BAY {String(nearbyProjectIdx + 1).padStart(2, '0')} // TRACKSIDE
                </span>
                <span className="font-mono-data text-[10px] font-bold tabular-nums text-[#dcf836]">
                  {nearbyProject.performance}%
                </span>
              </div>

              <h3 className="mt-2 font-display text-sm font-extrabold uppercase tracking-[0.04em] text-white">
                {nearbyProject.title}
              </h3>

              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300">
                {nearbyProject.description || 'Engineered and published on GitHub.'}
              </p>

              <div className="mt-2 flex flex-wrap gap-1">
                {nearbyProject.tech.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono-data text-[9px] uppercase text-zinc-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                {nearbyProject.liveUrl && nearbyProject.liveUrl !== '#' && (
                  <a
                    href={nearbyProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-[#e10600] px-2.5 py-1.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#ff1e17]"
                  >
                    <ExternalLink size={12} />
                    <span>LIVE [E]</span>
                  </a>
                )}
                {nearbyProject.githubUrl && nearbyProject.githubUrl !== '#' && (
                  <a
                    href={nearbyProject.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-200 transition-colors hover:border-white/40 hover:text-white"
                  >
                    <Code2 size={12} />
                    <span>SOURCE</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Compact Trackside Project Bay Quick-Jump Strip */}
          <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#090b10]/72 px-2 py-1.5 backdrop-blur-md">
            <span className="mr-1 font-mono-data text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400">
              BAYS
            </span>
            {projects.map((p, idx) => {
              const active = idx === nearbyProjectIdx
              return (
                <button
                  key={p.id}
                  type="button"
                  title={`Drive to Bay ${String(idx + 1).padStart(2, '0')}: ${p.title}`}
                  onClick={() => handleWarpToBay(idx)}
                  className={`h-6 min-w-6 cursor-pointer rounded px-1 font-mono-data text-[10px] font-bold tabular-nums transition-all ${
                    active
                      ? 'bg-[#dcf836] text-black shadow-[0_0_10px_rgba(220,248,54,0.55)]'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: EA F1 HALO TELEMETRY CLUSTER (BATT | GEAR & OVERTAKE | MPH & RPM) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 sm:bottom-4">
        <div className="relative flex flex-col items-center rounded-[2rem] border border-white/15 bg-[#090b10]/68 px-3 pt-2 pb-2 shadow-[0_18px_48px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md sm:px-5 sm:pt-2.5 sm:pb-2.5">
          {/* Top 15-segment F1 RPM Shift Light Strip */}
          <div className="mb-1.5 flex items-center gap-1" aria-hidden="true">
            {Array.from({ length: SHIFT_LEDS }, (_, i) => {
              const color =
                i < 5
                  ? 'bg-[#22c55e] shadow-[0_0_8px_#22c55e]'
                  : i < 10
                    ? 'bg-[#ef4444] shadow-[0_0_8px_#ef4444]'
                    : 'bg-[#d946ef] shadow-[0_0_8px_#d946ef]'
              return (
                <span
                  key={i}
                  ref={(el) => {
                    ledRefs.current[i] = el
                  }}
                  style={{ opacity: 0.14 }}
                  className={`h-1.5 w-2 rounded-[2px] transition-opacity duration-75 sm:w-2.5 ${color}`}
                />
              )
            })}
          </div>

          {/* 3-Column Halo Cluster */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* LEFT DIAL — ERS BATTERY */}
            <div className="relative h-[88px] w-[88px] sm:h-[106px] sm:w-[106px]">
              <svg viewBox="0 0 108 108" className="h-full w-full" aria-hidden="true">
                <circle
                  cx="54"
                  cy="54"
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={`${ARC_LENGTH} ${DIAL_CIRCUMFERENCE}`}
                  transform="rotate(140 54 54)"
                />
                <circle
                  ref={battArcRef}
                  cx="54"
                  cy="54"
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke="#dcf836"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={`${ARC_LENGTH} ${DIAL_CIRCUMFERENCE}`}
                  strokeDashoffset={0}
                  transform="rotate(140 54 54)"
                  style={{ filter: 'drop-shadow(0 0 6px rgba(220, 248, 54, 0.55))' }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center pb-1">
                <span className="font-mono-data text-[9px] font-semibold tracking-[0.16em] text-zinc-300 sm:text-[10px]">
                  BATT
                </span>
                <span
                  ref={battTextRef}
                  className="font-display text-lg font-black tabular-nums tracking-tight text-[#ecff6b] drop-shadow-[0_0_10px_rgba(220,248,54,0.45)] sm:text-[22px]"
                >
                  100%
                </span>
              </div>

              <div
                aria-hidden="true"
                className="absolute bottom-1 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-[#dcf836]/80 bg-black/70"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#dcf836]" />
              </div>
            </div>

            {/* CENTER — GEAR + HARVESTING/OVERTAKE */}
            <div className="flex min-w-[82px] flex-col items-center justify-between self-stretch py-0.5 sm:min-w-[104px]">
              <div className="flex flex-1 flex-col items-center justify-center">
                <span
                  ref={gearTextRef}
                  className="font-display text-4xl font-black leading-none tracking-tight text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)] sm:text-5xl"
                >
                  N
                </span>
                <span
                  ref={modeTextRef}
                  className="mt-1 font-mono-data text-[9px] font-bold tracking-[0.16em] text-zinc-200 sm:text-[10px]"
                >
                  HARVESTING
                </span>
              </div>

              <button
                ref={overtakeBtnRef}
                type="button"
                onPointerDown={startOvertake}
                onPointerUp={stopOvertake}
                onPointerLeave={stopOvertake}
                onPointerCancel={stopOvertake}
                data-active="false"
                className="pointer-events-auto mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 font-mono-data text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-200 transition-all hover:border-[#dcf836]/60 hover:text-white data-[active=true]:border-[#dcf836] data-[active=true]:bg-[#dcf836]/20 data-[active=true]:text-[#ecff6b] data-[active=true]:shadow-[0_0_14px_rgba(220,248,54,0.45)] sm:text-[10px]"
              >
                <span className="rounded bg-white/90 px-1 py-px text-[8px] font-black text-black">
                  SPC
                </span>
                <span>OVERTAKE</span>
              </button>
            </div>

            {/* RIGHT DIAL — MPH + RPM + THROTTLE/BRAKE RING */}
            <div className="relative h-[88px] w-[88px] sm:h-[106px] sm:w-[106px]">
              <svg viewBox="0 0 108 108" className="h-full w-full" aria-hidden="true">
                <circle
                  cx="54"
                  cy="54"
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${ARC_LENGTH} ${DIAL_CIRCUMFERENCE}`}
                  transform="rotate(140 54 54)"
                />
                <circle
                  ref={rpmArcRef}
                  cx="54"
                  cy="54"
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${ARC_LENGTH} ${DIAL_CIRCUMFERENCE}`}
                  strokeDashoffset={ARC_LENGTH * 0.88}
                  transform="rotate(140 54 54)"
                />
                <circle
                  ref={pedalArcRef}
                  cx="54"
                  cy="54"
                  r={INNER_RADIUS}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={`${INNER_ARC_LENGTH} ${INNER_CIRCUMFERENCE}`}
                  strokeDashoffset={INNER_ARC_LENGTH}
                  transform="rotate(140 54 54)"
                  style={{ opacity: 0.18 }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="font-mono-data text-[8px] font-semibold tracking-[0.16em] text-zinc-400 sm:text-[9px]">
                  MPH
                </span>
                <span
                  ref={mphTextRef}
                  className="font-display text-xl font-black tabular-nums text-white sm:text-2xl"
                >
                  0
                </span>
                <span className="mt-1 font-mono-data text-[8px] font-semibold tracking-[0.16em] text-zinc-400 sm:text-[9px]">
                  RPM
                </span>
                <span
                  ref={rpmTextRef}
                  className="font-mono-data text-[11px] font-bold tabular-nums text-zinc-100 sm:text-xs"
                >
                  3982
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
