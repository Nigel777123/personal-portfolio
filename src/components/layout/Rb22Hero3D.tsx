import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Center, useGLTF } from '@react-three/drei'
import { motion, useScroll, useTransform } from 'framer-motion'
import type { Group } from 'three'

function Rb22Model({ disabled }: { disabled: boolean }) {
  const { scene } = useGLTF('/models/rb22.glb')
  const groupRef = useRef<Group>(null)

  useFrame((state) => {
    const group = groupRef.current
    if (!group) return

    const maxHeroScroll = Math.max(1, window.innerHeight * 1.4)
    const progress = disabled ? 0 : Math.min(1, Math.max(0, window.scrollY / maxHeroScroll))

    // Car drives forward toward the viewer as you scroll
    const targetZ = -2.2 + progress * 4.4
    const targetY = -0.55 + progress * 0.15
    const targetScale = 1.05 + progress * 0.45

    // Subtle 3/4 angle that turns slightly toward head-on, plus gentle mouse parallax
    const pointerX = disabled ? 0 : state.pointer.x * 0.12
    const pointerY = disabled ? 0 : state.pointer.y * 0.05
    const targetRotY = -0.55 + progress * 0.42 + pointerX
    const targetRotX = 0.06 - pointerY

    group.position.z += (targetZ - group.position.z) * 0.08
    group.position.y += (targetY - group.position.y) * 0.08
    group.rotation.y += (targetRotY - group.rotation.y) * 0.08
    group.rotation.x += (targetRotX - group.rotation.x) * 0.08
    const nextScale = group.scale.x + (targetScale - group.scale.x) * 0.08
    group.scale.setScalar(nextScale)
  })

  return (
    <group ref={groupRef} position={[0.4, -0.55, -2.2]} rotation={[0.06, -0.55, 0]} scale={1.05}>
      <Center>
        <primitive object={scene} />
      </Center>
    </group>
  )
}

/**
 * Scroll-driven 3D Red Bull RB22 hero overlay.
 * The car drives forward toward the camera on scroll, then fades out cleanly.
 */
export function Rb22Hero3D({ disabled }: { disabled: boolean }) {
  const { scrollYProgress } = useScroll()
  const opacity = useTransform(scrollYProgress, [0, 0.16, 0.28], [0.95, 1, 0])

  return (
    <motion.div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1,
        pointerEvents: 'none',
        opacity: disabled ? 0.9 : opacity,
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.6, 5.2], fov: 38 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[5, 8, 5]} intensity={2.2} color="#ffffff" />
        <spotLight position={[-6, 4, 2]} intensity={3} angle={0.5} penumbra={0.8} color="#ff392b" />
        <spotLight position={[6, 3, -3]} intensity={2.4} angle={0.5} penumbra={0.8} color="#38bdf8" />
        <Suspense fallback={null}>
          <Rb22Model disabled={disabled} />
        </Suspense>
      </Canvas>
    </motion.div>
  )
}

