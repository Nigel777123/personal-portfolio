import { useReducedMotion } from 'framer-motion'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
} from 'react'
import {
  COMPOUND_STYLE,
  formatDuration,
  formatGap,
  sectorOf,
  type CareerModel,
  type CareerRole,
  type SectorTone,
} from '../../utils/careerData'
import { getTrack, TRACK_VIEW } from '../../utils/trackGeometry'
import './career-board.css'

const TONE_COLOR: Record<SectorTone, string> = {
  purple: '#a855f7',
  green: '#22c55e',
  yellow: '#facc15',
}

const WIDE_ROWS_PER_PAGE = 7
const TRACE = { width: 480, height: 112 } as const

export interface BoardUIProps {
  model: CareerModel
  /** `wide` = fixed 1920x450 CSS px board, `stacked` = fluid portrait layout */
  layout: 'wide' | 'stacked'
  /** `world` = decorative in-world texture (no input / aria-hidden) */
  variant: 'world' | 'overlay' | 'inline'
  /** Chronological index highlighted by the parent (tyre click, detail selection) */
  selectedIndex?: number | null
  initialPhase?: 'hidden' | 'live'
  reduced?: boolean
  onFocusRole?: (chronoIndex: number | null) => void
  onOpenRole?: (chronoIndex: number) => void
  onRootMount?: (el: HTMLDivElement | null) => void
  className?: string
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function cornerU(corner: number, cornerCount: number): number {
  return (corner - 1) / Math.max(1, cornerCount)
}

/** Shortest signed distance from a to b on the closed lap [0,1) */
function shortestDelta(a: number, b: number): number {
  let d = b - a
  if (d > 0.5) d -= 1
  if (d < -0.5) d += 1
  return d
}

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M${points[0].x} ${points[0].y}`
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 1; i < points.length - 1; i += 1) {
    const mx = (points[i].x + points[i + 1].x) / 2
    const my = (points[i].y + points[i + 1].y) / 2
    d += `Q${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`
  }
  const last = points[points.length - 1]
  d += `L${last.x.toFixed(1)} ${last.y.toFixed(1)}`
  return d
}

export function BoardUI({
  model,
  layout,
  variant,
  selectedIndex = null,
  initialPhase = 'live',
  reduced = false,
  onFocusRole,
  onOpenRole,
  onRootMount,
  className,
}: BoardUIProps) {
  const prefersReduced = useReducedMotion()
  const reducedMotion = Boolean(prefersReduced) || reduced
  const interactive = variant !== 'world'
  const wide = layout === 'wide'
  const { roles, cornerCount, currentRole } = model
  const track = useMemo(() => getTrack(), [])

  const innerRoot = useRef<HTMLDivElement | null>(null)
  const dotRef = useRef<SVGGElement | null>(null)
  const cursorRef = useRef<SVGLineElement | null>(null)
  const holdRef = useRef<number | null>(null)
  const pausedRef = useRef(false)
  const resumeAtRef = useRef(0)
  const uRef = useRef(0)

  const setRoot = useCallback(
    (el: HTMLDivElement | null) => {
      innerRoot.current = el
      onRootMount?.(el)
    },
    [onRootMount],
  )

  const defaultCorner = currentRole ? currentRole.corner : (roles[roles.length - 1]?.corner ?? 1)
  const [loopCorner, setLoopCorner] = useState<number>(reducedMotion ? defaultCorner : 1)
  const [focusIdx, setFocusIdx] = useState<number | null>(null)
  const [releasedFor, setReleasedFor] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [pageOverride, setPageOverride] = useState<number | null>(null)
  const [announce, setAnnounce] = useState('')
  const [inView, setInView] = useState(true)
  const [tabVisible, setTabVisible] = useState(true)

  const effectiveSelected =
    selectedIndex !== null && selectedIndex !== releasedFor && roles[selectedIndex]
      ? selectedIndex
      : null
  const holdIdx = focusIdx ?? effectiveSelected

  const activeCorner =
    holdIdx !== null && roles[holdIdx]
      ? roles[holdIdx].corner
      : reducedMotion
        ? defaultCorner
        : loopCorner
  const activeRoleIdx =
    holdIdx !== null && roles[holdIdx]
      ? holdIdx
      : Math.max(
          0,
          roles.findIndex((r) => r.corner === activeCorner),
        )
  const activeRole: CareerRole | undefined = roles[activeRoleIdx]

  // Pause everything when off-screen or tab hidden
  useEffect(() => {
    const el = innerRoot.current
    let observer: IntersectionObserver | null = null
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
        threshold: 0.01,
      })
      observer.observe(el)
    }
    const onVis = () => setTabVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // Hold target for the car dot (refs only)
  useEffect(() => {
    holdRef.current = holdIdx !== null && roles[holdIdx] ? roles[holdIdx].corner : null
    if (holdRef.current === null) resumeAtRef.current = performance.now() + 1400
  }, [holdIdx, roles])

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  const placeDot = useCallback(
    (u: number) => {
      const p = track.pointAt(u)
      dotRef.current?.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
      cursorRef.current?.setAttribute('transform', `translate(${(((u % 1) + 1) % 1 || (u >= 1 ? 1 : 0)) * TRACE.width} 0)`)
    },
    [track],
  )

  // Static dot placement when motion is reduced or the board is not animating
  useEffect(() => {
    if (!reducedMotion) return
    const u = cornerU(activeCorner, cornerCount)
    uRef.current = u
    placeDot(u)
  }, [reducedMotion, activeCorner, cornerCount, placeDot])

  // Lap replay (rAF, refs + DOM transforms only; React state changes only at corner arrivals)
  useEffect(() => {
    if (reducedMotion || !inView || !tabVisible) return
    placeDot(uRef.current)

    const stops: number[] = []
    for (let k = 2; k <= cornerCount; k += 1) stops.push(cornerU(k, cornerCount))
    stops.push(1)

    const c = {
      phase: 'dwell' as 'dwell' | 'move',
      t: 0,
      dur: 0.5,
      fromU: uRef.current,
      stopIdx: 0,
      announced: -1,
    }
    let last = performance.now()
    let raf = 0

    const phaseLive = () => {
      const ph = innerRoot.current?.dataset.phase
      return ph === 'live' || ph === 'reveal'
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!phaseLive() || pausedRef.current) return

      const hold = holdRef.current
      if (hold !== null) {
        const target = cornerU(hold, cornerCount)
        uRef.current = (uRef.current + shortestDelta(uRef.current, target) * Math.min(1, dt * 7) + 1) % 1
        placeDot(uRef.current)
        c.phase = 'dwell'
        c.t = 0
        c.stopIdx = stops.findIndex((s) => s > uRef.current + 0.002)
        if (c.stopIdx < 0) c.stopIdx = stops.length - 1
        return
      }
      if (now < resumeAtRef.current) return

      c.t += dt
      if (c.phase === 'dwell') {
        if (c.announced !== loopRef.corner) {
          c.announced = loopRef.corner
        }
        if (c.t >= c.dur) {
          c.phase = 'move'
          c.t = 0
          c.dur = 1.15
          c.fromU = uRef.current >= 0.999 ? 0 : uRef.current
          const next = stops.findIndex((s) => s > c.fromU + 0.002)
          c.stopIdx = next < 0 ? stops.length - 1 : next
        }
        return
      }

      const toU = stops[c.stopIdx]
      const p = Math.min(1, c.t / c.dur)
      uRef.current = c.fromU + (toU - c.fromU) * easeInOut(p)
      placeDot(uRef.current)
      if (p >= 1) {
        c.phase = 'dwell'
        c.t = 0
        c.dur = 1.05
        if (toU >= 1) {
          uRef.current = 0
          placeDot(0)
          loopRef.corner = 1
          c.dur = 0.5
          setLoopCorner(1)
          setPageOverride(null)
        } else {
          const corner = c.stopIdx + 2
          loopRef.corner = corner
          setLoopCorner(corner)
          setPageOverride(null)
        }
      }
    }

    const loopRef = { corner: 1 }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reducedMotion, inView, tabVisible, cornerCount, placeDot])

  // ---- Interaction ----
  const focusRole = useCallback(
    (idx: number | null) => {
      setFocusIdx(idx)
      setPageOverride(null)
      onFocusRole?.(idx)
      if (idx !== null && roles[idx]) {
        setAnnounce(
          `${roles[idx].title}, ${roles[idx].org}, ${roles[idx].period}, turn ${roles[idx].corner}`,
        )
      }
    },
    [onFocusRole, roles],
  )

  const stepFocus = useCallback(
    (delta: number) => {
      if (!roles.length) return
      const base = focusIdx ?? effectiveSelected ?? activeRoleIdx
      const next = (base + delta + roles.length) % roles.length
      focusRole(next)
    },
    [roles, focusIdx, effectiveSelected, activeRoleIdx, focusRole],
  )

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      stepFocus(1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      stepFocus(-1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      focusRole(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      focusRole(roles.length - 1)
    } else if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault()
      if (holdIdx !== null) {
        setFocusIdx(null)
        onFocusRole?.(null)
        if (selectedIndex !== null) setReleasedFor(selectedIndex)
        setPaused(false)
      } else {
        setPaused((p) => !p)
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      onOpenRole?.(activeRoleIdx)
    }
  }

  // ---- Derived layout data ----
  const ranked = useMemo(() => [...roles].reverse(), [roles])
  const rowsPerPage = wide ? WIDE_ROWS_PER_PAGE : Math.max(1, ranked.length)
  const pageCount = Math.max(1, Math.ceil(ranked.length / rowsPerPage))
  const activeRank = Math.max(
    0,
    ranked.findIndex((r) => r.id === activeRole?.id),
  )
  const page = Math.min(pageCount - 1, pageOverride ?? Math.floor(activeRank / rowsPerPage))
  const pageRows = ranked.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  const corners = useMemo(() => {
    const map = new Map<number, CareerRole[]>()
    for (const r of roles) {
      const list = map.get(r.corner) ?? []
      list.push(r)
      map.set(r.corner, list)
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([corner, list]) => ({ corner, roles: list, u: cornerU(corner, cornerCount) }))
  }, [roles, cornerCount])

  const segments = useMemo(
    () =>
      corners.map((c, i) => {
        const u1 = i < corners.length - 1 ? corners[i + 1].u : 1
        const lead = c.roles[c.roles.length - 1]
        return { key: c.corner, d: track.sliceD(c.u, u1), color: TONE_COLOR[lead.tone] }
      }),
    [corners, track],
  )

  const markerPos = useMemo(() => {
    const out = new Map<string, { x: number; y: number }>()
    for (const c of corners) {
      const p = track.pointAt(c.u)
      const q = track.pointAt(c.u + 0.004)
      const nx = -(q.y - p.y)
      const ny = q.x - p.x
      const nl = Math.hypot(nx, ny) || 1
      c.roles.forEach((r, i) => {
        const off = i * 15
        out.set(r.id, { x: p.x + (nx / nl) * off, y: p.y + (ny / nl) * off })
      })
    }
    return out
  }, [corners, track])

  const sf = useMemo(() => {
    const p = track.pointAt(0)
    const q = track.pointAt(0.004)
    const nx = -(q.y - p.y)
    const ny = q.x - p.x
    const nl = Math.hypot(nx, ny) || 1
    return { p, nx: nx / nl, ny: ny / nl }
  }, [track])

  const trace = useMemo(() => {
    const pts = corners.map((c) => ({
      x: c.u * TRACE.width,
      y:
        TRACE.height -
        10 -
        Math.max(...c.roles.map((r) => r.intensity)) * (TRACE.height - 26),
    }))
    const lastY = pts.length ? pts[pts.length - 1].y : TRACE.height - 10
    const firstY = pts.length ? pts[0].y : TRACE.height - 10
    const full = [{ x: 0, y: firstY }, ...pts.slice(1), { x: TRACE.width, y: lastY }]
    if (pts.length === 1) full.splice(1, 0, { x: TRACE.width / 2, y: firstY })
    const line = smoothPath(full)
    return { line, area: `${line}L${TRACE.width} ${TRACE.height}L0 ${TRACE.height}Z` }
  }, [corners])

  const maxGap = useMemo(
    () => Math.max(1, ...roles.map((r) => (r.gapMonths && r.gapMonths > 0 ? r.gapMonths : 0))),
    [roles],
  )

  const tickerText = useMemo(() => {
    const parts: string[] = ['LAP 1/1']
    if (currentRole) {
      parts.push(`SECTOR ${sectorOf(currentRole, cornerCount)}`)
      parts.push(`CURRENT: ${currentRole.title}${currentRole.org ? ` @ ${currentRole.org}` : ''}`)
    }
    parts.push(`STINTS: ${roles.length}`)
    if (model.hasOngoing) parts.push('DRS ENABLED')
    return parts
  }, [currentRole, cornerCount, roles.length, model.hasOngoing])

  const tip = focusIdx !== null && roles[focusIdx] ? roles[focusIdx] : null
  const tipPos = tip ? markerPos.get(tip.id) : null

  const rootStyle = {} as CSSProperties
  const rowProps = (role: CareerRole, i: number) => {
    const idx = role.chronoIndex
    const active = role.corner === activeCorner
    const common = {
      className: 'cb-row cb-tower-grid',
      style: { '--i': i } as CSSProperties,
      'data-active': active ? 'true' : 'false',
    }
    if (!interactive) return common
    return {
      ...common,
      type: 'button' as const,
      tabIndex: -1,
      onMouseEnter: () => focusRole(idx),
      onMouseLeave: () => focusRole(null),
      onClick: () => {
        focusRole(idx)
        onOpenRole?.(idx)
      },
    }
  }

  const durationOf = (r: CareerRole) => formatDuration(r.durationMonths)

  return (
    <div
      ref={setRoot}
      className={`cb-root ${wide ? 'cb-wide' : 'cb-stacked'} ${className ?? ''}`}
      style={rootStyle}
      data-phase={initialPhase}
      data-enter={initialPhase === 'live' && !reducedMotion ? 'true' : undefined}
      data-reduced={reducedMotion ? 'true' : undefined}
      data-variant={variant}
      role={interactive ? 'group' : undefined}
      aria-label={interactive ? 'Career timing screen. Arrow keys move between roles, space pauses or replays the lap, enter opens details.' : undefined}
      aria-hidden={interactive ? undefined : true}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={handleKeyDown}
    >
      <header className="cb-head cb-fx">
        <h3 className="cb-title">CAREER // TIMING SCREEN</h3>
        <div className="cb-meta">
          <span>LAP 1/1</span>
          <span>{roles.length} STINT{roles.length === 1 ? '' : 'S'}</span>
          <span className="cb-live">
            <i /> {model.hasOngoing ? 'LIVE' : 'COMPLETE'}
          </span>
        </div>
      </header>

      <div className="cb-body cb-fx">
        {/* LEFT: track map */}
        <section className="cb-map" aria-label="Track map">
          <div className="cb-zone-label">
            <span>TRACK MAP</span>
            <b>{paused ? 'PAUSED' : 'LAP REPLAY'}</b>
          </div>
          <svg viewBox={`0 0 ${TRACK_VIEW.width} ${TRACK_VIEW.height}`} aria-hidden="true">
            <path className="cb-track-base" d={track.d} pathLength={1} />
            <g>
              {segments.map((s) => (
                <path key={s.key} className="cb-seg" d={s.d} stroke={s.color} />
              ))}
            </g>
            <path className="cb-track-line" d={track.d} pathLength={1} />

            <g className="cb-sf">
              <line
                x1={sf.p.x - sf.nx * 16}
                y1={sf.p.y - sf.ny * 16}
                x2={sf.p.x + sf.nx * 16}
                y2={sf.p.y + sf.ny * 16}
                stroke="#fff"
                strokeWidth={3}
                strokeDasharray="4 4"
              />
              <text x={sf.p.x - sf.nx * 30} y={sf.p.y - sf.ny * 30} textAnchor="middle">
                S/F
              </text>
            </g>

            <g className="cb-marker-group">
              {roles.map((r) => {
                const p = markerPos.get(r.id)
                if (!p) return null
                const isActive = r.corner === activeCorner
                const isFinish = r.chronoIndex === roles.length - 1 && r.ongoing
                return (
                  <g key={r.id} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
                    <g
                      className="cb-marker"
                      data-active={isActive ? 'true' : 'false'}
                      onMouseEnter={interactive ? () => focusRole(r.chronoIndex) : undefined}
                      onMouseLeave={interactive ? () => focusRole(null) : undefined}
                      onClick={
                        interactive
                          ? () => {
                              focusRole(r.chronoIndex)
                              onOpenRole?.(r.chronoIndex)
                            }
                          : undefined
                      }
                    >
                      <circle className="cb-ring" r={15} />
                      <circle r={11} fill={TONE_COLOR[r.tone]} />
                      <text>{r.corner}</text>
                    </g>
                    {isFinish && (
                      <text className="cb-now" x={16} y={-14}>
                        NOW
                      </text>
                    )}
                  </g>
                )
              })}
            </g>

            <g ref={dotRef} className="cb-dot" transform="translate(0 0)">
              <circle className="halo" r={13} />
              <circle className="core" r={6} />
            </g>
          </svg>
          {tip && tipPos && (
            <div
              className="cb-tip"
              style={{
                left: `${(tipPos.x / TRACK_VIEW.width) * 100}%`,
                top: `${(tipPos.y / TRACK_VIEW.height) * 100}%`,
              }}
            >
              <b>
                T{tip.corner} · {tip.title}
              </b>
              <span>
                {tip.org} · {tip.period}
              </span>
            </div>
          )}
        </section>

        {/* CENTER: timing tower */}
        <section className="cb-tower" aria-label="Timing tower">
          <div className="cb-zone-label">
            <span>TIMING TOWER</span>
            <b>
              {pageCount > 1 ? `PAGE ${page + 1}/${pageCount}` : 'LATEST FIRST'}
            </b>
          </div>
          <div className="cb-tower-grid cb-tower-head" aria-hidden="true">
            <span>POS</span>
            <span>TURN</span>
            <span>ROLE</span>
            <span>DATES</span>
            <span>TYRE</span>
            <span style={{ textAlign: 'right' }}>GAP</span>
          </div>
          <ul className="cb-rows">
            {pageRows.map((role, i) => {
              const compound = COMPOUND_STYLE[role.compound]
              const rank = ranked.findIndex((r) => r.id === role.id) + 1
              const Tag = interactive ? 'button' : 'div'
              return (
                <li key={role.id}>
                  <Tag {...(rowProps(role, i) as object)}>
                    <span className="cb-pos">P{rank}</span>
                    <span className="cb-turn">T{role.corner}</span>
                    <span className="cb-role">
                      <strong title={role.title}>
                        {role.title}
                        {role.ongoing && <span className="cb-drs">DRS</span>}
                      </strong>
                      <em title={role.org}>{role.org || '—'}</em>
                    </span>
                    <span className="cb-dates" title={`${role.period} (${durationOf(role)})`}>
                      {role.period || '—'}
                    </span>
                    <span>
                      <span
                        className="cb-tyre"
                        style={{ '--tc': compound.color } as CSSProperties}
                        title={`${compound.name} stint (${durationOf(role)})`}
                      >
                        {compound.label}
                      </span>
                    </span>
                    <span className="cb-gap">{formatGap(role.gapMonths, role.overlapsPrev)}</span>
                  </Tag>
                </li>
              )
            })}
          </ul>
          {pageCount > 1 && interactive && (
            <div className="cb-pager">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Previous timing page"
                onClick={() => setPageOverride(Math.max(0, page - 1))}
              >
                ‹
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Next timing page"
                onClick={() => setPageOverride(Math.min(pageCount - 1, page + 1))}
              >
                ›
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: telemetry */}
        {wide ? (
          <section className="cb-tele" aria-label="Telemetry">
            <TelemetryPanel
              trace={trace}
              roles={roles}
              corners={corners}
              maxGap={maxGap}
              activeCorner={activeCorner}
              cursorRef={cursorRef}
            />
          </section>
        ) : (
          <details>
            <summary>Telemetry (derived)</summary>
            <section className="cb-tele" aria-label="Telemetry">
              <TelemetryPanel
                trace={trace}
                roles={roles}
                corners={corners}
                maxGap={maxGap}
                activeCorner={activeCorner}
                cursorRef={cursorRef}
              />
            </section>
          </details>
        )}
      </div>

      <footer className="cb-ticker cb-fx" aria-hidden="true">
        <div className="cb-ticker-inner">
          {[0, 1].map((n) => (
            <span key={n} style={{ display: 'inline-flex', gap: 48 }}>
              {tickerText.map((t, i) => (
                <span key={`${n}-${i}`}>
                  {t.includes(':') ? (
                    <>
                      {t.split(':')[0]}: <b>{t.split(':').slice(1).join(':').trim()}</b>
                    </>
                  ) : (
                    t
                  )}
                </span>
              ))}
            </span>
          ))}
        </div>
      </footer>

      {interactive && (
        <>
          <p className="cb-sr-only" aria-live="polite">
            {announce}
          </p>
          <table className="cb-sr-only">
            <caption>Career timeline, oldest to newest</caption>
            <thead>
              <tr>
                <th>Turn</th>
                <th>Role</th>
                <th>Organisation</th>
                <th>Dates</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.id}>
                  <td>{r.corner}</td>
                  <td>{r.title}</td>
                  <td>{r.org}</td>
                  <td>{r.period}</td>
                  <td>{durationOf(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

function TelemetryPanel({
  trace,
  roles,
  corners,
  maxGap,
  activeCorner,
  cursorRef,
}: {
  trace: { line: string; area: string }
  roles: CareerRole[]
  corners: { corner: number; roles: CareerRole[]; u: number }[]
  maxGap: number
  activeCorner: number
  cursorRef: Ref<SVGLineElement>
}) {
  const maxDur = Math.max(1, ...roles.map((r) => r.durationMonths ?? 0))
  return (
    <>
      <div className="cb-zone-label">
        <span>INTENSITY (DERIVED)</span>
        <b>DECORATIVE</b>
      </div>
      <svg viewBox={`0 0 ${TRACE.width} ${TRACE.height}`} aria-hidden="true">
        <defs>
          <linearGradient id="cb-trace-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d4ff00" stopOpacity="0.38" />
            <stop offset="1" stopColor="#d4ff00" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => (
          <line
            key={g}
            x1={0}
            x2={TRACE.width}
            y1={TRACE.height * g}
            y2={TRACE.height * g}
            stroke="rgba(255,255,255,0.07)"
          />
        ))}
        <path className="cb-trace-area" d={trace.area} />
        <path className="cb-trace-line" d={trace.line} pathLength={1} />
        <line ref={cursorRef} className="cb-trace-cursor" x1={0} x2={0} y1={0} y2={TRACE.height} />
      </svg>
      <div className="cb-bars">
        <div className="cb-bar-row">
          <span>THROTTLE</span>
          <div className="cb-bar-track" aria-hidden="true">
            {corners.map((c) => {
              const best = Math.max(
                ...c.roles.map((r) =>
                  r.ongoing ? 1 : r.durationMonths ? 0.25 + 0.75 * (r.durationMonths / maxDur) : 0.25,
                ),
              )
              return (
                <i
                  key={c.corner}
                  className="cb-bar"
                  data-active={c.corner === activeCorner ? 'true' : 'false'}
                  style={{ height: `${Math.round(best * 100)}%` }}
                />
              )
            })}
          </div>
        </div>
        <div className="cb-bar-row">
          <span>BRAKE</span>
          <div className="cb-bar-track" aria-hidden="true">
            {corners.map((c) => {
              const gap = Math.max(0, ...c.roles.map((r) => r.gapMonths ?? 0))
              return (
                <i
                  key={c.corner}
                  className="cb-bar brake"
                  data-active={c.corner === activeCorner ? 'true' : 'false'}
                  style={{ height: `${gap > 0 ? Math.round(15 + 85 * Math.min(1, gap / maxGap)) : 4}%` }}
                />
              )
            })}
          </div>
        </div>
      </div>
      <p className="cb-note">Throttle = active stint length · Brake = gap before a role</p>
    </>
  )
}

export default BoardUI
