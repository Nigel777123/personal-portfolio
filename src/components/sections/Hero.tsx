import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { typingRoles } from '../../data/skills'
import { useTypingEffect } from '../../hooks/useTypingEffect'
import { MagneticButton } from '../ui/MagneticButton'
import { TrackBackground } from '../ui/TrackBackground'

type CurrentStatus = 'green' | 'garage' | 'radio'

export function Hero({ onRaceStart }: { onRaceStart?: () => void }) {
  const reducedMotion = useReducedMotion()
  const [currentStatus, setCurrentStatus] = useState<CurrentStatus>('green')
  const badgeResetTimerRef = useRef<number | null>(null)
  const typedRole = useTypingEffect(typingRoles, 70, 2200)

  useEffect(() => {
    onRaceStart?.()
  }, [onRaceStart])

  const resetStatus = useCallback(() => {
    setCurrentStatus('green')
  }, [])

  useEffect(() => {
    const timer = badgeResetTimerRef.current
    return () => {
      if (timer) {
        window.clearTimeout(timer)
      }
    }
  }, [])

  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden pt-24 pb-28 sm:pt-28 sm:pb-24 lg:pt-32"
    >
      <TrackBackground />

      <div className="section-padding relative z-10 mx-auto w-full max-w-6xl">
        <div className="w-full max-w-3xl">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.55, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="mb-5 flex items-center gap-3 font-mono-data text-[11px] uppercase tracking-[0.26em] sm:text-xs"
          >
            <span
              className={
                currentStatus === 'radio'
                  ? 'h-4 w-1 bg-cyan-400 transition-colors duration-200'
                  : currentStatus === 'garage'
                    ? 'h-4 w-1 bg-[#E10600] transition-colors duration-200'
                    : 'h-4 w-1 bg-[#d4ff00] transition-colors duration-200'
              }
              aria-hidden
            />
            <span
              className={
                currentStatus === 'radio'
                  ? 'text-cyan-400 transition-colors duration-200'
                  : currentStatus === 'garage'
                    ? 'text-[#E10600] transition-colors duration-200'
                    : 'text-[#d4ff00] transition-colors duration-200'
              }
            >
              {currentStatus === 'radio'
                ? 'CH 77'
                : currentStatus === 'garage'
                  ? 'PIT LANE'
                  : 'SECTOR 01'}
            </span>
            <span className="h-px w-8 bg-white/20" aria-hidden />
            <span className="text-zinc-300">
              {currentStatus === 'radio'
                ? 'RADIO ACTIVE'
                : currentStatus === 'garage'
                  ? 'GARAGE OPEN'
                  : '2026 // AVAILABLE'}
            </span>
          </motion.div>

          <motion.h1
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.7, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="font-display text-3xl font-black uppercase leading-[1.04] tracking-wider text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] sm:text-5xl lg:text-7xl"
          >
            <span className="block text-xs font-semibold tracking-[0.3em] text-zinc-300 sm:text-sm">Driver</span>
            <span className="mt-1 block f1-gradient-text">Nigel Fernandes</span>
            <span className="mt-3 block text-base text-zinc-200 sm:text-2xl lg:text-3xl">
              <span className="text-[#E10600]">#</span>19 —{' '}
              <span className="inline border-r-2 border-[#d4ff00] pr-1 text-[#d4ff00]">
                {typedRole}
              </span>
            </span>
          </motion.h1>

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.65, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:mt-6 sm:text-lg"
          >
            Building high performance interfaces engineered for maximum velocity.
            Turning complex telemetry into seamless, reactive digital machinery.
          </motion.p>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mt-7 flex flex-wrap gap-3 sm:mt-9 sm:gap-4"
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
        transition={reducedMotion ? { duration: 0 } : { duration: 0.45, delay: 0.55 }}
        className="absolute bottom-6 left-6 z-20 flex flex-col items-start gap-1.5 font-mono-data text-xs uppercase tracking-widest text-zinc-400 transition-colors hover:text-[#d4ff00] sm:left-1/2 sm:-translate-x-1/2 sm:items-center"
        aria-label="Scroll to about section"
      >
        <span>Pit Entry</span>
        <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}>
          <ArrowDown size={18} />
        </motion.span>
      </motion.a>
    </section>
  )
}
