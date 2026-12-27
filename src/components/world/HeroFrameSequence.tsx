import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { scrollTelemetry } from '../../state/scrollTelemetry'

const FRAME_COUNT = 246
const POSTER_FRAME = 60

interface HeroFrameSequenceProps {
  paused: boolean
  reduceEffects: boolean
}

/**
 * On-board opening shot frame sequence.
 * Displays frame 0060 immediately as a high-priority poster (fast LCP),
 * progressively loads nearby frames only when unpaused, and crossfades
 * smoothly into the 3D WebGL world as the user launches out of the Hero.
 */
export function HeroFrameSequence({ paused, reduceEffects }: HeroFrameSequenceProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pausedRef = useRef(paused)

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  // Drive smooth crossfade into WebGL world on GSAP ticker (zero React state)
  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return

    if (reduceEffects) {
      wrapper.style.opacity = '0.45'
      wrapper.style.transform = 'scale(1)'
      return
    }

    const updateOpacity = () => {
      const p = scrollTelemetry.progress
      // Crossfade smoothly from 1.0 -> 0.0 across the first 22% of the journey
      const fade = Math.max(0, Math.min(1, 1 - Math.max(0, p - 0.02) / 0.2))
      scrollTelemetry.heroFramesOpacity = fade
      wrapper.style.opacity = String(fade)
      wrapper.style.transform = `scale(${1 + (1 - fade) * 0.14})`
      wrapper.style.visibility = fade <= 0.005 ? 'hidden' : 'visible'
    }

    gsap.ticker.add(updateOpacity)
    updateOpacity()
    return () => {
      gsap.ticker.remove(updateOpacity)
    }
  }, [reduceEffects])

  // Progressive frame decoder (loads only when unpaused and not in reduced mode)
  useEffect(() => {
    if (reduceEffects) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return

    const mobile = window.matchMedia('(max-width: 760px)').matches
    const variant = mobile ? 'mobile' : 'desktop'
    const cache = new Map<number, HTMLImageElement>()
    const pending = new Set<number>()
    const failed = new Set<number>()
    let disposed = false
    let target = POSTER_FRAME
    let drawn = -1
    let width = 0
    let height = 0

    const srcFor = (index: number) =>
      `/frames/${variant}/${String(index).padStart(4, '0')}.webp`

    const paint = () => {
      if (disposed || !cache.size) return
      const index = cache.has(target)
        ? target
        : [...cache.keys()].reduce((a, b) =>
            Math.abs(a - target) < Math.abs(b - target) ? a : b,
          )
      if (index === drawn) return
      const image = cache.get(index)!
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      const w = image.naturalWidth * scale
      const h = image.naturalHeight * scale
      ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
      drawn = index
      canvas.dataset.ready = 'true'
    }

    const load = (index: number) => {
      if (
        index < 1 ||
        index > FRAME_COUNT ||
        cache.has(index) ||
        pending.has(index) ||
        failed.has(index) ||
        pending.size >= 5 ||
        disposed
      )
        return
      pending.add(index)
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        pending.delete(index)
        if (disposed) return
        cache.set(index, img)
        if (cache.size > 24) {
          const farthest = [...cache.keys()].sort(
            (a, b) => Math.abs(b - target) - Math.abs(a - target),
          )[0]
          cache.delete(farthest)
        }
        paint()
      }
      img.onerror = () => {
        pending.delete(index)
        failed.add(index)
      }
      img.src = srcFor(index)
    }

    const prefetch = () => {
      load(target)
      if (pausedRef.current) return
      for (let d = 1; d <= 4; d += 1) {
        load(target + d)
        load(target - d)
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75)
      const nextW = Math.round(window.innerWidth * dpr)
      const nextH = Math.round(window.innerHeight * dpr)
      if (nextW === width && Math.abs(nextH - height) < 120) return
      width = nextW
      height = nextH
      canvas.width = width
      canvas.height = height
      drawn = -1
      paint()
    }

    const onTick = () => {
      if (scrollTelemetry.heroFramesOpacity <= 0.01) return
      if (pausedRef.current) {
        target = POSTER_FRAME
      } else {
        const heroFraction = Math.max(0, Math.min(1, scrollTelemetry.progress / 0.24))
        target = Math.round(heroFraction * (FRAME_COUNT - 1)) + 1
        prefetch()
      }
      paint()
    }

    resize()
    window.addEventListener('resize', resize, { passive: true })
    gsap.ticker.add(onTick)

    return () => {
      disposed = true
      window.removeEventListener('resize', resize)
      gsap.ticker.remove(onTick)
      cache.clear()
    }
  }, [reduceEffects])

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[var(--z-frames)] overflow-hidden"
    >
      <picture className="absolute inset-0 flex h-full w-full items-center justify-center bg-[var(--color-carbon-950)]">
        <source media="(max-width: 760px)" srcSet="/frames/mobile/0060.webp" />
        <img
          src="/frames/desktop/0060.webp"
          alt=""
          width={1920}
          height={1080}
          fetchPriority="high"
          className="h-full w-full object-cover"
        />
      </picture>

      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300 data-[ready=true]:opacity-100"
      />

      {/* Readability scrim */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(10,10,10,0.9) 0%, rgba(10,10,10,0.62) 48%, rgba(10,10,10,0.28) 100%), linear-gradient(0deg, rgba(10,10,10,0.85) 0%, transparent 45%, rgba(10,10,10,0.4) 100%)',
        }}
      />
    </div>
  )
}
