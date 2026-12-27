import { lazy, Suspense, useEffect, useState } from 'react'
import { isWebGLAvailable } from '../../utils/webgl'

const TelemetryWorld3D = lazy(() => import('./TelemetryWorld3D'))

/**
 * Post-About 3D FPP world layer.
 * Lazily mounts the R3F WebGL canvas AFTER first paint so Hero & About load instantaneously.
 * Stays hidden and paused until the user scrolls past #about into #world-zone.
 */
export function WorldLayer({
  reduceEffects,
  onWorldReady,
}: {
  reduceEffects: boolean
  onWorldReady?: () => void
}) {
  const [canMount3D, setCanMount3D] = useState(false)
  const webglSupported = isWebGLAvailable()
  const use3D = !reduceEffects && webglSupported

  useEffect(() => {
    if (!use3D) {
      onWorldReady?.()
      return
    }
    // Defer 3D chunk hydration until after first paint for fast LCP
    let cancelled = false
    const schedule = () => {
      if (!cancelled) {
        setCanMount3D(true)
        onWorldReady?.()
      }
    }
    const id = window.setTimeout(schedule, 60)
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [use3D, onWorldReady])

  if (!use3D || !canMount3D) {
    return null
  }

  return (
    <Suspense fallback={null}>
      <TelemetryWorld3D />
    </Suspense>
  )
}
