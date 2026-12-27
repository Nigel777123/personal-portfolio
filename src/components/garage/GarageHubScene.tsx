import {
  Billboard,
  Center,
  ContactShadows,
  Environment,
  Lightformer,
  PerformanceMonitor,
  useGLTF,
} from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ACESFilmicToneMapping,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  type Texture,
} from 'three'
import { DEFAULT_COLOR_GRADING } from '../../config/colorGrading'
import { GARAGE_WALL_CONFIG } from '../../config/garageWall.config'
import {
  detectInitialQualityTier,
  QUALITY_PRESETS,
  type QualityTier,
} from '../../config/qualityTiers'
import { GARAGE_FLOOR_Y, snapToFloor } from '../../config/scene.layout'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import { backToGarage, playIntro } from '../../state/garageActions'
import { garageFlags, garageRig, getGarageState, setGarageState, useGarage } from '../../state/garageStore'
import { fixRb22Materials } from '../../utils/fixRb22Materials'
import { GarageAtmosphere } from './GarageAtmosphere'
import { BackLeftGarageWall } from './BackLeftGarageWall'
import { CareerBoard3D } from './CareerBoard3D'
import { LivingRollerDoor } from './LivingRollerDoor'
import { GarageCameraRig } from './GarageCameraRig'
import {
  GarageDebugOverlay,
  GarageDebugSceneHelpers,
  isDebugMode,
  type ValidationRow,
} from './GarageDebugValidator'
import { GarageHotspots } from './GarageHotspots'
import { GaragePostProcessing } from './GaragePostProcessing'
import { GarageProps } from './GarageProps'
import { GarageToys } from './GarageToys'
import { SKILL_CATEGORIES } from './panels/SkillsPanel'

const GARAGE_MODEL_URL = '/models/f1_garage.glb'
const RB22_MODEL_URL = '/models/rb22.glb'

useGLTF.preload(GARAGE_MODEL_URL)
useGLTF.preload(RB22_MODEL_URL)

function applyTextureAnisotropy(mat: MeshStandardMaterial, maxAniso: number) {
  const textures: (Texture | null)[] = [
    mat.map,
    mat.normalMap,
    mat.roughnessMap,
    mat.metalnessMap,
    mat.aoMap,
    mat.emissiveMap,
  ]
  for (const tex of textures) {
    if (tex && tex.anisotropy < maxAniso) {
      tex.anisotropy = maxAniso
      tex.needsUpdate = true
    }
  }
}

function GarageBay({ onReady }: { onReady: () => void }) {
  const { scene: garageScene } = useGLTF(GARAGE_MODEL_URL)
  const { scene: carScene } = useGLTF(RB22_MODEL_URL)
  const gl = useThree((s) => s.gl)
  const { active, selectedSkillCategory } = useGarage()
  const carGroupRef = useRef<Group>(null)
  const noseLightRef = useRef<PointLight>(null)

  const garageClone = useMemo(() => {
    const cloned = garageScene.clone(true)
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
    const mat4 = new Matrix4()
    const zeroMat = new Matrix4().makeScale(0, 0, 0)

    cloned.traverse((obj) => {
      if (obj instanceof InstancedMesh) {
        let dirty = false
        for (let i = 0; i < obj.count; i += 1) {
          obj.getMatrixAt(i, mat4)
          const x = mat4.elements[12]
          const z = mat4.elements[14]
          if (x > -3.1 && x < -1.5 && z > 0.1 && z < 1.8) {
            obj.setMatrixAt(i, zeroMat)
            dirty = true
          }
        }
        if (dirty) obj.instanceMatrix.needsUpdate = true
        obj.castShadow = true
        obj.receiveShadow = true
      } else if (obj.name === 'WrenchRatchet_00') {
        snapToFloor(obj, GARAGE_FLOOR_Y)
      } else if (
        obj.name === 'TireRack_00' ||
        obj.name === 'Garage_BackDoor' ||
        (GARAGE_WALL_CONFIG.clockMode === 'digital' && obj.name.startsWith('WallClock_'))
      ) {
        obj.visible = false
      }

      if (obj instanceof Mesh) {
        const isShellOrFloor = obj.name === 'Garage_Shell' || obj.name === 'Garage_Floor'
        obj.castShadow = !isShellOrFloor
        obj.receiveShadow = true

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (!(m instanceof MeshStandardMaterial)) continue
          applyTextureAnisotropy(m, maxAniso)

          if (m.name === 'mounted_fluorescent_lights_glass') {
            m.color = new Color('#ffffff')
            m.emissive = new Color('#eef6ff')
            m.emissiveIntensity = 2.4
            m.toneMapped = false
          } else if (m.name === 'GAR_Floor_Epoxy') {
            m.roughness = Math.min(m.roughness, 0.36)
            m.envMapIntensity = 1.2
          } else if (/metal|alumnum|screw|rim|cabinet|toolbox|chest|wrench/i.test(m.name)) {
            m.envMapIntensity = 1.35
          } else {
            m.envMapIntensity = 0.9
          }
        }
      }
    })
    return cloned
  }, [garageScene, gl])

  const carClone = useMemo(() => {
    const cloned = carScene.clone(true)
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
    fixRb22Materials(cloned)
    cloned.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m instanceof MeshStandardMaterial) {
            applyTextureAnisotropy(m, maxAniso)
            m.envMapIntensity = Math.max(m.envMapIntensity, 1.25)
          }
        }
      }
    })
    return cloned
  }, [carScene, gl])

  const rearLightMatRef = useRef<MeshStandardMaterial | null>(null)
  const frontLedMatRef = useRef<MeshStandardMaterial | null>(null)
  useEffect(() => {
    let foundRear: MeshStandardMaterial | null = null
    let foundLed: MeshStandardMaterial | null = null
    carClone.traverse((o) => {
      if (!(o instanceof Mesh) || !o.material) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of mats) {
        if (!(m instanceof MeshStandardMaterial)) continue
        if (!foundRear && m.name === 'rear_light_2.007') foundRear = m
        if (!foundLed && m.name === 'clearled.003') foundLed = m
      }
    })
    rearLightMatRef.current = foundRear
    frontLedMatRef.current = foundLed
  }, [carClone])

  useEffect(() => {
    onReady()
  }, [onReady])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const k = Math.min(1, dt * 5.5)

    // 1) RB22 live drive-in transform + subtle engine idle micro-vibration & braking pitch
    if (carGroupRef.current) {
      const t = state.clock.elapsedTime
      const idleVib = !garageFlags.reduceMotion
        ? Math.sin(t * 42) * 0.0009 + Math.cos(t * 67) * 0.0006
        : 0
      carGroupRef.current.position.x = garageRig.carX
      carGroupRef.current.position.z = garageRig.carZ
      const targetY = GARAGE_FLOOR_Y + idleVib
      carGroupRef.current.position.y += (targetY - carGroupRef.current.position.y) * 0.35
      carGroupRef.current.rotation.y = garageRig.carRotY
      carGroupRef.current.rotation.x = garageRig.carPitch
    }

    // 2) Approach nose light + clearled.003 + rear brake-light ramp
    if (noseLightRef.current) {
      noseLightRef.current.intensity = garageRig.carLights * 9.5
    }
    const frontLed = frontLedMatRef.current
    if (frontLed) {
      frontLed.emissiveIntensity = 0.2 + garageRig.carLights * 2.4
    }
    const rearMat = rearLightMatRef.current
    if (rearMat) {
      const targetIntensity = 0.25 + garageRig.lightsOn * 2.6
      rearMat.emissiveIntensity += (targetIntensity - rearMat.emissiveIntensity) * k
    }
  })

  return (
    <group>
      {/* Real-world 1:1 scale F1 pit garage (floor y=0.005, bay x∈[-5.05, 3.1], z∈[-4.43, 5.41]) */}
      <primitive object={garageClone} />

      {/* RB22 parked / driven in via garageRig.carX/Z/RotY/Pitch */}
      <group
        ref={carGroupRef}
        name="PROP_car"
        position={[garageRig.carX, GARAGE_FLOOR_Y, garageRig.carZ]}
        rotation={[garageRig.carPitch, garageRig.carRotY, 0]}
      >
        <Center top>
          <primitive object={carClone} />
        </Center>
        {/* Subtle front nose approach glow during drive-in (0 intensity when parked) */}
        <pointLight
          ref={noseLightRef}
          position={[0, 0.45, 2.75]}
          intensity={0}
          distance={6.5}
          decay={2}
          color="#f8fbff"
        />
      </group>

      {/* Skills station anchor & category markers mounted on custom tire rack (left wall) */}
      <object3D name="ANCHOR_tire_rack_skills" position={[-4.05, 1.15, 2.95]} />
      {active === 'skills' &&
        SKILL_CATEGORIES.map((cat) => {
          const isSel = selectedSkillCategory === cat.id
          return (
            <group
              key={cat.id}
              position={cat.worldOffset}
              onClick={(e) => {
                e.stopPropagation()
                setGarageState({ selectedSkillCategory: cat.id })
              }}
            >
              <Billboard>
                <mesh renderOrder={25}>
                  <circleGeometry args={[isSel ? 0.12 : 0.09, 24]} />
                  <meshBasicMaterial
                    color={isSel ? '#d4ff00' : '#e10600'}
                    depthTest={false}
                    toneMapped={false}
                  />
                </mesh>
                <mesh renderOrder={24}>
                  <ringGeometry args={[0.14, 0.18, 28]} />
                  <meshBasicMaterial
                    color={isSel ? '#d4ff00' : '#ffffff'}
                    transparent
                    opacity={0.75}
                    depthTest={false}
                    toneMapped={false}
                  />
                </mesh>
              </Billboard>
            </group>
          )
        })}

      <GarageProps />
    </group>
  )
}

/**
 * The explorable garage hub scene. The canvas only receives pointer events in Explore mode
 * (look-around + hotspot clicks); during the intro and guided tour the page scrolls normally.
 * The canvas is aria-hidden: every hotspot has a real focusable DOM twin in GarageHubUI.
 */
export default function GarageHubScene({ active }: { active: boolean }) {
  const { reduceEffects } = useReduceEffects()
  const debug = useMemo(() => isDebugMode(), [])
  const [tier, setTier] = useState<QualityTier>(() => detectInitialQualityTier(reduceEffects))
  const [loaded, setLoaded] = useState(false)
  const [tabHidden, setTabHidden] = useState(false)
  const [debugRows, setDebugRows] = useState<ValidationRow[]>([])
  const { mode } = useGarage()
  const handleDebugReport = useCallback((rows: ValidationRow[]) => setDebugRows(rows), [])

  const effectiveTier: QualityTier = reduceEffects ? 'low' : tier
  const preset = QUALITY_PRESETS[effectiveTier]

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const handleReady = useMemo(
    () => () => {
      setLoaded(true)
      setGarageState({ ready: true })
      playIntro()
    },
    [],
  )

  const interactiveCanvas = mode !== 'guided'

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 z-0 overflow-hidden bg-[var(--color-carbon-950)] select-none ${
        interactiveCanvas ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={{ touchAction: mode === 'explore' ? 'none' : 'pan-y' }}
    >
      <div
        className={`h-full w-full transition-opacity duration-700 ease-out ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <Canvas
          shadows={preset.shadows}
          dpr={preset.dpr}
          frameloop={tabHidden || !active ? 'never' : 'always'}
          onPointerMissed={() => {
            const g = getGarageState()
            if (g.mode === 'explore' && g.panelOpen && !g.flying) {
              backToGarage()
            }
          }}
          camera={{ position: [-1.95, 1.42, 4.05], fov: 45, near: 0.05, far: 80 }}
          gl={{
            alpha: false,
            antialias: preset.antialias,
            powerPreference: 'high-performance',
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: DEFAULT_COLOR_GRADING.exposure,
          }}
        >
          <color attach="background" args={['#08090c']} />
          <fog attach="fog" args={['#08090c', 12, 26]} />

          {/* Studio F1 pit-bay lighting: overhead shadow key + soft fill + subtle red/cool rim */}
          <ambientLight intensity={0.28} color="#d8e2f0" />
          <hemisphereLight args={['#eef5ff', '#12151c', 0.55]} />
          <spotLight
            position={[0.5, 4.05, 1.4]}
            angle={0.76}
            penumbra={0.8}
            intensity={36}
            distance={15}
            decay={2}
            color="#fbfdff"
            castShadow={preset.shadows}
            shadow-mapSize-width={preset.shadowMapSize}
            shadow-mapSize-height={preset.shadowMapSize}
            shadow-camera-near={0.5}
            shadow-camera-far={14}
            shadow-bias={-0.00015}
            shadow-normalBias={0.025}
          />
          <spotLight
            position={[-1.4, 3.9, -2.1]}
            angle={0.82}
            penumbra={0.85}
            intensity={22}
            distance={14}
            decay={2}
            color="#eef4ff"
          />
          <spotLight
            position={[-3.8, 2.35, 1.6]}
            angle={0.62}
            penumbra={0.9}
            intensity={8.5}
            distance={12}
            color="#e10600"
          />
          <spotLight
            position={[2.6, 2.5, 1.4]}
            angle={0.65}
            penumbra={0.95}
            intensity={4.2}
            distance={11}
            color="#dbeafe"
          />

          <Environment resolution={512} frames={1} environmentIntensity={1.0}>
            {/* Overhead F1 pit-bay softbox ceiling banks */}
            <Lightformer
              form="rect"
              intensity={3.6}
              color="#f8fbff"
              scale={[0.9, 6.8, 1]}
              position={[-1.3, 3.6, -0.4]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={3.6}
              color="#f8fbff"
              scale={[0.9, 6.8, 1]}
              position={[1.1, 3.6, -0.4]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={2.4}
              color="#ffffff"
              scale={[4.5, 0.7, 1]}
              position={[-0.2, 3.7, 2.8]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            {/* Subtle F1 red left-wall reflection strip */}
            <Lightformer
              form="rect"
              intensity={1.8}
              color="#e10600"
              scale={[6.5, 1.4, 1]}
              position={[-4.8, 1.7, 0.2]}
              rotation={[0, Math.PI / 2, 0]}
            />
            {/* Cool studio right-wall reflection fill */}
            <Lightformer
              form="rect"
              intensity={1.7}
              color="#dceaff"
              scale={[6.5, 1.8, 1]}
              position={[3.2, 1.9, 0]}
              rotation={[0, -Math.PI / 2, 0]}
            />
            {/* Back-wall bounce card */}
            <Lightformer
              form="rect"
              intensity={1.1}
              color="#c8d8f0"
              scale={[7, 2.4, 1]}
              position={[-0.9, 2.0, -4.5]}
            />
          </Environment>

          {/* Baked soft ambient-occlusion contact shadows on the floor (frames=1 -> zero per-frame cost) */}
          {preset.tier !== 'low' && (
            <ContactShadows
              position={[-0.8, GARAGE_FLOOR_Y + 0.002, 0.1]}
              opacity={0.62}
              scale={12}
              blur={1.85}
              far={3.2}
              resolution={preset.tier === 'high' ? 512 : 256}
              frames={1}
              color="#020305"
            />
          )}

          <PerformanceMonitor
            onDecline={() => {
              setTier((prev) => (prev === 'high' ? 'medium' : 'low'))
            }}
            onIncline={() => {
              if (!reduceEffects) {
                setTier((prev) => (prev === 'low' ? 'medium' : 'high'))
              }
            }}
          />

          <Suspense fallback={null}>
            <GarageBay onReady={handleReady} />
            <CareerBoard3D preset={preset} />
            <LivingRollerDoor preset={preset} />
            <BackLeftGarageWall preset={preset} />
          </Suspense>

          <GarageAtmosphere preset={preset} />
          <GarageHotspots debug={debug} />
          <GarageToys debug={debug} />
          <GarageCameraRig />
          <Suspense fallback={null}>
            <GaragePostProcessing preset={preset} />
          </Suspense>
          {debug && loaded && <GarageDebugSceneHelpers onReport={handleDebugReport} />}
        </Canvas>
      </div>

      {/* Subtle CSS fallback vignette only on low tier (high/medium use real post-processing Vignette) */}
      {!preset.postProcessing && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 62%, rgba(6,7,10,0.42) 100%)',
          }}
        />
      )}

      {debug && <GarageDebugOverlay rows={debugRows} tier={effectiveTier} onChangeTier={setTier} />}

      {/* Cinematic scrims: strong on the left while the intro text is up, relaxed in Explore */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: mode === 'intro' ? 1 : 0.18,
          background:
            'linear-gradient(90deg, rgba(10,10,12,0.88) 0%, rgba(10,10,12,0.58) 38%, rgba(10,10,12,0.12) 68%, rgba(10,10,12,0.35) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40"
        style={{ background: 'linear-gradient(to top, var(--color-carbon-950) 0%, transparent 100%)' }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{ background: 'linear-gradient(to bottom, rgba(10,10,12,0.7) 0%, transparent 100%)' }}
      />

      {!loaded && (
        <div className="pointer-events-none absolute right-5 bottom-6 z-10 hidden items-center gap-2 rounded-full border border-white/10 bg-black/65 px-3 py-1.5 font-mono-data text-[10px] uppercase text-zinc-300 backdrop-blur-md sm:inline-flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-f1-lime)]" />
          <span>PIT BAY 01 // LOADING GARAGE</span>
        </div>
      )}
    </div>
  )
}

// Read by the rig/hotspots; kept next to the scene so it is set before first frame
if (typeof window !== 'undefined') {
  garageFlags.coarsePointer =
    window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches
}
