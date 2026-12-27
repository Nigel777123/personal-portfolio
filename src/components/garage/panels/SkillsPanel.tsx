import { Cpu, Layers, Palette, Sparkles } from 'lucide-react'
import { useMemo } from 'react'
import { skills } from '../../../data/skills'
import { setGarageState, useGarage } from '../../../state/garageStore'
import type { Skill } from '../../../types'
import { cn } from '../../../utils/cn'
import { TelemetryGauge } from '../../ui/TelemetryGauge'

export interface SkillCategoryDef {
  id: string
  part: string
  icon: typeof Layers
  worldOffset: [number, number, number]
}

export const SKILL_CATEGORIES: SkillCategoryDef[] = [
  { id: 'Frontend', part: 'Soft // Upper Left', icon: Layers, worldOffset: [-4.02, 1.48, 2.5] },
  { id: 'Backend', part: 'Medium // Upper Right', icon: Cpu, worldOffset: [-4.02, 1.48, 3.35] },
  { id: 'Design', part: 'Hard // Lower Left', icon: Palette, worldOffset: [-4.02, 0.68, 2.5] },
  { id: 'Creative Tech', part: 'Wet // Lower Right', icon: Sparkles, worldOffset: [-4.02, 0.68, 3.35] },
]

function categorizeSkill(skill: Skill): string {
  const n = skill.name.toLowerCase()
  if (/node|express|sql|api|backend|db|python/.test(n)) return 'Backend'
  if (/ui|ux|design|figma|css|tailwind/.test(n)) return 'Design'
  if (/motion|three|webgl|gsap|3d|audio|av/.test(n)) return 'Creative Tech'
  return 'Frontend'
}

export function SkillsPanel() {
  const { selectedSkillCategory } = useGarage()

  const grouped = useMemo(() => {
    const map: Record<string, Skill[]> = {
      Frontend: [],
      Backend: [],
      Design: [],
      'Creative Tech': [],
    }
    for (const s of skills) {
      const cat = categorizeSkill(s)
      if (!map[cat]) map[cat] = []
      map[cat].push(s)
    }
    return map
  }, [])

  const activeSkills =
    grouped[selectedSkillCategory]?.length > 0 ? grouped[selectedSkillCategory] : skills

  return (
    <div className="mt-4 flex flex-col gap-4">
      {/* Category hotspot selector */}
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Tire rack skill categories">
        {SKILL_CATEGORIES.map(({ id, part, icon: Icon }) => {
          const active = selectedSkillCategory === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setGarageState({ selectedSkillCategory: id })}
              className={cn(
                'flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-2.5 py-1.5 text-left transition-colors',
                active
                  ? 'border-[var(--color-f1-lime)]/60 bg-[var(--color-f1-lime)]/12 text-white'
                  : 'border-white/10 bg-black/40 text-zinc-300 hover:border-white/25 hover:text-white',
              )}
            >
              <span className="flex items-center gap-1.5 font-mono-data text-[9px] uppercase tracking-[0.12em] text-zinc-400">
                <Icon
                  size={11}
                  className={active ? 'text-[var(--color-f1-lime)]' : 'text-[var(--color-f1-red)]'}
                  aria-hidden
                />
                {part}
              </span>
              <span className="mt-0.5 font-display text-xs font-bold uppercase">{id}</span>
            </button>
          )
        })}
      </div>

      {/* Telemetry gauges for active category */}
      <div className="rounded-xl border border-white/12 bg-black/45 p-3.5">
        <p className="font-mono-data text-[9px] uppercase tracking-[0.16em] text-[var(--color-f1-lime)]">
          COMPOUND TELEMETRY // {selectedSkillCategory}
        </p>

        <ul className="mt-3 flex flex-col gap-2">
          {activeSkills.map((skill) => (
            <TelemetryGauge
              key={skill.name}
              name={skill.name}
              level={skill.level}
              unit={skill.unit}
              reduceEffects
            />
          ))}
        </ul>
      </div>
    </div>
  )
}
