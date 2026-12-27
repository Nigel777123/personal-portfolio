import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { InstancedMesh, Matrix4, Object3D } from 'three'
import { INTERACTIVE_REGISTRY, type EasterEggId } from '../../config/garageRegistry'
import { setGarageLabel } from '../../state/garageCursorLabel'
import { getGarageState, markEggFound } from '../../state/garageStore'

const FOAM_COUNT = 26
const EGG_ENTRIES = INTERACTIVE_REGISTRY.filter((e) => e.section === 'easter-egg')

/**
 * Interactive garage easter eggs (<100 lines each, zero audio):
 * - Fire extinguisher: short white foam-puff particle burst
 * - Pit wrench: floor spin with smooth deceleration
 * - Toolbox: damped spring wobble
 */
export function GarageEasterEggs({ debug }: { debug: boolean }) {
  const scene = useThree((s) => s.scene)
  const foamRef = useRef<InstancedMesh>(null)
  const downRef = useRef({ t: 0, x: 0, y: 0 })

  const stateRef = useRef({
    foamAge: 99,
    wrenchVel: 0,
    crateAge: 99,
    crateBaseRotZ: 0,
    crateBaseCaptured: false,
    dummy: new Object3D(),
    zeroMat: new Matrix4().makeScale(0, 0, 0),
  })

  const foamSeeds = useMemo(
    () =>
      Array.from({ length: FOAM_COUNT }, (_, i) => ({
        vx: (((i * 37) % 100) / 100 - 0.5) * 0.9,
        vy: 0.7 + (((i * 53) % 100) / 100) * 1.1,
        vz: (((i * 71) % 100) / 100 - 0.5) * 0.9,
        scale: 0.04 + (((i * 29) % 100) / 100) * 0.06,
      })),
    [],
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const s = stateRef.current

    // 1) Extinguisher foam-puff particle burst
    if (foamRef.current) {
      if (s.foamAge < 1.35) {
        foamRef.current.visible = true
        s.foamAge += dt
        const t = s.foamAge
        const fade = Math.max(0, 1 - t / 1.35)
        for (let i = 0; i < FOAM_COUNT; i += 1) {
          const seed = foamSeeds[i]
          s.dummy.position.set(
            2.92 + seed.vx * t,
            0.66 + seed.vy * t - 0.45 * t * t,
            0.05 + seed.vz * t,
          )
          const sc = seed.scale * (0.6 + t * 1.6) * fade
          s.dummy.scale.setScalar(Math.max(0.001, sc))
          s.dummy.updateMatrix()
          foamRef.current.setMatrixAt(i, s.dummy.matrix)
        }
        foamRef.current.instanceMatrix.needsUpdate = true
      } else if (foamRef.current.visible) {
        foamRef.current.visible = false
      }
    }

    // 2) Pit wrench spin
    if (s.wrenchVel > 0.05) {
      const wrench = scene.getObjectByName('WrenchComb_00')
      if (wrench) wrench.rotation.y += s.wrenchVel * dt
      s.wrenchVel *= Math.exp(-3.2 * dt)
    }

    // 3) Toolbox spring wobble
    if (s.crateAge < 1.1) {
      const box = scene.getObjectByName('Toolbox_00')
      if (box) {
        if (!s.crateBaseCaptured) {
          s.crateBaseRotZ = box.rotation.z
          s.crateBaseCaptured = true
        }
        s.crateAge += dt
        const wobble = Math.sin(s.crateAge * 26) * Math.exp(-s.crateAge * 4.5) * 0.22
        box.rotation.z = s.crateBaseRotZ + (s.crateAge >= 1.05 ? 0 : wobble)
      }
    }
  })

  const triggerEgg = (id: EasterEggId) => {
    markEggFound(id)
    if (id === 'egg-extinguisher') stateRef.current.foamAge = 0
    else if (id === 'egg-wrench') stateRef.current.wrenchVel = 18
    else if (id === 'egg-crates') stateRef.current.crateAge = 0
  }

  return (
    <group>
      {/* Foam puff instanced spheres (hidden until extinguisher is clicked) */}
      <instancedMesh
        ref={foamRef}
        args={[undefined, undefined, FOAM_COUNT]}
        visible={false}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#f1f5f9" transparent opacity={0.78} depthWrite={false} />
      </instancedMesh>

      {/* Hit boxes for each easter egg */}
      {EGG_ENTRIES.map((entry) => {
        const box = entry.hitBoxes[0]
        const eggId = entry.id as EasterEggId

        const onDown = (e: ThreeEvent<PointerEvent>) => {
          downRef.current = { t: performance.now(), x: e.clientX, y: e.clientY }
        }
        const onClick = (e: ThreeEvent<MouseEvent>) => {
          const g = getGarageState()
          if (g.mode === 'guided' || g.panelOpen) return
          const elapsed = performance.now() - downRef.current.t
          const dist = Math.hypot(e.clientX - downRef.current.x, e.clientY - downRef.current.y)
          if (dist >= 6 || elapsed >= 300) return
          e.stopPropagation()
          triggerEgg(eggId)
        }

        return (
          <mesh
            key={entry.id}
            name={box.name}
            position={box.center}
            onPointerDown={onDown}
            onPointerOver={(e) => {
              if (getGarageState().panelOpen) return
              e.stopPropagation()
              setGarageLabel(entry.label)
            }}
            onPointerOut={() => setGarageLabel(null)}
            onClick={onClick}
          >
            <boxGeometry args={box.size} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={debug ? 0.18 : 0}
              depthWrite={false}
            />
          </mesh>
        )
      })}
    </group>
  )
}
