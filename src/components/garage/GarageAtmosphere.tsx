import { MeshReflectorMaterial } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  Object3D,
  PointLight,
  SRGBColorSpace,
} from 'three'
import type { QualityPreset } from '../../config/qualityTiers'
import { GARAGE_BOUNDS, GARAGE_FLOOR_Y, GARAGE_WALLS, SCENE_LAYOUT } from '../../config/scene.layout'
import { garageRig } from '../../state/garageStore'

/** Painted pit-box bay markings decal (subtle white/red/lime lines around the RB22) */
function createPitBoxDecalTexture(): CanvasTexture {
  const W = 1024
  const H = 2048
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  ctx.clearRect(0, 0, W, H)

  // Outer pit-box perimeter lines
  ctx.strokeStyle = 'rgba(245,245,245,0.28)'
  ctx.lineWidth = 14
  ctx.strokeRect(48, 48, W - 96, H - 96)

  // F1 Red front stop-box markers
  ctx.fillStyle = 'rgba(225,6,0,0.68)'
  ctx.fillRect(48, 1620, 150, 26)
  ctx.fillRect(W - 198, 1620, 150, 26)

  // Volt-lime centre alignment tick
  ctx.fillStyle = 'rgba(212,255,0,0.55)'
  ctx.fillRect(W / 2 - 8, 1540, 16, 120)

  // Subtle bay stencil
  ctx.fillStyle = 'rgba(245,245,245,0.22)'
  ctx.font = '800 72px "JetBrains Mono", ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillText('BAY 01 // NF #19', W / 2, 1890)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

/**
 * Studio-grade garage atmosphere & surface layer:
 * - Polished concrete reflective floor (MeshReflectorMaterial on medium/high, plain on low)
 * - Painted pit-box floor markings around the car
 * - Volumetric additive light shafts near overhead/door gaps
 * - Instanced dust motes drifting through the shafts
 * - Sweeping front-wing light bar driven by Shot 2 (12-28% scroll)
 */
export function GarageAtmosphere({ preset }: { preset: QualityPreset }) {
  const sweepLightRef = useRef<PointLight>(null)
  const sweepStripRef = useRef<Object3D>(null)

  const pitDecalTex = useMemo(() => createPitBoxDecalTexture(), [])
  useEffect(() => () => pitDecalTex.dispose(), [pitDecalTex])

  useFrame((state) => {
    const t = state.clock.elapsedTime

    // Sweeping light bar glides across the front wing
    const sweep = garageRig.lightSweep
    if (sweepLightRef.current) {
      const sweepX = -1.6 + Math.sin(t * 1.4) * 1.6
      sweepLightRef.current.position.set(sweepX, 1.35, 1.45)
      sweepLightRef.current.intensity = sweep * 8.5
    }
    if (sweepStripRef.current) {
      sweepStripRef.current.visible = sweep > 0.05
      sweepStripRef.current.position.x = -1.6 + Math.sin(t * 1.4) * 1.6
    }
  })

  return (
    <group>
      {/* Glossy semi-transparent epoxy floor reflection overlay (preserves underlying GAR_Floor_Epoxy texture while reflecting the RB22 & LEDs) */}
      {preset.reflectorRes > 0 && (
        <mesh
          position={[-0.95, GARAGE_FLOOR_Y + 0.001, 0.45]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[8.0, 9.6]} />
          <MeshReflectorMaterial
            mirror={0.52}
            blur={[160, 48]}
            resolution={preset.reflectorRes}
            mixBlur={0.82}
            mixStrength={1.25}
            roughness={0.34}
            depthScale={0.5}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.3}
            color="#10131a"
            metalness={0.28}
            transparent
            opacity={0.46}
          />
        </mesh>
      )}

      {/* Painted pit-box bay markings around the RB22 */}
      <mesh
        position={[SCENE_LAYOUT.car.position[0], GARAGE_FLOOR_Y + 0.003, SCENE_LAYOUT.car.position[2]]}
        rotation={[-Math.PI / 2, 0, SCENE_LAYOUT.car.rotation[1]]}
      >
        <planeGeometry args={[2.9, 6.2]} />
        <meshBasicMaterial map={pitDecalTex} transparent depthWrite={false} opacity={0.9} />
      </mesh>

      {/* Grounded F1 Pit-Bay Overhead Steel Truss & Suspended Studio LED Light Rig (y = 3.88..4.20m) */}
      <group>
        {/* 3 transverse wall-to-wall structural ceiling I-beams */}
        {[-2.8, 0.2, 3.2].map((z) => {
          const spanX = GARAGE_WALLS.right.coord - GARAGE_WALLS.left.coord
          const midX = (GARAGE_WALLS.left.coord + GARAGE_WALLS.right.coord) * 0.5
          return (
            <group key={z} position={[midX, GARAGE_BOUNDS.maxY - 0.12, z]}>
              <mesh>
                <boxGeometry args={[spanX, 0.14, 0.12]} />
                <meshStandardMaterial color="#12141a" metalness={0.78} roughness={0.4} />
              </mesh>
              {/* Bottom flange */}
              <mesh position={[0, -0.075, 0]}>
                <boxGeometry args={[spanX, 0.025, 0.2]} />
                <meshStandardMaterial color="#1a1d26" metalness={0.82} roughness={0.34} />
              </mesh>
            </group>
          )
        })}

        {/* Subtle F1 red accent strip along the front ceiling beam */}
        <mesh
          position={[
            (GARAGE_WALLS.left.coord + GARAGE_WALLS.right.coord) * 0.5,
            GARAGE_BOUNDS.maxY - 0.19,
            3.29,
          ]}
        >
          <boxGeometry
            args={[GARAGE_WALLS.right.coord - GARAGE_WALLS.left.coord - 0.4, 0.024, 0.02]}
          />
          <meshStandardMaterial
            color="#e10600"
            emissive="#e10600"
            emissiveIntensity={0.85}
            metalness={0.4}
            roughness={0.4}
          />
        </mesh>

        {/* 2 longitudinal overhead light-rig rails + 6 recessed studio LED fixtures */}
        {[-2.15, 0.55].map((railX) => (
          <group key={railX} position={[railX, 0, 0]}>
            {/* Longitudinal rail suspended cleanly beneath the transverse beams */}
            <mesh position={[0, 3.92, 0.2]}>
              <boxGeometry args={[0.1, 0.07, 6.8]} />
              <meshStandardMaterial color="#151820" metalness={0.82} roughness={0.35} />
            </mesh>
            {/* Vertical suspension brackets tying rail into the 3 transverse beams */}
            {[-2.8, 0.2, 3.2].map((bz) => (
              <mesh key={bz} position={[0, 4.02, bz]}>
                <boxGeometry args={[0.06, 0.16, 0.06]} />
                <meshStandardMaterial color="#1c202a" metalness={0.85} roughness={0.32} />
              </mesh>
            ))}

            {/* 3 recessed aluminum LED light panels per rail */}
            {[-2.0, 0.35, 2.5].map((lz) => (
              <group key={lz} position={[0, 3.86, lz]}>
                {/* Anodized dark fixture housing */}
                <mesh>
                  <boxGeometry args={[0.38, 0.055, 1.55]} />
                  <meshStandardMaterial color="#161922" metalness={0.8} roughness={0.34} />
                </mesh>
                {/* Thin brushed aluminum bezel lip */}
                <mesh position={[0, -0.028, 0]}>
                  <boxGeometry args={[0.4, 0.012, 1.58]} />
                  <meshStandardMaterial color="#272c38" metalness={0.85} roughness={0.28} />
                </mesh>
                {/* Recessed cool-white LED diffuser facing downward */}
                <mesh position={[0, -0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.28, 1.44]} />
                  <meshBasicMaterial color="#f2f7ff" toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>
        ))}
      </group>

      {/* Sweeping Front-Wing Macro Light Bar (active during Shot 2) */}
      <pointLight
        ref={sweepLightRef}
        position={[0, 1.35, 1.45]}
        intensity={0}
        distance={6}
        decay={2}
        color="#f8fbff"
      />
      <mesh ref={sweepStripRef} position={[0, 2.2, 1.45]} visible={false}>
        <boxGeometry args={[0.08, 0.04, 1.4]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  )
}
