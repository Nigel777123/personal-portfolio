import { useCallback, useRef, type MouseEvent } from 'react'

export function useMagnetic(strength = 0.14) {
  const ref = useRef<HTMLButtonElement | HTMLAnchorElement>(null)

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      const el = ref.current
      if (!el || typeof window === 'undefined') return
      if (
        window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return
      }
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left - rect.width / 2
      const y = e.clientY - rect.top - rect.height / 2
      el.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`
    },
    [strength],
  )

  const onMouseLeave = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.transform = 'translate3d(0px, 0px, 0)'
  }, [])

  return { ref, onMouseMove, onMouseLeave }
}
