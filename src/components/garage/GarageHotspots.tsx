import { Billboard } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { INTERACTIVE_REGISTRY } from '../../config/garageRegistry'
import { STATIONS, type HotspotConfig, type StationConfig } from '../../config/garageStations'
import { flyTo } from '../../state/garageActions'
import { setGarageLabel } from '../../state/garageCursorLabel'
import {
  garageFlags,
  garageInteractionRef,
  getGarageState,
  setGarageState,
} from '../../state/garageStore'

const SEEN_KEY = 'garage_seen_hotspots'
const LIME = '#d4ff00'

type HotspotStation = StationConfig & { hotspot: HotspotConfig }
const HOTSPOT_STATIONS = STATIONS.filter((s): s is HotspotStation => s.hotspot !== null)

function readSeen(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(SEEN_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

function persistSeen(seen: Set<string>) {
  try {
    window.sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen]))
  } catch {
    // ignore storage errors
  }
}

const damp = (current: number, target: number, dt: number, rate = 8) =>
  current + (target - current) * Math.min(1, dt * rate)

/**
 * Interactive object hotspot: invisible oversized hit volume + subtle hover edge highlight +
 * pulsing volt-lime dot anchored to the object's named `ANCHOR_*` 3D empty (fades completely
 * to 0 once hovered/visited — never leaves a permanent ring floating in screen space).
 */
function Hotspot({
  station,
  seen,
  debug,
}: {
  station: HotspotStation
  seen: Set<string>
  debug: boolean
}) {
  const { center, size, cursorLabel, anchorName } = station.hotspot
  const scene = useThree((s) => s.scene)
  const fillMat = useRef<MeshBasicMaterial>(null)
  const edgeMat = useRef<LineBasicMaterial>(null)
  const dotMat = useRef<MeshBasicMaterial>(null)
  const ringMat = useRef<MeshBasicMaterial>(null)
  const dotAnchorRef = useRef<Group>(null)
  const dotGroup = useRef<Group>(null)
  const hovered = useRef(false)
  const downRef = useRef({ t: 0, x: 0, y: 0 })
  const anchorWorld = useMemo(() => new Vector3(), [])
  const phase = useMemo(() => (station.id.length % 7) * 0.9, [station.id])

  const edgesGeo = useMemo(() => {
    const box = new BoxGeometry(size[0], size[1], size[2])
    const edges = new EdgesGeometry(box)
    box.dispose()
    return edges
  }, [size])
  useEffect(() => () => edgesGeo.dispose(), [edgesGeo])

  // Interactive in BOTH intro (click-through Hero) and explore modes
  const interactive = () => {
    const s = getGarageState()
    return s.mode !== 'guided' && s.active !== station.id
  }

  useFrame((state, dt) => {
    const g = getGarageState()
    const cues = g.mode === 'explore' && g.active === 'overview'
    const kbFocused = garageInteractionRef.keyboardFocusStation === station.id
    const highlighted = hovered.current || kbFocused
    const breathe = garageFlags.reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 1.5 + phase)

    // Sync the cue dot position directly to the named 3D ANCHOR_* empty on the object
    if (dotAnchorRef.current && anchorName) {
      const anchorObj = scene.getObjectByName(anchorName)
      if (anchorObj) {
        anchorObj.getWorldPosition(anchorWorld)
        dotAnchorRef.current.position.copy(anchorWorld)
      }
    }

    if (edgeMat.current) {
      const target = highlighted ? 0.92 : cues ? 0.04 + 0.08 * breathe : 0
      edgeMat.current.opacity = damp(edgeMat.current.opacity, target, dt)
    }
    if (fillMat.current) {
      const baseOpacity = debug ? 0.12 : 0
      fillMat.current.opacity = damp(fillMat.current.opacity, highlighted ? 0.14 : baseOpacity, dt)
    }

    const showDot = cues && !seen.has(station.id) && !highlighted
    if (dotMat.current && ringMat.current && dotGroup.current) {
      const dotTarget = showDot ? 0.9 : 0
      const ringTarget = showDot ? 0.35 : 0
      dotMat.current.opacity = damp(dotMat.current.opacity, dotTarget, dt, 6)
      ringMat.current.opacity = damp(ringMat.current.opacity, ringTarget, dt, 6)
      dotGroup.current.visible = dotMat.current.opacity > 0.01 || ringMat.current.opacity > 0.01
      dotGroup.current.scale.setScalar(0.065 + 0.025 * breathe)
    }
  })

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    downRef.current = { t: performance.now(), x: e.clientX, y: e.clientY }
  }
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive()) return
    e.stopPropagation()
    hovered.current = true
    seen.add(station.id)
    persistSeen(seen)
    setGarageLabel(cursorLabel)
  }
  const onOut = () => {
    hovered.current = false
    setGarageLabel(null)
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    // Strict drag-vs-click guard: < 6px travel AND < 300ms press time
    const elapsed = performance.now() - downRef.current.t
    const dist = Math.hypot(e.clientX - downRef.current.x, e.clientY - downRef.current.y)
    if (!interactive() || dist >= 6 || elapsed >= 300) return
    e.stopPropagation()
    hovered.current = false
    setGarageLabel(null)
    seen.add(station.id)
    persistSeen(seen)
    flyTo(station.id)
  }

  return (
    <group>
      {/* Oversized invisible hit-mesh + subtle hover edge highlight */}
      <group name={`HIT_${station.id}`} position={center}>
        <mesh onPointerDown={onDown} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
          <boxGeometry args={size} />
          <meshBasicMaterial
            ref={fillMat}
            color={LIME}
            transparent
            opacity={debug ? 0.12 : 0}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>

        <lineSegments geometry={edgesGeo}>
          <lineBasicMaterial ref={edgeMat} color={LIME} transparent opacity={0} depthWrite={false} />
        </lineSegments>
      </group>

      {/* World-anchored undiscovered cue dot (follows ANCHOR_* empty, fades out completely once seen) */}
      <group ref={dotAnchorRef} position={center}>
        <Billboard>
          <group ref={dotGroup} scale={0.07}>
            <mesh renderOrder={20}>
              <circleGeometry args={[1, 24]} />
              <meshBasicMaterial
                ref={dotMat}
                color={LIME}
                transparent
                opacity={0}
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
            <mesh renderOrder={19}>
              <ringGeometry args={[1.45, 1.85, 28]} />
              <meshBasicMaterial
                ref={ringMat}
                color={LIME}
                transparent
                opacity={0}
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
          </group>
        </Billboard>
      </group>
    </group>
  )
}

/** Touch: projects named ANCHOR_* empties to NDC each frame and labels the nearest to centre */
function TouchLabeler() {
  const { camera, scene } = useThree()
  const scratch = useMemo(() => new Vector3(), [])
  const last = useRef<string | null>(null)

  useFrame(() => {
    if (!garageFlags.coarsePointer) return
    const g = getGarageState()
    let label: string | null = null

    if (g.mode === 'explore' && g.active === 'overview') {
      let best = 0.28
      for (const station of HOTSPOT_STATIONS) {
        const anchorObj = station.hotspot.anchorName
          ? scene.getObjectByName(station.hotspot.anchorName)
          : null
        if (anchorObj) {
          anchorObj.getWorldPosition(scratch)
        } else {
          scratch.set(...station.hotspot.center)
        }
        scratch.project(camera)
        if (scratch.z > 1) continue
        const d = Math.hypot(scratch.x, scratch.y)
        if (d < best) {
          best = d
          label = station.hotspot.cursorLabel
        }
      }
    }
    if (label !== last.current) {
      last.current = label
      setGarageLabel(label)
    }
  })
  return null
}

/** Part-level hit boxes on the RB22 car so clicking a region jumps directly to that skill category */
function CarPartHitBoxes({ debug }: { debug: boolean }) {
  const downRef = useRef({ t: 0, x: 0, y: 0 })
  const carEntry = INTERACTIVE_REGISTRY.find((e) => e.id === 'car-skills')
  const parts = carEntry?.hitBoxes.filter((b) => b.partTag) ?? []

  return (
    <group>
      {parts.map((part) => (
        <mesh
          key={part.name}
          name={part.name}
          position={part.center}
          onPointerDown={(e) => {
            downRef.current = { t: performance.now(), x: e.clientX, y: e.clientY }
          }}
          onPointerOver={(e) => {
            if (getGarageState().active !== 'skills') return
            e.stopPropagation()
            setGarageLabel(`TIRE RACK // ${part.partTag?.toUpperCase()}`)
          }}
          onPointerOut={() => setGarageLabel(null)}
          onClick={(e) => {
            if (getGarageState().active !== 'skills') return
            const elapsed = performance.now() - downRef.current.t
            const dist = Math.hypot(e.clientX - downRef.current.x, e.clientY - downRef.current.y)
            if (dist >= 6 || elapsed >= 300) return
            e.stopPropagation()
            if (part.partTag) setGarageState({ selectedSkillCategory: part.partTag })
          }}
        >
          <boxGeometry args={part.size} />
          <meshBasicMaterial
            color="#e10600"
            transparent
            opacity={debug ? 0.16 : 0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

export function GarageHotspots({ debug = false }: { debug?: boolean }) {
  const seen = useMemo(() => readSeen(), [])
  return (
    <group>
      {HOTSPOT_STATIONS.map((station) => (
        <Hotspot key={station.id} station={station} seen={seen} debug={debug} />
      ))}
      <CarPartHitBoxes debug={debug} />
      <TouchLabeler />
    </group>
  )
}
