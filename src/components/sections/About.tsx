import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import {
  DURATION,
  EASE_OUT_EXPO,
  fadeUp,
  reducedMotionFade,
  staggerContainer,
  VIEWPORT_ONCE,
} from '../../config/motion'
import { skills } from '../../data/skills'
import { cn } from '../../utils/cn'
import { SectionHeading } from '../ui/SectionHeading'

export function About() {
  const reducedMotion = useReducedMotion()
  const [radioFeedActive, setRadioFeedActive] = useState(false)
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null)

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="section-padding relative mx-auto max-w-6xl"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      <SectionHeading
        id="about-heading"
        sector="SECTOR 02"
        eyebrow="Telemetry"
        title="Engineering DNA"
        subtitle="Driver profile and live systems diagnostics — every skill rev-mapped to race-ready output."
      />

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-14">
        <motion.div
          className="relative mx-auto w-full max-w-sm lg:mx-0"
          variants={reducedMotion ? reducedMotionFade : fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
        >
          {/* Refined carbon frame with subtle red edge light */}
          <div className="surface-raised relative overflow-hidden p-1.5">
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-gradient-to-b from-[var(--color-f1-red)] via-[var(--color-f1-red)]/50 to-transparent"
              aria-hidden
            />
            <div
              className="group relative aspect-square overflow-hidden rounded-[calc(var(--radius-card)-2px)] bg-[var(--color-carbon-900)] touch-manipulation"
              onTouchStart={() => setRadioFeedActive(true)}
              onTouchEnd={() => setRadioFeedActive(false)}
              onTouchCancel={() => setRadioFeedActive(false)}
            >
              <img
                src="/pfp.jpg"
                alt="Nigel Fernandes — Driver profile portrait"
                width={480}
                height={480}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover contrast-[1.03] saturate-[0.95] transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.02]"
              />

              {/* Subtle bottom scrim & red rim accent */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--color-carbon-950)]/55 via-transparent to-[var(--color-f1-red)]/10"
                aria-hidden
              />

              <div
                className={cn(
                  'pointer-events-none absolute inset-x-3 top-3 z-[5] flex items-center justify-between transition-all duration-300 ease-out',
                  radioFeedActive
                    ? 'translate-y-0 opacity-100'
                    : '-translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100',
                )}
              >
                <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-white/15 bg-[var(--color-carbon-950)]/85 px-2.5 py-1 backdrop-blur-sm">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full bg-[var(--color-f1-lime)]',
                      !reducedMotion && 'animate-pulse',
                    )}
                    aria-hidden
                  />
                  <span className="font-mono-data text-[10px] uppercase text-[var(--color-f1-lime)]">
                    LIVE FEED // #19
                  </span>
                </div>
              </div>

              <div
                className="pointer-events-none absolute inset-0 z-10 bg-[repeating-linear-gradient(0deg,transparent,transparent_3px,rgba(255,255,255,0.02)_3px,rgba(255,255,255,0.02)_6px)]"
                aria-hidden
              />
            </div>
          </div>
        </motion.div>

        <motion.div
          variants={reducedMotion ? reducedMotionFade : fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
        >
          <p className="type-body text-zinc-200">
            I&apos;m a dynamic, tech-driven engineer specializing in end-to-end event operations and
            high-performance frontend development. Adept at leveraging modern React ecosystems
            alongside AI to prototype and deploy digital solutions at lightning speed.
          </p>
          <p className="type-body mt-4 text-zinc-400">
            Versatile with a proven track record of managing logistics, complex AV setups, and PR
            strategies — combining an analytical engineering mindset with multi-domain productivity.
          </p>

          <div className="mt-9 mb-4 flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-f1-white)] sm:text-sm">
              Systems Telemetry
            </h3>
            <span className="type-kicker text-[11px] text-zinc-400">
              {selectedSkill ? (
                <span className="text-[var(--color-f1-lime)]">ECU // {selectedSkill}</span>
              ) : (
                'Select Gauge'
              )}
            </span>
          </div>

          <motion.ul
            className="grid grid-cols-2 gap-2.5 sm:gap-3"
            variants={reducedMotion ? reducedMotionFade : staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
          >
            {skills.map((skill, i) => {
              const isSelected = selectedSkill === skill.name
              const radius = 20
              const circumference = 2 * Math.PI * radius
              const dashOffset = circumference * (1 - skill.level / 100)
              const segments = 8
              const filledSegments = Math.round((skill.level / 100) * segments)

              return (
                <motion.li
                  key={skill.name}
                  variants={reducedMotion ? reducedMotionFade : fadeUp}
                >
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedSkill(isSelected ? null : skill.name)}
                    className={cn(
                      'surface-raised flex h-full w-full cursor-pointer flex-col justify-between gap-2.5 p-2.5 text-left transition-all duration-[var(--duration-fast)] active:scale-[0.98] sm:gap-3 sm:p-3.5',
                      isSelected
                        ? 'border-[var(--color-f1-red)]/70 bg-[var(--color-carbon-800)]/90'
                        : 'hover:border-white/20',
                    )}
                  >
                    <div className="flex items-center gap-2 sm:gap-3">
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                        <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48" aria-hidden>
                          <circle
                            cx="24"
                            cy="24"
                            r={radius}
                            fill="none"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="3.5"
                          />
                          <motion.circle
                            cx="24"
                            cy="24"
                            r={radius}
                            fill="none"
                            stroke={isSelected ? 'var(--color-f1-lime)' : 'var(--color-f1-red)'}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            initial={
                              reducedMotion
                                ? { strokeDashoffset: dashOffset }
                                : { strokeDashoffset: circumference }
                            }
                            whileInView={{ strokeDashoffset: dashOffset }}
                            viewport={{ once: true }}
                            transition={
                              reducedMotion
                                ? { duration: 0 }
                                : {
                                    duration: DURATION.slow,
                                    delay: i * 0.05,
                                    ease: EASE_OUT_EXPO,
                                  }
                            }
                          />
                        </svg>
                        <span className="absolute font-mono-data text-[11px] font-semibold tabular-nums text-[var(--color-f1-lime)]">
                          {skill.level}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className="block truncate font-display text-xs font-bold uppercase tracking-[0.06em] text-[var(--color-f1-white)]">
                          {skill.name}
                        </span>
                        <span className="mt-1 block font-mono-data text-[11px] uppercase text-zinc-400">
                          {skill.level >= 90 ? 'Peak Output' : 'Race Pace'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-8 gap-1" aria-hidden>
                      {Array.from({ length: segments }, (_, segIdx) => {
                        const active = segIdx < filledSegments
                        const segColor =
                          segIdx >= 6
                            ? 'bg-[var(--color-f1-lime)]'
                            : 'bg-[var(--color-f1-red)]'
                        return (
                          <span
                            key={segIdx}
                            className={cn(
                              'h-1 rounded-full transition-opacity',
                              active ? segColor : 'bg-white/10',
                            )}
                          />
                        )
                      })}
                    </div>
                  </button>
                </motion.li>
              )
            })}
          </motion.ul>
        </motion.div>
      </div>
    </section>
  )
}
