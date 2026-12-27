import { Billboard } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { InstancedMesh, Object3D } from 'three'
import { TOY_REGISTRY, type ToyEntry, type ToyId } from '../../config/garageRegistry'
import { GARAGE_WALL_CONFIG } from '../../config/garageWall.config'
import { setGarageLabel } from '../../state/garageCursorLabel'
import {
  garageFlags,
  getGarageState,
  markEggFound,
  markToyFound,
  setGarageState,
  subscribeToyTrigger,
  useGarage,
} from '../../state/garageStore'

const PUFF_COUNT = 22

/** Optional muted WebAudio mechanical cue (only fires if user explicitly enabled doorSound/toolSound) */
function playMechanicalCue(kind: 'click' | 'clatter') {
  const s = getGarageState()
  if ((!s.doorSound && !GARAGE_WALL_CONFIG.toolSoundEnabled) || typeof window === 'undefined') {
    return
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = kind === 'click' ? 'triangle' : 'sawtooth'
    osc.frequency.setValueAtTime(kind === 'click' ? 920 : 640, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(kind === 'click' ? 280 : 190, ctx.currentTime + 0.06)
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.07)
    window.setTimeout(() => ctx.close(), 120)
  } catch {
    // Ignore autoplay blocks
  }
}

interface PuffBurstState {
  active: boolean
  age: number
  duration: number
  origin: [number, number, number]
  dir: [number, number, number]
  spread: number
  gravity: number
}

/**
 * Shared interactive "toy" system for all 13 secondary garage props.
 * Reuses the existing drag-vs-click guard (<6px, <300ms) and muted toy hover labels,
 * runs short GSAP micro-timelines (<1s) with per-toy cooldowns and instant reduced-motion fallbacks,
 * and never opens a panel, moves the camera, or touches the Mechanic's Checklist.
 */
export function GarageToys({ debug }: { debug: boolean }) {
  const scene = useThree((s) => s.scene)
  const { foundToys } = useGarage()
  const puffRef = useRef<InstancedMesh>(null)
  const downRef = useRef({ t: 0, x: 0, y: 0 })

  const runtimeRef = useRef({
    cooldowns: new Map<ToyId, number>(),
    timelines: new Map<ToyId, gsap.core.Timeline>(),
    basePos: new Map<string, { x: number; y: number; z: number; rx: number; ry: number; rz: number }>(),
    drawerStep: 0, // 0..4
    jackRaised: false,
    corkPeeled: false,
    signalTimer: null as number | null,
    corkTimer: null as number | null,
    dummy: new Object3D(),
    puff: {
      active: false,
      age: 99,
      duration: 1.0,
      origin: [0, 0, 0],
      dir: [0, 1, 0],
      spread: 0.7,
      gravity: 0.45,
    } as PuffBurstState,
  })

  const puffSeeds = useMemo(
    () =>
      Array.from({ length: PUFF_COUNT }, (_, i) => ({
        vx: (((i * 37) % 100) / 100 - 0.5) * 1.0,
        vy: 0.4 + (((i * 53) % 100) / 100) * 0.9,
        vz: (((i * 71) % 100) / 100 - 0.5) * 1.0,
        scale: 0.025 + (((i * 29) % 100) / 100) * 0.045,
      })),
    [],
  )

  const captureBase = useCallback((obj: Object3D) => {
    const map = runtimeRef.current.basePos
    if (!map.has(obj.name)) {
      map.set(obj.name, {
        x: obj.position.x,
        y: obj.position.y,
        z: obj.position.z,
        rx: obj.rotation.x,
        ry: obj.rotation.y,
        rz: obj.rotation.z,
      })
    }
    return map.get(obj.name)!
  }, [])

  /** Shared GSAP timeline runner: kills previous timeline for this toy, tracks for cleanup/pause */
  const runToyTimeline = useCallback((id: ToyId, build: (tl: gsap.core.Timeline) => void) => {
    const rt = runtimeRef.current
    rt.timelines.get(id)?.kill()
    const tl = gsap.timeline({
      onComplete: () => {
        if (rt.timelines.get(id) === tl) rt.timelines.delete(id)
      },
    })
    build(tl)
    rt.timelines.set(id, tl)
  }, [])

  const triggerToy = useCallback(
    (entry: ToyEntry) => {
      const rt = runtimeRef.current
      const now = performance.now()
      const last = rt.cooldowns.get(entry.id) ?? 0
      if (now - last < entry.cooldownMs) return
      rt.cooldowns.set(entry.id, now)

      markToyFound(entry.id)
      // Preserve existing easter-egg discovery credit for the original 3 props
      if (entry.id === 'toy-extinguisher') markEggFound('egg-extinguisher')
      else if (entry.id === 'toy-wrench') markEggFound('egg-wrench')
      else if (entry.id === 'toy-toolbox') markEggFound('egg-crates')

      const reduced = garageFlags.reduceMotion

      switch (entry.reaction) {
        case 'clockToggle': {
          const cur = getGarageState().clockModeOverride ?? GARAGE_WALL_CONFIG.clockMode
          const next = cur === 'digital' ? 'analog' : 'digital'
          setGarageState({ clockModeOverride: next })
          // Toggle GLB WallClock_00..03 visibility in-place
          for (let i = 0; i < 4; i += 1) {
            const c = scene.getObjectByName(`WallClock_0${i}`)
            if (c) c.visible = next === 'analog'
          }
          break
        }

        case 'drillSpin': {
          const drill = scene.getObjectByName('Drill_00')
          if (!drill) break
          const base = captureBase(drill)
          if (reduced) {
            setGarageLabel('Drill: 2,400 RPM', 'toy')
            window.setTimeout(() => setGarageLabel(null), 1100)
            break
          }
          runToyTimeline(entry.id, (tl) => {
            tl.to(drill.rotation, { z: base.rz + 0.14, duration: 0.05, yoyo: true, repeat: 9, ease: 'sine.inOut' }, 0)
            tl.to(drill.position, { y: base.y + 0.015, duration: 0.06, yoyo: true, repeat: 7, ease: 'sine.inOut' }, 0)
            tl.set(drill.rotation, { z: base.rz })
            tl.set(drill.position, { y: base.y })
          })
          break
        }

        case 'sprayPuff': {
          const cans = ['LubeSpray_00', 'LubeSpray_01', 'LubeSpray_02']
            .map((n) => scene.getObjectByName(n))
            .filter((o): o is Object3D => Boolean(o))
          if (reduced) {
            setGarageLabel('Pssshht!', 'toy')
            window.setTimeout(() => setGarageLabel(null), 900)
            break
          }
          rt.puff = {
            active: true,
            age: 0,
            duration: 0.72,
            origin: [-4.72, 1.24, 0.25],
            dir: [0.85, 0.35, 0],
            spread: 0.45,
            gravity: 0.08,
          }
          if (cans.length > 0) {
            const bases = cans.map((c) => captureBase(c))
            runToyTimeline(entry.id, (tl) => {
              cans.forEach((c, idx) => {
                tl.to(c.rotation, { z: bases[idx].rz - 0.12, duration: 0.12, yoyo: true, repeat: 3, ease: 'power1.inOut' }, 0)
                tl.set(c.rotation, { z: bases[idx].rz })
              })
            })
          }
          break
        }

        case 'headphoneBob': {
          const radio = scene.getObjectByName('PROP_radioBox')
          if (!radio) break
          const base = captureBase(radio)
          if (reduced) {
            setGarageLabel('Pit Radio: ♪', 'toy')
            window.setTimeout(() => setGarageLabel(null), 1000)
            break
          }
          runToyTimeline(entry.id, (tl) => {
            tl.to(radio.rotation, { x: base.rx + 0.14, duration: 0.22, yoyo: true, repeat: 7, ease: 'sine.inOut' }, 0)
            tl.to(radio.position, { y: base.y + 0.025, duration: 0.22, yoyo: true, repeat: 7, ease: 'sine.inOut' }, 0)
            tl.set(radio.rotation, { x: base.rx })
            tl.set(radio.position, { y: base.y })
          })
          break
        }

        case 'drawerCycle': {
          // Sequential drawer open 1..4 on ToolChest_01..04, then all shut on 5th click
          const drawers = ['ToolChest_01', 'ToolChest_02', 'ToolChest_03', 'ToolChest_04']
            .map((n) => scene.getObjectByName(n))
            .filter((o): o is Object3D => Boolean(o))
          if (!drawers.length) break
          const bases = drawers.map((d) => captureBase(d))
          rt.drawerStep = (rt.drawerStep + 1) % (drawers.length + 1)
          const step = rt.drawerStep

          if (reduced) {
            drawers.forEach((d, idx) => {
              d.position.x = bases[idx].x + (idx < step ? 0.18 : 0)
            })
            break
          }
          runToyTimeline(entry.id, (tl) => {
            drawers.forEach((d, idx) => {
              const targetX = bases[idx].x + (idx < step ? 0.18 : 0)
              tl.to(d.position, { x: targetX, duration: 0.32, ease: 'power2.out' }, idx * 0.04)
            })
          })
          break
        }

        case 'tyreRoll': {
          const rack = scene.getObjectByName('PROP_tireRack')
          if (!rack) break
          const base = captureBase(rack)
          if (reduced) {
            setGarageLabel('Soft compound ready', 'toy')
            window.setTimeout(() => setGarageLabel(null), 1000)
            break
          }
          runToyTimeline(entry.id, (tl) => {
            tl.to(rack.position, { z: base.z - 0.16, duration: 0.34, ease: 'power2.out' }, 0)
            tl.to(rack.rotation, { z: base.rz - 0.04, duration: 0.17, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0)
            tl.to(rack.position, { z: base.z, duration: 0.45, ease: 'bounce.out' }, 0.34)
            tl.set(rack.rotation, { z: base.rz })
          })
          break
        }

        case 'jackToggle': {
          const parts = ['JackStand_01', 'JackStand_02', 'JackStand_03', 'JackStand_04']
            .map((n) => scene.getObjectByName(n))
            .filter((o): o is Object3D => Boolean(o))
          if (!parts.length) break
          const bases = parts.map((p) => captureBase(p))
          rt.jackRaised = !rt.jackRaised
          const lift = rt.jackRaised ? 0.14 : 0
          playMechanicalCue('click')

          if (reduced) {
            parts.forEach((p, idx) => {
              p.position.y = bases[idx].y + lift
            })
            break
          }
          runToyTimeline(entry.id, (tl) => {
            parts.forEach((p, idx) => {
              tl.to(p.position, { y: bases[idx].y + lift, duration: 0.42, ease: 'power2.inOut' }, 0)
            })
          })
          break
        }

        case 'foamPuff': {
          if (reduced) {
            setGarageLabel('Fire suppression OK', 'toy')
            window.setTimeout(() => setGarageLabel(null), 1000)
            break
          }
          rt.puff = {
            active: true,
            age: 0,
            duration: 1.1,
            origin: [2.92, 0.66, 0.05],
            dir: [-0.3, 1.0, 0.1],
            spread: 0.85,
            gravity: 0.45,
          }
          break
        }

        case 'wrenchFlip': {
          const wrench = scene.getObjectByName('WrenchComb_00')
          if (!wrench) break
          const base = captureBase(wrench)
          playMechanicalCue('clatter')
          if (reduced) {
            wrench.rotation.y += Math.PI * 0.5
            break
          }
          runToyTimeline(entry.id, (tl) => {
            tl.to(wrench.position, { y: base.y + 0.34, duration: 0.28, ease: 'power2.out' }, 0)
            tl.to(wrench.position, { y: base.y, duration: 0.36, ease: 'bounce.out' }, 0.28)
            tl.to(wrench.rotation, { x: base.rx + Math.PI * 2, y: base.ry + Math.PI * 3, duration: 0.62, ease: 'power2.out' }, 0)
            tl.set(wrench.rotation, { x: base.rx })
          })
          break
        }

        case 'stoolSpin': {
          const stool = scene.getObjectByName('Stool_00')
          if (!stool) break
          if (reduced) {
            stool.rotation.y += Math.PI * 0.5
            break
          }
          runToyTimeline(entry.id, (tl) => {
            tl.to(stool.rotation, { y: stool.rotation.y + Math.PI * 5, duration: 0.95, ease: 'power3.out' }, 0)
          })
          break
        }

        case 'signalCycle': {
          const cur = getGarageState().signalOverride
          const next: 'red' | 'green' | 'off' =
            cur === null ? 'green' : cur === 'green' ? 'off' : cur === 'off' ? 'red' : 'green'
          setGarageState({ signalOverride: next })
          if (rt.signalTimer) window.clearTimeout(rt.signalTimer)
          rt.signalTimer = window.setTimeout(() => {
            setGarageState({ signalOverride: null })
          }, 8000)
          break
        }

        case 'canWobble': {
          const cans = ['OilTin_00', 'OilTin_2_00', 'Jerrycan_00']
            .map((n) => scene.getObjectByName(n))
            .filter((o): o is Object3D => Boolean(o))
          if (!cans.length) break
          const bases = cans.map((c) => captureBase(c))
          if (reduced) {
            setGarageLabel('10W-60 Racing Oil', 'toy')
            window.setTimeout(() => setGarageLabel(null), 900)
            break
          }
          runToyTimeline(entry.id, (tl) => {
            cans.forEach((c, idx) => {
              const dir = idx % 2 === 0 ? 1 : -1
              tl.to(c.rotation, { z: bases[idx].rz + 0.14 * dir, duration: 0.1, ease: 'power1.out' }, idx * 0.04)
              tl.to(c.rotation, { z: bases[idx].rz - 0.08 * dir, duration: 0.12, ease: 'sine.inOut' }, idx * 0.04 + 0.1)
              tl.to(c.rotation, { z: bases[idx].rz, duration: 0.18, ease: 'power2.out' }, idx * 0.04 + 0.22)
            })
          })
          break
        }

        case 'corkPeel': {
          const wall = scene.getObjectByName('PROP_backLeftWall')
          rt.corkPeeled = !rt.corkPeeled
          const caption = GARAGE_WALL_CONFIG.corkboard.photo.caption || 'Garage Memories'
          if (rt.corkTimer) window.clearTimeout(rt.corkTimer)

          if (rt.corkPeeled) {
            setGarageLabel(`Pinned: ${caption}`, 'toy')
            rt.corkTimer = window.setTimeout(() => {
              rt.corkPeeled = false
              setGarageLabel(null)
              const board = wall?.getObjectByName('TOY_corkNote')
              if (board) gsap.to(board.rotation, { x: 0, duration: reduced ? 0 : 0.25 })
            }, 3500)
          } else {
            setGarageLabel(null)
          }

          const board = wall?.getObjectByName('TOY_corkNote')
          if (board) {
            if (reduced) {
              board.rotation.x = rt.corkPeeled ? -0.18 : 0
            } else {
              runToyTimeline(entry.id, (tl) => {
                tl.to(board.rotation, { x: rt.corkPeeled ? -0.22 : 0, duration: 0.28, ease: 'power2.out' })
              })
            }
          }
          break
        }
      }
    },
    [scene, captureBase, runToyTimeline],
  )

  // Listen for keyboard a11y triggers dispatched from GarageHubUI
  useEffect(() => {
    return subscribeToyTrigger((id) => {
      const entry = TOY_REGISTRY.find((t) => t.id === id)
      if (entry) triggerToy(entry)
    })
  }, [triggerToy])

  // Pause/stop any running toy timelines when tab is hidden & dispose all on unmount
  useEffect(() => {
    const rt = runtimeRef.current
    const onVisibility = () => {
      if (document.hidden) {
        rt.timelines.forEach((tl) => tl.pause())
      } else {
        rt.timelines.forEach((tl) => tl.resume())
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      rt.timelines.forEach((tl) => tl.kill())
      rt.timelines.clear()
      if (rt.signalTimer) window.clearTimeout(rt.signalTimer)
      if (rt.corkTimer) window.clearTimeout(rt.corkTimer)
    }
  }, [])

  // Short-lived instanced puff renderer (zero work when inactive)
  useFrame((_, delta) => {
    const mesh = puffRef.current
    const p = runtimeRef.current.puff
    if (!mesh) return
    if (!p.active) {
      if (mesh.visible) mesh.visible = false
      return
    }

    const dt = Math.min(delta, 0.05)
    p.age += dt
    if (p.age >= p.duration) {
      p.active = false
      mesh.visible = false
      return
    }

    mesh.visible = true
    const t = p.age
    const fade = Math.max(0, 1 - t / p.duration)
    const dummy = runtimeRef.current.dummy

    for (let i = 0; i < PUFF_COUNT; i += 1) {
      const seed = puffSeeds[i]
      dummy.position.set(
        p.origin[0] + (p.dir[0] + seed.vx * p.spread) * t,
        p.origin[1] + (p.dir[1] + seed.vy * p.spread) * t - p.gravity * t * t,
        p.origin[2] + (p.dir[2] + seed.vz * p.spread) * t,
      )
      dummy.scale.setScalar(Math.max(0.001, seed.scale * (0.6 + t * 1.8) * fade))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      {/* Shared short-lived instanced spray/foam puff (hidden & zero-cost when idle) */}
      <instancedMesh
        ref={puffRef}
        args={[undefined, undefined, PUFF_COUNT]}
        visible={false}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 7, 7]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.72} depthWrite={false} />
      </instancedMesh>

      {/* Hit volumes + dimmer undiscovered cue dots for all 13 secondary toy props */}
      {TOY_REGISTRY.map((entry) => {
        const box = entry.hitBoxes[0]
        const discovered = foundToys.includes(entry.id)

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
          triggerToy(entry)
        }

        return (
          <group key={entry.id}>
            <mesh
              name={box.name}
              position={box.center}
              onPointerDown={onDown}
              onPointerOver={(e) => {
                if (getGarageState().panelOpen) return
                e.stopPropagation()
                setGarageLabel(entry.label, 'toy')
              }}
              onPointerOut={() => setGarageLabel(null)}
              onClick={onClick}
            >
              <boxGeometry args={box.size} />
              <meshBasicMaterial
                color="#38bdf8"
                transparent
                opacity={debug ? 0.16 : 0}
                depthWrite={false}
              />
            </mesh>

            {/* Dimmer static cue dot (disappears permanently once discovered so it never competes with sections) */}
            {!discovered && (
              <group position={[box.center[0], box.center[1] + box.size[1] * 0.42, box.center[2]]}>
                <Billboard>
                  <mesh renderOrder={18}>
                    <circleGeometry args={[0.026, 14]} />
                    <meshBasicMaterial
                      color="#94a3b8"
                      transparent
                      opacity={0.34}
                      depthTest={false}
                      depthWrite={false}
                    />
                  </mesh>
                </Billboard>
              </group>
            )}
          </group>
        )
      })}
    </group>
  )
}
