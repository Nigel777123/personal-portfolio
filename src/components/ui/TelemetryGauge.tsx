interface TelemetryGaugeProps {
  name: string
  level: number
  unit?: string
  reduceEffects?: boolean
}

export function TelemetryGauge({
  name,
  level,
  unit = '%',
  reduceEffects = false,
}: TelemetryGaugeProps) {
  return (
    <li
      data-gauge-item
      data-level={level}
      className="glass-pit flex flex-col justify-between p-3.5"
    >
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <span className="truncate font-display text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-200">
          {name}
        </span>
        <span className="font-mono-data text-sm font-semibold tabular-nums text-[var(--color-f1-lime)]">
          <span data-gauge-num>{reduceEffects ? level : 0}</span>
          <span className="ml-0.5 text-[10px] text-zinc-400">{unit}</span>
        </span>
      </div>

      <div className="relative h-2 overflow-hidden rounded-full bg-white/10">
        <div
          data-gauge-bar
          className="h-full origin-left bg-gradient-to-r from-[var(--color-f1-red)] via-[#ff4444] to-[var(--color-f1-lime)]"
          style={{
            width: '100%',
            transform: reduceEffects ? `scaleX(${level / 100})` : 'scaleX(0)',
          }}
        />
      </div>
    </li>
  )
}
