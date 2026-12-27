import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  HelpCircle,
  MousePointerClick,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { TOY_REGISTRY } from '../../config/garageRegistry'
import {
  CHECKLIST_IDS,
  HASH_TO_STATION,
  HINT_PRIORITY,
  STATION_BY_ID,
  type StationId,
} from '../../config/garageStations'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import {
  backToGarage,
  enterExplore,
  exitToIntro,
  flyTo,
  invalidateGuidedPoses,
} from '../../state/garageActions'
import { moveGarageLabel, registerGarageLabel } from '../../state/garageCursorLabel'
import {
  dispatchToyTrigger,
  garageFlags,
  garageRig,
  getGarageState,
  useGarage,
} from '../../state/garageStore'
import { scrollTelemetry } from '../../state/scrollTelemetry'
import { cn } from '../../utils/cn'
import { CareerOverlay } from '../career/CareerOverlay'
import { GarageMinimapHUD, GarageProximityPrompt } from './GarageMinimapHUD'
import { AboutPanel } from './panels/AboutPanel'
import { CareerPanel } from './panels/CareerPanel'
import { ContactPanel } from './panels/ContactPanel'
import { DoorPanel } from './panels/DoorPanel'
import { ProjectsPanel } from './panels/ProjectsPanel'
import { SkillsPanel } from './panels/SkillsPanel'

const chipBase =
  'pointer-events-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3 font-mono-data text-[11px] font-semibold uppercase tracking-[0.1em] backdrop-blur-md transition-colors'

/** Content panel beside the focused object. Real section content lands in build steps 3-5. */
function StationPanel({ id, onClose }: { id: StationId; onClose: () => void }) {
  const reduced = useReducedMotion()
  const station = STATION_BY_ID[id]
  const side = station.contentPanel.side
  const panelRef = useRef<HTMLElement>(null)

  // Focus trap inside open panel (Tab / Shift+Tab cycles focusable elements within panel)
  useEffect(() => {
    const el = panelRef.current
    if (!el) return
    const focusables = () =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
    focusables()[0]?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const items = focusables()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    el.addEventListener('keydown', onKeyDown)
    return () => el.removeEventListener('keydown', onKeyDown)
  }, [id])

  return (
    <motion.aside
      ref={panelRef}
      key={id}
      role="dialog"
      aria-modal="true"
      aria-label={station.title}
      initial={reduced ? false : { opacity: 0, x: side === 'left' ? -24 : 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: side === 'left' ? -24 : 24 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'glass-hud pointer-events-auto absolute z-30 flex flex-col overflow-y-auto border border-white/10 p-5',
        'max-md:inset-x-0 max-md:bottom-0 max-md:h-[45%] max-md:rounded-t-2xl',
        'md:top-20 md:bottom-6 md:w-[min(26rem,36vw)] md:rounded-2xl',
        side === 'left' ? 'md:left-6' : 'md:right-6',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="type-kicker text-[var(--color-f1-red)]">{station.kicker}</p>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-white">
            {station.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${station.title}`}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-black/45 text-zinc-300 transition-colors hover:border-white/35 hover:text-white"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-zinc-300">{station.description}</p>
      {id === 'about' ? (
        <AboutPanel />
      ) : id === 'contact' ? (
        <ContactPanel />
      ) : id === 'projects' ? (
        <ProjectsPanel />
      ) : id === 'experience' ? (
        <CareerPanel />
      ) : id === 'skills' ? (
        <SkillsPanel />
      ) : id === 'door' ? (
        <DoorPanel />
      ) : null}
      <button
        type="button"
        onClick={onClose}
        className={cn(chipBase, 'mt-5 self-start border-white/20 bg-black/40 text-zinc-200 hover:text-white')}
      >
        <ArrowLeft size={14} aria-hidden />
        Back to garage
      </button>
    </motion.aside>
  )
}

/**
 * DOM layer of the garage hub: mechanic's checklist + section menu, Guided/Explore toggle,
 * back button, content panels, engineer-radio hint, cursor label, and the keyboard twin list.
 * Everything per-frame/pointer-driven here is direct DOM — React state only changes on intent.
 */
export function GarageHubUI() {
  const garage = useGarage()
  const reducedMotion = useReducedMotion()
  const { reduceEffects, toggleReduceEffects } = useReduceEffects()
  const labelRef = useRef<HTMLDivElement>(null)
  const firstNavRef = useRef<HTMLButtonElement>(null)

  const [minimapOpen, setMinimapOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const minimapBtnRef = useRef<HTMLButtonElement>(null)
  const [coachVisible, setCoachVisible] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.sessionStorage.getItem('garage_coach_seen') !== '1'
    } catch {
      return true
    }
  })
  const [hintId, setHintId] = useState<StationId | null>(null)
  const [hintDismissed, setHintDismissed] = useState(false)

  const inIntro = garage.mode === 'intro' || garage.mode === 'transitioning'

  // Runtime flags read per-frame by the rig and hotspots
  useEffect(() => {
    garageFlags.reduceMotion = Boolean(reducedMotion) || reduceEffects
    garageFlags.coarsePointer =
      window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches
  }, [reducedMotion, reduceEffects])

  // DOM cursor label: registered node + rAF-throttled pointer follow (no state)
  useEffect(() => {
    registerGarageLabel(labelRef.current)
    let raf = 0
    let x = 0
    let y = 0
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      x = e.clientX
      y = e.clientY
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0
          moveGarageLabel(x, y)
        })
      }
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      registerGarageLabel(null)
    }
  }, [])

  // No scroll while a panel is open (Lenis paused, released on close/unmount)
  useEffect(() => {
    if (!garage.panelOpen) return
    const lenis = scrollTelemetry.lenis
    lenis?.stop()
    return () => {
      lenis?.start()
    }
  }, [garage.panelOpen])

  // Dismiss first-visit coach marks on first pointer/wheel/key interaction in Explore
  useEffect(() => {
    if (!coachVisible || garage.mode !== 'explore') return
    const dismiss = () => {
      try {
        window.sessionStorage.setItem('garage_coach_seen', '1')
      } catch {
        // ignore
      }
      setCoachVisible(false)
    }
    const timer = window.setTimeout(() => {
      window.addEventListener('pointerdown', dismiss, { once: true, passive: true })
      window.addEventListener('wheel', dismiss, { once: true, passive: true })
      window.addEventListener('keydown', dismiss, { once: true })
    }, 350)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('wheel', dismiss)
      window.removeEventListener('keydown', dismiss)
    }
  }, [coachVisible, garage.mode])

  // Esc closes minimap / help -> open panel -> returns to explore overview -> exits explore back to intro
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (minimapOpen) {
        setMinimapOpen(false)
        minimapBtnRef.current?.focus()
        return
      }
      if (helpOpen) {
        setHelpOpen(false)
        return
      }
      const s = getGarageState()
      if (s.mode === 'explore' && s.active !== 'overview') {
        backToGarage()
      } else if (s.mode === 'explore' && s.active === 'overview') {
        exitToIntro()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen, minimapOpen])

  // Resize / rotation: re-resolve the current pose for the new aspect ratio
  useEffect(() => {
    let timer = 0
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        invalidateGuidedPoses()
        const s = getGarageState()
        if (s.mode === 'explore' && !s.flying) flyTo(s.active, { instant: true })
      }, 180)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  // Deep links & browser Back/Forward sync (#explore, #projects, #career, #skills, #about, #contact)
  useEffect(() => {
    if (!garage.ready) return
    const syncFromHash = (instant: boolean) => {
      const h = window.location.hash.toLowerCase()
      if (h === '#explore') {
        enterExplore({ instant, pushHistory: false })
        return
      }
      const id = HASH_TO_STATION[h]
      if (id) {
        scrollTelemetry.lenis?.scrollTo(0, { immediate: true, force: true })
        window.scrollTo(0, 0)
        flyTo(id, { instant, pushHistory: false })
      } else if (getGarageState().mode === 'explore') {
        exitToIntro({ pushHistory: false })
      }
    }
    if (window.location.hash) syncFromHash(true)
    const onPopOrHash = () => syncFromHash(false)
    window.addEventListener('hashchange', onPopOrHash)
    window.addEventListener('popstate', onPopOrHash)
    return () => {
      window.removeEventListener('hashchange', onPopOrHash)
      window.removeEventListener('popstate', onPopOrHash)
    }
  }, [garage.ready])

  // Engineer-radio hint: 8s idle -> hint, then rotates once through undiscovered sections
  useEffect(() => {
    if (garage.mode !== 'explore' || garage.panelOpen || hintDismissed) return

    let shown = 0
    let timer = 0
    const undiscovered = () =>
      HINT_PRIORITY.filter((id) => !getGarageState().visited.includes(id))

    const showNext = () => {
      const list = undiscovered()
      if (!list.length || shown >= 2) {
        setHintId(null)
        return
      }
      setHintId(list[shown % list.length])
      shown += 1
      timer = window.setTimeout(showNext, 9000)
    }
    const reset = () => {
      window.clearTimeout(timer)
      setHintId(null)
      shown = 0
      timer = window.setTimeout(showNext, 8000)
    }

    reset()
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach((name) => window.addEventListener(name, reset, { passive: true }))
    return () => {
      window.clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, reset))
    }
  }, [garage.mode, garage.panelOpen, hintDismissed])

  const visibleHint = garage.mode === 'explore' && !garage.panelOpen && !hintDismissed ? hintId : null
  const showHud = !inIntro
  const showSrNav = !showHud || !minimapOpen

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* Skip link + keyboard twin of the hotspots (canvas itself is aria-hidden) */}
      <button
        type="button"
        className="skip-link"
        onClick={() => firstNavRef.current?.focus()}
      >
        Skip to garage section list
      </button>

      {showSrNav && (
        <nav
          id="garage-sections"
          aria-label="Garage sections"
          className="sr-only focus-within:not-sr-only focus-within:pointer-events-auto focus-within:absolute focus-within:bottom-4 focus-within:left-1/2 focus-within:z-40 focus-within:flex focus-within:-translate-x-1/2 focus-within:gap-1 focus-within:rounded-lg focus-within:bg-black/80 focus-within:p-2"
        >
          {CHECKLIST_IDS.map((id, i) => (
            <button
              key={id}
              ref={i === 0 ? firstNavRef : undefined}
              type="button"
              onClick={() => flyTo(id)}
              className="rounded px-3 py-2 font-mono-data text-xs uppercase text-white"
            >
              {STATION_BY_ID[id].label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => flyTo('door')}
            className="rounded px-3 py-2 font-mono-data text-xs uppercase text-white"
          >
            {STATION_BY_ID.door.label}
          </button>
          {TOY_REGISTRY.map((toy) => (
            <button
              key={toy.id}
              type="button"
              aria-label={toy.ariaLabel}
              onClick={() => dispatchToyTrigger(toy.id)}
              className="rounded px-2.5 py-2 font-mono-data text-[11px] uppercase text-zinc-300"
            >
              {toy.label}
            </button>
          ))}
        </nav>
      )}

      {/* Top-left: collapsed circular progress/minimap chip, Intro back button & ? controls */}
      {showHud && (
        <div className="pointer-events-auto absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 flex flex-col items-start gap-2 sm:top-5 sm:left-5">
          <div className="flex items-center gap-1.5">
            <GarageMinimapHUD
              open={minimapOpen}
              onOpenChange={(next) => {
                setMinimapOpen(next)
                if (next) setHelpOpen(false)
              }}
              triggerRef={minimapBtnRef}
            />
            <button
              type="button"
              onClick={() => exitToIntro()}
              title="Back to intro (Esc)"
              className="glass-hud inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 font-mono-data text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-200 hover:border-white/35 hover:text-white"
            >
              <ArrowLeft size={12} aria-hidden />
              Intro
            </button>
            <button
              type="button"
              onClick={() => {
                setHelpOpen((v) => !v)
                setMinimapOpen(false)
              }}
              aria-expanded={helpOpen}
              aria-label="Explore controls and free look help"
              className="glass-hud inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/65 text-zinc-200 hover:border-[var(--color-f1-lime)]/60 hover:text-[var(--color-f1-lime)]"
            >
              <HelpCircle size={15} aria-hidden />
            </button>
          </div>

          {helpOpen && (
            <div className="glass-hud w-[min(16.5rem,78vw)] rounded-xl border border-white/15 p-3 font-mono-data text-[10px] text-zinc-200">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-[0.14em] text-[var(--color-f1-lime)]">
                  Explore Controls
                </span>
                <button
                  type="button"
                  onClick={() => setHelpOpen(false)}
                  aria-label="Close controls help"
                  className="cursor-pointer text-zinc-400 hover:text-white"
                >
                  <X size={13} aria-hidden />
                </button>
              </div>
              <ul className="mt-2 space-y-1 text-zinc-300">
                <li>Drag — Look around</li>
                <li>Scroll / W S — Move forward &amp; back</li>
                <li>A D — Strafe left &amp; right</li>
                <li>Click object / Enter — Open section</li>
                <li>Esc — Back / Exit explore</li>
              </ul>
              <div className="mt-2.5 flex flex-col gap-1.5 border-t border-white/10 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const canvas = document.querySelector('#home canvas') as HTMLElement | null
                    if (document.pointerLockElement) {
                      document.exitPointerLock()
                    } else if (canvas?.requestPointerLock) {
                      canvas.requestPointerLock()
                      setHelpOpen(false)
                    }
                  }}
                  className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded border border-white/20 bg-white/10 px-2.5 font-bold uppercase text-white hover:border-[var(--color-f1-lime)]/60"
                >
                  <MousePointerClick size={12} aria-hidden />
                  {garage.freeLook ? 'Exit Free Look (Esc)' : 'Enable Free Look'}
                </button>
                <button
                  type="button"
                  onClick={toggleReduceEffects}
                  aria-pressed={reduceEffects}
                  className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded border border-white/15 bg-black/40 px-2.5 uppercase text-zinc-300 hover:text-white"
                >
                  {reduceEffects ? 'Effects: Reduced' : 'Reduce Effects'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Back to garage */}
      <AnimatePresence>
        {garage.mode === 'explore' && garage.active !== 'overview' && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute top-3 left-1/2 -translate-x-1/2 sm:top-5"
          >
            <button
              type="button"
              onClick={() => backToGarage()}
              className={cn(chipBase, 'border-white/20 bg-black/60 text-white hover:border-white/40')}
            >
              <ArrowLeft size={14} aria-hidden />
              Back to garage
              <kbd className="rounded bg-white/10 px-1 text-[9px]">Esc</kbd>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content panel beside the focused object (Career uses the full zoomed CareerOverlay) */}
      <AnimatePresence mode="wait">
        {garage.mode === 'explore' && garage.panelOpen && garage.active === 'experience' ? (
          <CareerOverlay
            key="career-overlay"
            onClose={() => {
              backToGarage()
              window.setTimeout(() => {
                document.getElementById('hotspot-btn-experience')?.focus()
              }, 80)
            }}
          />
        ) : garage.mode === 'explore' && garage.panelOpen ? (
          <StationPanel
            key={garage.active}
            id={garage.active}
            onClose={() => {
              const prevId = garage.active
              backToGarage()
              window.setTimeout(() => {
                document.getElementById(`hotspot-btn-${prevId}`)?.focus()
              }, 80)
            }}
          />
        ) : null}
      </AnimatePresence>

      {/* Free-look center crosshair when Pointer Lock is active */}
      {garage.freeLook && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-1/2 left-1/2 z-40 -translate-x-1/2 -translate-y-1/2"
        >
          <span className="block h-2 w-2 rounded-full border border-[var(--color-f1-lime)] bg-[var(--color-f1-lime)]/50 shadow-[0_0_8px_#d4ff00]" />
        </div>
      )}

      {/* First-visit onboarding coach marks (disappear on first interaction) */}
      <AnimatePresence>
        {coachVisible && garage.mode === 'explore' && !garage.panelOpen && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-none fixed bottom-16 left-1/2 z-30 flex -translate-x-1/2 flex-wrap justify-center gap-2 px-3 sm:bottom-6"
          >
            {[
              'Drag to look around',
              'Scroll or press W to move',
              'Click the glowing objects',
            ].map((tip) => (
              <span
                key={tip}
                className="glass-hud rounded-full border border-[var(--color-f1-lime)]/35 px-3 py-1.5 font-mono-data text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-100"
              >
                {tip}
              </span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile on-screen forward/back dolly pills while exploring */}
      {garage.mode === 'explore' && garage.active === 'overview' && !garage.panelOpen && (
        <div className="pointer-events-auto fixed right-3 bottom-4 z-30 flex flex-col gap-1.5 md:hidden">
          <button
            type="button"
            aria-label="Move forward"
            onPointerDown={() => {
              garageRig.mobileMoveDir = 1
            }}
            onPointerUp={() => {
              garageRig.mobileMoveDir = 0
            }}
            onPointerLeave={() => {
              garageRig.mobileMoveDir = 0
            }}
            onPointerCancel={() => {
              garageRig.mobileMoveDir = 0
            }}
            className="glass-hud flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white active:border-[var(--color-f1-lime)]"
          >
            <ArrowUp size={16} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Move backward"
            onPointerDown={() => {
              garageRig.mobileMoveDir = -1
            }}
            onPointerUp={() => {
              garageRig.mobileMoveDir = 0
            }}
            onPointerLeave={() => {
              garageRig.mobileMoveDir = 0
            }}
            onPointerCancel={() => {
              garageRig.mobileMoveDir = 0
            }}
            className="glass-hud flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white active:border-[var(--color-f1-lime)]"
          >
            <ArrowDown size={16} aria-hidden />
          </button>
        </div>
      )}

      {/* Contextual proximity prompt when near and facing an interactive object */}
      <GarageProximityPrompt suppressed={Boolean(visibleHint) || coachVisible || minimapOpen} />

      {/* Engineer radio hint */}
      <AnimatePresence>
        {visibleHint && (
          <motion.div
            key={visibleHint}
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-auto absolute bottom-5 left-1/2 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-full border border-white/12 bg-black/70 py-1.5 pr-1.5 pl-4 backdrop-blur-md"
            role="status"
          >
            <span className="font-mono-data text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-f1-lime)]">
              Engineer radio
            </span>
            <span className="text-sm text-zinc-200">{STATION_BY_ID[visibleHint].hint}</span>
            <button
              type="button"
              aria-label="Dismiss hint"
              onClick={() => setHintDismissed(true)}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:text-white"
            >
              <X size={14} aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pointer-following label: pure DOM, driven by data-visible + data-variant (section vs toy) */}
      <div
        ref={labelRef}
        aria-hidden="true"
        data-visible="false"
        data-variant="section"
        className="pointer-events-none fixed top-0 left-0 z-[9998] rounded border border-[var(--color-f1-lime)]/40 bg-black/80 px-2 py-1 font-mono-data text-[10px] font-semibold tracking-[0.14em] whitespace-nowrap text-[var(--color-f1-lime)] uppercase opacity-0 transition-opacity duration-150 data-[variant=toy]:border-white/20 data-[variant=toy]:bg-zinc-950/85 data-[variant=toy]:font-medium data-[variant=toy]:tracking-[0.08em] data-[variant=toy]:text-zinc-200 data-[variant=toy]:normal-case data-[visible=true]:opacity-100"
        style={{ transform: 'translate3d(-300px,-300px,0)' }}
      />
    </div>
  )
}
