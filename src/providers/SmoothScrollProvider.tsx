import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ReactLenis, type LenisRef } from 'lenis/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { LENIS_OPTIONS, SCROLL_ANCHOR_OFFSET } from '../config/lenis'
import { SECTORS } from '../config/motion'
import { useReduceEffects } from '../hooks/useReduceEffects'
import { scrollTelemetry, setActiveSector, triggerWarpBoost } from '../state/scrollTelemetry'

gsap.registerPlugin(ScrollTrigger)

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<LenisRef>(null)
  const { reduceEffects } = useReduceEffects()

  useEffect(() => {
    const updateTicker = (time: number) => {
      const lenis = lenisRef.current?.lenis
      if (lenis) {
        if (!scrollTelemetry.driveActive) {
          lenis.raf(time * 1000)
        }
        scrollTelemetry.lenis = lenis

        const maxScroll = Math.max(
          1,
          ScrollTrigger.maxScroll(window) ||
            document.documentElement.scrollHeight - window.innerHeight,
        )
        const currentScroll = lenis.scroll
        const progress = Math.max(0, Math.min(1, currentScroll / maxScroll))
        const rawVelocity = lenis.velocity || 0

        scrollTelemetry.progress = progress
        scrollTelemetry.velocity = rawVelocity
        scrollTelemetry.smoothedVelocity +=
          (rawVelocity - scrollTelemetry.smoothedVelocity) * 0.12
        scrollTelemetry.warpBoost *= 0.92
        if (scrollTelemetry.warpBoost < 0.005) scrollTelemetry.warpBoost = 0

        const absSpeed = Math.min(1, Math.abs(scrollTelemetry.smoothedVelocity) / 48)
        const combined = Math.min(
          1,
          Math.max(absSpeed, scrollTelemetry.warpBoost, scrollTelemetry.driveSpeedFactor),
        )
        scrollTelemetry.speedFactor = combined
        scrollTelemetry.speedKmh = Math.round(combined * 342)

        let sectorIdx = 0
        for (let i = SECTORS.length - 1; i >= 0; i -= 1) {
          if (progress >= SECTORS[i].curveT - 0.06) {
            sectorIdx = i
            break
          }
        }
        const gear = scrollTelemetry.driveActive
          ? Math.max(1, Math.min(8, Math.ceil(combined * 7.8)))
          : SECTORS[sectorIdx].gear
        setActiveSector(sectorIdx, gear)
      }
    }

    gsap.ticker.add(updateTicker)
    gsap.ticker.lagSmoothing(0)

    let unbindScroll: (() => void) | undefined
    const attachTimer = window.setTimeout(() => {
      const lenis = lenisRef.current?.lenis
      if (lenis) {
        scrollTelemetry.lenis = lenis
        lenis.on('scroll', ScrollTrigger.update)
        unbindScroll = () => lenis.off('scroll', ScrollTrigger.update)
      }
    }, 0)

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      scrollTelemetry.pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1
      scrollTelemetry.pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1
    }

    const onAnchorClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
      if (!target) return
      const href = target.getAttribute('href')
      if (!href || href === '#') return
      const destination = document.querySelector(href) as HTMLElement | null
      if (!destination) return

      const lenis = lenisRef.current?.lenis
      if (lenis && !reduceEffects) {
        event.preventDefault()
        triggerWarpBoost(0.75)
        lenis.scrollTo(destination, {
          offset: href === '#home' ? 0 : -SCROLL_ANCHOR_OFFSET,
          duration: 1.2,
        })
        window.history.pushState(null, '', href)
      }
    }

    const onResize = () => ScrollTrigger.refresh()
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('click', onAnchorClick)
    window.addEventListener('orientationchange', onResize)

    return () => {
      window.clearTimeout(attachTimer)
      unbindScroll?.()
      gsap.ticker.remove(updateTicker)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('click', onAnchorClick)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [reduceEffects])

  return (
    <ReactLenis
      root
      options={{
        ...LENIS_OPTIONS,
        autoRaf: false,
        smoothWheel: !reduceEffects,
        duration: reduceEffects ? 0 : 1.15,
      }}
      ref={lenisRef}
    >
      {children}
    </ReactLenis>
  )
}
