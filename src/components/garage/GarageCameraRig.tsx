import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, PerspectiveCamera } from 'three'
import { EXPLORE_EYE_HEIGHT, resolveWalkPosition } from '../../config/garageCollision'
import { garageFlags, garageRig, getGarageState, setGarageState } from '../../state/garageStore'
import { scrollTelemetry } from '../../state/scrollTelemetry'

/** Look-around limits (radians): pitch -35° to +46° so the user can look up at the timing board */
const EXPLORE_LIMITS = { yaw: 2.35, pitchUp: 0.8, pitchDown: 0.61 }
const INTRO_LIMITS = { yaw: 0.7, pitchUp: 0.22, pitchDown: 0.3 }
const FOCUS_LIMITS = { yaw: 0.16, pitchUp: 0.1, pitchDown: 0.1 }

/** Interior clamp bounds so the camera never clips through walls, floor, ceiling, or doors */
const CAM_CLAMP = {
  minX: -4.6,
  maxX: 2.65,
  minY: 0.24,
  maxY: 3.55,
  minZ: -3.95,
  maxZ: 4.65,
} as const

function currentLimits() {
  const s = getGarageState()
  if (s.mode === 'explore' && s.active === 'overview') return EXPLORE_LIMITS
  if (s.mode === 'intro') return INTRO_LIMITS
  return FOCUS_LIMITS
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

/**
 * Unified camera rig for the Pit Garage:
 * - `intro` scroll sequence: dual CatmullRomCurve3 splines through all 6 shots.
 * - `explore` overview: click-drag look, optional Pointer Lock free look, wheel dolly,
 *   WASD/Arrow walking & strafing with AABB capsule sliding at 1.6m eye height, and pinch-to-move.
 * - `explore` focus: GSAP fly-to + subtle constrained look + panel view-offset.
 * Zero React state updates per frame.
 */
export function GarageCameraRig() {
  const gl = useThree((s) => s.gl)
  const keysRef = useRef({ w: false, s: false, a: false, d: false, left: false, right: false })

  const smooth = useMemo(() => ({ yaw: 0, pitch: 0, px: 0, py: 0 }), [])
  const quick = useMemo(
    () => ({
      yaw: gsap.quickTo(smooth, 'yaw', { duration: 0.48, ease: 'power3.out' }),
      pitch: gsap.quickTo(smooth, 'pitch', { duration: 0.48, ease: 'power3.out' }),
      px: gsap.quickTo(smooth, 'px', { duration: 0.85, ease: 'power2.out' }),
      py: gsap.quickTo(smooth, 'py', { duration: 0.85, ease: 'power2.out' }),
    }),
    [smooth],
  )

  // Drag-to-look, Pointer Lock free-look, Wheel dolly, Pinch-to-move & WASD/Arrow keys
  useEffect(() => {
    const el = gl.domElement
    let dragging = false
    let lastX = 0
    let lastY = 0
    let pinchDist: number | null = null

    const canWalk = () => {
      const g = getGarageState()
      return g.mode === 'explore' && g.active === 'overview' && !g.panelOpen && !g.flying
    }

    const onDown = (e: PointerEvent) => {
      const g = getGarageState()
      if (g.mode !== 'explore' || g.panelOpen) return
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
    }

    const onMove = (e: PointerEvent) => {
      const lim = currentLimits()

      // Pointer Lock free-look mode
      if (document.pointerLockElement === el && canWalk()) {
        garageRig.yaw = MathUtils.clamp(garageRig.yaw - e.movementX * 0.0024, -lim.yaw, lim.yaw)
        garageRig.pitch = MathUtils.clamp(
          garageRig.pitch - e.movementY * 0.0022,
          -lim.pitchDown,
          lim.pitchUp,
        )
        return
      }

      if (!dragging) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY

      garageRig.yaw = MathUtils.clamp(garageRig.yaw + dx * 0.0032, -lim.yaw, lim.yaw)
      // Allow vertical drag look on desktop, and on touch when in Explore mode (canvas touch-action: none)
      if (e.pointerType !== 'touch' || getGarageState().mode === 'explore') {
        garageRig.pitch = MathUtils.clamp(garageRig.pitch + dy * 0.0028, -lim.pitchDown, lim.pitchUp)
      }
    }

    const onUp = () => {
      dragging = false
    }

    const onWheel = (e: WheelEvent) => {
      if (!canWalk()) return
      e.preventDefault()
      // Scroll up/forward -> positive dolly along view direction
      const impulse = MathUtils.clamp(-e.deltaY * 0.006, -3.5, 3.5)
      garageRig.wheelDollyVel = MathUtils.clamp(garageRig.wheelDollyVel + impulse, -4.5, 4.5)
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!canWalk() || e.touches.length !== 2) {
        pinchDist = null
        return
      }
      e.preventDefault()
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      )
      if (pinchDist !== null) {
        garageRig.wheelDollyVel = MathUtils.clamp(
          garageRig.wheelDollyVel + (d - pinchDist) * 0.04,
          -3.5,
          3.5,
        )
      }
      pinchDist = d
    }
    const onTouchEnd = () => {
      pinchDist = null
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!canWalk() || isEditable(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const code = e.code
      if (code === 'KeyW' || code === 'ArrowUp') {
        keysRef.current.w = true
        if (code === 'ArrowUp') e.preventDefault()
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        keysRef.current.s = true
        if (code === 'ArrowDown') e.preventDefault()
      } else if (code === 'KeyA') {
        keysRef.current.a = true
      } else if (code === 'KeyD') {
        keysRef.current.d = true
      } else if (code === 'ArrowLeft') {
        keysRef.current.left = true
        e.preventDefault()
      } else if (code === 'ArrowRight') {
        keysRef.current.right = true
        e.preventDefault()
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code
      if (code === 'KeyW' || code === 'ArrowUp') keysRef.current.w = false
      else if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.s = false
      else if (code === 'KeyA') keysRef.current.a = false
      else if (code === 'KeyD') keysRef.current.d = false
      else if (code === 'ArrowLeft') keysRef.current.left = false
      else if (code === 'ArrowRight') keysRef.current.right = false
    }

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === el
      if (getGarageState().freeLook !== locked) {
        setGarageState({ freeLook: locked })
      }
    }

    const onBlur = () => {
      dragging = false
      keysRef.current = { w: false, s: false, a: false, d: false, left: false, right: false }
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('pointerlockchange', onPointerLockChange)

    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
    }
  }, [gl])

  useFrame((state, delta) => {
    const cam = state.camera
    if (!(cam instanceof PerspectiveCamera)) return
    const r = garageRig
    const g = getGarageState()
    const dt = Math.min(delta, 0.05)

    r.lightSweep *= 0.9

    const lim = currentLimits()

    // 2) Explore walking (WASD + wheel dolly + mobile move pills + Arrow rotate) with AABB sliding
    const exploringFree =
      g.mode === 'explore' && g.active === 'overview' && !g.panelOpen && !g.flying
    if (exploringFree) {
      const keys = keysRef.current
      if (keys.left) r.yaw = MathUtils.clamp(r.yaw + 1.35 * dt, -lim.yaw, lim.yaw)
      if (keys.right) r.yaw = MathUtils.clamp(r.yaw - 1.35 * dt, -lim.yaw, lim.yaw)

      const forwardInput = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) + r.mobileMoveDir
      const strafeInput = (keys.d ? 1 : 0) - (keys.a ? 1 : 0)
      const walkSpeed = 2.6

      // Current horizontal look direction
      const baseAz = Math.atan2(r.tx - r.px, r.tz - r.pz) + smooth.yaw
      const fwdX = Math.sin(baseAz)
      const fwdZ = Math.cos(baseAz)
      const rightX = -fwdZ
      const rightZ = fwdX

      const moveForward = forwardInput * walkSpeed * dt + r.wheelDollyVel * dt
      const moveStrafe = strafeInput * walkSpeed * 0.85 * dt

      if (Math.abs(moveForward) > 0.0001 || Math.abs(moveStrafe) > 0.0001) {
        const nextX = r.px + fwdX * moveForward + rightX * moveStrafe
        const nextZ = r.pz + fwdZ * moveForward + rightZ * moveStrafe
        const [resolvedX, resolvedZ] = resolveWalkPosition(r.px, r.pz, nextX, nextZ)
        const dX = resolvedX - r.px
        const dZ = resolvedZ - r.pz
        r.px = resolvedX
        r.pz = resolvedZ
        r.tx += dX
        r.tz += dZ
      }
      // Keep constant eye height 1.6m in explore overview
      r.py += (EXPLORE_EYE_HEIGHT - r.py) * Math.min(1, dt * 8)
    }
    // Exponential decay on wheel dolly velocity
    r.wheelDollyVel *= Math.exp(-7.5 * dt)
    if (Math.abs(r.wheelDollyVel) < 0.01) r.wheelDollyVel = 0

    // 3) Smooth look damping + subtle pointer parallax (disabled while panel is open or pointer locked)
    const parallax =
      !garageFlags.coarsePointer && !garageFlags.reduceMotion && !g.panelOpen && !g.freeLook ? 1 : 0
    quick.yaw(MathUtils.clamp(r.yaw, -lim.yaw, lim.yaw))
    quick.pitch(MathUtils.clamp(r.pitch, -lim.pitchDown, lim.pitchUp))
    quick.px(scrollTelemetry.pointerX * parallax)
    quick.py(scrollTelemetry.pointerY * parallax)

    const breathe =
      garageFlags.reduceMotion || g.mode === 'explore'
        ? 0
        : Math.sin(state.clock.elapsedTime * 0.6) * 0.01

    const yaw = MathUtils.clamp(smooth.yaw - smooth.px * 0.045, -lim.yaw - 0.05, lim.yaw + 0.05)
    const pitch = MathUtils.clamp(smooth.pitch - smooth.py * 0.025, -lim.pitchDown - 0.03, lim.pitchUp + 0.03)

    const cx = MathUtils.clamp(r.px, CAM_CLAMP.minX, CAM_CLAMP.maxX)
    const cy = MathUtils.clamp(r.py + breathe, CAM_CLAMP.minY, CAM_CLAMP.maxY)
    const cz = MathUtils.clamp(r.pz, CAM_CLAMP.minZ, CAM_CLAMP.maxZ)

    const dx = r.tx - cx
    const dy = r.ty - cy
    const dz = r.tz - cz
    const len = Math.max(0.001, Math.hypot(dx, dy, dz))
    const az = Math.atan2(dx, dz) + yaw
    const el = MathUtils.clamp(Math.asin(dy / len) + pitch, -1.2, 1.2)
    const cosEl = Math.cos(el)

    cam.position.set(cx, cy, cz)
    cam.lookAt(cx + Math.sin(az) * cosEl * len, cy + Math.sin(el) * len, cz + Math.cos(az) * cosEl * len)

    const w = state.size.width
    const h = state.size.height
    const sx = r.shiftX * w
    const sy = r.shiftY * h
    if (sx !== 0 || sy !== 0) {
      cam.setViewOffset(w, h, sx, sy, w, h)
    } else if (cam.view?.enabled) {
      cam.clearViewOffset()
    }

    if (Math.abs(cam.fov - r.fov) > 0.01) {
      cam.fov = r.fov
      cam.updateProjectionMatrix()
    }
  })

  return null
}
