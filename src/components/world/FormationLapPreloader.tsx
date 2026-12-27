import { useCallback, useEffect, useState } from 'react'

const SESSION_KEY = 'portfolio_formation_lap_seen'
const LIGHT_COUNT = 5

interface FormationLapPreloaderProps {
  reduceEffects: boolean
  worldReady: boolean
  onComplete: () => void
}

/**
 * Once-per-session "Formation Lap" preloader:
 * Preloads the hero poster frame & 3D chunk while running 0-100% telemetry + 5 red F1 start lights.
 * Always skippable via button or Escape key; bypassed immediately under Reduce effects.
 */
export function FormationLapPreloader({
  reduceEffects,
  worldReady,
  onComplete,
}: FormationLapPreloaderProps) {
  const [visible, setVisible] = useState(() => {
    if (reduceEffects || typeof window === 'undefined') return false
    try {
      return window.sessionStorage.getItem(SESSION_KEY) !== '1'
    } catch {
      return true
    }
  })
  const [percent, setPercent] = useState(0)
  const [lightsOn, setLightsOn] = useState(0)
  const [lightsOut, setLightsOut] = useState(false)
  const [exiting, setExiting] = useState(false)

  const finish = useCallback(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1')
    } catch {
      // ignore storage errors
    }
    setExiting(true)
    window.setTimeout(() => {
      setVisible(false)
      onComplete()
    }, 360)
  }, [onComplete])

  useEffect(() => {
    if (!visible) {
      onComplete()
      return
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish()
    }
    window.addEventListener('keydown', onKeyDown)

    const start = performance.now()
    const totalMs = 1550
    let raf = 0

    const tick = (now: number) => {
      const elapsed = now - start
      const raw = Math.min(1, elapsed / totalMs)
      // Hold at 94% until 3D chunk signals ready (or 2.4s max safety cap)
      const capped = !worldReady && elapsed < 2400 ? Math.min(0.94, raw) : raw
      const pct = Math.round(capped * 100)
      setPercent(pct)
      setLightsOn(Math.min(LIGHT_COUNT, Math.ceil((pct / 96) * LIGHT_COUNT)))

      if (pct >= 100) {
        setLightsOut(true)
        window.setTimeout(finish, 340)
        return
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [visible, worldReady, finish, onComplete])

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Formation lap preloader"
      className={`fixed inset-0 z-[var(--z-preloader)] flex flex-col items-center justify-center bg-[var(--color-carbon-950)] px-6 transition-opacity duration-300 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <p className="font-mono-data text-xs uppercase text-zinc-400">
        FORMATION LAP // TELEMETRY SYNC
      </p>

      <div className="mt-8 flex items-center gap-3 sm:gap-4" aria-hidden="true">
        {Array.from({ length: LIGHT_COUNT }, (_, i) => {
          const active = !lightsOut && i < lightsOn
          return (
            <div
              key={i}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-zinc-900 sm:h-14 sm:w-14"
            >
              <span
                className="h-7 w-7 rounded-full transition-all duration-150 sm:h-8 sm:w-8"
                style={{
                  backgroundColor: active ? '#E10600' : '#1b1b20',
                  boxShadow: active
                    ? '0 0 24px rgba(225, 6, 0, 0.9), 0 0 48px rgba(225, 6, 0, 0.35)'
                    : 'none',
                }}
              />
            </div>
          )
        })}
      </div>

      <div className="mt-8 flex w-full max-w-xs flex-col items-center gap-2">
        <div className="flex w-full items-center justify-between font-mono-data text-xs">
          <span className={lightsOut ? 'text-[var(--color-f1-lime)]' : 'text-zinc-400'}>
            {lightsOut ? 'LIGHTS OUT — LAUNCH' : 'LOADING WORLD'}
          </span>
          <span className="tabular-nums text-[var(--color-f1-lime)]">
            {String(percent).padStart(3, '0')}%
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-[var(--color-f1-red)] transition-[width] duration-75"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={finish}
        className="mt-10 min-h-11 cursor-pointer rounded-[var(--radius-control)] border border-white/15 bg-zinc-900/90 px-5 py-2.5 font-mono-data text-xs uppercase text-zinc-300 transition-colors hover:border-white/35 hover:text-white"
      >
        Skip Formation Lap
      </button>
    </div>
  )
}
