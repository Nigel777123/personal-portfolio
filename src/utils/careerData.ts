import type { ExperienceItem } from '../types'

/**
 * Pure, data-driven derivation of the CAREER // TIMING SCREEN model from the experience data.
 * Nothing here is invented: every field is derived from `period`, `details`, `role`, `company`
 * (and an optional `featured` flag if the admin data ever carries one). Roles with unparseable
 * dates degrade gracefully (unknown duration / compound / gap).
 */
export type Compound = 'S' | 'M' | 'H' | '-'
export type SectorTone = 'purple' | 'green' | 'yellow'

export interface CareerRole {
  id: string
  /** Index inside getExperience() (the tyre-stack order) */
  sourceIndex: number
  /** 0 = oldest */
  chronoIndex: number
  /** Corner number shown on the map (T1 = oldest). Roles with identical starts share a corner. */
  corner: number
  /** True when this role shares its corner with the previous (double marker) */
  stacked: boolean
  title: string
  org: string
  period: string
  summary: string
  details: string[]
  startMonth: number | null
  endMonth: number | null
  ongoing: boolean
  durationMonths: number | null
  compound: Compound
  /** Months between the previous role's end and this role's start (null if unknown/overlap) */
  gapMonths: number | null
  overlapsPrev: boolean
  featured: boolean
  tone: SectorTone
  highlights: number
  /** Optional tech/skill tags if the data carries them (never invented) */
  tags: string[]
  /** 0..1 derived intensity (duration + highlights, decorative) */
  intensity: number
}

export interface CareerModel {
  roles: CareerRole[]
  cornerCount: number
  hasOngoing: boolean
  currentRole: CareerRole | null
  maxDuration: number
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function nowMonthIndex(): number {
  const d = new Date()
  return d.getFullYear() * 12 + d.getMonth()
}

/** Parses `2024 — Present`, `2025-2026`, `Jan 2024 – Mar 2025`, `2023`. */
export function parsePeriod(period: string): {
  start: number | null
  end: number | null
  ongoing: boolean
} {
  const text = (period ?? '').toString()
  const ongoing = /present|current|now|ongoing/i.test(text)
  const tokens: { year: number; month: number | null }[] = []
  const re = /(?:\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?\b((?:19|20)\d{2})\b/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    tokens.push({
      year: Number(m[2]),
      month: m[1] ? MONTHS.indexOf(m[1].toLowerCase()) : null,
    })
  }
  if (tokens.length === 0) return { start: null, end: null, ongoing }

  const first = tokens[0]
  const last = tokens[tokens.length - 1]
  const start = first.year * 12 + (first.month ?? 0)
  let end: number
  if (ongoing) {
    end = Math.max(start, nowMonthIndex())
  } else if (tokens.length === 1) {
    end = first.year * 12 + (first.month ?? 11)
  } else {
    end = last.year * 12 + (last.month ?? 11)
  }
  return { start, end: Math.max(start, end), ongoing }
}

export function compoundFor(months: number | null): Compound {
  if (months === null) return '-'
  if (months < 6) return 'S'
  if (months <= 18) return 'M'
  return 'H'
}

export const COMPOUND_STYLE: Record<Compound, { label: string; color: string; name: string }> = {
  S: { label: 'S', color: '#e10600', name: 'Soft' },
  M: { label: 'M', color: '#facc15', name: 'Medium' },
  H: { label: 'H', color: '#f5f5f5', name: 'Hard' },
  '-': { label: '–', color: '#71717a', name: 'Unknown' },
}

export function formatDuration(months: number | null): string {
  if (months === null) return '—'
  if (months < 1) return '<1 mo'
  const y = Math.floor(months / 12)
  const mo = months % 12
  if (y === 0) return `${mo} mo`
  if (mo === 0) return `${y} yr`
  return `${y} yr ${mo} mo`
}

export function formatGap(gap: number | null, overlaps: boolean): string {
  if (overlaps) return 'OVERLAP'
  if (gap === null || gap <= 0) return '—'
  return `+${formatDuration(gap)}`
}

export function buildCareerModel(items: ExperienceItem[]): CareerModel {
  const safe = Array.isArray(items) ? items : []

  const base = safe.map((item, sourceIndex) => {
    const parsed = parsePeriod(item.period)
    const durationMonths =
      parsed.start !== null && parsed.end !== null ? Math.max(1, parsed.end - parsed.start) : null
    const details = Array.isArray(item.details) ? item.details.filter(Boolean) : []
    return {
      item,
      sourceIndex,
      parsed,
      durationMonths,
      details,
      explicitFeatured: Boolean((item as unknown as { featured?: boolean }).featured),
    }
  })

  base.sort((a, b) => {
    const sa = a.parsed.start
    const sb = b.parsed.start
    if (sa === null && sb === null) return a.sourceIndex - b.sourceIndex
    if (sa === null) return 1
    if (sb === null) return -1
    if (sa !== sb) return sa - sb
    return (a.parsed.end ?? 0) - (b.parsed.end ?? 0)
  })

  const durations = base.map((b) => b.durationMonths ?? 0)
  const maxDuration = Math.max(1, ...durations)
  const maxHighlights = Math.max(1, ...base.map((b) => b.details.length))
  const anyExplicit = base.some((b) => b.explicitFeatured)
  let longestIdx = -1
  if (!anyExplicit && base.length > 1) {
    let best = -1
    base.forEach((b, i) => {
      const d = b.durationMonths ?? -1
      if (d > best) {
        best = d
        longestIdx = i
      }
    })
  }

  let corner = 0
  const roles: CareerRole[] = base.map((b, i) => {
    const prev = i > 0 ? base[i - 1] : null
    const stacked = Boolean(
      prev &&
        b.parsed.start !== null &&
        prev.parsed.start !== null &&
        b.parsed.start === prev.parsed.start,
    )
    if (!stacked) corner += 1

    let gapMonths: number | null = null
    let overlapsPrev = false
    if (prev && b.parsed.start !== null && prev.parsed.end !== null) {
      const gap = b.parsed.start - prev.parsed.end
      if (gap < 0) overlapsPrev = true
      else gapMonths = gap
    }

    const featured = anyExplicit ? b.explicitFeatured : i === longestIdx
    const tone: SectorTone = b.parsed.ongoing ? 'green' : featured ? 'purple' : 'yellow'
    const durNorm = b.durationMonths !== null ? b.durationMonths / maxDuration : 0
    const hiNorm = b.details.length / maxHighlights
    const intensity =
      b.durationMonths !== null ? 0.12 + 0.88 * (0.6 * durNorm + 0.4 * hiNorm) : 0.12 + 0.88 * hiNorm

    return {
      id: String(b.item.id ?? `role-${b.sourceIndex}`),
      sourceIndex: b.sourceIndex,
      chronoIndex: i,
      corner,
      stacked,
      title: (b.item.role ?? '').toString() || 'Untitled role',
      org: (b.item.company ?? '').toString(),
      period: (b.item.period ?? '').toString(),
      summary: (b.item.summary ?? '').toString(),
      details: b.details,
      startMonth: b.parsed.start,
      endMonth: b.parsed.end,
      ongoing: b.parsed.ongoing,
      durationMonths: b.durationMonths,
      compound: compoundFor(b.durationMonths),
      gapMonths,
      overlapsPrev,
      featured,
      tone,
      highlights: b.details.length,
      tags: (() => {
        const raw = b.item as unknown as { tech?: unknown; tags?: unknown }
        const list = Array.isArray(raw.tech) ? raw.tech : Array.isArray(raw.tags) ? raw.tags : []
        return list.filter((t): t is string => typeof t === 'string' && t.length > 0)
      })(),
      intensity: Math.min(1, Math.max(0, intensity)),
    }
  })

  const ongoing = roles.filter((r) => r.ongoing)
  const currentRole = ongoing.length ? ongoing[ongoing.length - 1] : null

  return {
    roles,
    cornerCount: Math.max(1, corner),
    hasOngoing: ongoing.length > 0,
    currentRole,
    maxDuration,
  }
}

/** Sector (1..3) of the current lap that a role falls in, derived from its corner position */
export function sectorOf(role: CareerRole, cornerCount: number): number {
  return Math.min(3, Math.max(1, Math.ceil((role.corner / Math.max(1, cornerCount)) * 3)))
}
