import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import {
  Box3,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Vector3,
} from 'three'
import {
  GARAGE_FLOOR_Y,
  SCENE_LAYOUT,
} from '../../config/scene.layout'
import {
  applyF1CompoundsToTireRack,
  createCompoundLegendTexture,
} from '../../config/tyreCompounds'
import {
  garageRig,
  getGarageState,
} from '../../state/garageStore'
import type { ExperienceItem } from '../../types'

const HELMET_MODEL_URL = '/models/helmet.glb'
const RADIO_MODEL_URL = '/models/radio.glb'
const TIRE_RACK_MODEL_URL = '/models/tire_rack.glb'
useGLTF.preload(HELMET_MODEL_URL)
useGLTF.preload(RADIO_MODEL_URL)
useGLTF.preload(TIRE_RACK_MODEL_URL)

function preparePropModel(root: Object3D, maxAniso: number) {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    obj.castShadow = true
    obj.receiveShadow = true
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const m of mats) {
      if (m instanceof MeshStandardMaterial) {
        if (m.map) m.map.anisotropy = maxAniso
        if (m.normalMap) m.normalMap.anisotropy = maxAniso
        if (m.roughnessMap) m.roughnessMap.anisotropy = maxAniso
        m.envMapIntensity = Math.max(m.envMapIntensity, 1.15)
      }
    }
  })
}

function RedBullHelmetModel() {
  const { scene } = useGLTF(HELMET_MODEL_URL)
  const gl = useThree((s) => s.gl)

  const normalized = useMemo(() => {
    const clone = scene.clone(true)
    preparePropModel(clone, Math.min(8, gl.capabilities.getMaxAnisotropy()))
    clone.updateMatrixWorld(true)
    const box = new Box3().setFromObject(clone)
    const size = new Vector3()
    const center = new Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const scale = 0.38 / maxDim

    // Position so bottom rests cleanly at y = 0 and centered on X/Z
    const offsetX = -center.x * scale
    const offsetY = -box.min.y * scale
    const offsetZ = -center.z * scale

    return { clone, scale, offset: [offsetX, offsetY, offsetZ] as [number, number, number] }
  }, [scene, gl])

  return (
    <group rotation={[0, Math.PI, 0]}>
      <primitive object={normalized.clone} scale={normalized.scale} position={normalized.offset} />
    </group>
  )
}

function TeamRadioModel() {
  const { scene } = useGLTF(RADIO_MODEL_URL)
  const gl = useThree((s) => s.gl)

  const normalized = useMemo(() => {
    const clone = scene.clone(true)
    preparePropModel(clone, Math.min(8, gl.capabilities.getMaxAnisotropy()))
    clone.updateMatrixWorld(true)
    const box = new Box3().setFromObject(clone)
    const size = new Vector3()
    const center = new Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const scale = 0.48 / maxDim

    const offsetX = -center.x * scale
    const offsetY = -box.min.y * scale
    const offsetZ = -center.z * scale

    return { clone, scale, offset: [offsetX, offsetY, offsetZ] as [number, number, number] }
  }, [scene, gl])

  return (
    <primitive object={normalized.clone} scale={normalized.scale} position={normalized.offset} />
  )
}

function TireRackModel() {
  const { scene } = useGLTF(TIRE_RACK_MODEL_URL)
  const gl = useThree((s) => s.gl)
  const legendTex = useMemo(() => createCompoundLegendTexture(), [])

  const normalized = useMemo(() => {
    const clone = scene.clone(true)
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
    preparePropModel(clone, maxAniso)
    const disposeCompounds = applyF1CompoundsToTireRack(clone, maxAniso)
    clone.updateMatrixWorld(true)
    const box = new Box3().setFromObject(clone)
    const size = new Vector3()
    const center = new Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const scale = 1.88 / maxDim

    // Flush back edge to x = 0 (so it sits cleanly in front of the left wall with zero clipping),
    // bottom flush to y = 0, centered on Z.
    const offsetX = -box.min.x * scale
    const offsetY = -box.min.y * scale
    const offsetZ = -center.z * scale

    return {
      clone,
      scale,
      offset: [offsetX, offsetY, offsetZ] as [number, number, number],
      disposeCompounds,
    }
  }, [scene, gl])

  useEffect(() => {
    return () => {
      normalized.disposeCompounds()
      legendTex.dispose()
    }
  }, [normalized, legendTex])

  return (
    <group>
      <primitive object={normalized.clone} scale={normalized.scale} position={normalized.offset} />
      {/* Tiny mono compound key plate ("S · M · H · I · W") mounted flush on the rack frame */}
      <mesh position={[0.52, 1.48, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.26, 0.065]} />
        <meshStandardMaterial map={legendTex} roughness={0.45} metalness={0.3} />
      </mesh>
    </group>
  )
}

export function getExperienceCompound(item: ExperienceItem, index: number): {
  label: string
  color: string
  isActive: boolean
} {
  const isActive = /present/i.test(item.period)
  if (isActive) return { label: 'SOFT', color: '#e10600', isActive: true }
  const palette = [
    { label: 'MEDIUM', color: '#facc15' },
    { label: 'HARD', color: '#f4f4f5' },
    { label: 'INTER', color: '#22c55e' },
    { label: 'WET', color: '#38bdf8' },
  ]
  return { ...palette[index % palette.length], isActive: false }
}

/** Soft radial contact-shadow / AO decal texture so grounded objects visibly sit on the floor */
function createContactShadowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122)
  grad.addColorStop(0, 'rgba(0,0,0,0.72)')
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

/**
 * Grounded, animated 3D props inside the pit garage driven by `SCENE_LAYOUT`, `getProjects()`,
 * and `getExperience()`. Every prop mounts cleanly to the floor, a bench top, or a wall, and
 * owns a named `ANCHOR_*` child empty for 3D-to-screen hotspot projection.
 */
export function GarageProps() {
  const helmetRef = useRef<Group>(null)
  const lockerDoorRef = useRef<Group>(null)
  const radioRef = useRef<Group>(null)
  const carShadowRef = useRef<Mesh>(null)

  const shadowTex = useMemo(() => createContactShadowTexture(), [])
  useEffect(() => () => shadowTex.dispose(), [shadowTex])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const g = getGarageState()
    const k = Math.min(1, dt * 6)

    // 1) About: Helmet turns toward camera & locker door swings open
    if (helmetRef.current) {
      const targetRotY = g.active === 'about' ? -0.85 : 0.15
      helmetRef.current.rotation.y += (targetRotY - helmetRef.current.rotation.y) * k
    }
    if (lockerDoorRef.current) {
      const targetDoorY = g.active === 'about' ? -1.25 : 0
      lockerDoorRef.current.rotation.y += (targetDoorY - lockerDoorRef.current.rotation.y) * k
    }

    // 2) Contact: Team radio headset turns smoothly toward camera when focused
    if (radioRef.current) {
      const targetRadioY = g.active === 'contact' ? Math.PI * 0.28 : Math.PI * 0.45
      radioRef.current.rotation.y += (targetRadioY - radioRef.current.rotation.y) * k
    }

    // 3) Sync under-car contact shadow decal to the live RB22 drive-in position
    if (carShadowRef.current) {
      carShadowRef.current.position.x = garageRig.carX
      carShadowRef.current.position.y = -garageRig.carZ
      carShadowRef.current.rotation.z = -garageRig.carRotY
    }
  })

  return (
    <group>
      {/* GROUNDED CONTACT SHADOW / AO DECALS (y = floor + 2mm) */}
      <group position={[0, GARAGE_FLOOR_Y + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {/* Under RB22 car (tracks live drive-in transform) */}
        <mesh
          ref={carShadowRef}
          position={[garageRig.carX, -garageRig.carZ, 0]}
          rotation={[0, 0, -garageRig.carRotY]}
        >
          <planeGeometry args={[2.55, 5.85]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.85} />
        </mesh>
        {/* Under Driver locker */}
        <mesh position={[SCENE_LAYOUT.driverLocker.position[0], -SCENE_LAYOUT.driverLocker.position[2], 0]}>
          <planeGeometry args={[0.85, 0.85]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.7} />
        </mesh>
      </group>

      {/* 1) ABOUT: Helmet on stand (resting on DrawerBench_R top y=0.997) */}
      <group name="PROP_helmetStand" position={SCENE_LAYOUT.helmetStand.position}>
        <object3D name="ANCHOR_helmet_about" position={[0, 0.44, 0]} />
        {/* Stand base plate flush on bench */}
        <mesh position={[0, 0.015, 0]}>
          <cylinderGeometry args={[0.11, 0.12, 0.03, 20]} />
          <meshStandardMaterial color="#18181e" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.032, 0.045, 0.22, 16]} />
          <meshStandardMaterial color="#1b1b22" metalness={0.85} roughness={0.3} />
        </mesh>
        <group ref={helmetRef} position={[0, 0.22, 0]}>
          <Suspense fallback={null}>
            <RedBullHelmetModel />
          </Suspense>
        </group>
      </group>

      {/* Driver locker grounded flush on floor (y = GARAGE_FLOOR_Y) */}
      <group
        name="PROP_driverLocker"
        position={SCENE_LAYOUT.driverLocker.position}
        rotation={SCENE_LAYOUT.driverLocker.rotation}
      >
        <mesh position={[0, 0.75, 0]}>
          <boxGeometry args={[0.46, 1.5, 0.46]} />
          <meshStandardMaterial color="#15171e" metalness={0.65} roughness={0.4} />
        </mesh>
        <group ref={lockerDoorRef} position={[-0.22, 0.75, 0.23]}>
          <mesh position={[0.22, 0, 0.015]}>
            <boxGeometry args={[0.44, 1.44, 0.03]} />
            <meshStandardMaterial color="#1d2029" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0.37, 0, 0.04]}>
            <boxGeometry args={[0.025, 0.18, 0.025]} />
            <meshStandardMaterial color="#e10600" emissive="#e10600" emissiveIntensity={0.4} />
          </mesh>
        </group>
      </group>

      {/* 4) CONTACT: Team Radio Earmuffs & Headset resting flush on DrawerBench_1 (y = 0.997) */}
      <group name="PROP_radioBox" position={SCENE_LAYOUT.radioBox.position}>
        <object3D name="ANCHOR_radio_contact" position={[0, 0.28, 0]} />
        <group ref={radioRef} rotation={[0, Math.PI * 0.45, 0]}>
          <Suspense fallback={null}>
            <TeamRadioModel />
          </Suspense>
        </group>
      </group>

      {/* 4b) SKILLS: Custom F1 Tire Rack replacing TireRack_00 along left wall */}
      <group
        name="PROP_tireRack"
        position={SCENE_LAYOUT.tireRack.position}
        rotation={SCENE_LAYOUT.tireRack.rotation}
      >
        <Suspense fallback={null}>
          <TireRackModel />
        </Suspense>
      </group>
    </group>
  )
}
