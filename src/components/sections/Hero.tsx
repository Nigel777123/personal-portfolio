import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { DURATION, EASE_OUT_EXPO } from '../../config/motion'
import { typingRoles } from '../../data/skills'
import { useTypingEffect } from '../../hooks/useTypingEffect'
import { MagneticButton } from '../ui/MagneticButton'
import { TrackBackground } from '../ui/TrackBackground'

type CurrentStatus = 'green' | 'garage' | 'radio'

export function Hero({ onRaceStart }: { onRaceStart?: () => void }) {
  const reducedMotion = useReducedMotion()
  const [currentStatus, setCurrentStatus] = useState<CurrentStatus>('green')
  const typedRole = useTypingEffect(typingRoles, 70, 2200)
  const displayRole = reducedMotion ? typingRoles[0] : typedRole

  useEffect(() => {
    onRaceStart?.()
  }, [onRaceStart])

  const resetStatus = useCallback(() => {
    setCurrentStatus('green')
  }, [])

  const isActionStatus = currentStatus === 'garage' || currentStatus === 'radio'

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative flex min-h-[100svh] items-center overflow-hidden pt-20 pb-24 sm:pt-28 sm:pb-24"
    >
      <TrackBackground />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-3xl">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: DURATION.base, delay: 0.04, ease: EASE_OUT_EXPO }
            }
            className="type-kicker mb-4 flex items-center gap-2.5 sm:mb-5"
          >
            <span
              className={
                isActionStatus
                  ? 'h-3.5 w-0.5 bg-[var(--color-f1-red)] transition-colors duration-200'
                  : 'h-3.5 w-0.5 bg-[var(--color-f1-lime)] transition-colors duration-200'
              }
              aria-hidden
            />
            <span
              className={
                isActionStatus
                  ? 'font-semibold text-[var(--color-f1-red)] transition-colors duration-200'
                  : 'font-semibold text-[var(--color-f1-lime)] transition-colors duration-200'
              }
            >
              {currentStatus === 'radio'
                ? 'CH 77'
                : currentStatus === 'garage'
                  ? 'PIT LANE'
                  : 'SECTOR 01'}
            </span>
            <span className="h-px w-6 bg-white/20" aria-hidden />
            <span className="text-zinc-300">
              {currentStatus === 'radio'
                ? 'RADIO ACTIVE'
                : currentStatus === 'garage'
                  ? 'GARAGE OPEN'
                  : '2026 // AVAILABLE'}
            </span>
          </motion.div>

          <motion.h1
            id="hero-heading"
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: DURATION.slow, delay: 0.12, ease: EASE_OUT_EXPO }
            }
            className="type-hero font-extrabold uppercase text-[var(--color-f1-white)] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]"
          >
            <span className="type-kicker mb-1.5 block font-semibold text-zinc-400">
              Driver // #19
            </span>
            <span className="block f1-gradient-text">Nigel Fernandes</span>
          </motion.h1>

          {/* Reserved fixed height prevents layout shift while typing */}
          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: DURATION.base, delay: 0.22, ease: EASE_OUT_EXPO }
            }
            className="mt-3 flex min-h-[1.6em] items-center font-display text-base font-bold uppercase tracking-[0.06em] text-zinc-200 sm:mt-4 sm:text-xl lg:text-2xl"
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
          </motion.p>

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: DURATION.base, delay: 0.3, ease: EASE_OUT_EXPO }
            }
            className="type-body mt-4 text-zinc-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:mt-5"
          >
            Building high-performance interfaces engineered for maximum velocity. Turning complex
            telemetry into seamless, reactive digital machinery.
          </motion.p>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: DURATION.base, delay: 0.38, ease: EASE_OUT_EXPO }
            }
            className="mt-6 flex flex-wrap gap-3 sm:mt-8 sm:gap-4"
          >
            <MagneticButton
              href="#projects"
              variant="primary"
              onMouseEnter={() => setCurrentStatus('garage')}
              onMouseLeave={resetStatus}
              onTouchStart={() => setCurrentStatus('garage')}
              onTouchEnd={resetStatus}
            >
              View Garage
            </MagneticButton>
            <MagneticButton
              href="#contact"
              variant="secondary"
              onMouseEnter={() => setCurrentStatus('radio')}
              onMouseLeave={resetStatus}
              onTouchStart={() => setCurrentStatus('radio')}
              onTouchEnd={resetStatus}
            >
              Radio Check
            </MagneticButton>
          </motion.div>
        </div>
      </div>

      <motion.a
        href="#about"
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.4, delay: 0.45 }}
        className="type-kicker absolute bottom-5 left-4 z-20 inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] px-2 text-zinc-400 transition-colors duration-150 hover:text-white sm:bottom-7 sm:left-1/2 sm:-translate-x-1/2 sm:flex-col sm:gap-1"
        aria-label="Scroll to about section"
      >
        <span>Pit Entry</span>
        <motion.span
          animate={reducedMotion ? undefined : { y: [0, 5, 0] }}
          transition={reducedMotion ? undefined : { repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
          aria-hidden
        >
          <ArrowDown size={16} />
        </motion.span>
      </motion.a>
    </section>
  )
}
