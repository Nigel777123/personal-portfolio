import { useEffect, useState } from 'react'
import { EXPERIENCE_KEY, getExperience } from '../../../data/experience'
import { setGarageState, useGarage } from '../../../state/garageStore'
import type { ExperienceItem } from '../../../types'
import { cn } from '../../../utils/cn'
import { getExperienceCompound } from '../GarageProps'

export function CareerPanel() {
  const { selectedExperienceIndex } = useGarage()
  const [items, setItems] = useState<ExperienceItem[]>(() => getExperience())

  useEffect(() => {
    const sync = () => setItems(getExperience())
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === EXPERIENCE_KEY) sync()
    }
    window.addEventListener('storage', onStorage)
    sync()
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const safeIdx = Math.min(Math.max(0, selectedExperienceIndex), Math.max(0, items.length - 1))
  const current = items[safeIdx] ?? null
  const compound = current ? getExperienceCompound(current, safeIdx) : null

  return (
    <div className="mt-4 flex flex-col gap-4">
      {/* Selected tyre stint card */}
      {current && compound && (
        <div className="rounded-xl border border-white/12 bg-black/45 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: compound.color }}
                aria-hidden
              />
              <span className="font-mono-data text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-300">
                {compound.label} // {current.lap}
              </span>
            </div>
            {compound.isActive && (
              <span className="rounded bg-[var(--color-f1-red)] px-1.5 py-0.5 font-mono-data text-[9px] font-bold uppercase tracking-[0.14em] text-white">
                ACTIVE
              </span>
            )}
          </div>

          <h3 className="mt-2 font-display text-base font-extrabold uppercase tracking-[0.04em] text-white">
            {current.role}
          </h3>
          <p className="font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--color-f1-lime)]">
            {current.company} · {current.period}
          </p>

          <p className="mt-2 text-xs leading-relaxed text-zinc-300">{current.summary}</p>

          {current.details.length > 0 && (
            <ul className="mt-2.5 space-y-1.5 border-t border-white/10 pt-2.5 text-xs text-zinc-300">
              {current.details.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--color-f1-red)]" aria-hidden />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Strategy Board timeline */}
      <div>
        <p className="font-mono-data text-[9px] uppercase tracking-[0.16em] text-zinc-400">
          Strategy board — select a tyre stint
        </p>
        <ul className="mt-2 flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
          {items.map((item, idx) => {
            const c = getExperienceCompound(item, idx)
            const selected = idx === safeIdx
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setGarageState({ selectedExperienceIndex: idx })}
                  aria-current={selected ? 'true' : undefined}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors',
                    selected
                      ? 'border-white/35 bg-white/10 text-white'
                      : 'border-white/10 bg-black/35 text-zinc-300 hover:border-white/25 hover:text-white',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: c.color }}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-bold uppercase">
                        {item.role}
                      </p>
                      <p className="truncate font-mono-data text-[9px] uppercase text-zinc-400">
                        {item.company} · {item.period}
                      </p>
                    </div>
                  </div>
                  {c.isActive && (
                    <span className="shrink-0 rounded bg-[var(--color-f1-red)]/90 px-1.5 py-0.5 font-mono-data text-[8px] font-bold uppercase text-white">
                      ACTIVE
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
