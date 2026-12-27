import { useMemo } from 'react'
import { getCarHotspots } from '../../data/skillHotspots'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import { setActiveHotspot, useActiveHotspot } from '../../state/hotspotSelection'
import { cn } from '../../utils/cn'
import { TelemetryGauge } from '../ui/TelemetryGauge'

/**
 * Station 03 — Inside the Garage (Skills).
 * Left-aligned telemetry inspector synced with the glowing 3D car-part hotspots
 * orbiting on the RB22 in TelemetryWorld3D. Fully keyboard-accessible.
 */
export function SkillsStation() {
  const { reduceEffects } = useReduceEffects()
  const hotspots = useMemo(() => getCarHotspots(), [])
  const activeId = useActiveHotspot()
  const activeSpot = hotspots.find((h) => h.id === activeId) ?? hotspots[0]

  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="relative flex min-h-[120svh] items-end pb-12 pt-24 sm:items-center sm:py-24"
    >
      {/* Soft left-side carbon scrim keeping the orbiting RB22 unobstructed on the right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-t from-[#0a0a0a]/90 via-[#0a0a0a]/55 to-transparent sm:w-[56%] sm:bg-gradient-to-r sm:from-[#0a0a0a]/85 sm:via-[#0a0a0a]/55 sm:to-transparent"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl justify-start px-4 sm:px-6 lg:px-10">
        <div className="glass-hud w-full max-w-xl border-white/10 p-6 sm:p-8">
          <p className="mb-3 flex items-center gap-2.5 font-mono-data text-[11px] uppercase text-zinc-300">
            <span className="h-3 w-0.5 bg-[var(--color-f1-red)]" aria-hidden />
            <span className="font-semibold text-[var(--color-f1-red)]">
              SECTOR 03 // INSIDE THE GARAGE
            </span>
          </p>

          <h2
            id="skills-heading"
            className="font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-[var(--color-f1-white)] sm:text-3xl"
          >
            Car Telemetry &amp; Stack
          </h2>
          <div className="racing-stripe mt-3.5 max-w-28" aria-hidden />
          <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-zinc-300">
            Inspect a component hotspot on the RB22 or pick a car system below to view live skill
            telemetry.
          </p>

          {/* Accessible car-part selector pills (synced with 3D hotspots on the RB22) */}
          <div
            className="mt-5 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Inspect F1 car component skills"
          >
            {hotspots.map((spot) => {
              const selected = spot.id === activeSpot.id
              return (
                <button
                  key={spot.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveHotspot(spot.id)}
                  className={cn(
                    'min-h-11 cursor-pointer rounded-[var(--radius-control)] border px-3 py-2 font-mono-data text-[11px] uppercase transition-colors',
                    selected
                      ? 'border-[var(--color-f1-red)] bg-[var(--color-f1-red)]/20 text-white f1-red-glow'
                      : 'border-white/15 bg-zinc-900/90 text-zinc-300 hover:border-white/35 hover:text-white',
                  )}
                >
                  {spot.partLabel}
                </button>
              )
            })}
          </div>

          {/* Active Hotspot Telemetry Detail */}
          <div className="mt-5 rounded-[var(--radius-control)] border border-white/10 bg-black/50 p-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-white">
                {activeSpot.partLabel} — {activeSpot.discipline}
              </h3>
              <span className="font-mono-data text-[10px] uppercase text-[var(--color-f1-lime)]">
                ACTIVE SENSOR
              </span>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-zinc-300 sm:text-sm">
              {activeSpot.summary}
            </p>

            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {activeSpot.skills.map((skill) => (
                <TelemetryGauge
                  key={`${activeSpot.id}-${skill.name}`}
                  name={skill.name}
                  level={skill.level}
                  unit={skill.unit}
                  reduceEffects={true}
                />
              ))}
            </ul>
          </div>

          {!reduceEffects && (
            <p className="mt-3 font-mono-data text-[10px] uppercase text-zinc-400">
              Tip: tap or hover the glowing red/lime nodes directly on the 3D car.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
