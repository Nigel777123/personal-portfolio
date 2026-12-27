import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, MapPin, Route, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { EASTER_EGG_COUNT } from '../../config/garageRegistry'
import {
  CHECKLIST_IDS,
  STATION_BY_ID,
  type SectionStationId,
  type StationId,
} from '../../config/garageStations'
import { GARAGE_WALLS, SCENE_LAYOUT } from '../../config/scene.layout'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import { flyTo } from '../../state/garageActions'
import {
  garageFlags,
  garageInteractionRef,
  garageRig,
  getGarageState,
  useGarage,
} from '../../state/garageStore'
import { cn } from '../../utils/cn'

/** Top-down world bounds matching f1_garage.glb walls */
const MAP_MIN_X = GARAGE_WALLS.left.coord // -5.02
const MAP_MAX_X = GARAGE_WALLS.right.coord // +3.08
const MAP_MIN_Z = GARAGE_WALLS.back.coord // -4.36
const MAP_MAX_Z = GARAGE_WALLS.front.coord // +5.13
const MAP_SPAN_X = MAP_MAX_X - MAP_MIN_X
const MAP_SPAN_Z = MAP_MAX_Z - MAP_MIN_Z

/** Convert world (x, z) to normalized [0..1] radar coordinates (back roller door at top) */
function worldToMapNorm(x: number, z: number): [number, number] {
  const u = Math.max(0.04, Math.min(0.96, (x - MAP_MIN_X) / MAP_SPAN_X))
  const v = Math.max(0.04, Math.min(0.96, (z - MAP_MIN_Z) / MAP_SPAN_Z))
  return [u, v]
}

interface MapStationPoint {
  id: StationId
  label: string
  x: number
  z: number
  isDoor?: boolean
  /** Whether physical proximity prompts should trigger for this station */
  hasPhysicalProp: boolean
}

const MAP_STATIONS: MapStationPoint[] = [
  {
    id: 'about',
    label: STATION_BY_ID.about.label,
    x: SCENE_LAYOUT.helmetStand.position[0],
    z: SCENE_LAYOUT.helmetStand.position[2],
    hasPhysicalProp: true,
  },
  {
    id: 'projects',
    label: STATION_BY_ID.projects.label,
    x: SCENE_LAYOUT.car.position[0],
    z: SCENE_LAYOUT.car.position[2],
    hasPhysicalProp: false,
  },
  {
    id: 'experience',
    label: STATION_BY_ID.experience.label,
    x: SCENE_LAYOUT.timingBoard.position[0] - 0.3,
    z: SCENE_LAYOUT.timingBoard.position[2],
    hasPhysicalProp: true,
  },
  {
    id: 'skills',
    label: STATION_BY_ID.skills.label,
    x: SCENE_LAYOUT.tireRack.position[0] + 0.55,
    z: SCENE_LAYOUT.tireRack.position[2],
    hasPhysicalProp: true,
  },
  {
    id: 'contact',
    label: STATION_BY_ID.contact.label,
    x: SCENE_LAYOUT.radioBox.position[0] + 0.2,
    z: SCENE_LAYOUT.radioBox.position[2],
    hasPhysicalProp: true,
  },
  {
    id: 'door',
    label: STATION_BY_ID.door.label,
    x: SCENE_LAYOUT.doorHandle.position[0],
    z: SCENE_LAYOUT.doorHandle.position[2] + 0.25,
    isDoor: true,
    hasPhysicalProp: true,
  },
]

/** Computes the camera's live horizontal forward unit vector from garageRig */
function getCameraForwardXZ(): [number, number] {
  const baseDx = garageRig.tx - garageRig.px
  const baseDz = garageRig.tz - garageRig.pz
  const baseYaw = Math.atan2(baseDx, baseDz)
  const yaw = baseYaw + garageRig.yaw
  return [Math.sin(yaw), Math.cos(yaw)]
}

/** Finds the nearest unvisited section station to the current camera (px, pz) */
function findNearestUnvisited(visited: SectionStationId[]): SectionStationId | null {
  let bestId: SectionStationId | null = null
  let bestDist = Infinity
  for (const st of MAP_STATIONS) {
    if (st.isDoor || st.id === 'overview') continue
    const secId = st.id as SectionStationId
    if (visited.includes(secId)) continue
    const d = Math.hypot(st.x - garageRig.px, st.z - garageRig.pz)
    if (d < bestDist) {
      bestDist = d
      bestId = secId
    }
  }
  return bestId
}

/**
 * Ref-driven 2D floor-plan canvas showing garage walls, tool benches, angled RB22 car,
 * and live pulsing player position + facing cone (throttled ~20fps RAF, zero React state per frame).
 */
function GarageRadarCanvas({
  reduced,
  active,
}: {
  reduced: boolean
  active: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let lastDraw = 0

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      if (now - lastDraw < 48) return // ~20fps throttle
      lastDraw = now

      const w = canvas.width
      const h = canvas.height
      const pad = 12
      const innerW = w - pad * 2
      const innerH = h - pad * 2

      const toX = (wx: number) => pad + ((wx - MAP_MIN_X) / MAP_SPAN_X) * innerW
      const toY = (wz: number) => pad + ((wz - MAP_MIN_Z) / MAP_SPAN_Z) * innerH

      ctx.clearRect(0, 0, w, h)

      // Garage floor interior
      ctx.fillStyle = 'rgba(12, 14, 20, 0.92)'
      ctx.fillRect(pad, pad, innerW, innerH)

      // Subtle telemetry grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'
      ctx.lineWidth = 1
      for (let i = 1; i < 4; i += 1) {
        const gx = pad + (innerW / 4) * i
        const gy = pad + (innerH / 4) * i
        ctx.beginPath()
        ctx.moveTo(gx, pad)
        ctx.lineTo(gx, pad + innerH)
        ctx.moveTo(pad, gy)
        ctx.lineTo(pad + innerW, gy)
        ctx.stroke()
      }

      // Garage walls outline
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(pad, pad, innerW, innerH)

      // Back roller door bar (top edge)
      const doorLeft = toX(-2.27)
      const doorRight = toX(2.27)
      ctx.fillStyle = '#e10600'
      ctx.fillRect(doorLeft, pad - 2, doorRight - doorLeft, 4)

      // Left & right benches (grounded architectural shapes)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)'
      ctx.fillRect(pad + 2, toY(-3.9), 14, toY(1.3) - toY(-3.9))
      ctx.fillRect(pad + innerW - 16, toY(0.2), 14, toY(2.9) - toY(0.2))

      // RB22 F1 car top-down silhouette from SCENE_LAYOUT.car
      const carX = toX(SCENE_LAYOUT.car.position[0])
      const carY = toY(SCENE_LAYOUT.car.position[2])
      ctx.save()
      ctx.translate(carX, carY)
      ctx.rotate(-SCENE_LAYOUT.car.rotation[1])
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
      ctx.lineWidth = 1.2
      // Main chassis
      ctx.beginPath()
      ctx.roundRect(-10, -30, 20, 60, 6)
      ctx.fill()
      ctx.stroke()
      // Front & rear wings
      ctx.fillStyle = 'rgba(225, 6, 0, 0.5)'
      ctx.fillRect(-15, 24, 30, 5)
      ctx.fillRect(-13, -31, 26, 4)
      ctx.restore()

      // Live player position + facing cone
      const px = Math.max(pad + 4, Math.min(pad + innerW - 4, toX(garageRig.px)))
      const py = Math.max(pad + 4, Math.min(pad + innerH - 4, toY(garageRig.pz)))
      const [fx, fz] = getCameraForwardXZ()
      const angle = Math.atan2(fz, fx)

      // Soft view cone
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(angle)
      const cone = ctx.createRadialGradient(0, 0, 2, 0, 0, 34)
      cone.addColorStop(0, 'rgba(212, 255, 0, 0.42)')
      cone.addColorStop(1, 'rgba(212, 255, 0, 0)')
      ctx.fillStyle = cone
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 34, -0.45, 0.45)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // Pulsing outer ring
      if (!reduced) {
        const pulse = (Math.sin(now * 0.006) + 1) * 0.5
        ctx.strokeStyle = `rgba(212, 255, 0, ${0.25 + pulse * 0.45})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(px, py, 6 + pulse * 4, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Player dot
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(px, py, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#d4ff00'
      ctx.lineWidth = 2
      ctx.stroke()
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [active, reduced])

  return (
    <canvas
      ref={canvasRef}
      width={260}
      height={240}
      aria-hidden="true"
      className="h-full w-full rounded-lg"
    />
  )
}

export interface GarageMinimapHUDProps {
  open: boolean
  onOpenChange: (next: boolean) => void
  triggerRef?: React.RefObject<HTMLButtonElement | null>
}

/**
 * Collapsed circular progress chip (NF // #19) that expands into a spatial 2D garage
 * minimap + accessible station list hybrid. Desktop = compact top-left popover;
 * Mobile = dismissible bottom sheet.
 */
export function GarageMinimapHUD({ open, onOpenChange, triggerRef }: GarageMinimapHUDProps) {
  const garage = useGarage()
  const reducedMotion = useReducedMotion()
  const { reduceEffects } = useReduceEffects()
  const reduced = Boolean(reducedMotion) || reduceEffects

  const containerRef = useRef<HTMLDivElement>(null)
  const [nearestId, setNearestId] = useState<SectionStationId | null>(() =>
    findNearestUnvisited(garage.visited),
  )

  const visitedCount = garage.visited.length
  const totalCount = CHECKLIST_IDS.length
  const progress = totalCount > 0 ? visitedCount / totalCount : 0
  const ringR = 18
  const ringCirc = 2 * Math.PI * ringR
  const ringOffset = ringCirc * (1 - progress)

  const eggCount = garage.foundEggs.length
  const toyCount = garage.foundToys.length
  const allEggsFound = eggCount >= EASTER_EGG_COUNT

  // Update nearest-unvisited highlight only when the minimap is open (throttled 300ms, only re-renders on ID change)
  useEffect(() => {
    if (!open) return
    const check = () => {
      const next = findNearestUnvisited(getGarageState().visited)
      setNearestId((prev) => (prev === next ? prev : next))
    }
    check()
    const id = window.setInterval(check, 300)
    return () => window.clearInterval(id)
  }, [open, garage.visited])

  // Collapse when clicking/tapping outside the minimap container
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onOpenChange(false)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open, onOpenChange])

  const handleSelectStation = (id: StationId) => {
    onOpenChange(false)
    flyTo(id)
  }

  const mapContent = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <MapPin size={13} className="text-[var(--color-f1-lime)]" aria-hidden />
          <span className="font-mono-data text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100">
            Pit Bay Map
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-data text-[10px] font-semibold text-[var(--color-f1-lime)]">
            {visitedCount}/{totalCount}
          </span>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Collapse garage map"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-white/15 bg-black/40 text-zinc-400 hover:text-white"
          >
            <X size={13} aria-hidden />
          </button>
        </div>
      </div>

      {/* 2D Top-Down Garage Radar with Focusable Station Markers */}
      <div className="p-2.5">
        <div className="relative mx-auto aspect-[260/240] w-full max-w-[260px] overflow-hidden rounded-lg border border-white/10 bg-black/50">
          <GarageRadarCanvas reduced={reduced} active={open} />

          {/* Focusable interactive radar dots matching real prop positions */}
          {MAP_STATIONS.map((st) => {
            const [u, v] = worldToMapNorm(st.x, st.z)
            const done = !st.isDoor && garage.visited.includes(st.id as SectionStationId)
            const isNearest = !st.isDoor && nearestId === st.id
            const isActive = garage.active === st.id
            const ariaDesc = st.isDoor
              ? `Open ${st.label}`
              : `Open ${st.label}, ${done ? 'visited' : 'not visited'}${isNearest ? ', nearest to you' : ''}`

            return (
              <button
                key={`dot-${st.id}`}
                type="button"
                aria-label={ariaDesc}
                title={st.label}
                onClick={() => handleSelectStation(st.id)}
                onFocus={() => {
                  garageInteractionRef.keyboardFocusStation = st.id
                }}
                onBlur={() => {
                  if (garageInteractionRef.keyboardFocusStation === st.id) {
                    garageInteractionRef.keyboardFocusStation = null
                  }
                }}
                style={{ left: `${u * 100}%`, top: `${v * 100}%` }}
                className={cn(
                  'group absolute z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-f1-lime)]',
                )}
              >
                {isNearest && !reduced && (
                  <span
                    aria-hidden
                    className="absolute h-5 w-5 animate-ping rounded-full bg-[var(--color-f1-lime)]/35"
                  />
                )}
                <span
                  aria-hidden
                  className={cn(
                    'block rounded-full transition-transform group-hover:scale-125',
                    st.isDoor
                      ? 'h-2.5 w-4 rounded-sm border border-[var(--color-f1-red)] bg-[var(--color-f1-red)]/80'
                      : done
                        ? 'h-2.5 w-2.5 bg-[var(--color-f1-lime)] shadow-[0_0_8px_rgba(212,255,0,0.65)]'
                        : isNearest
                          ? 'h-3 w-3 border-2 border-[var(--color-f1-lime)] bg-black/80 shadow-[0_0_8px_rgba(212,255,0,0.5)]'
                          : 'h-2.5 w-2.5 border border-white/60 bg-black/70',
                    isActive && 'ring-2 ring-white',
                  )}
                />
              </button>
            )
          })}
        </div>

        {/* Compact Accessible Section List */}
        <ul className="mt-2.5 space-y-0.5 border-t border-white/10 pt-2">
          {CHECKLIST_IDS.map((id) => {
            const s = STATION_BY_ID[id]
            const done = garage.visited.includes(id)
            const isNearest = nearestId === id
            return (
              <li key={id}>
                <button
                  id={`hotspot-btn-${id}`}
                  type="button"
                  aria-label={`Open ${s.label}, ${done ? 'visited' : 'not visited'}${isNearest ? ', nearest to you' : ''}`}
                  aria-current={garage.active === id ? 'true' : undefined}
                  onClick={() => handleSelectStation(id)}
                  onFocus={() => {
                    garageInteractionRef.keyboardFocusStation = id
                  }}
                  onBlur={() => {
                    if (garageInteractionRef.keyboardFocusStation === id) {
                      garageInteractionRef.keyboardFocusStation = null
                    }
                  }}
                  className={cn(
                    'flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 text-left font-mono-data text-[11px] uppercase tracking-[0.1em] transition-colors',
                    garage.active === id
                      ? 'bg-white/12 text-white'
                      : isNearest
                        ? 'bg-[var(--color-f1-lime)]/8 text-white hover:bg-[var(--color-f1-lime)]/14'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className={cn(
                        'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                        done
                          ? 'border-[var(--color-f1-lime)] bg-[var(--color-f1-lime)] text-black'
                          : isNearest
                            ? 'border-[var(--color-f1-lime)]'
                            : 'border-white/30',
                      )}
                    >
                      {done && <Check size={10} strokeWidth={3} />}
                    </span>
                    <span>{s.label}</span>
                  </span>
                  {isNearest && (
                    <span className="rounded bg-[var(--color-f1-lime)]/20 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.12em] text-[var(--color-f1-lime)]">
                      Nearest
                    </span>
                  )}
                </button>
              </li>
            )
          })}

          {/* Garage Door // Track stays separated below the main five */}
          <li className="mt-1 border-t border-white/10 pt-1">
            <button
              id="hotspot-btn-door"
              type="button"
              aria-label="Open Garage Door, roll up shutter and enter track"
              onClick={() => handleSelectStation('door')}
              onFocus={() => {
                garageInteractionRef.keyboardFocusStation = 'door'
              }}
              onBlur={() => {
                if (garageInteractionRef.keyboardFocusStation === 'door') {
                  garageInteractionRef.keyboardFocusStation = null
                }
              }}
              className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left font-mono-data text-[11px] uppercase tracking-[0.1em] text-zinc-300 hover:bg-white/5 hover:text-white"
            >
              <Route size={13} className="text-[var(--color-f1-red)]" aria-hidden />
              <span>Garage door // Track</span>
            </button>
          </li>

          {/* Easter Eggs & Toys: non-spoiler message only once >= 1 found */}
          {(eggCount > 0 || toyCount > 0) && (
            <li className="mt-1 flex flex-col gap-0.5 border-t border-white/10 px-2 pt-1.5 pb-0.5 font-mono-data text-[10px] uppercase tracking-[0.12em] text-sky-300">
              {eggCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles size={11} aria-hidden />
                  {allEggsFound ? 'All secrets found!' : `Secrets found: ${eggCount}`}
                </span>
              )}
              {toyCount > 0 && (
                <span className="text-[9px] text-zinc-400">
                  Toys found: {toyCount}
                </span>
              )}
            </li>
          )}
        </ul>
      </div>
    </>
  )

  return (
    <div ref={containerRef} className="relative">
      {/* Collapsed Circular Progress Chip */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-controls="garage-minimap-panel"
        aria-label={`Garage map, ${visitedCount} of ${totalCount} sections visited${eggCount > 0 ? ', secrets discovered' : ''}`}
        className="glass-hud group relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/70 text-white transition-colors hover:border-[var(--color-f1-lime)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-f1-lime)]"
      >
        <svg
          width="44"
          height="44"
          viewBox="0 0 44 44"
          aria-hidden="true"
          className="absolute inset-0 -rotate-90"
        >
          <circle
            cx="22"
            cy="22"
            r={ringR}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="2.2"
          />
          <circle
            cx="22"
            cy="22"
            r={ringR}
            fill="none"
            stroke="var(--color-f1-lime)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={ringOffset}
            className={reduced ? '' : 'transition-[stroke-dashoffset] duration-500 ease-out'}
          />
        </svg>
        <span className="font-display text-[10px] font-extrabold tracking-[0.06em] text-white">
          NF
        </span>
        {/* Subtle easter-egg sparkle badge (no count shown while collapsed) */}
        {eggCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-black bg-sky-400 text-black"
          >
            <Sparkles size={9} strokeWidth={2.5} />
          </span>
        )}
      </button>

      <p className="sr-only" aria-live="polite">
        {visitedCount} of {totalCount} sections discovered
      </p>

      {/* Desktop Expanded Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="garage-minimap-panel"
            role="region"
            aria-label="Garage spatial minimap and sections"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: reduced ? 0.12 : 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="glass-hud pointer-events-auto absolute top-13 left-0 z-40 hidden w-[17.5rem] overflow-hidden rounded-2xl border border-white/15 bg-black/85 shadow-2xl backdrop-blur-xl md:block"
          >
            {mapContent}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Dismissible Bottom Sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.12 : 0.18 }}
            className="pointer-events-auto fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-[2px] md:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) onOpenChange(false)
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Garage spatial minimap"
              initial={reduced ? { opacity: 0 } : { y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { y: '100%' }}
              transition={{ duration: reduced ? 0.12 : 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="glass-hud max-h-[82vh] w-full overflow-y-auto rounded-t-2xl border-t border-white/15 bg-[#0b0d12]/95 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
              <div className="flex justify-center pt-2.5 pb-1">
                <span className="h-1 w-10 rounded-full bg-white/25" aria-hidden />
              </div>
              {mapContent}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * Contextual proximity prompt for Explore mode:
 * When the camera is close to and roughly facing an interactive station, displays a transient
 * ref-driven pill at bottom-center ("Click or press Enter — Career"). Zero per-frame React state.
 */
export function GarageProximityPrompt({ suppressed }: { suppressed: boolean }) {
  const pillRef = useRef<HTMLDivElement>(null)
  const labelSpanRef = useRef<HTMLSpanElement>(null)
  const activeStationRef = useRef<StationId | null>(null)

  useEffect(() => {
    let raf = 0
    let lastCheck = 0

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (now - lastCheck < 100) return // ~10Hz proximity check
      lastCheck = now

      const pill = pillRef.current
      const span = labelSpanRef.current
      if (!pill || !span) return

      const g = getGarageState()
      if (
        suppressed ||
        g.mode !== 'explore' ||
        g.active !== 'overview' ||
        g.panelOpen ||
        g.flying
      ) {
        if (activeStationRef.current !== null) {
          activeStationRef.current = null
          pill.dataset.visible = 'false'
        }
        return
      }

      const [fx, fz] = getCameraForwardXZ()
      let bestId: StationId | null = null
      let bestScore = Infinity

      for (const st of MAP_STATIONS) {
        if (!st.hasPhysicalProp) continue
        const dx = st.x - garageRig.px
        const dz = st.z - garageRig.pz
        const dist = Math.hypot(dx, dz)
        const maxDist = st.isDoor ? 4.2 : 3.6
        if (dist > maxDist || dist < 0.25) continue

        const dot = (dx / dist) * fx + (dz / dist) * fz
        if (dot < 0.72) continue // ~44 deg half-cone

        const score = dist / dot
        if (score < bestScore) {
          bestScore = score
          bestId = st.id
        }
      }

      if (bestId !== activeStationRef.current) {
        activeStationRef.current = bestId
        if (bestId) {
          const touch = garageFlags.coarsePointer
          const title = STATION_BY_ID[bestId].label
          span.textContent = touch ? `Tap to inspect — ${title}` : `Click or press Enter — ${title}`
          pill.dataset.visible = 'true'
        } else {
          pill.dataset.visible = 'false'
        }
      }
    }

    raf = requestAnimationFrame(tick)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !activeStationRef.current) return
      const activeEl = document.activeElement
      if (
        activeEl instanceof HTMLButtonElement ||
        activeEl instanceof HTMLAnchorElement ||
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement
      ) {
        return
      }
      e.preventDefault()
      flyTo(activeStationRef.current)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [suppressed])

  return (
    <div
      ref={pillRef}
      data-visible="false"
      role="status"
      aria-live="polite"
      onClick={() => {
        if (activeStationRef.current) flyTo(activeStationRef.current)
      }}
      className="glass-hud pointer-events-none fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full border border-[var(--color-f1-lime)]/40 bg-black/75 px-3.5 py-1.5 font-mono-data text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-100 opacity-0 backdrop-blur-md transition-opacity duration-200 data-[visible=true]:pointer-events-auto data-[visible=true]:opacity-100"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-f1-lime)]" aria-hidden />
      <span ref={labelSpanRef} />
    </div>
  )
}
