import { COMPOUND_STYLE, formatDuration, type CareerRole } from '../../utils/careerData'

/** Accessible role detail (DOM) shared by the overlay and the 2D fallback */
export function CareerRoleDetail({
  role,
  onClose,
  onPrev,
  onNext,
  className,
}: {
  role: CareerRole | null
  onClose?: () => void
  onPrev?: () => void
  onNext?: () => void
  className?: string
}) {
  if (!role) return null
  const compound = COMPOUND_STYLE[role.compound]
  return (
    <article
      className={`rounded-xl border border-white/12 bg-black/55 p-4 backdrop-blur-md ${className ?? ''}`}
      aria-label={`${role.title} at ${role.org}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono-data text-[11px] uppercase tracking-[0.14em] text-[var(--color-f1-lime)]">
            T{role.corner} · {role.period || 'Dates not listed'}
            {role.ongoing ? ' · DRS' : ''}
          </p>
          <h3 className="mt-1 font-display text-lg font-extrabold uppercase tracking-[0.03em] text-white">
            {role.title}
          </h3>
          <p className="font-mono-data text-xs uppercase tracking-[0.08em] text-zinc-300">
            {role.org || '—'} · {compound.name} stint ({formatDuration(role.durationMonths)})
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          {onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous role"
              className="h-10 w-10 cursor-pointer rounded-lg border border-white/15 bg-white/5 text-white hover:border-white/40"
            >
              ‹
            </button>
          )}
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next role"
              className="h-10 w-10 cursor-pointer rounded-lg border border-white/15 bg-white/5 text-white hover:border-white/40"
            >
              ›
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close role details"
              className="h-10 w-10 cursor-pointer rounded-lg border border-white/15 bg-white/5 text-white hover:border-white/40"
            >
              ×
            </button>
          )}
        </div>
      </div>
      {role.summary && <p className="mt-3 text-sm leading-relaxed text-zinc-200">{role.summary}</p>}
      {role.details.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-sm text-zinc-300">
          {role.details.map((line, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--color-f1-red)]" aria-hidden />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
      {role.tags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
          {role.tags.map((t) => (
            <li
              key={t}
              className="rounded border border-white/12 bg-white/5 px-2 py-0.5 font-mono-data text-[10px] uppercase text-zinc-300"
            >
              {t}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
