import { useGSAP } from '@gsap/react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { ArrowRight, Footprints, MousePointerClick, Move } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { typingRoles } from '../../data/skills'
import { useTypingEffect } from '../../hooks/useTypingEffect'
import { enterExplore, flyTo } from '../../state/garageActions'
import { useGarage } from '../../state/garageStore'
import { isWebGLAvailable } from '../../utils/webgl'
import { MagneticButton } from '../ui/MagneticButton'
import { TrackBackground } from '../ui/TrackBackground'

gsap.registerPlugin(SplitText)

const GarageHubScene = lazy(() => import('../garage/GarageHubScene'))
const GarageHubUI = lazy(() =>
  import('../garage/GarageHubUI').then((m) => ({ default: m.GarageHubUI })),
)

/** Single tunable timing config for the Hero entrance choreography (total < 2.2s) */
const HERO_TIMING = {
  eyebrowAt: 0.0,
  eyebrowDur: 0.36,
  nameAt: 0.14,
  nameCharDur: 0.62,
  nameStagger: 0.024,
  roleAt: 0.68,
  bioAt: 0.88,
  ctaAt: 1.04,
  hintsAt: 1.22,
  hintsStagger: 0.08,
  reducedFadeDur: 0.3,
} as const

const PIT_WALL_HINTS = [
  { Icon: Footprints, text: 'Walk the pit garage' },
  { Icon: Move, text: 'Drag to look' },
  { Icon: MousePointerClick, text: 'Click glowing objects' },
] as const

/**
 * Slim in-world pit-wall telemetry strip replacing the 3 onboarding pill chips.
 * Cycles through the 3 messages one at a time, pauses & fades once the user engages,
 * and falls back to static text under reduced motion.
 */
function PitWallHintTicker({
  active,
  simplified,
}: {
  active: boolean
  simplified: boolean
}) {
  const [index, setIndex] = useState(0)
  const [engaged, setEngaged] = useState(false)

  // Pause & fade once the user interacts with the 3D canvas or hovers a 3D prop
  useEffect(() => {
    if (!active || engaged) return
    const markEngaged = () => setEngaged(true)
    const onCanvasDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') {
        markEngaged()
      }
    }
    const obs = new MutationObserver(() => {
      if (document.body.dataset.garageHover === 'true') markEngaged()
    })
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-garage-hover'] })
    window.addEventListener('pointerdown', onCanvasDown, { passive: true })
    return () => {
      obs.disconnect()
      window.removeEventListener('pointerdown', onCanvasDown)
    }
  }, [active, engaged])

  // Sequential cycle every 3.2s (paused when inactive, engaged, or reduced motion)
  useEffect(() => {
    if (!active || engaged || simplified) return
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % PIT_WALL_HINTS.length)
    }, 3200)
    return () => window.clearInterval(id)
  }, [active, engaged, simplified])

  const current = PIT_WALL_HINTS[index]
  const ActiveIcon = current.Icon

  if (simplified) {
    return (
      <div
        data-hero-hint
        className={`mt-5 max-w-md border-y border-white/10 bg-black/35 px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.13em] text-zinc-400 transition-opacity duration-300 ${
          engaged ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {PIT_WALL_HINTS.map(({ Icon, text }) => (
            <span key={text} className="inline-flex items-center gap-1.5">
              <Icon size={10} className="text-zinc-500" aria-hidden />
              <span>{text}</span>
            </span>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      data-hero-hint
      aria-live="off"
      className={`mt-5 flex max-w-md items-center justify-between gap-3 border-y border-white/10 bg-black/35 px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.14em] text-zinc-400 backdrop-blur-sm transition-opacity duration-500 ${
        engaged ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[9px] font-semibold text-zinc-500">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-f1-lime)]/80"
          />
          LIVE
        </span>
        <span className="h-3 w-px shrink-0 bg-white/12" aria-hidden="true" />
        <div className="relative h-4 min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={current.text}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-zinc-300"
            >
              <ActiveIcon size={11} className="shrink-0 text-zinc-500" aria-hidden />
              <span className="truncate">{current.text}</span>
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
      <span className="shrink-0 text-[9px] tabular-nums text-zinc-600" aria-hidden="true">
        0{index + 1}/0{PIT_WALL_HINTS.length}
      </span>
    </div>
  )
}

export function Hero({
  onRaceStart,
  reduceEffects = false,
}: {
  onRaceStart?: () => void
  reduceEffects?: boolean
}) {
  const reducedMotion = useReducedMotion()
  const simplified = Boolean(reducedMotion) || reduceEffects

  const heroRootRef = useRef<HTMLDivElement>(null)
  const fgParallaxRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)

  const use3D = !reduceEffects && isWebGLAvailable()
  const garage = useGarage()
  const showIntroDom = !use3D || garage.mode === 'intro'

  // Typing role line stays completely untouched in logic and timing (keeps running under reduced motion since it's content)
  const typingPaused = !showIntroDom
  const typedRole = useTypingEffect(typingPaused ? [typingRoles[0]] : typingRoles, 70, 2200)
  const displayRole = typingPaused ? typingRoles[0] : typedRole

  useEffect(() => {
    onRaceStart?.()
  }, [onRaceStart])

  // Choreographed GSAP entrance timeline (instantly skippable on click/scroll, never blocks CTAs)
  useGSAP(
    () => {
      const root = heroRootRef.current
      if (!root) return

      if (simplified) {
        gsap.fromTo(
          root,
          { opacity: 0 },
          { opacity: 1, duration: HERO_TIMING.reducedFadeDur, ease: 'power2.out' },
        )
        return
      }

      const split = nameRef.current
        ? new SplitText(nameRef.current, { type: 'chars,words', mask: 'chars' })
        : null

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      timelineRef.current = tl

      tl.from(
        '[data-hero-eyebrow]',
        { opacity: 0, y: 10, duration: HERO_TIMING.eyebrowDur },
        HERO_TIMING.eyebrowAt,
      )

      if (split && split.chars.length > 0) {
        tl.from(
          split.chars,
          {
            yPercent: 110,
            opacity: 0,
            filter: 'blur(7px)',
            duration: HERO_TIMING.nameCharDur,
            stagger: HERO_TIMING.nameStagger,
            clearProps: 'filter',
          },
          HERO_TIMING.nameAt,
        )
      }

      tl.from(
        '[data-hero-role]',
        { opacity: 0, y: 12, duration: 0.42 },
        HERO_TIMING.roleAt,
      )

      tl.from(
        '[data-hero-bio]',
        { opacity: 0, y: 14, duration: 0.44 },
        HERO_TIMING.bioAt,
      )

      tl.from(
        '[data-hero-cta]',
        { opacity: 0, y: 14, duration: 0.42 },
        HERO_TIMING.ctaAt,
      )

      tl.from(
        '[data-hero-hint]',
        { opacity: 0, y: 10, duration: 0.34, stagger: HERO_TIMING.hintsStagger },
        HERO_TIMING.hintsAt,
      )

      const skipEntrance = () => {
        if (timelineRef.current && timelineRef.current.progress() < 1) {
          timelineRef.current.progress(1)
        }
      }
      window.addEventListener('pointerdown', skipEntrance, { once: true, passive: true })
      window.addEventListener('wheel', skipEntrance, { once: true, passive: true })

      return () => {
        window.removeEventListener('pointerdown', skipEntrance)
        window.removeEventListener('wheel', skipEntrance)
        timelineRef.current = null
        split?.revert()
      }
    },
    { scope: heroRootRef, dependencies: [simplified] },
  )

  // Subtle 3-plane mouse parallax on desktop (foreground text moves least; 3D camera rig moves car mid & background most)
  useEffect(() => {
    if (simplified || !showIntroDom) return
    const coarse =
      window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches
    if (coarse || !fgParallaxRef.current) return

    const qFgX = gsap.quickTo(fgParallaxRef.current, 'x', { duration: 0.75, ease: 'power3.out' })
    const qFgY = gsap.quickTo(fgParallaxRef.current, 'y', { duration: 0.75, ease: 'power3.out' })

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const nx = (e.clientX / window.innerWidth - 0.5) * 2 // -1..+1
      const ny = (e.clientY / window.innerHeight - 0.5) * 2
      qFgX(-nx * 6)
      qFgY(-ny * 4)
    }

    const onLeave = () => {
      qFgX(0)
      qFgY(0)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [simplified, showIntroDom])

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative flex h-[100svh] items-center overflow-hidden pt-20 pb-24 sm:pt-28 sm:pb-24"
    >
      {use3D ? (
        <Suspense fallback={<TrackBackground />}>
          <GarageHubScene active />
          <GarageHubUI />
        </Suspense>
      ) : (
        <TrackBackground />
      )}

      {/* Atmospheric intro depth veil: softens distant upper/right background planes while keeping the RB22 sharp */}
      {use3D && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[5] transition-opacity duration-500 ${
            showIntroDom ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 65% 58% at 62% 58%, transparent 38%, rgba(8,9,12,0.58) 100%)',
          }}
        />
      )}

      {/* Hero Typography Overlay — visible on main screen until user clicks Begin Exploring */}
      <div
        ref={heroRootRef}
        className={`pointer-events-none relative z-10 mx-auto w-full max-w-6xl px-4 transition-opacity duration-300 sm:px-6 lg:px-8 ${
          showIntroDom ? 'opacity-100' : 'opacity-0'
        }`}
        style={!showIntroDom ? { visibility: 'hidden' } : undefined}
        aria-hidden={!showIntroDom}
      >
        <div ref={fgParallaxRef} className="w-full max-w-2xl will-change-transform">
          {/* 1. SplitText Staggered Hero Name */}
          <h1
            id="hero-heading"
            className="type-hero font-extrabold uppercase text-[var(--color-f1-white)] drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)]"
          >
            <span data-hero-eyebrow className="type-kicker mb-1.5 block font-semibold text-zinc-400">
              Driver // #19
            </span>
            <span ref={nameRef} className="block tracking-[-0.01em] text-[var(--color-f1-white)]">
              Nigel Fernandes
            </span>
          </h1>

          {/* 2. Dynamic Typing Skills Role Line (logic & timing completely unchanged) */}
          <p
            data-hero-role
            className="mt-3.5 flex min-h-[1.6em] items-center font-display text-base font-bold uppercase tracking-[0.06em] text-zinc-200 sm:mt-4 sm:text-xl lg:text-2xl"
          >
            <span className="mr-2 text-[var(--color-f1-red)]" aria-hidden>
              #19
            </span>
            <span className="mr-2 text-zinc-500" aria-hidden>
              —
            </span>
            <span
              className={
                reducedMotion
                  ? 'text-[var(--color-f1-white)]'
                  : 'inline-block border-r-2 border-[var(--color-f1-red)] pr-1.5 text-[var(--color-f1-white)]'
              }
            >
              {displayRole || '\u00A0'}
            </span>
          </p>

          {/* 5. Concise Bio */}
          <p
            data-hero-bio
            className="type-body mt-4 text-zinc-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:mt-5"
          >
            Building high-performance interfaces engineered for maximum velocity. Turning complex
            telemetry into seamless, reactive digital machinery.
          </p>

          {/* 6. Upgraded CTAs (always immediately clickable) */}
          <div
            data-hero-cta
            className={`mt-6 flex flex-wrap gap-3 sm:mt-8 sm:gap-4 ${
              showIntroDom ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <MagneticButton
              {...(use3D ? { onClick: () => enterExplore() } : { href: '#projects' })}
              variant="primary"
              className={
                simplified
                  ? 'hover:-translate-y-0.5'
                  : 'hero-cta-pulse transition-transform duration-200 hover:-translate-y-0.5'
              }
            >
              <span>Begin Exploring</span>
              <ArrowRight size={15} aria-hidden />
            </MagneticButton>
            <MagneticButton
              {...(use3D ? { onClick: () => flyTo('contact') } : { href: '#contact' })}
              variant="secondary"
            >
              Radio Check
            </MagneticButton>
          </div>

          {/* 6. Slim Pit-Wall Telemetry Hint Readout */}
          {use3D && <PitWallHintTicker active={showIntroDom} simplified={simplified} />}
        </div>
      </div>
    </section>
  )
}
