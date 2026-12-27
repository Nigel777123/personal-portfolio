import { Award, Cpu, MapPin, Radio } from 'lucide-react'

const QUICK_FACTS = [
  { icon: Award, label: 'Number', value: '#19' },
  { icon: Cpu, label: 'Focus', value: 'Frontend & 3D Web' },
  { icon: Radio, label: 'Events', value: 'AV & Stage Ops' },
  { icon: MapPin, label: 'Status', value: '2026 // Available' },
] as const

export function AboutPanel() {
  return (
    <div className="mt-4 flex flex-col gap-4">
      <div className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-black/40 p-3">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-zinc-900">
          <img
            src="/pfp.jpg"
            alt="Nigel Fernandes — Driver #19"
            width={128}
            height={128}
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <span className="absolute right-1 bottom-1 rounded bg-[var(--color-f1-red)] px-1 font-mono-data text-[9px] font-bold text-white">
            #19
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-display text-base font-extrabold uppercase tracking-[0.04em] text-white">
            Nigel Fernandes
          </p>
          <p className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--color-f1-lime)]">
            Frontend Engineer // Web Designer
          </p>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-zinc-300">
        Building high-performance interfaces engineered for maximum velocity. I turn complex
        telemetry, interactive 3D scenes, and live event systems into fast, reactive digital
        machinery.
      </p>

      <dl className="grid grid-cols-2 gap-2">
        {QUICK_FACTS.map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2"
          >
            <dt className="flex items-center gap-1.5 font-mono-data text-[9px] uppercase tracking-[0.14em] text-zinc-400">
              <Icon size={11} className="text-[var(--color-f1-red)]" aria-hidden />
              {label}
            </dt>
            <dd className="mt-0.5 font-display text-xs font-bold uppercase text-white">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
