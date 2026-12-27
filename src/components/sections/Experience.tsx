import { useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { EXPERIENCE_KEY, getExperience } from '../../data/experience'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import type { ExperienceItem } from '../../types'
import { buildCareerModel } from '../../utils/careerData'
import { CareerRoleDetail } from '../career/CareerRoleDetail'
import { SectionHeading } from '../ui/SectionHeading'

const BoardUI = lazy(() => import('../career/BoardUI'))

const BOARD_W = 1920
const BOARD_H = 450

/**
 * 2D / Reduced-effects fallback Career section — renders the exact same BoardUI
 * component used on the 3D garage timing board and in the focused overlay.
 */
export function Experience() {
  const reducedMotion = useReducedMotion()
  const { reduceEffects } = useReduceEffects()
  const reduced = Boolean(reducedMotion) || reduceEffects

  const [items, setItems] = useState<ExperienceItem[]>(() => getExperience())
  const [selectedChronoIdx, setSelectedChronoIdx] = useState<number | null>(null)
  const [viewportW, setViewportW] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  )
  const wrapRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.6)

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
      const w = wrapRef.current?.clientWidth ?? Math.min(window.innerWidth - 32, 1152)
      setScale(Math.min(1, Math.max(0.28, w / BOARD_W)))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const model = useMemo(() => buildCareerModel(items), [items])
  const activeIdx = selectedChronoIdx ?? Math.max(0, model.roles.length - 1)
  const activeRole = model.roles[activeIdx] ?? model.roles[0] ?? null
  const isStacked = viewportW < 820

  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="section-padding relative mx-auto max-w-6xl"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      <SectionHeading
        id="experience-heading"
        sector="SECTOR 03"
        eyebrow="Timing Screen"
        title="Career Track"
        subtitle="Chronological stint telemetry derived directly from real roles and dates."
      />

      <div className="flex flex-col gap-5">
        <div
          ref={wrapRef}
          className="w-full overflow-hidden rounded-xl border-y-2 border-x border-x-white/12 border-y-[var(--color-f1-red)] bg-[#06080b] shadow-2xl"
          style={isStacked ? undefined : { height: Math.round(BOARD_H * scale) }}
        >
          <Suspense
            fallback={
              <div className="flex h-48 items-center justify-center font-mono-data text-xs uppercase text-zinc-400">
                Loading career timing screen…
              </div>
            }
          >
            {isStacked ? (
              <BoardUI
                model={model}
                layout="stacked"
                variant="inline"
                selectedIndex={selectedChronoIdx}
                reduced={reduced}
                onFocusRole={setSelectedChronoIdx}
                onOpenRole={setSelectedChronoIdx}
              />
            ) : (
              <div
                style={{
                  width: BOARD_W,
                  height: BOARD_H,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }}
              >
                <BoardUI
                  model={model}
                  layout="wide"
                  variant="inline"
                  selectedIndex={selectedChronoIdx}
                  reduced={reduced}
                  onFocusRole={setSelectedChronoIdx}
                  onOpenRole={setSelectedChronoIdx}
                />
              </div>
            )}
          </Suspense>
        </div>

        <CareerRoleDetail
          role={activeRole}
          onPrev={
            model.roles.length > 1
              ? () => setSelectedChronoIdx((activeIdx - 1 + model.roles.length) % model.roles.length)
              : undefined
          }
          onNext={
            model.roles.length > 1
              ? () => setSelectedChronoIdx((activeIdx + 1) % model.roles.length)
              : undefined
          }
        />
      </div>
    </section>
  )
}
