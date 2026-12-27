import type { StationConfig } from '../../config/stations'
import { cn } from '../../utils/cn'

interface StationPlaceholderProps {
  station: StationConfig
  stageNote: string
}

/**
 * Consistent station glass panel aligned strictly to `station.contentSide`
 * with a soft directional carbon scrim so the RB22 & Zandvoort track remain
 * cleanly unobstructed on the opposite side.
 */
export function StationPlaceholder({ station, stageNote }: StationPlaceholderProps) {
  const isRight = station.contentSide === 'right'
  const isFinish = station.id === 'contact'

  return (
    <section
      id={station.id}
      aria-labelledby={`${station.id}-heading`}
      className="relative flex min-h-[115svh] items-end pb-12 pt-24 sm:items-center sm:py-24"
    >
      {/* Soft directional scrim behind the content side only */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-y-0 w-full sm:w-[54%]',
          isRight
            ? 'right-0 bg-gradient-to-t from-[#0a0a0a]/85 via-[#0a0a0a]/45 to-transparent sm:bg-gradient-to-l sm:from-[#0a0a0a]/78 sm:via-[#0a0a0a]/45 sm:to-transparent'
            : 'left-0 bg-gradient-to-t from-[#0a0a0a]/85 via-[#0a0a0a]/45 to-transparent sm:bg-gradient-to-r sm:from-[#0a0a0a]/78 sm:via-[#0a0a0a]/45 sm:to-transparent',
        )}
      />

      <div
        className={cn(
          'relative z-10 mx-auto flex w-full max-w-6xl px-4 sm:px-6 lg:px-10',
          isRight ? 'justify-end' : 'justify-start',
        )}
      >
        <div
          className={cn(
            'glass-hud w-full max-w-lg border-white/10 p-6 sm:p-8',
            isFinish && 'border-[var(--color-f1-lime)]/40',
          )}
        >
          <p className="mb-3 flex items-center gap-2.5 font-mono-data text-[11px] uppercase text-zinc-300">
            <span
              className={cn(
                'h-3 w-0.5',
                isFinish ? 'bg-[var(--color-f1-lime)]' : 'bg-[var(--color-f1-red)]',
              )}
              aria-hidden
            />
            <span
              className={
                isFinish
                  ? 'font-semibold text-[var(--color-f1-lime)]'
                  : 'font-semibold text-[var(--color-f1-red)]'
              }
            >
              {station.kicker}
            </span>
          </p>

          <h2
            id={`${station.id}-heading`}
            className="font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-[var(--color-f1-white)] sm:text-4xl"
          >
            {station.title}
          </h2>

          <div
            className={cn(
              'mt-4 h-0.5 max-w-24',
              isFinish
                ? 'bg-gradient-to-r from-[var(--color-f1-lime)] to-transparent'
                : 'racing-stripe',
            )}
            aria-hidden
          />

          <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-zinc-200 sm:text-base">
            {station.description}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 font-mono-data text-[11px] uppercase text-zinc-400">
            <span>
              Dwell: {Math.round(station.scrollStart * 100)}% –{' '}
              {Math.round(station.scrollEnd * 100)}%
            </span>
            <span className="text-[var(--color-f1-lime)]">
              Gear {station.gear} · {station.carState}
            </span>
          </div>

          <p className="mt-3 rounded-[var(--radius-control)] border border-white/10 bg-black/45 px-3 py-2 font-mono-data text-[11px] text-zinc-300">
            {stageNote}
          </p>
        </div>
      </div>
    </section>
  )
}
