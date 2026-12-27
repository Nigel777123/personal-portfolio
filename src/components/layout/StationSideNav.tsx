import { useEffect, useState } from 'react'
import { STATIONS } from '../../config/stations'
import { scrollTelemetry, subscribeSector } from '../../state/scrollTelemetry'
import { cn } from '../../utils/cn'

/**
 * Desktop sector navigation rail showing all 6 track stations and active gear.
 * Updates only on discrete station changes (zero per-frame re-renders).
 */
export function StationSideNav() {
  const [activeIndex, setActiveIndex] = useState(scrollTelemetry.activeSector)

  useEffect(() => {
    return subscribeSector((sectorIdx) => {
      setActiveIndex(sectorIdx)
    })
  }, [])

  return (
    <nav
      aria-label="Circuit stations"
      className="fixed left-4 top-1/2 z-[var(--z-rail)] hidden -translate-y-1/2 xl:flex"
    >
      <ul className="glass-hud flex flex-col gap-1.5 rounded-[var(--radius-card)] border-white/10 p-2">
        {STATIONS.map((station) => {
          const isActive = station.index === activeIndex
          return (
            <li key={station.id}>
              <a
                href={`#${station.id}`}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  'group flex min-h-9 items-center justify-between gap-3 rounded-[var(--radius-control)] px-2.5 py-1.5 font-mono-data text-[11px] uppercase transition-colors',
                  isActive
                    ? 'border border-[var(--color-f1-red)]/60 bg-[var(--color-f1-red)]/15 text-white'
                    : 'border border-transparent text-zinc-400 hover:bg-white/5 hover:text-white',
                )}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isActive
                        ? station.id === 'contact'
                          ? 'bg-[var(--color-f1-lime)]'
                          : 'bg-[var(--color-f1-red)]'
                        : 'bg-zinc-600 group-hover:bg-zinc-400',
                    )}
                    aria-hidden
                  />
                  <span>{station.label}</span>
                </span>
                <span
                  className={cn(
                    'text-[10px] tabular-nums',
                    isActive ? 'text-[var(--color-f1-lime)]' : 'text-zinc-500',
                  )}
                >
                  G{station.gear}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
