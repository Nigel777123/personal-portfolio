let cachedWebGLSupport: boolean | null = null

/** Detects whether WebGL is available in the current browser without leaking a context. */
export function isWebGLAvailable(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGLSupport = false
    return false
  }
  try {
    const canvas = document.createElement('canvas')
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')
    if (!gl) {
      cachedWebGLSupport = false
      return false
    }
    const loseExt = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')
    loseExt?.loseContext()
    cachedWebGLSupport = true
    return true
  } catch {
    cachedWebGLSupport = false
    return false
  }
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(max-width: 768px)').matches ||
    window.matchMedia('(pointer: coarse)').matches
  )
}

export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { deviceMemory?: number }
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4
  const lowMem = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4
  return lowCores || lowMem || isMobileViewport()
}
