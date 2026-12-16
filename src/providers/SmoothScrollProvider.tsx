import { cancelFrame, frame } from 'framer-motion'
import { ReactLenis, type LenisRef } from 'lenis/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { LENIS_OPTIONS } from '../config/lenis'

const NAVBAR_OFFSET = -84

/**
 * Global Lenis smooth scroll driven by Framer Motion's frame loop.
 * Also handles smooth anchor navigation with fixed-navbar offset.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<LenisRef>(null)

  useEffect(() => {
    function update(data: { timestamp: number }) {
      lenisRef.current?.lenis?.raf(data.timestamp)
    }

    frame.update(update, true)
    return () => cancelFrame(update)
  }, [])

  useEffect(() => {
    const onAnchorClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
      if (!target) return
      const href = target.getAttribute('href')
      if (!href || href === '#') return
      const destination = document.querySelector(href)
      if (!destination) return

      const lenis = lenisRef.current?.lenis
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (lenis && !prefersReduced) {
        event.preventDefault()
        lenis.scrollTo(destination as HTMLElement, { offset: NAVBAR_OFFSET })
        window.history.pushState(null, '', href)
      }
    }

    document.addEventListener('click', onAnchorClick)
    return () => document.removeEventListener('click', onAnchorClick)
  }, [])

  return (
    <ReactLenis root options={LENIS_OPTIONS} ref={lenisRef}>
      {children}
    </ReactLenis>
  )
}
