import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  DURATION,
  EASE_OUT_EXPO,
  fadeUp,
  reducedMotionFade,
  VIEWPORT_ONCE,
} from '../../config/motion'
import { getExperience } from '../../data/experience'
import type { ExperienceItem } from '../../types'
import { cn } from '../../utils/cn'
import { SectionHeading } from '../ui/SectionHeading'

const CIRCUIT_LOOP =
  'M 36 140 C 20 96, 26 48, 72 38 L 154 24 C 194 18, 224 44, 218 84 L 204 128 C 198 148, 212 162, 232 168 C 254 174, 258 202, 234 214 L 166 236 C 142 244, 120 228, 108 208 C 94 184, 62 184, 44 166 Z'

export function Experience() {
  const reducedMotion = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const allExperience = getExperience()
  const [expandedId, setExpandedId] = useState<string | null>(allExperience[0]?.id ?? null)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 0.75', 'end 0.35'],
  })

  const trackDraw = useTransform(scrollYProgress, [0, 1], [0, 1])

  const activeMobileItem =
    allExperience.find((item) => item.id === expandedId) ?? allExperience[0]
  const activeMobileIndex = Math.max(
    0,
    allExperience.findIndex((item) => item.id === activeMobileItem?.id),
  )

  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      ref={sectionRef}
      className="section-padding relative mx-auto max-w-6xl"
    >
      <SectionHeading
        id="experience-heading"
        sector="SECTOR 04"
        eyebrow="Race Circuit"
        title="Career Grand Prix"
        subtitle="Milestones along the circuit — select any pit stop to inspect full engineering telemetry."
      />

      {/* Mobile Interactive Pit-Wall Lap Selector */}
      <div className="lg:hidden">
        <div className="mb-3 flex items-center justify-between">
          <span className="type-kicker text-[11px] text-zinc-400">Select Sector</span>
          <span className="type-kicker text-[11px] tabular-nums text-[var(--color-f1-lime)]">
            {String(activeMobileIndex + 1).padStart(2, '0')} /{' '}
            {String(allExperience.length).padStart(2, '0')}
          </span>
        </div>

        <div className="relative mb-5">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2.5">
            {allExperience.map((item, idx) => {
              const isSelected = item.id === activeMobileItem?.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setExpandedId(item.id)}
                  className={cn(
                    'flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3.5 py-2 font-mono-data text-xs uppercase transition-all duration-[var(--duration-fast)] active:scale-[0.98]',
                    isSelected
                      ? 'border-[var(--color-f1-red)] bg-[var(--color-f1-red)]/15 text-white'
                      : 'border-white/10 bg-[var(--color-carbon-900)] text-zinc-400 hover:border-white/25 hover:text-zinc-200',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isSelected ? 'bg-[var(--color-f1-red)]' : 'bg-zinc-600',
                    )}
                    aria-hidden
                  />
                  <span>{item.lap || `Lap ${42 - idx * 14}`}</span>
                </button>
              )
            })}
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full bg-[var(--color-f1-red)]"
              animate={{
                width: `${((activeMobileIndex + 1) / Math.max(1, allExperience.length)) * 100}%`,
              }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: DURATION.base, ease: EASE_OUT_EXPO }
              }
            />
          </div>
        </div>

        {activeMobileItem && (
          <AnimatePresence mode="wait">
            <motion.article
              key={activeMobileItem.id}
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: DURATION.fast, ease: EASE_OUT_EXPO }
              }
              className={cn(
                'surface-raised p-5',
                activeMobileIndex === 0 && 'border-[var(--color-f1-red)]/50',
              )}
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {activeMobileIndex === 0 && (
                  <span className="rounded-[var(--radius-control)] bg-[var(--color-f1-red)] px-2 py-0.5 font-mono-data text-[10px] font-semibold uppercase text-white">
                    Current
                  </span>
                )}
                <span className="rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-800)] px-2 py-0.5 font-mono-data text-[11px] uppercase text-zinc-300">
                  {activeMobileItem.lap}
                </span>
                <span className="font-mono-data text-xs text-zinc-400">
                  {activeMobileItem.period}
                </span>
              </div>
              <h3 className="font-display text-lg font-bold uppercase tracking-[0.04em] text-[var(--color-f1-white)]">
                {activeMobileItem.role}
              </h3>
              <p className="mt-1 font-mono-data text-xs uppercase text-zinc-300">
                {activeMobileItem.company}
              </p>
              <p className="mt-3 text-base leading-relaxed text-zinc-300">
                {activeMobileItem.summary}
              </p>
              <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
                {activeMobileItem.details.map((detail) => (
                  <li key={detail} className="flex gap-2.5 text-sm leading-relaxed text-zinc-300">
                    <span className="mt-1 text-[var(--color-f1-red)]" aria-hidden>
                      ▸
                    </span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </motion.article>
          </AnimatePresence>
        )}
      </div>

      {/* Desktop Sticky Pit-Wall Map + Clean Vertical Timeline */}
      <div className="hidden lg:grid lg:grid-cols-[280px_1fr] lg:items-start lg:gap-10">
        <aside className="surface-raised sticky top-24 p-5">
          <div className="mb-3 flex items-center justify-between font-mono-data text-[11px] uppercase">
            <span className="text-zinc-400">Sector Telemetry</span>
            <span className="tabular-nums text-[var(--color-f1-lime)]">
              {String(activeMobileIndex + 1).padStart(2, '0')} /{' '}
              {String(allExperience.length).padStart(2, '0')}
            </span>
          </div>

          <div className="relative mb-4 rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-950)]/80 p-3">
            <svg viewBox="0 0 280 260" className="h-40 w-full" aria-hidden>
              <path
                d={CIRCUIT_LOOP}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <motion.path
                d={CIRCUIT_LOOP}
                fill="none"
                stroke="var(--color-f1-red)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pathLength: reducedMotion ? 1 : trackDraw }}
              />
              <circle cx="36" cy="140" r="4.5" fill="var(--color-f1-lime)" />
              <circle cx="154" cy="24" r="4" fill="var(--color-f1-red)" />
              <circle cx="234" cy="214" r="4" fill="#ffffff" />
            </svg>
            <div className="mt-2 flex items-center justify-between font-mono-data text-[10px] uppercase text-zinc-400">
              <span>Start / Finish</span>
              <span>Pit Wall Sync</span>
            </div>
          </div>

          <div className="space-y-1.5">
            {allExperience.map((item, idx) => {
              const isSelected = item.id === expandedId
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setExpandedId(item.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] border px-3 py-2.5 text-left transition-all duration-[var(--duration-fast)] active:scale-[0.98]',
                    isSelected
                      ? 'border-[var(--color-f1-red)]/60 bg-[var(--color-carbon-800)] text-white'
                      : 'border-transparent bg-transparent text-zinc-400 hover:border-white/10 hover:bg-white/[0.03] hover:text-zinc-200',
                  )}
                >
                  <div className="min-w-0 pr-2">
                    <span className="block font-mono-data text-[10px] uppercase text-zinc-400">
                      {item.lap || `Lap ${42 - idx * 14}`}
                    </span>
                    <span className="block truncate font-display text-xs font-bold uppercase tracking-[0.04em]">
                      {item.company}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      isSelected ? 'bg-[var(--color-f1-red)]' : 'bg-zinc-700',
                    )}
                    aria-hidden
                  />
                </button>
              )
            })}
          </div>
        </aside>

        {/* Right Column: Clean Vertical Timeline */}
        <div className="relative pl-8">
          <div
            className="pointer-events-none absolute bottom-4 left-2.5 top-4 w-px bg-white/12"
            aria-hidden
          />
          <div className="space-y-5">
            {allExperience.map((item, index) => (
              <CircuitStop
                key={item.id}
                item={item}
                index={index}
                isCurrent={index === 0}
                isOpen={expandedId === item.id}
                onToggle={() => setExpandedId(expandedId === item.id ? null : item.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function CircuitStop({
  item,
  index,
  isCurrent,
  isOpen,
  onToggle,
}: {
  item: ExperienceItem
  index: number
  isCurrent: boolean
  isOpen: boolean
  onToggle: () => void
}) {
  const reducedMotion = useReducedMotion()

  return (
    <motion.div
      variants={reducedMotion ? reducedMotionFade : fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      className="relative"
    >
      {/* Timeline Node */}
      <span
        aria-hidden
        className={cn(
          'absolute -left-8 top-6 flex h-5 w-5 items-center justify-center rounded-full border bg-[var(--color-carbon-950)]',
          isCurrent
            ? 'border-[var(--color-f1-red)]'
            : isOpen
              ? 'border-white/50'
              : 'border-white/20',
        )}
      >
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            isCurrent
              ? 'bg-[var(--color-f1-red)]'
              : isOpen
                ? 'bg-white'
                : 'bg-zinc-600',
          )}
        />
      </span>

      <article
        className={cn(
          'surface-raised transition-colors duration-[var(--duration-fast)]',
          isCurrent
            ? 'border-[var(--color-f1-red)]/55'
            : isOpen
              ? 'border-white/25'
              : 'hover:border-white/20',
        )}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="w-full cursor-pointer p-5 text-left"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                {isCurrent && (
                  <span className="rounded-[var(--radius-control)] bg-[var(--color-f1-red)] px-2 py-0.5 font-mono-data text-[10px] font-semibold uppercase text-white">
                    Current
                  </span>
                )}
                <span className="rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-800)] px-2 py-0.5 font-mono-data text-[11px] uppercase text-zinc-300">
                  {item.lap}
                </span>
                <span className="font-mono-data text-xs uppercase text-zinc-400">
                  {item.period}
                </span>
              </div>
              <h3 className="mt-2.5 font-display text-lg font-bold uppercase tracking-[0.04em] text-[var(--color-f1-white)] xl:text-xl">
                {item.role}
              </h3>
              <p className="mt-0.5 font-mono-data text-xs uppercase text-zinc-300">
                {item.company}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-2xl font-extrabold tabular-nums text-white/15">
                {String(index + 1).padStart(2, '0')}
              </span>
              <ChevronDown
                size={18}
                aria-hidden
                className={cn(
                  'text-zinc-400 transition-transform duration-[var(--duration-fast)]',
                  isOpen && 'rotate-180 text-white',
                )}
              />
            </div>
          </div>

          <p className="type-body mt-3 text-base text-zinc-300">{item.summary}</p>
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: DURATION.base, ease: EASE_OUT_EXPO }
              }
              className="overflow-hidden"
            >
              <ul className="space-y-2 border-t border-white/10 px-5 pt-4 pb-5">
                {item.details.map((detail) => (
                  <li
                    key={detail}
                    className="flex gap-2.5 text-sm leading-relaxed text-zinc-300"
                  >
                    <span className="mt-0.5 text-[var(--color-f1-red)]" aria-hidden>
                      ▸
                    </span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </article>
    </motion.div>
  )
}
