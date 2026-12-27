import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef } from 'react'
import { useReduceEffects } from '../../hooks/useReduceEffects'

gsap.registerPlugin(ScrollTrigger)

const DRIVER_FACTS = [
  { label: 'STUDY', value: 'B.E. Computer Engineering · Fr. CRCE' },
  { label: 'BASE', value: 'Mumbai, India' },
  { label: 'DISCIPLINE', value: 'Frontend · Interface Design · Live AV' },
  { label: 'INTERESTS', value: 'Motorsport Telemetry · 3D Web · Events' },
]

/**
 * Station 02 — Pit Lane Entry (About).
 * Garage shutter rolls up on scroll to reveal the Driver Profile wall screen
 * on the right side while the RB22 stays cleanly visible on the left.
 */
export function AboutStation() {
  const { reduceEffects } = useReduceEffects()
  const sectionRef = useRef<HTMLElement>(null)
  const shutterRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (reduceEffects || !sectionRef.current || !shutterRef.current || !cardRef.current) return

      // Garage door roll-up shutter animation scrubbed by scroll entry
      gsap.fromTo(
        shutterRef.current,
        { scaleY: 1 },
        {
          scaleY: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 82%',
            end: 'top 30%',
            scrub: 0.45,
          },
        },
      )

      gsap.fromTo(
        cardRef.current,
        { y: 24, opacity: 0.2 },
        {
          y: 0,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            end: 'top 35%',
            scrub: 0.45,
          },
        },
      )
    },
    { scope: sectionRef, dependencies: [reduceEffects] },
  )

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-labelledby="about-heading"
      className="relative flex min-h-[115svh] items-end pb-12 pt-24 sm:items-center sm:py-24"
    >
      {/* Right-side directional carbon scrim for WCAG AA legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-full bg-gradient-to-t from-[#0a0a0a]/90 via-[#0a0a0a]/55 to-transparent sm:w-[56%] sm:bg-gradient-to-l sm:from-[#0a0a0a]/85 sm:via-[#0a0a0a]/55 sm:to-transparent"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl justify-end px-4 sm:px-6 lg:px-10">
        <div
          ref={cardRef}
          className="glass-hud relative w-full max-w-xl overflow-hidden border-white/10 p-6 sm:p-8"
        >
          {/* Animated Garage Shutter Overlay (rolls upward on entry) */}
          {!reduceEffects && (
            <div
              ref={shutterRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 origin-top bg-[repeating-linear-gradient(180deg,#121216_0,#121216_14px,#1d1d24_14px,#1d1d24_16px)] border-b-2 border-[var(--color-f1-red)]"
            />
          )}

          <p className="mb-3 flex items-center gap-2.5 font-mono-data text-[11px] uppercase text-zinc-300">
            <span className="h-3 w-0.5 bg-[var(--color-f1-red)]" aria-hidden />
            <span className="font-semibold text-[var(--color-f1-red)]">
              SECTOR 02 // PIT LANE ENTRY
            </span>
          </p>

          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-card)] border border-white/15 bg-zinc-900 sm:h-24 sm:w-24">
              <img
                src="/pfp.jpg"
                alt="Nigel Fernandes — Driver #19"
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-1 right-1 rounded bg-[var(--color-f1-red)] px-1.5 py-0.5 font-mono-data text-[10px] font-bold text-white">
                #19
              </span>
            </div>

            <div className="min-w-0">
              <h2
                id="about-heading"
                className="font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-[var(--color-f1-white)] sm:text-3xl"
              >
                Driver Profile
              </h2>
              <p className="mt-1 font-mono-data text-[11px] uppercase text-[var(--color-f1-lime)]">
                PIT BOX // GARAGE WALL TELEMETRY
              </p>
            </div>
          </div>

          <div className="racing-stripe mt-4 max-w-28" aria-hidden />

          <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-zinc-200 sm:text-base">
            Dynamic, tech-driven engineer working at the intersection of high-performance frontend
            development, thoughtful interface design, and live event operations. I build responsive
            React &amp; TypeScript systems and prototype digital machinery at race pace.
          </p>

          {/* Mono-styled quick-facts stat rows */}
          <dl className="mt-5 divide-y divide-white/10 rounded-[var(--radius-control)] border border-white/10 bg-black/45 px-4 py-1">
            {DRIVER_FACTS.map((fact) => (
              <div
                key={fact.label}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 font-mono-data text-xs"
              >
                <dt className="text-[11px] uppercase text-zinc-400">{fact.label}</dt>
                <dd className="text-right text-zinc-100">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
