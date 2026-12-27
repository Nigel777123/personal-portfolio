import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Center, Environment, Lightformer, PerformanceMonitor, useGLTF } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdditiveBlending,
  BackSide,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three'
import { MOTION } from '../../config/motion'
import { ALBERT_PARK_WAYPOINTS } from '../../config/stations'
import { getProjects } from '../../data/projects'
import {
  cycleCameraMode,
  getProjectTrackT,
  resetLapTelemetry,
  scrollTelemetry,
  setNearbyProjectIndex,
  setRaceMode,
  subscribeWorldActive,
} from '../../state/scrollTelemetry'
import type { Project } from '../../types'
import { f1EngineAudio } from '../../utils/f1EngineAudio'
import { fixRb22Materials } from '../../utils/fixRb22Materials'
import { isMobileViewport } from '../../utils/webgl'

const RB22_MODEL_URL = '/models/rb22.glb'
const MELBOURNE_MODEL_URL = '/models/melbourne.glb'
const SKYBOX_MODEL_URL = '/models/skybox.glb'

const GATE_CURVE_T = [0.16, 0.36, 0.58, 0.78, 0.94] as const
const TRACK_HALF_WIDTH = 6.5
const PHASE_BOARD_START = 0.0
const PHASE_BOARD_END = 0.14

useGLTF.preload(RB22_MODEL_URL)
useGLTF.preload(MELBOURNE_MODEL_URL)
useGLTF.preload(SKYBOX_MODEL_URL)

function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function createCircuitCurve(): CatmullRomCurve3 {
  return new CatmullRomCurve3(
    ALBERT_PARK_WAYPOINTS.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    'catmullrom',
    0.5,
  )
}

function createProjectWallTexture(project: Project, index: number): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 432
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#0c0d11'
  ctx.fillRect(0, 0, 768, 432)

  ctx.strokeStyle = 'rgba(255,255,255,0.045)'
  ctx.lineWidth = 1
  for (let x = 0; x < 768; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 432)
    ctx.stroke()
  }
  for (let y = 0; y < 432; y += 48) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(768, y)
    ctx.stroke()
  }

  ctx.fillStyle = '#E10600'
  ctx.fillRect(0, 0, 768, 10)
  ctx.strokeStyle = 'rgba(225, 6, 0, 0.78)'
  ctx.lineWidth = 4
  ctx.strokeRect(2, 2, 764, 428)

  ctx.fillStyle = '#E10600'
  ctx.fillRect(42, 42, 134, 34)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 18px monospace'
  ctx.fillText(`BAY 0${index + 1}`, 62, 65)

  ctx.fillStyle = '#d4ff00'
  ctx.font = 'bold 20px monospace'
  ctx.textAlign = 'right'
  ctx.fillText(`${project.performance}% PERF`, 726, 66)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#f5f5f5'
  ctx.font = '800 44px sans-serif'
  const words = project.title.toUpperCase().split(' ')
  let line = ''
  let y = 148
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > 680 && line) {
      ctx.fillText(line, 42, y)
      line = word
      y += 54
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, 42, y)

  ctx.fillStyle = '#a1a1aa'
  ctx.font = '21px sans-serif'
  const desc = (project.description || '').slice(0, 118)
  const descWords = desc.split(' ')
  let dLine = ''
  let dy = Math.max(y + 44, 240)
  for (const w of descWords) {
    const test = dLine ? `${dLine} ${w}` : w
    if (ctx.measureText(test).width > 680 && dLine) {
      ctx.fillText(dLine, 42, dy)
      dLine = w
      dy += 30
      if (dy > 315) break
    } else {
      dLine = test
    }
  }
  if (dLine && dy <= 315) ctx.fillText(dLine, 42, dy)

  let px = 42
  ctx.font = 'bold 16px monospace'
  for (const tag of project.tech.slice(0, 4)) {
    const label = tag.toUpperCase()
    const w = ctx.measureText(label).width + 28
    if (px + w > 726) break
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    ctx.fillRect(px, 352, w, 36)
    ctx.strokeStyle = 'rgba(212,255,0,0.45)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(px, 352, w, 36)
    ctx.fillStyle = '#d4ff00'
    ctx.fillText(label, px + 14, 376)
    px += w + 12
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

const CUTOUT_MAT_REGEX = /tree_ash|treemix|treeline|wirefence|mel_safety_fence|rete_quadra/i

function AlbertParkCircuit() {
  const { scene } = useGLTF(MELBOURNE_MODEL_URL)

  useEffect(() => {
    scene.traverse((obj) => {
      if (!(obj instanceof Mesh) || !obj.material) return
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial && CUTOUT_MAT_REGEX.test(m.name || '')) {
          m.alphaTest = 0.4
          m.needsUpdate = true
        }
      }
    })
  }, [scene])

  return <primitive object={scene} />
}

function SkyboxDome() {
  const { scene } = useGLTF(SKYBOX_MODEL_URL)
  const skyRef = useRef<Mesh>(null)

  const skyMat = useMemo(() => {
    let foundMap = null as MeshStandardMaterial['map']
    scene.traverse((obj) => {
      if (foundMap) return
      if (obj instanceof Mesh && obj.material) {
        const m = (
          Array.isArray(obj.material) ? obj.material[0] : obj.material
        ) as MeshStandardMaterial
        foundMap = m.map || m.emissiveMap || null
      }
    })
    return new MeshBasicMaterial({
      map: foundMap,
      color: foundMap ? '#ffffff' : '#6ea8e5',
      side: BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    })
  }, [scene])

  useEffect(() => () => skyMat.dispose(), [skyMat])

  useFrame((state) => {
    if (skyRef.current) {
      skyRef.current.position.copy(state.camera.position)
    }
  })

  return (
    <mesh ref={skyRef} material={skyMat} renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[620, 32, 24]} />
    </mesh>
  )
}

function TracksideProjectWalls({ curve }: { curve: CatmullRomCurve3 }) {
  const projects = useMemo(() => getProjects(), [])
  const beaconRefs = useRef<(Mesh | null)[]>([])

  const panelGeo = useMemo(() => new PlaneGeometry(7.6, 4.28), [])
  const frameGeo = useMemo(() => new BoxGeometry(7.9, 4.55, 0.24), [])
  const beaconGeo = useMemo(() => new BoxGeometry(7.9, 0.18, 0.28), [])
  const pillarGeo = useMemo(() => new BoxGeometry(0.24, 3.3, 0.24), [])
  const frameMat = useMemo(
    () => new MeshStandardMaterial({ color: '#121216', roughness: 0.4, metalness: 0.7 }),
    [],
  )
  const redBeaconMat = useMemo(
    () => new MeshBasicMaterial({ color: '#E10600', toneMapped: false }),
    [],
  )
  const limeBeaconMat = useMemo(
    () => new MeshBasicMaterial({ color: '#d4ff00', toneMapped: false }),
    [],
  )

  const walls = useMemo(() => {
    const up = new Vector3(0, 1, 0)
    const pt = new Vector3()
    const tan = new Vector3()
    const right = new Vector3()
    const dummy = new Object3D()

    return projects.map((project, i) => {
      const t = getProjectTrackT(i, projects.length)
      const side = i % 2 === 0 ? 1 : -1
      curve.getPointAt(t, pt)
      curve.getTangentAt(t, tan)
      right.crossVectors(tan, up).normalize()

      const pos = pt.clone().addScaledVector(right, side * (TRACK_HALF_WIDTH + 2.2))
      pos.y += 3.15

      const lookTarget = pt.clone().addScaledVector(tan, -16)
      lookTarget.y = pos.y - 0.35
      dummy.position.copy(pos)
      dummy.lookAt(lookTarget)

      const texture = createProjectWallTexture(project, i)
      const mat = new MeshBasicMaterial({ map: texture, toneMapped: false })

      return {
        id: project.id,
        t,
        position: [pos.x, pos.y, pos.z] as [number, number, number],
        rotation: [dummy.rotation.x, dummy.rotation.y, dummy.rotation.z] as [
          number,
          number,
          number,
        ],
        texture,
        mat,
      }
    })
  }, [curve, projects])

  useFrame(() => {
    const carT = scrollTelemetry.carSplineT
    let bestIdx = -1
    let bestDist = 0.068

    for (let i = 0; i < walls.length; i += 1) {
      const d = Math.abs(walls[i].t - carT)
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }

    setNearbyProjectIndex(scrollTelemetry.inWorldZone ? bestIdx : -1)

    for (let i = 0; i < walls.length; i += 1) {
      const mesh = beaconRefs.current[i]
      if (!mesh) continue
      const desiredMat = i === bestIdx ? limeBeaconMat : redBeaconMat
      if (mesh.material !== desiredMat) {
        mesh.material = desiredMat
      }
    }
  })

  useEffect(() => {
    return () => {
      setNearbyProjectIndex(-1)
      panelGeo.dispose()
      frameGeo.dispose()
      beaconGeo.dispose()
      pillarGeo.dispose()
      frameMat.dispose()
      redBeaconMat.dispose()
      limeBeaconMat.dispose()
      walls.forEach((w) => {
        w.texture.dispose()
        w.mat.dispose()
      })
    }
  }, [panelGeo, frameGeo, beaconGeo, pillarGeo, frameMat, redBeaconMat, limeBeaconMat, walls])

  return (
    <group>
      {walls.map((w, i) => (
        <group key={w.id} position={w.position} rotation={w.rotation}>
          <mesh geometry={frameGeo} material={frameMat} position={[0, 0, -0.12]} />
          <mesh
            ref={(el) => {
              beaconRefs.current[i] = el
            }}
            geometry={beaconGeo}
            material={redBeaconMat}
            position={[0, 2.36, -0.06]}
          />
          <mesh geometry={panelGeo} material={w.mat} />
          <mesh geometry={pillarGeo} material={frameMat} position={[-3.1, -3.3, -0.12]} />
          <mesh geometry={pillarGeo} material={frameMat} position={[3.1, -3.3, -0.12]} />
        </group>
      ))}
    </group>
  )
}

const WHEEL_MAT_NAMES = new Set([
  'sidewall.007',
  'redbull_wheel_hub.007',
  'discs.007',
])

const STEERING_WHEEL_MAT_NAMES = new Set([
  'redbull_steeringwheel.004',
  'sw_decals.004',
  'gp21_LCD.003',
  'clearled.003',
  'kers_blue.003',
])

type QuadrantKey = 'fl' | 'fr' | 'rl' | 'rr'

interface Rb22RigHandles {
  steerFL: Group | null
  steerFR: Group | null
  spinWheels: Group[]
  steeringWheel: Group | null
  wheelRadius: number
}

interface RiggedRb22Result {
  root: Object3D
  handles: Rb22RigHandles
  disposables: BufferGeometry[]
}

function getMeshMaterialName(mesh: Mesh): string {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
  return mat?.name ?? ''
}

/**
 * Clones rb22.glb and splits its merged wheel meshes into 4 independent
 * axle-centered wheel pivots (front steer + 4-wheel roll) plus a hub-centered
 * cockpit steering wheel pivot.
 */
function buildRiggedRb22(sourceScene: Object3D): RiggedRb22Result {
  const root = sourceScene.clone(true)
  fixRb22Materials(root)
  const disposables: BufferGeometry[] = []

  const wheelMeshes: Mesh[] = []
  const steeringMeshes: Mesh[] = []

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    const matName = getMeshMaterialName(obj)
    if (WHEEL_MAT_NAMES.has(matName)) {
      wheelMeshes.push(obj)
    } else if (STEERING_WHEEL_MAT_NAMES.has(matName)) {
      steeringMeshes.push(obj)
    }
  })

  const handles: Rb22RigHandles = {
    steerFL: null,
    steerFR: null,
    spinWheels: [],
    steeringWheel: null,
    wheelRadius: 0.355,
  }

  // 1) Split the 3 wheel-assembly meshes into 4 quadrant wheel groups (FL, FR, RL, RR)
  const wheelParent = wheelMeshes[0]?.parent ?? root
  interface Bucket {
    positions: number[]
    normals: number[]
    uvs: number[]
    hasNorm: boolean
    hasUv: boolean
    material: Mesh['material']
  }

  const quadrantBuckets: Record<QuadrantKey, Bucket[]> = {
    fl: [],
    fr: [],
    rl: [],
    rr: [],
  }

  for (const mesh of wheelMeshes) {
    const geom = mesh.geometry
    const pos = geom.getAttribute('position')
    if (!pos) continue
    const norm = geom.getAttribute('normal')
    const uv = geom.getAttribute('uv')
    const idx = geom.getIndex()

    const localBuckets: Record<QuadrantKey, Bucket> = {
      fl: { positions: [], normals: [], uvs: [], hasNorm: !!norm, hasUv: !!uv, material: mesh.material },
      fr: { positions: [], normals: [], uvs: [], hasNorm: !!norm, hasUv: !!uv, material: mesh.material },
      rl: { positions: [], normals: [], uvs: [], hasNorm: !!norm, hasUv: !!uv, material: mesh.material },
      rr: { positions: [], normals: [], uvs: [], hasNorm: !!norm, hasUv: !!uv, material: mesh.material },
    }

    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3)
    for (let t = 0; t < triCount; t += 1) {
      const i0 = idx ? idx.getX(t * 3) : t * 3
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2

      const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3
      const cy = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3
      const q: QuadrantKey =
        cx >= 0 ? (cy >= 0 ? 'fl' : 'rl') : cy >= 0 ? 'fr' : 'rr'
      const b = localBuckets[q]

      const verts = [i0, i1, i2]
      for (let k = 0; k < 3; k += 1) {
        const vi = verts[k]
        b.positions.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi))
        if (norm) b.normals.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi))
        if (uv) b.uvs.push(uv.getX(vi), uv.getY(vi))
      }
    }

    ;(['fl', 'fr', 'rl', 'rr'] as QuadrantKey[]).forEach((q) => {
      if (localBuckets[q].positions.length > 0) {
        quadrantBuckets[q].push(localBuckets[q])
      }
    })

    mesh.parent?.remove(mesh)
  }

  let measuredRadius = 0
  let radiusSamples = 0

  ;(['fl', 'fr', 'rl', 'rr'] as QuadrantKey[]).forEach((q) => {
    const parts = quadrantBuckets[q]
    if (parts.length === 0) return

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity

    for (const part of parts) {
      const p = part.positions
      for (let i = 0; i < p.length; i += 3) {
        if (p[i] < minX) minX = p[i]
        if (p[i] > maxX) maxX = p[i]
        if (p[i + 1] < minY) minY = p[i + 1]
        if (p[i + 1] > maxY) maxY = p[i + 1]
        if (p[i + 2] < minZ) minZ = p[i + 2]
        if (p[i + 2] > maxZ) maxZ = p[i + 2]
      }
    }

    const cx = (minX + maxX) * 0.5
    const cy = (minY + maxY) * 0.5
    const cz = (minZ + maxZ) * 0.5
    const radius = (maxZ - minZ) * 0.5
    if (radius > 0.15 && radius < 0.6) {
      measuredRadius += radius
      radiusSamples += 1
    }

    const steerGroup = new Group()
    steerGroup.name = `wheel_steer_${q}`
    steerGroup.position.set(cx, cy, cz)

    const spinGroup = new Group()
    spinGroup.name = `wheel_spin_${q}`
    steerGroup.add(spinGroup)

    for (const part of parts) {
      const p = part.positions
      for (let i = 0; i < p.length; i += 3) {
        p[i] -= cx
        p[i + 1] -= cy
        p[i + 2] -= cz
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(p, 3))
      if (part.hasNorm && part.normals.length === p.length) {
        g.setAttribute('normal', new Float32BufferAttribute(part.normals, 3))
      } else {
        g.computeVertexNormals()
      }
      if (part.hasUv && part.uvs.length === (p.length / 3) * 2) {
        g.setAttribute('uv', new Float32BufferAttribute(part.uvs, 2))
      }
      disposables.push(g)
      const childMesh = new Mesh(g, part.material)
      spinGroup.add(childMesh)
    }

    wheelParent.add(steerGroup)
    handles.spinWheels.push(spinGroup)
    if (q === 'fl') handles.steerFL = steerGroup
    if (q === 'fr') handles.steerFR = steerGroup
  })

  if (radiusSamples > 0) {
    handles.wheelRadius = measuredRadius / radiusSamples
  }

  // 2) Reparent cockpit steering wheel meshes into a hub-centered pivot group
  if (steeringMeshes.length > 0) {
    const swParent = steeringMeshes[0].parent ?? root
    const swBox = new Box3()
    for (const m of steeringMeshes) {
      m.geometry.computeBoundingBox()
      if (m.geometry.boundingBox) {
        swBox.union(m.geometry.boundingBox)
      }
    }
    const swCenter = new Vector3()
    swBox.getCenter(swCenter)

    const swPivot = new Group()
    swPivot.name = 'cockpit_steering_wheel'
    swPivot.position.copy(swCenter)

    for (const m of steeringMeshes) {
      m.parent?.remove(m)
      m.position.set(-swCenter.x, -swCenter.y, -swCenter.z)
      swPivot.add(m)
    }
    swParent.add(swPivot)
    handles.steeringWheel = swPivot
  }

  return { root, handles, disposables }
}

function Rb22RaceCar({ onRigReady }: { onRigReady: (handles: Rb22RigHandles | null) => void }) {
  const { scene } = useGLTF(RB22_MODEL_URL)

  const rigged = useMemo(() => buildRiggedRb22(scene), [scene])

  useEffect(() => {
    onRigReady(rigged.handles)
    return () => {
      onRigReady(null)
      rigged.disposables.forEach((g) => g.dispose())
    }
  }, [rigged, onRigReady])

  return (
    <Center top>
      <primitive object={rigged.root} />
    </Center>
  )
}

interface DriveKeys {
  w: boolean
  s: boolean
  a: boolean
  d: boolean
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

/**
 * Continuous FPP Red Bull RB22 Cockpit Sequence on Circuit Zandvoort:
 * - Scroll or hold W/S to throttle/brake along the circuit, A/D to steer laterally.
 * - All 4 wheels roll accurately with distance traveled; front wheels + cockpit
 *   steering wheel turn with both manual A/D steering and Zandvoort corners.
 * 0.00 -> 0.12: 3/4 starting grid hero shot on the Pit Straight.
 * 0.12 -> 0.24: Smooth dive into the RB22 FPP cockpit POV.
 * 0.24 -> 1.00: Pure FPP race down Zandvoort past Trackside Project Walls & Tarzanbocht.
 */
function Rb22FppSequence({
  curve,
  mobile,
  onKeysVisual,
}: {
  curve: CatmullRomCurve3
  mobile: boolean
  onKeysVisual?: (keys: DriveKeys) => void
}) {
  const carRef = useRef<Group>(null)
  const handlesRef = useRef<Rb22RigHandles | null>(null)
  const keysRef = useRef<DriveKeys>({ w: false, s: false, a: false, d: false })
  const trackLength = useMemo(() => curve.getLength(), [curve])

  const rigRef = useRef({
    smoothProgress: 0,
    smoothCarT: 0.015,
    prevCarT: 0.015,
    smoothRoll: 0,
    smoothFov: 46,
    smoothPx: 0,
    smoothPy: 0,
    // WASD driving state (zero React state updates)
    driveSpeed: 0, // m/s along track
    driveScrollY: 0,
    wasDrivingScroll: false,
    lateralOffset: 0, // meters from centerline (+ = right, - = left)
    smoothSteer: 0, // -1 (left) .. +1 (right)
    wheelSpinAngle: 0,
    prevCarPos: new Vector3(),
    hasPrevPos: false,
    carPos: new Vector3(),
    carLook: new Vector3(),
    camPos: new Vector3(),
    camLook: new Vector3(),
    introCamPos: new Vector3(),
    introCamLook: new Vector3(),
    fppCamPos: new Vector3(),
    fppCamLook: new Vector3(),
    currTan: new Vector3(),
    aheadTan: new Vector3(),
    up: new Vector3(0, 1, 0),
    right: new Vector3(),
    crossVec: new Vector3(),
  })

  useEffect(() => {
    const syncVisual = () => onKeysVisual?.(keysRef.current)

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !scrollTelemetry.inWorldZone ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isEditableTarget(e.target)
      ) {
        return
      }
      const key = e.key.toLowerCase()
      const code = e.code
      const keys = keysRef.current

      if (key === 'w' || code === 'KeyW' || key === 'arrowup' || code === 'ArrowUp') {
        if (!keys.w) {
          keys.w = true
          syncVisual()
        }
        if (key === 'arrowup' || code === 'ArrowUp') e.preventDefault()
      } else if (key === 's' || code === 'KeyS' || key === 'arrowdown' || code === 'ArrowDown') {
        if (!keys.s) {
          keys.s = true
          syncVisual()
        }
        if (key === 'arrowdown' || code === 'ArrowDown') e.preventDefault()
      } else if (key === 'a' || code === 'KeyA' || key === 'arrowleft' || code === 'ArrowLeft') {
        if (!keys.a) {
          keys.a = true
          syncVisual()
        }
        if (key === 'arrowleft' || code === 'ArrowLeft') e.preventDefault()
      } else if (key === 'd' || code === 'KeyD' || key === 'arrowright' || code === 'ArrowRight') {
        if (!keys.d) {
          keys.d = true
          syncVisual()
        }
        if (key === 'arrowright' || code === 'ArrowRight') e.preventDefault()
      } else if (code === 'Space') {
        e.preventDefault()
        scrollTelemetry.overtakeActive = true
      } else if (key === 'c') {
        cycleCameraMode()
      } else if (key === 'e') {
        const idx = scrollTelemetry.nearbyProjectIndex
        if (idx >= 0) {
          const proj = getProjects()[idx]
          const url = proj?.liveUrl && proj.liveUrl !== '#' ? proj.liveUrl : proj?.githubUrl
          if (url && url !== '#') {
            window.open(url, '_blank', 'noopener,noreferrer')
          }
        }
      } else if (key === 'm') {
        const next = !scrollTelemetry.audioEnabled
        scrollTelemetry.audioEnabled = f1EngineAudio.setEnabled(next)
      } else if (key === 'tab') {
        e.preventDefault()
        setRaceMode(!scrollTelemetry.raceMode)
      } else if (key === 'r') {
        rigRef.current.lateralOffset = 0
        rigRef.current.driveSpeed = 0
        resetLapTelemetry()
        scrollTelemetry.lapCount += 1
        if (scrollTelemetry.lenis) {
          scrollTelemetry.lenis.scrollTo(scrollTelemetry.worldStartY, { duration: 0.9 })
        } else {
          window.scrollTo({ top: scrollTelemetry.worldStartY, behavior: 'smooth' })
        }
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      const code = e.code
      const keys = keysRef.current
      let changed = false
      if (key === 'w' || code === 'KeyW' || key === 'arrowup' || code === 'ArrowUp') {
        keys.w = false
        changed = true
      } else if (key === 's' || code === 'KeyS' || key === 'arrowdown' || code === 'ArrowDown') {
        keys.s = false
        changed = true
      } else if (key === 'a' || code === 'KeyA' || key === 'arrowleft' || code === 'ArrowLeft') {
        keys.a = false
        changed = true
      } else if (key === 'd' || code === 'KeyD' || key === 'arrowright' || code === 'ArrowRight') {
        keys.d = false
        changed = true
      } else if (code === 'Space') {
        scrollTelemetry.overtakeActive = false
      }
      if (changed) syncVisual()
    }

    const onBlur = () => {
      keysRef.current.w = false
      keysRef.current.s = false
      keysRef.current.a = false
      keysRef.current.d = false
      scrollTelemetry.overtakeActive = false
      syncVisual()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      scrollTelemetry.driveActive = false
      scrollTelemetry.driveSpeedFactor = 0
      scrollTelemetry.driveSteering = 0
    }
  }, [onKeysVisual])

  const setRigHandles = useMemo(
    () => (handles: Rb22RigHandles | null) => {
      handlesRef.current = handles
    },
    [],
  )

  useFrame((state, delta) => {
    const cam = state.camera
    const r = rigRef.current
    const keys = keysRef.current
    const dt = Math.min(delta, 0.05)
    const elapsed = state.clock.elapsedTime

    // 1) WASD throttle / braking / coasting + ERS Overtake physics
    const throttle = keys.w ? 1 : 0
    const brake = keys.s ? 1 : 0
    const manualSteerInput = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) // -1 left, +1 right
    const anyDriveKey = keys.w || keys.s || keys.a || keys.d
    const canOvertake = scrollTelemetry.overtakeActive && scrollTelemetry.ersBattery > 1

    const maxSpeed = canOvertake ? 105 : 95 // m/s (~235 mph w/ ERS overtake, ~212 mph base)
    const maxReverse = -24

    if (throttle > 0 || (canOvertake && scrollTelemetry.inWorldZone && r.driveSpeed > 5)) {
      const accel = canOvertake ? 74 : 58
      r.driveSpeed = Math.min(maxSpeed, r.driveSpeed + accel * dt)
    } else if (brake > 0) {
      if (r.driveSpeed > 2) {
        r.driveSpeed = Math.max(0, r.driveSpeed - 92 * dt)
      } else {
        r.driveSpeed = Math.max(maxReverse, r.driveSpeed - 28 * dt)
      }
    } else {
      // Smooth aerodynamic coasting decay
      const drag = Math.exp(-2.6 * dt)
      r.driveSpeed *= drag
      if (Math.abs(r.driveSpeed) < 0.15) r.driveSpeed = 0
    }

    const absDriveFactor = Math.min(1, Math.abs(r.driveSpeed) / maxSpeed)
    scrollTelemetry.driveSpeedFactor = absDriveFactor
    scrollTelemetry.driveActive = scrollTelemetry.inWorldZone && (anyDriveKey || absDriveFactor > 0.01)

    // Drive document scroll directly while keeping Lenis 100% synced so it never fights WASD
    // Scoped strictly to the post-About 3D zone [worldStartY, maxScroll].
    if (scrollTelemetry.inWorldZone && Math.abs(r.driveSpeed) > 0.15) {
      const maxScroll = Math.max(
        1,
        ScrollTrigger.maxScroll(window) ||
          document.documentElement.scrollHeight - window.innerHeight,
      )
      const worldStartY = scrollTelemetry.worldStartY
      const worldSpan = Math.max(1, maxScroll - worldStartY)

      if (!r.wasDrivingScroll) {
        r.driveScrollY = Math.max(worldStartY, window.scrollY)
        r.wasDrivingScroll = true
      }

      const currentWorldProgress = Math.max(
        0,
        Math.min(1, (r.driveScrollY - worldStartY) / worldSpan),
      )
      let deltaWorldProgress: number
      if (r.driveSpeed > 0 && currentWorldProgress < PHASE_BOARD_END) {
        deltaWorldProgress = dt * 0.95
      } else {
        const deltaT = (r.driveSpeed * dt) / Math.max(1, trackLength)
        deltaWorldProgress = (deltaT * (1 - PHASE_BOARD_END)) / 0.945
      }

      const nextWorldProgress = Math.max(
        0,
        Math.min(0.998, currentWorldProgress + deltaWorldProgress),
      )
      if (nextWorldProgress >= 0.998 && r.driveSpeed > 0) r.driveSpeed *= 0.8
      if (nextWorldProgress <= 0 && r.driveSpeed < 0) r.driveSpeed = 0

      r.driveScrollY = worldStartY + nextWorldProgress * worldSpan
      scrollTelemetry.worldProgress = nextWorldProgress
      scrollTelemetry.progress = Math.max(0, Math.min(1, r.driveScrollY / maxScroll))
      const lenis = scrollTelemetry.lenis
      if (lenis) {
        lenis.scrollTo(r.driveScrollY, { immediate: true, force: true })
      } else {
        window.scrollTo({ top: r.driveScrollY, behavior: 'instant' })
      }
      ScrollTrigger.update()
    } else {
      r.wasDrivingScroll = false
      if (!scrollTelemetry.inWorldZone) {
        r.driveSpeed = 0
        keys.w = false
        keys.s = false
        keys.a = false
        keys.d = false
      }
    }

    // 1b) Live F1 Cockpit Telemetry: MPH, 8-speed RPM curve, Gear ('N'/'R'/'1'..'8'), ERS Battery
    const driveMph = Math.abs(r.driveSpeed) * 2.23694
    const scrollMph = scrollTelemetry.speedFactor * 208
    const liveMph = Math.max(driveMph, scrollMph)
    const liveThrottle = Math.max(throttle, scrollTelemetry.velocity > 1.5 ? Math.min(1, scrollTelemetry.speedFactor * 1.15) : 0)
    const liveBrake = Math.max(brake, scrollTelemetry.velocity < -2.5 ? Math.min(1, Math.abs(scrollTelemetry.smoothedVelocity) / 40) : 0)

    scrollTelemetry.speedMph = liveMph
    scrollTelemetry.throttle = liveThrottle
    scrollTelemetry.brake = liveBrake

    // ERS Battery charge / deploy dynamics
    if (canOvertake && (liveThrottle > 0.1 || liveMph > 8)) {
      scrollTelemetry.ersBattery = Math.max(0, scrollTelemetry.ersBattery - 16 * dt)
      scrollTelemetry.ersMode = 'OVERTAKE'
    } else if (liveThrottle > 0.65 && liveMph > 145 && scrollTelemetry.ersBattery > 4) {
      scrollTelemetry.ersBattery = Math.max(0, scrollTelemetry.ersBattery - 5.2 * dt)
      scrollTelemetry.ersMode = 'DEPLOYING'
    } else {
      const regenRate = liveBrake > 0.1 ? 18 : 7.5
      scrollTelemetry.ersBattery = Math.min(100, scrollTelemetry.ersBattery + regenRate * dt)
      scrollTelemetry.ersMode = 'HARVESTING'
    }

    // Realistic 8-speed F1 gear & RPM calculation
    if (r.driveSpeed < -0.5) {
      scrollTelemetry.gearLabel = 'R'
      scrollTelemetry.rpm = Math.round(4600 + Math.min(1, Math.abs(r.driveSpeed) / 24) * 5200)
    } else if (liveMph < 1.5) {
      scrollTelemetry.gearLabel = 'N'
      scrollTelemetry.rpm = Math.round(
        3982 + Math.sin(elapsed * 11.3) * 22 + Math.cos(elapsed * 23.7) * 11,
      )
    } else {
      const bands = [0, 48, 76, 104, 132, 158, 182, 202, 238]
      let g = 1
      for (let i = 1; i <= 8; i += 1) {
        if (liveMph >= bands[i - 1]) g = i
      }
      const lo = bands[g - 1]
      const hi = bands[g]
      const bandFrac = Math.max(0, Math.min(1, (liveMph - lo) / Math.max(1, hi - lo)))
      const minGearRpm = g === 1 ? 5400 : 8200
      const maxGearRpm = 12450
      scrollTelemetry.gearLabel = String(g)
      scrollTelemetry.rpm = Math.round(minGearRpm + bandFrac * (maxGearRpm - minGearRpm))
    }
    scrollTelemetry.rpmNormalized = Math.max(0, Math.min(1, (scrollTelemetry.rpm - 3500) / 9000))

    // 1c) Live Lap Timer, Sector Splits, DRS Zone, Top Speed & Engine Audio
    scrollTelemetry.carSplineT = r.smoothCarT
    scrollTelemetry.circuitSector =
      r.smoothCarT < 0.36 ? 1 : r.smoothCarT < 0.68 ? 2 : 3
    scrollTelemetry.drsActive =
      r.smoothCarT >= 0.08 && r.smoothCarT <= 0.46 && liveMph > 95

    if (liveMph > scrollTelemetry.topSpeedMph) {
      scrollTelemetry.topSpeedMph = Math.round(liveMph)
    }

    if (scrollTelemetry.inWorldZone) {
      if (!scrollTelemetry.lapRunning && !scrollTelemetry.lapFinished && r.smoothCarT > 0.045) {
        scrollTelemetry.lapRunning = true
        scrollTelemetry.lapTimeMs = 0
      }
      if (scrollTelemetry.lapRunning && !scrollTelemetry.lapFinished) {
        scrollTelemetry.lapTimeMs += dt * 1000
        if (r.smoothCarT >= 0.935) {
          scrollTelemetry.lapFinished = true
          scrollTelemetry.lapRunning = false
          scrollTelemetry.lastLapMs = scrollTelemetry.lapTimeMs
          if (
            scrollTelemetry.bestLapMs === null ||
            scrollTelemetry.lapTimeMs < scrollTelemetry.bestLapMs
          ) {
            scrollTelemetry.bestLapMs = scrollTelemetry.lapTimeMs
          }
        }
      }
      // If user scrolls/drives back to the start grid, ready a fresh lap
      if (scrollTelemetry.lapFinished && r.smoothCarT < 0.04) {
        scrollTelemetry.lapFinished = false
        scrollTelemetry.lapTimeMs = 0
        scrollTelemetry.topSpeedMph = 0
      }
    }

    f1EngineAudio.update(
      scrollTelemetry.rpm,
      liveThrottle,
      scrollTelemetry.ersMode === 'OVERTAKE',
      scrollTelemetry.worldOpacity,
    )

    // 2) Position car along Zandvoort spline + lateral steering offset
    r.smoothProgress += (scrollTelemetry.worldProgress - r.smoothProgress) * Math.min(1, dt * 8.5)
    const p = r.smoothProgress

    const fppBlend = smoothstep(PHASE_BOARD_START, PHASE_BOARD_END, p)
    const raceFraction = Math.max(0, (p - PHASE_BOARD_END) / (1 - PHASE_BOARD_END))
    const targetCarT = 0.015 + raceFraction * 0.945
    r.smoothCarT += (targetCarT - r.smoothCarT) * Math.min(1, dt * 10)

    curve.getPointAt(r.smoothCarT, r.carPos)
    curve.getPointAt(Math.min(0.996, r.smoothCarT + 0.015), r.carLook)
    curve.getTangentAt(r.smoothCarT, r.currTan)
    curve.getTangentAt(Math.min(0.995, r.smoothCarT + 0.03), r.aheadTan)
    r.right.crossVectors(r.currTan, r.up).normalize()

    r.crossVec.crossVectors(r.currTan, r.aheadTan)
    // Negative crossVec.y means turning right; positive means turning left
    const turnCurvature = Math.max(-1, Math.min(1, r.crossVec.y * 5.5))

    // Blend manual A/D steering with automatic corner steering
    const targetSteer =
      manualSteerInput !== 0 ? manualSteerInput : -turnCurvature * 0.65
    r.smoothSteer += (targetSteer - r.smoothSteer) * Math.min(1, dt * 10)
    scrollTelemetry.driveSteering = r.smoothSteer

    // Update lateral track position when steering
    const effectiveSpeedFactor = Math.max(absDriveFactor, scrollTelemetry.speedFactor)
    if (manualSteerInput !== 0) {
      const steerLateralSpeed = 5.2 + effectiveSpeedFactor * 7.5
      r.lateralOffset += manualSteerInput * steerLateralSpeed * dt
      r.lateralOffset = Math.max(
        -(TRACK_HALF_WIDTH - 1.5),
        Math.min(TRACK_HALF_WIDTH - 1.5, r.lateralOffset),
      )
    } else if (!scrollTelemetry.driveActive) {
      // Gently return to racing groove when scrolling normally
      r.lateralOffset *= Math.exp(-1.4 * dt)
    }

    r.carPos.addScaledVector(r.right, r.lateralOffset)

    // Aim car forward + subtle yaw into manual steering
    const yawLeadOffset = r.lateralOffset + r.smoothSteer * (manualSteerInput !== 0 ? 1.8 : 0.3)
    r.carLook.addScaledVector(r.right, yawLeadOffset)

    const car = carRef.current
    if (car) {
      car.position.copy(r.carPos)
      car.lookAt(r.carLook)
    }

    // 3) Animate 4 rolling wheels, front wheel steering & cockpit steering wheel
    const handles = handlesRef.current
    if (handles) {
      if (r.hasPrevPos) {
        const dx = r.carPos.x - r.prevCarPos.x
        const dy = r.carPos.y - r.prevCarPos.y
        const dz = r.carPos.z - r.prevCarPos.z
        const signedDist = dx * r.currTan.x + dy * r.currTan.y + dz * r.currTan.z
        r.wheelSpinAngle += signedDist / Math.max(0.2, handles.wheelRadius)
      } else {
        r.hasPrevPos = true
      }
      r.prevCarPos.copy(r.carPos)

      for (let i = 0; i < handles.spinWheels.length; i += 1) {
        handles.spinWheels[i].rotation.x = r.wheelSpinAngle
      }

      // Front wheels steer up to ±24° (±0.42 rad) around local Z
      const frontWheelYaw = r.smoothSteer * 0.42
      if (handles.steerFL) handles.steerFL.rotation.z = frontWheelYaw
      if (handles.steerFR) handles.steerFR.rotation.z = frontWheelYaw

      // Cockpit steering wheel turns up to ±75° (±1.3 rad) around local Y
      if (handles.steeringWheel) {
        handles.steeringWheel.rotation.y = r.smoothSteer * 1.3
      }
    }

    // 4) Switchable Game Cameras: COCKPIT (FPP) / T-CAM (TV Pod) / CHASE (3rd-Person)
    const camMode = scrollTelemetry.cameraMode

    r.introCamPos
      .copy(r.carPos)
      .addScaledVector(r.currTan, 4.4)
      .addScaledVector(r.right, -1.9)
    r.introCamPos.y += 1.35

    r.introCamLook
      .copy(r.carPos)
      .addScaledVector(r.currTan, -0.4)
      .addScaledVector(r.right, 0.45)
    r.introCamLook.y += 0.55

    if (camMode === 'tcam') {
      // Iconic F1 Broadcast T-Cam mounted above airbox
      r.fppCamPos.copy(r.carPos).addScaledVector(r.currTan, -0.82)
      r.fppCamPos.y += 1.56
      r.fppCamLook.copy(r.carLook)
      r.fppCamLook.y += 0.72
    } else if (camMode === 'chase') {
      // Dynamic 3rd-person racing game chase camera behind rear wing
      r.fppCamPos
        .copy(r.carPos)
        .addScaledVector(r.currTan, -5.4)
        .addScaledVector(r.right, -r.smoothSteer * 0.65)
      r.fppCamPos.y += 2.15
      r.fppCamLook.copy(r.carPos).addScaledVector(r.currTan, 12)
      r.fppCamLook.y += 0.85
    } else {
      // FPP Cockpit POV looking right over the RB22 Halo, steering wheel & front slicks
      r.fppCamPos.copy(r.carPos).addScaledVector(r.currTan, -0.35)
      r.fppCamPos.y += 1.06
      r.fppCamLook.copy(r.carLook)
      r.fppCamLook.y += 0.9
    }

    // In Race Mode, jump straight into active racing camera without grid intro delay
    const camBlend = scrollTelemetry.raceMode ? 1 : fppBlend
    r.camPos.lerpVectors(r.introCamPos, r.fppCamPos, camBlend)
    r.camLook.lerpVectors(r.introCamLook, r.fppCamLook, camBlend)

    if (!mobile) {
      r.smoothPx +=
        (scrollTelemetry.pointerX * (0.28 - fppBlend * 0.14) - r.smoothPx) *
        Math.min(1, dt * 4.5)
      r.smoothPy +=
        (-scrollTelemetry.pointerY * 0.14 - r.smoothPy) * Math.min(1, dt * 4.5)
      r.camPos.addScaledVector(r.right, r.smoothPx)
      r.camPos.y += r.smoothPy
    }

    const arrivalDamping =
      r.smoothCarT > 0.88 && !scrollTelemetry.driveActive
        ? Math.max(0, (0.96 - r.smoothCarT) / 0.08)
        : 1
    const raceSpeed = effectiveSpeedFactor * fppBlend * arrivalDamping
    r.camPos.y += Math.sin(elapsed * 38) * 0.005 * raceSpeed

    cam.position.copy(r.camPos)
    cam.lookAt(r.camLook)

    const combinedBank = -turnCurvature + r.smoothSteer * 0.65
    const desiredRoll =
      fppBlend *
      Math.max(
        -MOTION.camera.maxRollRad,
        Math.min(MOTION.camera.maxRollRad, combinedBank * MOTION.camera.maxRollRad),
      )
    r.smoothRoll += (desiredRoll - r.smoothRoll) * Math.min(1, dt * 5.5)
    cam.rotation.z += r.smoothRoll

    const baseFov = 46 + fppBlend * 12
    const targetFov = baseFov + 16 * raceSpeed
    r.smoothFov += (targetFov - r.smoothFov) * Math.min(1, dt * 5.5)
    if (cam instanceof PerspectiveCamera && Math.abs(cam.fov - r.smoothFov) > 0.02) {
      cam.fov = r.smoothFov
      cam.updateProjectionMatrix()
    }
  })

  return (
    <group ref={carRef}>
      <Suspense fallback={null}>
        <Rb22RaceCar onRigReady={setRigHandles} />
      </Suspense>
    </group>
  )
}

function buildStreakSeeds(count: number): Float32Array {
  const arr = new Float32Array(count * 4)
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? 1 : -1
    arr[i * 4 + 0] = seeded(i, 1)
    arr[i * 4 + 1] = side * (TRACK_HALF_WIDTH + 0.8 + seeded(i, 2) * 6.0)
    arr[i * 4 + 2] = 0.6 + seeded(i, 3) * 4.2
    arr[i * 4 + 3] = 0.6 + seeded(i, 4) * 0.85
  }
  return arr
}

function VelocityStreaks({ curve, count }: { curve: CatmullRomCurve3; count: number }) {
  const meshRef = useRef<InstancedMesh>(null)
  const scratchRef = useRef({
    dummy: new Object3D(),
    point: new Vector3(),
    ahead: new Vector3(),
    up: new Vector3(0, 1, 0),
    right: new Vector3(),
    tangent: new Vector3(),
    seeds: buildStreakSeeds(count),
    seedCount: count,
  })

  const geometry = useMemo(() => new BoxGeometry(0.06, 0.06, 2.2), [])
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.65,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    if (scratchRef.current.seedCount !== count) {
      scratchRef.current.seeds = buildStreakSeeds(count)
      scratchRef.current.seedCount = count
    }
    const mesh = meshRef.current
    if (!mesh) return
    const red = new Color('#E10600')
    const lime = new Color('#d4ff00')
    const white = new Color('#d4d4d8')
    for (let i = 0; i < count; i += 1) {
      const r = i % 11
      mesh.setColorAt(i, r === 0 ? lime : r <= 4 ? red : white)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [count])

  useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const s = scratchRef.current
    const seeds = s.seeds
    const activeCount = Math.min(count, s.seedCount)
    const dt = Math.min(delta, 0.05)
    const driving = smoothstep(PHASE_BOARD_START, PHASE_BOARD_END, scrollTelemetry.worldProgress)
    const arrivalDamping =
      scrollTelemetry.worldProgress > 0.9
        ? Math.max(0.15, (1 - scrollTelemetry.worldProgress) * 10)
        : 1
    const baseDrift = (0.002 + scrollTelemetry.speedFactor * 0.075 * driving) * arrivalDamping
    const lengthScale = 0.6 + scrollTelemetry.speedFactor * 4.2 * driving * arrivalDamping

    for (let i = 0; i < activeCount; i += 1) {
      let t = seeds[i * 4 + 0] - baseDrift * seeds[i * 4 + 3] * dt
      if (t < 0.002) t += 0.996
      if (t > 0.998) t -= 0.996
      seeds[i * 4 + 0] = t

      curve.getPointAt(t, s.point)
      curve.getTangentAt(t, s.tangent)
      s.right.crossVectors(s.tangent, s.up).normalize()

      s.dummy.position.copy(s.point).addScaledVector(s.right, seeds[i * 4 + 1])
      s.dummy.position.y += seeds[i * 4 + 2]

      s.ahead.copy(s.dummy.position).add(s.tangent)
      s.dummy.lookAt(s.ahead)
      s.dummy.scale.set(1, 1, lengthScale)
      s.dummy.updateMatrix()
      mesh.setMatrixAt(i, s.dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh ref={meshRef} args={[geometry, material, count]} frustumCulled={false} />
}

function SectorGates({ curve }: { curve: CatmullRomCurve3 }) {
  const archGeo = useMemo(
    () => new TorusGeometry(TRACK_HALF_WIDTH + 1.4, 0.08, 10, 48, Math.PI),
    [],
  )
  const innerArchGeo = useMemo(
    () => new TorusGeometry(TRACK_HALF_WIDTH + 0.95, 0.03, 8, 40, Math.PI),
    [],
  )
  const redMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#E10600',
        transparent: true,
        opacity: 0.82,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const limeMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#d4ff00',
        transparent: true,
        opacity: 0.92,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const innerMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#f5f5f5',
        transparent: true,
        opacity: 0.25,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      archGeo.dispose()
      innerArchGeo.dispose()
      redMat.dispose()
      limeMat.dispose()
      innerMat.dispose()
    }
  }, [archGeo, innerArchGeo, redMat, limeMat, innerMat])

  const gates = useMemo(() => {
    const dummy = new Object3D()
    return GATE_CURVE_T.map((t, index) => {
      const pos = curve.getPointAt(t)
      const lookTarget = curve.getPointAt(Math.min(0.999, t + 0.01))
      dummy.position.copy(pos)
      dummy.lookAt(lookTarget)
      return {
        index,
        isFinish: index === GATE_CURVE_T.length - 1,
        position: [pos.x, pos.y, pos.z] as [number, number, number],
        rotation: [dummy.rotation.x, dummy.rotation.y, dummy.rotation.z] as [
          number,
          number,
          number,
        ],
      }
    })
  }, [curve])

  return (
    <group>
      {gates.map((gate) => (
        <group key={gate.index} position={gate.position} rotation={gate.rotation}>
          <mesh geometry={archGeo} material={gate.isFinish ? limeMat : redMat} />
          <mesh geometry={innerArchGeo} material={innerMat} />
        </group>
      ))}
    </group>
  )
}

export default function TelemetryWorld3D() {
  const mobile = useMemo(() => isMobileViewport(), [])
  const curve = useMemo(() => createCircuitCurve(), [])
  const [dpr, setDpr] = useState(mobile ? 1 : 1.35)
  const [qualityScale, setQualityScale] = useState(1)
  const [tabHidden, setTabHidden] = useState(false)
  const [worldActive, setWorldActive] = useState(() => scrollTelemetry.inWorldZone)

  const keyRefs = useRef<{
    w: HTMLSpanElement | null
    a: HTMLSpanElement | null
    s: HTMLSpanElement | null
    d: HTMLSpanElement | null
  }>({ w: null, a: null, s: null, d: null })

  const handleKeysVisual = useMemo(
    () => (keys: DriveKeys) => {
      const setActive = (el: HTMLSpanElement | null, active: boolean, accent: 'red' | 'lime') => {
        if (!el) return
        el.dataset.active = active ? accent : 'off'
      }
      setActive(keyRefs.current.w, keys.w, 'lime')
      setActive(keyRefs.current.s, keys.s, 'red')
      setActive(keyRefs.current.a, keys.a, 'lime')
      setActive(keyRefs.current.d, keys.d, 'lime')
    },
    [],
  )

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    const unsubWorld = subscribeWorldActive(setWorldActive)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      unsubWorld()
    }
  }, [])

  const streakCount = Math.round((mobile ? 90 : 220) * qualityScale)

  const keyCapClass =
    'inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-black/55 font-mono text-[10px] font-semibold text-white/70 transition-colors duration-100 data-[active=lime]:border-[var(--color-f1-lime)] data-[active=lime]:bg-[var(--color-f1-lime)]/20 data-[active=lime]:text-[var(--color-f1-lime)] data-[active=red]:border-[var(--color-f1-red)] data-[active=red]:bg-[var(--color-f1-red)]/25 data-[active=red]:text-white'

  return (
    <>
      <div
        aria-hidden="true"
        style={{ opacity: 'var(--world-opacity, 0)' }}
        className="pointer-events-none fixed inset-0 z-[var(--z-world)] bg-[var(--color-carbon-950)] transition-opacity duration-150"
      >
        <Canvas
          dpr={[1, dpr]}
          frameloop={tabHidden || !worldActive ? 'never' : 'always'}
          camera={{ fov: 46, near: 0.1, far: 950 }}
          gl={{
            alpha: true,
            antialias: !mobile,
            powerPreference: 'high-performance',
            toneMapping: NeutralToneMapping,
            toneMappingExposure: 1.0,
          }}
        >
          <fog attach="fog" args={['#b8cde0', 260, 720]} />
          <ambientLight intensity={0.42} />
          <hemisphereLight args={['#dce8f8', '#2c3038', 0.65]} />
          <directionalLight position={[180, 220, 160]} intensity={1.45} color="#fffcf5" />

          <Suspense fallback={null}>
            <SkyboxDome />
          </Suspense>

          <Environment resolution={256} frames={1} environmentIntensity={0.75}>
            <Lightformer
              form="rect"
              intensity={2.2}
              color="#ffffff"
              scale={[24, 8, 1]}
              position={[0, 12, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.4}
              color="#eef4ff"
              scale={[20, 6, 1]}
              position={[0, 5, 14]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.1}
              color="#f8fafc"
              scale={[18, 5, 1]}
              position={[-14, 4, 0]}
              rotation={[0, Math.PI / 2, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.1}
              color="#f8fafc"
              scale={[18, 5, 1]}
              position={[14, 4, 0]}
              rotation={[0, -Math.PI / 2, 0]}
            />
          </Environment>

          <PerformanceMonitor
            onDecline={() => {
              setDpr(1)
              setQualityScale(0.6)
            }}
            onIncline={() => {
              setDpr(mobile ? 1 : 1.45)
              setQualityScale(1)
            }}
          />
          <Suspense fallback={null}>
            <AlbertParkCircuit />
          </Suspense>
          <TracksideProjectWalls curve={curve} />
          <SectorGates curve={curve} />
          <VelocityStreaks curve={curve} count={streakCount} />
          <Rb22FppSequence curve={curve} mobile={mobile} onKeysVisual={handleKeysVisual} />
        </Canvas>
      </div>

      {!mobile && worldActive && (
        <div
          aria-hidden="true"
          style={{ opacity: 'var(--world-opacity, 0)' }}
          className="pointer-events-none fixed bottom-5 left-5 z-[var(--z-hud)] hidden items-center gap-2.5 rounded-lg border border-white/10 bg-[#0a0a0a]/70 px-3 py-2 backdrop-blur-md transition-opacity duration-150 md:flex"
        >
          <div className="flex flex-col items-center gap-1">
            <span
              ref={(el) => {
                keyRefs.current.w = el
              }}
              className={keyCapClass}
            >
              W
            </span>
            <div className="flex items-center gap-1">
              <span
                ref={(el) => {
                  keyRefs.current.a = el
                }}
                className={keyCapClass}
              >
                A
              </span>
              <span
                ref={(el) => {
                  keyRefs.current.s = el
                }}
                className={keyCapClass}
              >
                S
              </span>
              <span
                ref={(el) => {
                  keyRefs.current.d = el
                }}
                className={keyCapClass}
              >
                D
              </span>
            </div>
          </div>
          <div className="flex flex-col font-mono text-[10px] leading-tight tracking-[0.08em] text-white/55">
            <span className="text-white/85">DRIVE</span>
            <span>R: CENTER</span>
          </div>
        </div>
      )}
    </>
  )
}
