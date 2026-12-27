import { skills } from './skills'
import type { Skill } from '../types'

export type CarPartId = 'front-wing' | 'engine' | 'ecu' | 'aero' | 'steering-wheel'

export interface CarHotspot {
  id: CarPartId
  partLabel: string
  discipline: string
  summary: string
  /** Local 3D position on the RB22 car mesh (meters, nose = +Z, up = +Y) */
  position: [number, number, number]
  skills: Skill[]
}

const HOTSPOT_DEFS: {
  id: CarPartId
  partLabel: string
  discipline: string
  summary: string
  position: [number, number, number]
  matcher: RegExp
}[] = [
  {
    id: 'front-wing',
    partLabel: 'Front Wing',
    discipline: 'Frontend Engineering',
    summary: 'Component architecture, type-safe UI systems, and high-frame-rate web rendering.',
    position: [0, 0.24, 1.95],
    matcher: /react|next|typescript|tailwind|html|css|vue|svelte|frontend/i,
  },
  {
    id: 'engine',
    partLabel: 'Power Unit',
    discipline: 'Backend & APIs',
    summary: 'Server runtimes, real-time data pipelines, and cloud deployment infrastructure.',
    position: [0, 0.68, -0.75],
    matcher: /node|express|python|java|sql|postgres|firebase|supabase|api|backend/i,
  },
  {
    id: 'ecu',
    partLabel: 'ECU & Sensors',
    discipline: 'Systems & Telemetry',
    summary: 'State synchronization, performance profiling, and live telemetry diagnostics.',
    position: [0.68, 0.48, 0.15],
    matcher: /typescript|motion|gsap|webgl|three|telemetry|perf|electronics|sensor/i,
  },
  {
    id: 'aero',
    partLabel: 'Aero Package',
    discipline: 'Interface Design',
    summary: 'Design tokens, micro-interactions, responsive layouts, and visual polish.',
    position: [0, 0.92, -1.85],
    matcher: /design|ui|ux|figma|tailwind|css|motion|aero/i,
  },
  {
    id: 'steering-wheel',
    partLabel: 'Steering Wheel',
    discipline: 'Creative Tech & Live AV',
    summary: 'Interactive audio-visual production, live stage ops, and rapid AI prototyping.',
    position: [0, 0.72, 0.55],
    matcher: /motion|creative|music|audio|av|three|react|ai/i,
  },
]

/**
 * Data-driven grouping of `src/data/skills.ts` onto the 5 F1 car hotspots.
 * Automatically falls back to distributing skills evenly if custom skills don't match keywords.
 */
export function getCarHotspots(): CarHotspot[] {
  return HOTSPOT_DEFS.map((def, idx) => {
    const matched = skills.filter((s) => def.matcher.test(s.name))
    const fallback =
      matched.length > 0
        ? matched
        : [skills[idx % skills.length], skills[(idx + 1) % skills.length]].filter(Boolean)
    return {
      id: def.id,
      partLabel: def.partLabel,
      discipline: def.discipline,
      summary: def.summary,
      position: def.position,
      skills: fallback,
    }
  })
}
