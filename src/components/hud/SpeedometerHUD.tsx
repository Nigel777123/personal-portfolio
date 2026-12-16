import { AnimatePresence, motion, useReducedMotion, useTransform } from 'framer-motion'
import { DURATION, EASE_OUT_EXPO } from '../../config/motion'
import { useF1Scroll } from '../../context/F1ScrollContext'
import { useMotionValueDisplay } from '../../hooks/useMotionValueDisplay'

const RADIUS = 34
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface SpeedometerHUDProps {
  isVisible: boolean
}

export function SpeedometerHUD({ isVisible }: SpeedometerHUDProps) {
  const reducedMotion = useReducedMotion()
  const { speedKmh, gaugeProgress, gear, maxSpeed } = useF1Scroll()
  const speed = useMotionValueDisplay(speedKmh)
  const dashOffset = useTransform(gaugeProgress, (p) => CIRCUMFERENCE * (1 - p))

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          key="telemetry-hud"
          initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
          transition={{ duration: DURATION.fast, ease: EASE_OUT_EXPO }}
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] z-[var(--z-hud)] sm:bottom-5 sm:right-5"
          aria-live="off"
          aria-label={`Telemetry HUD: speed ${speed} kilometers per hour, gear ${gear}`}
        >
          <div className="surface-overlay relative overflow-hidden p-2.5 sm:p-3">
            <div className="racing-stripe absolute inset-x-0 top-0 opacity-80" aria-hidden />

            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="relative h-16 w-16 sm:h-20 sm:w-20">
                <svg className="-rotate-90" viewBox="0 0 100 100" aria-hidden>
                  <circle
                    cx="50"
                    cy="50"
                    r={RADIUS}
                    fill="none"
                    stroke="rgb(255 255 255 / 0.08)"
                    strokeWidth="6"
                  />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r={RADIUS}
                    fill="none"
                    stroke="var(--color-f1-red)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={CIRCUMFERENCE}
                    style={{ strokeDashoffset: dashOffset }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-data text-[8px] uppercase text-zinc-400">KM/H</span>
                  <span className="font-display text-lg font-bold tabular-nums text-[var(--color-f1-white)] sm:text-xl">
                    {speed}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 border-l border-white/10 pl-2.5">
                <div>
                  <p className="font-mono-data text-[9px] uppercase text-zinc-400">Gear</p>
                  <p className="font-display text-2xl font-extrabold tabular-nums text-[var(--color-f1-lime)] sm:text-3xl">
                    {gear}
                  </p>
                </div>
                <div>
                  <p className="font-mono-data text-[9px] uppercase text-zinc-400">Max</p>
                  <p className="font-mono-data text-xs tabular-nums text-zinc-200">{maxSpeed}</p>
                </div>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
