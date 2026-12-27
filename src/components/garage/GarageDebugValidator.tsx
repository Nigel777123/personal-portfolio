import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Box3, Box3Helper, Color } from 'three'
import {
  resetColorGrading,
  setColorGrading,
  useColorGrading,
} from '../../config/colorGrading'
import { GARAGE_COLLIDERS, WALKABLE_BOUNDS } from '../../config/garageCollision'
import type { QualityTier } from '../../config/qualityTiers'
import {
  GARAGE_BOUNDS,
  GARAGE_FLOOR_Y,
  GARAGE_WALLS,
  SCENE_LAYOUT,
  type WallId,
} from '../../config/scene.layout'
import { enterExplore } from '../../state/garageActions'
import { garageRig, setGarageState, useGarage } from '../../state/garageStore'

/** Live GPU stats updated in useFrame when ?debug=1 is active (no React re-renders) */
export const debugGpuStats = {
  fps: 60,
  calls: 0,
  triangles: 0,
}

export interface ValidationRow {
  id: string
  mount: string
  minY: number
  gapCm: number
  inBounds: boolean
  hasAnchor: boolean
  hasHitMesh: boolean
  overlaps: string
  pass: boolean
}

export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('debug') === '1'
}

/**
 * Three.js scene-side validator mounted only when `?debug=1`:
 * - Renders world axes, floor grid, and per-prop Box3 wireframes (green = PASS, red = FAIL)
 * - Prints a structured console.table audit of floor/wall gaps, bounds, overlaps & anchors
 */
export function GarageDebugSceneHelpers({
  onReport,
}: {
  onReport: (rows: ValidationRow[]) => void
}) {
  const { scene, gl } = useThree()
  const helpersRef = useRef<Box3Helper[]>([])
  const fpsAcc = useRef({ frames: 0, last: 0 })

  useFrame(() => {
    const acc = fpsAcc.current
    const now = performance.now()
    if (acc.last === 0) {
      acc.last = now
      return
    }
    acc.frames += 1
    if (now - acc.last >= 500) {
      debugGpuStats.fps = Math.round((acc.frames * 1000) / (now - acc.last))
      debugGpuStats.calls = gl.info.render.calls
      debugGpuStats.triangles = gl.info.render.triangles
      acc.frames = 0
      acc.last = now
    }
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Clear prior helpers
      helpersRef.current.forEach((h) => {
        h.parent?.remove(h)
        h.dispose()
      })
      helpersRef.current = []

      const boxes: Record<string, Box3> = {}
      const rows: ValidationRow[] = []

      for (const entry of Object.values(SCENE_LAYOUT)) {
        const obj = scene.getObjectByName(`PROP_${entry.id}`)
        const box = new Box3()
        if (obj) {
          obj.updateWorldMatrix(true, true)
          box.setFromObject(obj)
        }
        boxes[entry.id] = box

        let gapM = 0
        if (!box.isEmpty()) {
          if (entry.mount === 'floor') {
            gapM = Math.abs(box.min.y - GARAGE_FLOOR_Y)
          } else if (entry.mount.startsWith('stackedOn:')) {
            // DrawerBench top is 0.997m
            gapM = Math.abs(box.min.y - 0.997)
          } else if (entry.mount.startsWith('wall:')) {
            const wallId = entry.mount.split(':')[1] as WallId
            const wall = GARAGE_WALLS[wallId]
            if (wall) {
              const face = wall.axis === 'x'
                ? (wall.inward > 0 ? box.min.x : box.max.x)
                : (wall.inward > 0 ? box.min.z : box.max.z)
              gapM = Math.abs(face - wall.coord)
            }
          }
        } else {
          gapM = 9.99
        }

        const inBounds =
          !box.isEmpty() &&
          box.min.x >= GARAGE_BOUNDS.minX - 0.05 &&
          box.max.x <= GARAGE_BOUNDS.maxX + 0.05 &&
          box.min.y >= GARAGE_BOUNDS.minY - 0.05 &&
          box.max.y <= GARAGE_BOUNDS.maxY + 0.05 &&
          box.min.z >= GARAGE_BOUNDS.minZ - 0.05 &&
          box.max.z <= GARAGE_BOUNDS.maxZ + 0.05

        const hasAnchor = entry.anchorName ? Boolean(scene.getObjectByName(entry.anchorName)) : true
        const hasHitMesh = entry.stationId ? Boolean(scene.getObjectByName(`HIT_${entry.stationId}`)) : true

        rows.push({
          id: entry.id,
          mount: entry.mount,
          minY: box.isEmpty() ? NaN : +box.min.y.toFixed(3),
          gapCm: +(gapM * 100).toFixed(2),
          inBounds,
          hasAnchor,
          hasHitMesh,
          overlaps: '',
          pass: false,
        })
      }

      // Pairwise overlap check
      const ids = Object.keys(boxes)
      for (const row of rows) {
        const myBox = boxes[row.id]
        const allowed = new Set(SCENE_LAYOUT[row.id]?.allowOverlapWith ?? [])
        const hits: string[] = []
        if (!myBox.isEmpty()) {
          for (const otherId of ids) {
            if (otherId === row.id || allowed.has(otherId)) continue
            const otherBox = boxes[otherId]
            if (!otherBox.isEmpty() && myBox.intersectsBox(otherBox)) {
              hits.push(otherId)
            }
          }
        }
        row.overlaps = hits.join(', ')
        const gapLimit = row.mount.startsWith('wall:') ? 12 : 1.5
        row.pass =
          row.gapCm <= gapLimit &&
          row.inBounds &&
          row.hasAnchor &&
          row.hasHitMesh &&
          hits.length === 0

        if (!myBox.isEmpty()) {
          const helper = new Box3Helper(myBox, new Color(row.pass ? '#22c55e' : '#ef4444'))
          scene.add(helper)
          helpersRef.current.push(helper)
        }
      }

      console.groupCollapsed('[GarageSceneValidator] Layout Audit')
      console.table(rows)
      console.groupEnd()
      onReport(rows)
    }, 650)

    return () => {
      window.clearTimeout(timer)
      helpersRef.current.forEach((h) => {
        h.parent?.remove(h)
        h.dispose()
      })
      helpersRef.current = []
    }
  }, [scene, onReport])

  return (
    <group>
      <axesHelper args={[2]} position={[0, GARAGE_FLOOR_Y + 0.01, 0]} />
      <gridHelper args={[10, 20, '#d4ff00', '#334155']} position={[-0.9, GARAGE_FLOOR_Y + 0.004, 0.5]} />
      {/* Walkable floor perimeter (lime) */}
      <mesh
        position={[
          (WALKABLE_BOUNDS.minX + WALKABLE_BOUNDS.maxX) * 0.5,
          GARAGE_FLOOR_Y + 0.02,
          (WALKABLE_BOUNDS.minZ + WALKABLE_BOUNDS.maxZ) * 0.5,
        ]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry
          args={[
            WALKABLE_BOUNDS.maxX - WALKABLE_BOUNDS.minX,
            WALKABLE_BOUNDS.maxZ - WALKABLE_BOUNDS.minZ,
          ]}
        />
        <meshBasicMaterial color="#d4ff00" wireframe transparent opacity={0.45} />
      </mesh>
      {/* Obstacle AABB colliders (orange) */}
      {GARAGE_COLLIDERS.map((c) => (
        <mesh
          key={c.id}
          position={[(c.minX + c.maxX) * 0.5, 0.65, (c.minZ + c.maxZ) * 0.5]}
        >
          <boxGeometry args={[c.maxX - c.minX, 1.3, c.maxZ - c.minZ]} />
          <meshBasicMaterial color="#f97316" wireframe transparent opacity={0.5} />
        </mesh>
      ))}
    </group>
  )
}

/** DOM debug overlay rendered only when `?debug=1` */
export function GarageDebugOverlay({
  rows,
  tier = 'high',
  onChangeTier,
}: {
  rows: ValidationRow[]
  tier?: QualityTier
  onChangeTier?: (next: QualityTier) => void
}) {
  const { mode } = useGarage()
  const grading = useColorGrading()
  const [showGrade, setShowGrade] = useState(false)
  const poseRef = useRef<HTMLDivElement>(null)
  const statsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (poseRef.current) {
        const text = `POS [${garageRig.px.toFixed(2)}, ${garageRig.py.toFixed(2)}, ${garageRig.pz.toFixed(2)}]  TGT [${garageRig.tx.toFixed(2)}, ${garageRig.ty.toFixed(2)}, ${garageRig.tz.toFixed(2)}]  FOV ${garageRig.fov.toFixed(1)}`
        if (poseRef.current.textContent !== text) poseRef.current.textContent = text
      }
      if (statsRef.current) {
        const s = `${debugGpuStats.fps} FPS  |  ${debugGpuStats.calls} DRAW CALLS  |  ${Math.round(debugGpuStats.triangles / 1000)}K TRIS  |  SCROLL ${(garageRig.heroScrollProgress * 100).toFixed(0)}%`
        if (statsRef.current.textContent !== s) statsRef.current.textContent = s
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const failCount = useMemo(() => rows.filter((r) => !r.pass).length, [rows])

  return (
    <div className="pointer-events-auto fixed bottom-3 left-3 z-[9000] max-w-md rounded-xl border border-white/20 bg-black/85 p-3 font-mono-data text-[10px] text-zinc-200 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-[#d4ff00]">
          DEBUG // {failCount === 0 ? 'ALL PASS' : `${failCount} FAIL`}
        </span>
        <div className="flex items-center gap-1">
          {onChangeTier &&
            (['low', 'medium', 'high'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeTier(t)}
                className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9px] uppercase ${
                  tier === t
                    ? 'border-[#d4ff00] bg-[#d4ff00]/20 text-[#d4ff00]'
                    : 'border-white/20 bg-white/5 text-zinc-300'
                }`}
              >
                {t}
              </button>
            ))}
          <button
            type="button"
            onClick={() => setShowGrade((v) => !v)}
            className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9px] uppercase ${
              showGrade
                ? 'border-[#e10600] bg-[#e10600]/25 text-white'
                : 'border-white/20 bg-white/5 text-zinc-300'
            }`}
          >
            Grade
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'intro') enterExplore()
              else setGarageState({ mode: 'intro', active: 'overview', panelOpen: false })
            }}
            className="cursor-pointer rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[9px] uppercase text-white hover:bg-white/20"
          >
            {mode === 'intro' ? 'Hide Text' : 'Show Text'}
          </button>
        </div>
      </div>
      <div ref={statsRef} className="mt-1 text-[9px] font-bold text-sky-300" />
      <div ref={poseRef} className="mt-0.5 text-[9px] text-zinc-400" />
      {showGrade && (
        <div className="mt-2 space-y-1.5 rounded-lg border border-white/10 bg-white/[0.04] p-2 text-[9px]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">COLOR GRADE ({tier.toUpperCase()})</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setColorGrading({ useLutOnHigh: !grading.useLutOnHigh })}
                className={`cursor-pointer rounded border px-1.5 py-0.5 uppercase ${
                  grading.useLutOnHigh
                    ? 'border-[#d4ff00] bg-[#d4ff00]/20 text-[#d4ff00]'
                    : 'border-white/20 text-zinc-400'
                }`}
              >
                LUT {grading.useLutOnHigh ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => resetColorGrading()}
                className="cursor-pointer rounded border border-white/20 px-1.5 py-0.5 uppercase text-zinc-300 hover:bg-white/10"
              >
                Reset
              </button>
            </div>
          </div>
          {(
            [
              ['Exposure', 'exposure', 0.6, 1.6, 0.01],
              ['Contrast', 'contrast', -0.2, 0.35, 0.01],
              ['Saturation', 'saturation', 0.5, 1.3, 0.01],
              ['Red Sat', 'redSaturation', -0.35, 0.2, 0.01],
              ['Black Lift', 'blackLift', 0, 0.08, 0.002],
              ['Shadow Tint', 'shadowStrength', 0, 0.4, 0.01],
              ['Highlight Tint', 'highlightStrength', 0, 0.3, 0.01],
              ['Bloom Int', 'bloomIntensity', 0, 1.2, 0.02],
              ['Bloom Thr', 'bloomThreshold', 0.4, 1.5, 0.02],
              ['Vignette', 'vignetteDarkness', 0, 0.9, 0.02],
              ['Grain', 'grainOpacity', 0, 0.12, 0.005],
              ['CA', 'chromaticAberration', 0, 0.003, 0.0001],
            ] as const
          ).map(([label, key, min, max, step]) => (
            <label key={key} className="grid grid-cols-[84px_1fr_36px] items-center gap-1.5">
              <span className="text-zinc-400">{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={grading[key]}
                onChange={(e) => setColorGrading({ [key]: Number(e.target.value) })}
                className="h-1 accent-[#e10600]"
              />
              <span className="text-right text-zinc-300">{grading[key].toFixed(key === 'chromaticAberration' ? 4 : 2)}</span>
            </label>
          ))}
        </div>
      )}
      <ul className="mt-2 space-y-0.5">
        {rows.map((r) => (
          <li key={r.id} className={r.pass ? 'text-emerald-400' : 'text-rose-400'}>
            {r.pass ? 'PASS' : 'FAIL'} {r.id} ({r.mount}) gap:{r.gapCm}cm
            {r.overlaps ? ` overlap:[${r.overlaps}]` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
