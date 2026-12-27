/**
 * Closed, smooth F1-style circuit used by the CAREER // TIMING SCREEN track map.
 * Pure geometry (no DOM): sampled polyline + cumulative lengths so corner markers and the
 * lap-replay car dot are positioned at exact, equal path distances without measuring SVG nodes.
 */
export const TRACK_VIEW = { width: 560, height: 300 } as const

const CONTROL: [number, number][] = [
  [78, 214],
  [62, 138],
  [112, 84],
  [192, 70],
  [250, 108],
  [304, 72],
  [384, 54],
  [452, 80],
  [492, 134],
  [452, 174],
  [392, 160],
  [352, 202],
  [402, 240],
  [330, 262],
  [238, 242],
  [170, 258],
  [112, 252],
]

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
}

export interface TrackPoint {
  x: number
  y: number
}

export interface TrackModel {
  /** Closed SVG path data (polyline of dense samples) */
  d: string
  length: number
  /** Position at normalized lap distance u in [0, 1] */
  pointAt: (u: number) => TrackPoint
  /** SVG path data for the lap-distance slice [u0, u1] */
  sliceD: (u0: number, u1: number) => string
}

let cached: TrackModel | null = null

export function getTrack(): TrackModel {
  if (cached) return cached
  const n = CONTROL.length
  const perSeg = 24
  const pts: TrackPoint[] = []
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n]
    const p1 = CONTROL[i]
    const p2 = CONTROL[(i + 1) % n]
    const p3 = CONTROL[(i + 2) % n]
    for (let s = 0; s < perSeg; s += 1) {
      const t = s / perSeg
      pts.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) })
    }
  }
  pts.push({ ...pts[0] })

  const cum: number[] = [0]
  for (let i = 1; i < pts.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  }
  const length = cum[cum.length - 1]

  const indexAt = (s: number): number => {
    let lo = 0
    let hi = cum.length - 1
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1
      if (cum[mid] <= s) lo = mid
      else hi = mid
    }
    return lo
  }

  const pointAt = (u: number): TrackPoint => {
    const frac = u >= 1 ? 1 : ((u % 1) + 1) % 1
    const s = frac * length
    const i = indexAt(s)
    const span = Math.max(1e-6, cum[i + 1] - cum[i])
    const f = Math.min(1, Math.max(0, (s - cum[i]) / span))
    return {
      x: pts[i].x + (pts[i + 1].x - pts[i].x) * f,
      y: pts[i].y + (pts[i + 1].y - pts[i].y) * f,
    }
  }

  const sliceD = (u0: number, u1: number): string => {
    const s0 = Math.max(0, Math.min(1, u0)) * length
    const s1 = Math.max(0, Math.min(1, u1)) * length
    const a = pointAt(u0)
    let d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}`
    for (let i = indexAt(s0) + 1; i < pts.length && cum[i] < s1; i += 1) {
      d += `L${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`
    }
    const b = pointAt(u1 >= 1 ? 1 : u1)
    d += `L${b.x.toFixed(1)} ${b.y.toFixed(1)}`
    return d
  }

  const d = `${pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}Z`

  cached = { d, length, pointAt, sliceD }
  return cached
}
