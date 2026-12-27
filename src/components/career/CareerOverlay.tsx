import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, Volume2, VolumeX, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { EXPERIENCE_KEY, getExperience } from '../../data/experience'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import { setGarageState, useGarage } from '../../state/garageStore'
import type { ExperienceItem } from '../../types'
import { buildCareerModel } from '../../utils/careerData'
import { CareerRoleDetail } from './CareerRoleDetail'

const BoardUI = lazy(() => import('./BoardUI'))

const BOARD_W = 1920
const BOARD_H = 450

/**
 * Focused zoomed overlay for the CAREER // TIMING SCREEN when the user clicks the board,
 * selects Career in the checklist, clicks a tyre, or opens `#career`.
 * - Desktop: scales the 1920x450 wide BoardUI cleanly to fit, with the detail card below/beside it.
 * - Mobile: switches to the stacked portrait layout (track map on top, timing tower below, telemetry collapsed).
 * - Focus-trapped dialog with ArrowLeft/Right, Space pause/replay, and Esc close.
 */
export function CareerOverlay({ onClose }: { onClose: () => void }) {
  const reducedMotion = useReducedMotion()
  const { reduceEffects } = useReduceEffects()
  const reduced = Boolean(reducedMotion) || reduceEffects
  const { selectedExperienceIndex } = useGarage()

  const [items, setItems] = useState<ExperienceItem[]>(() => getExperience())
  const [openChronoIdx, setOpenChronoIdx] = useState<number | null>(null)
  const [soundOn, setSoundOn] = useState(false)
  const [viewportW, setViewportW] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  )

  const dialogRef = useRef<HTMLDivElement>(null)
  const boardWrapRef = useRef<HTMLDivElement>(null)
  const [boardScale, setBoardScale] = useState(0.6)

  useEffect(() => {
    const sync = () => setItems(getExperience())
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === EXPERIENCE_KEY) sync()
    }
    window.addEventListener('storage', onStorage)
    sync()
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    const measure = () => {
      setViewportW(window.innerWidth)
      const w = boardWrapRef.current?.clientWidth ?? Math.min(window.innerWidth - 48, 1280)
      setBoardScale(Math.min(1, Math.max(0.28, w / BOARD_W)))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const model = useMemo(() => buildCareerModel(items), [items])
  const selectedChronoIdx = useMemo(() => {
    const found = model.roles.findIndex((r) => r.sourceIndex === selectedExperienceIndex)
    return found >= 0 ? found : model.roles.length - 1
  }, [model.roles, selectedExperienceIndex])

  const detailIdx = openChronoIdx ?? selectedChronoIdx
  const activeRole = model.roles[detailIdx] ?? model.roles[0] ?? null
  const isStacked = viewportW < 820

  // Focus trap inside overlay dialog
  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    const getFocusables = () =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])',
        ),
      )
    const timer = window.setTimeout(() => {
      const boardEl = el.querySelector<HTMLElement>('.cb-root')
      ;(boardEl ?? getFocusables()[0])?.focus()
    }, 60)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const list = getFocusables()
      if (!list.length) return
      const first = list[0]
      const last = list[list.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    el.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      el.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const selectChrono = (idx: number) => {
    const role = model.roles[idx]
    if (!role) return
    setOpenChronoIdx(idx)
    setGarageState({ selectedExperienceIndex: role.sourceIndex })
  }

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Career Timing Screen"
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
      transition={{ duration: reduced ? 0 : 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto fixed inset-0 z-30 flex flex-col overflow-y-auto bg-black/75 p-3 backdrop-blur-md sm:p-5"
    >
      {/* Top bar */}
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-black/60 px-3 font-mono-data text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-200 hover:border-white/40 hover:text-white"
        >
          <ArrowLeft size={14} aria-hidden />
          Back to garage
          <kbd className="rounded bg-white/10 px-1 text-[9px]">Esc</kbd>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={soundOn}
            onClick={() => setSoundOn((v) => !v)}
            title="Optional board sound effects (off by default)"
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-black/60 px-3 font-mono-data text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-300 hover:border-white/40 hover:text-white"
          >
            {soundOn ? <Volume2 size={14} className="text-[var(--color-f1-lime)]" aria-hidden /> : <VolumeX size={14} aria-hidden />}
            <span className="hidden sm:inline">{soundOn ? 'SFX ON' : 'SFX OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Career Timing Screen"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-black/60 text-zinc-300 hover:border-white/40 hover:text-white"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      </div>

      {/* Main BoardUI (ultra-wide scaled on desktop, stacked portrait on mobile) */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4">
        <div
          ref={boardWrapRef}
          className="w-full overflow-hidden rounded-xl border-y-2 border-x border-x-white/15 border-y-[var(--color-f1-red)] bg-[#06080b] shadow-2xl"
          style={isStacked ? undefined : { height: Math.round(BOARD_H * boardScale) }}
        >
          <Suspense
            fallback={
              <div className="flex h-48 items-center justify-center font-mono-data text-xs uppercase text-zinc-400">
                Loading timing screen…
              </div>
            }
          >
            {isStacked ? (
              <BoardUI
                model={model}
                layout="stacked"
                variant="overlay"
                selectedIndex={selectedChronoIdx}
                reduced={reduced}
                onFocusRole={(idx) => {
                  if (idx !== null) setOpenChronoIdx(idx)
                }}
                onOpenRole={selectChrono}
              />
            ) : (
              <div
                style={{
                  width: BOARD_W,
                  height: BOARD_H,
                  transform: `scale(${boardScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <BoardUI
                  model={model}
                  layout="wide"
                  variant="overlay"
                  selectedIndex={selectedChronoIdx}
                  reduced={reduced}
                  onFocusRole={(idx) => {
                    if (idx !== null) setOpenChronoIdx(idx)
                  }}
                  onOpenRole={selectChrono}
                />
              </div>
            )}
          </Suspense>
        </div>

        {/* Accessible Role Detail beside/below the board (never covering the board) */}
        <CareerRoleDetail
          role={activeRole}
          onPrev={
            model.roles.length > 1
              ? () => selectChrono((detailIdx - 1 + model.roles.length) % model.roles.length)
              : undefined
          }
          onNext={
            model.roles.length > 1
              ? () => selectChrono((detailIdx + 1) % model.roles.length)
              : undefined
          }
        />

        <p className="pb-2 text-center font-mono-data text-[10px] uppercase tracking-[0.12em] text-zinc-400">
          ← / → step stints · Space pause/replay lap · Click any turn or row for details · Esc close
        </p>
      </div>
    </motion.div>
  )
}
