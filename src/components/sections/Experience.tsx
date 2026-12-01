import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useRef, useState } from 'react'
import { getExperience } from '../../data/experience'
import type { ExperienceItem } from '../../types'
import { cn } from '../../utils/cn'
import { SectionHeading } from '../ui/SectionHeading'

const CIRCUIT_LOOP =
  'M 36 140 C 20 96, 26 48, 72 38 L 154 24 C 194 18, 224 44, 218 84 L 204 128 C 198 148, 212 162, 232 168 C 254 174, 258 202, 234 214 L 166 236 C 142 244, 120 228, 108 208 C 94 184, 62 184, 44 166 Z'

export function Experience() {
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
      ref={sectionRef}
      className="section-padding relative mx-auto max-w-6xl overflow-hidden"
    >
      <SectionHeading
        eyebrow="Race Circuit"
        title="Career Grand Prix"
        subtitle="Follow the racing line — the car activates each pit stop and milestone as you scroll."
      />

      {/* Mobile Interactive Pit-Wall Lap Selector */}
      <div className="lg:hidden">
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            Select Sector
          </span>
          <span className="font-mono-data text-[10px] uppercase tracking-[0.2em] text-[#d4ff00]">
            Stop {String(activeMobileIndex + 1).padStart(2, '0')} /{' '}
            {String(allExperience.length).padStart(2, '0')}
          </span>
        </div>

        {/* Lap pills + mini racing line */}
        <div className="relative mb-5">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {allExperience.map((item, idx) => {
              const isSelected = item.id === activeMobileItem?.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setExpandedId(item.id)}
                  className={cn(
                    'flex shrink-0 cursor-pointer items-center gap-2 rounded-sm border px-3 py-2 font-mono-data text-[11px] uppercase tracking-wider transition-all',
                    isSelected
                      ? 'border-[#E10600] bg-[#E10600]/20 text-white shadow-[0_0_16px_rgba(225,6,0,0.28)]'
                      : 'border-white/10 bg-neutral-900/80 text-zinc-400 hover:border-white/25 hover:text-zinc-200',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isSelected ? 'bg-[#d4ff00] shadow-[0_0_8px_#d4ff00]' : 'bg-zinc-600',
                    )}
                  />
                  <span>Lap {42 - idx * 14}</span>
                </button>
              )
            })}
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-neutral-800">
            <motion.div
              className="h-full bg-gradient-to-r from-[#E10600] to-[#d4ff00]"
              animate={{
                width: `${((activeMobileIndex + 1) / Math.max(1, allExperience.length)) * 100}%`,
              }}
              transition={{ type: 'spring', stiffness: 220, damping: 26 }}
            />
          </div>
        </div>

        {activeMobileItem && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeMobileItem.id}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="glass-pit rounded-sm border border-[#d4ff00]/40 p-5"
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="bg-[#E10600] px-2.5 py-0.5 font-mono-data text-[10px] font-bold uppercase text-white">
                  Lap {42 - activeMobileIndex * 14}
                </span>
                <span className="font-mono-data text-xs text-zinc-400">
                  {activeMobileItem.period}
                </span>
              </div>
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                {activeMobileItem.role}
              </h3>
              <p className="mt-1 font-mono-data text-sm text-[#d4ff00]">
                {activeMobileItem.company}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                {activeMobileItem.summary}
              </p>
              <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
                {activeMobileItem.details.map((detail) => (
                  <li key={detail} className="flex gap-2 text-xs leading-relaxed text-zinc-400">
                    <span className="mt-1 text-[#E10600]" aria-hidden>
                      ▸
                    </span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      <div className="hidden lg:grid lg:grid-cols-[290px_1fr] lg:items-start lg:gap-10">
        {/* Sticky Left Pit-Wall Circuit Map */}
        <aside className="glass-pit sticky top-28 rounded-sm border border-white/10 p-5">
          <div className="mb-3 flex items-center justify-between font-mono-data text-[10px] uppercase tracking-[0.22em]">
            <span className="text-zinc-400">Sector Telemetry</span>
            <span className="text-[#d4ff00]">
              {String(activeMobileIndex + 1).padStart(2, '0')} /{' '}
              {String(allExperience.length).padStart(2, '0')}
            </span>
          </div>

          <div className="relative mb-4 rounded-sm border border-white/5 bg-neutral-950/80 p-3">
            <svg viewBox="0 0 280 260" className="h-44 w-full" aria-hidden>
              <path
                d={CIRCUIT_LOOP}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <motion.path
                d={CIRCUIT_LOOP}
                fill="none"
                stroke="#E10600"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pathLength: trackDraw }}
              />
              <circle cx="36" cy="140" r="5" fill="#d4ff00" />
              <circle cx="154" cy="24" r="4" fill="#E10600" />
              <circle cx="234" cy="214" r="4" fill="#ffffff" />
            </svg>
            <div className="mt-2 flex items-center justify-between font-mono-data text-[9px] uppercase tracking-widest text-zinc-500">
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
                  onClick={() => setExpandedId(item.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-sm border px-3 py-2 text-left transition-all',
                    isSelected
                      ? 'border-[#d4ff00]/50 bg-neutral-900 text-white'
                      : 'border-transparent bg-transparent text-zinc-500 hover:border-white/10 hover:bg-white/[0.02] hover:text-zinc-300',
                  )}
                >
                  <div className="min-w-0 pr-2">
                    <span className="block font-mono-data text-[9px] uppercase tracking-widest text-[#E10600]">
                      Lap {42 - idx * 14}
                    </span>
                    <span className="block truncate font-display text-xs font-bold uppercase tracking-wide">
                      {item.company}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      isSelected ? 'bg-[#d4ff00] shadow-[0_0_8px_#d4ff00]' : 'bg-zinc-700',
                    )}
                  />
                </button>
              )
            })}
          </div>
        </aside>

        {/* Right Column: Milestone Cards */}
        <div className="space-y-5">
          {allExperience.map((item, index) => (
            <CircuitStop
              key={item.id}
              item={item}
              index={index}
              scrollYProgress={scrollYProgress}
              total={allExperience.length}
              isOpen={expandedId === item.id}
              onToggle={() => setExpandedId(expandedId === item.id ? null : item.id)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function CircuitStop({
  item,
  index,
  scrollYProgress,
  total,
  isOpen,
  onToggle,
}: {
  item: ExperienceItem
  index: number
  scrollYProgress: MotionValue<number>
  total: number
  isOpen: boolean
  onToggle: () => void
}) {
  const threshold = (index + 0.5) / total
  const borderColor = useTransform(scrollYProgress, (p) =>
    p >= threshold - 0.12 ? 'rgba(212, 255, 0, 0.55)' : 'rgba(255, 255, 255, 0.12)',
  )
  const glowOpacity = useTransform(scrollYProgress, (p) =>
    p >= threshold - 0.12 ? 1 : 0,
  )

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ delay: index * 0.08 }}
    >
      <motion.div
        className="glass-pit relative cursor-pointer rounded-sm border-2 p-5"
        style={{ borderColor }}
        onClick={onToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onToggle()
          }
        }}
        aria-expanded={isOpen}
      >
        <motion.div
          className="pointer-events-none absolute inset-0 rounded-sm bg-[#d4ff00]/5"
          style={{ opacity: glowOpacity }}
        />

        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <span className="rounded-sm bg-[#E10600] px-2 py-0.5 font-mono-data text-[10px] font-bold uppercase text-white">
                {item.lap}
              </span>
              <span className="font-mono-data text-xs uppercase tracking-widest text-zinc-500">
                {item.period}
              </span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold uppercase tracking-wide text-white">
              {item.role}
            </h3>
            <p className="font-mono-data text-sm text-[#d4ff00]">{item.company}</p>
          </div>
          <span className="font-display text-3xl font-black text-white/10">
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>

        <p className="relative mt-3 text-sm leading-relaxed text-zinc-400">{item.summary}</p>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="relative overflow-hidden"
            >
              <ul className={cn('mt-4 space-y-2 border-t border-dashed border-white/10 pt-4')}>
                {item.details.map((detail) => (
                  <li
                    key={detail}
                    className="flex gap-2 font-mono-data text-xs leading-relaxed text-zinc-300"
                  >
                    <span className="text-[#E10600]">▸</span>
                    {detail}
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="relative mt-3 font-mono-data text-[10px] uppercase tracking-widest text-zinc-600">
          {isOpen ? '▼ Pit Stop Open' : '▶ Tap for telemetry'}
        </p>
      </motion.div>
    </motion.div>
  )
}
