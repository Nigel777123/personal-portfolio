import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { useRef } from 'react'
import { MOTION } from '../../config/motion'
import { typingRoles } from '../../data/skills'
import { useTypingEffect } from '../../hooks/useTypingEffect'
import { MagneticButton } from '../ui/MagneticButton'

gsap.registerPlugin(ScrollTrigger, SplitText)

interface Hero3DProps {
  reduceEffects: boolean
}

/**
 * Station 01 — Starting Grid.
 * Left-aligned with a soft carbon readability scrim so copy never overlaps
 * the RB22 or trackside fencing, with reserved typing-role height (zero CLS).
 */
export function Hero3D({ reduceEffects }: Hero3DProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const nameRef = useRef<HTMLHeadingElement>(null)
  const typedRole = useTypingEffect(typingRoles, 65, 2200)
  const displayRole = reduceEffects ? typingRoles[1] : typedRole || typingRoles[0]

  useGSAP(
    () => {
      if (reduceEffects || !nameRef.current) return
      const split = SplitText.create(nameRef.current, {
        type: 'chars,words',
        charsClass: 'inline-block',
      })
      gsap.from(split.chars, {
        opacity: 0,
        y: 20,
        stagger: 0.02,
        duration: MOTION.duration.slow,
        ease: MOTION.ease.expoOut,
      })
      return () => split.revert()
    },
    { scope: sectionRef, dependencies: [reduceEffects] },
  )

  return (
    <section
      id="home"
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="relative flex min-h-[100svh] items-end pb-16 pt-24 sm:items-center sm:pb-20 sm:pt-24"
    >
      {/* Soft left-side carbon scrim ensuring AA contrast over Zandvoort & skybox */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-t from-[#0a0a0a]/90 via-[#0a0a0a]/55 to-transparent sm:w-[58%] sm:bg-gradient-to-r sm:from-[#0a0a0a]/82 sm:via-[#0a0a0a]/55 sm:to-transparent"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-10">
        <div className="glass-hud max-w-lg border-white/10 p-5 sm:p-7">
          <p className="mb-3 flex items-center gap-2.5 font-mono-data text-[11px] uppercase text-zinc-300">
            <span className="h-3 w-0.5 bg-[var(--color-f1-red)]" aria-hidden />
            <span className="font-semibold text-[var(--color-f1-red)]">SECTOR 01</span>
            <span className="text-zinc-600" aria-hidden>//</span>
            <span className="text-[var(--color-f1-lime)]">STARTING GRID · 2026</span>
          </p>

          <p className="mb-1 font-mono-data text-[11px] font-semibold uppercase text-zinc-400">
            Driver #19
          </p>
          <h1
            id="hero-heading"
            ref={nameRef}
            className="font-display text-3xl font-extrabold uppercase leading-[1.06] tracking-[0.04em] text-[var(--color-f1-white)] sm:text-5xl"
          >
            Nigel Fernandes
          </h1>

          {/* Fixed height reserved so typing animation never shifts layout */}
          <p className="mt-3 flex min-h-[1.75em] items-center font-display text-sm font-bold uppercase tracking-[0.06em] text-zinc-200 sm:text-lg">
            <span className="mr-2 text-[var(--color-f1-red)]" aria-hidden>
              #19
            </span>
            <span className="mr-2 text-zinc-500" aria-hidden>
              —
            </span>
            <span className="truncate border-r-2 border-[var(--color-f1-lime)] pr-1.5 text-[var(--color-f1-lime)]">
              {displayRole}
            </span>
          </p>

          <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-zinc-200 sm:text-base">
            Building high-performance interfaces engineered for maximum velocity. Scroll to drive
            through each station along Circuit Zandvoort.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <MagneticButton href="#projects" variant="primary">
              Enter Garage
              <ArrowUpRight size={16} aria-hidden />
            </MagneticButton>
            <MagneticButton href="#contact" variant="secondary">
              Team Radio
            </MagneticButton>
          </div>
        </div>
      </div>

      <a
        href="#about"
        className="absolute bottom-5 left-4 z-20 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-2 font-mono-data text-[11px] uppercase text-zinc-200 backdrop-blur-md transition-colors hover:border-[var(--color-f1-lime)]/50 hover:text-[var(--color-f1-lime)] sm:left-1/2 sm:-translate-x-1/2"
        aria-label="Scroll to Pit Lane Entry"
      >
        <span>Scroll = Throttle</span>
        <ArrowDown size={14} aria-hidden />
      </a>
    </section>
  )
}
