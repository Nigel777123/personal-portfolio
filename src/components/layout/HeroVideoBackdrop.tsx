import { useEffect, useRef } from 'react'
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'

const FRAME_COUNT = 246
const FREEZE_FRAME = 60
const clamp = (value: number) => Math.max(0, Math.min(1, value))

/**
 * Scroll-scrubbed 4K frame sequence from the `astra` branch, adapted for `main`.
 * Scales forward with 3D perspective & cursor spotlight in the hero, then softly
 * blurs and fades out so lower sections remain legible over the carbon backdrop.
 */
export function HeroVideoBackdrop({
  paused = false,
}: {
  paused?: boolean
  raceStarted?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const updateTargetRef = useRef<(progress: number) => void>(() => {})
  const pausedRef = useRef(paused)
  const reducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll()

  useEffect(() => {
    pausedRef.current = paused
    updateTargetRef.current(scrollYProgress.get())
  }, [paused, scrollYProgress])

  // Hero-only 3D pop-out and smooth dissolve (stays vivid through 0 -> 0.24, then fades out into About)
  const opacity = useTransform(scrollYProgress, [0, 0.24, 0.4], [1, 1, 0])
  const scale = useTransform(scrollYProgress, [0, 0.18, 0.4], [1, 1.12, 1.24])
  const rotateX = useTransform(scrollYProgress, [0, 0.18], [0, -2])
  const filter = useTransform(scrollYProgress, [0.24, 0.4], ['blur(0px)', 'blur(14px)'])

  // Cursor-driven 3D tilt & spotlight lens
  const pointerX = useMotionValue(50)
  const pointerY = useMotionValue(50)
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 24 })
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 24 })
  const mouseRotateY = useTransform(smoothX, [0, 100], [-1.8, 1.8])
  const mouseRotateX = useTransform(smoothY, [0, 100], [1.4, -1.4])
  const spotlightBg = useMotionTemplate`radial-gradient(520px circle at ${smoothX}% ${smoothY}%, rgba(255, 255, 255, 0.07), transparent 72%)`

  useEffect(() => {
    if (reducedMotion || paused) return
    const onPointerMove = (event: PointerEvent) => {
      pointerX.set((event.clientX / Math.max(1, window.innerWidth)) * 100)
      pointerY.set((event.clientY / Math.max(1, window.innerHeight)) * 100)
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', onPointerMove)
  }, [reducedMotion, paused, pointerX, pointerY])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !context) return

    const mobile = window.matchMedia('(max-width: 760px)').matches
    const variant = mobile ? 'mobile' : 'desktop'
    const cache = new Map<number, HTMLImageElement>()
    const pending = new Set<number>()
    const failed = new Set<number>()
    let disposed = false
    let target = pausedRef.current ? FREEZE_FRAME : 1
    let drawn = -1
    let raf = 0
    let width = 0
    let height = 0

    const source = (index: number) =>
      `/frames/${variant}/${String(index).padStart(4, '0')}.webp`

    const paint = () => {
      raf = 0
      if (disposed || !cache.size) return
      const index = cache.has(target)
        ? target
        : [...cache.keys()].reduce((a, b) =>
            Math.abs(a - target) < Math.abs(b - target) ? a : b,
          )
      if (index === drawn) return
      const image = cache.get(index)!
      const isPortrait = height > width
      if (isPortrait) {
        // Fit 16:9 frame cleanly to mobile width so the full F1 car is visible
        const fitScale = (width / image.naturalWidth) * 1.15
        const w = image.naturalWidth * fitScale
        const h = image.naturalHeight * fitScale
        context.fillStyle = '#09090b'
        context.fillRect(0, 0, width, height)
        context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
      } else {
        const coverScale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
        const w = image.naturalWidth * coverScale
        const h = image.naturalHeight * coverScale
        context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
      }
      drawn = index
      canvas.dataset.ready = 'true'
    }

    const schedule = () => {
      if (!raf && !disposed) raf = requestAnimationFrame(paint)
    }

    const load = (index: number) => {
      if (
        index < 1 ||
        index > FRAME_COUNT ||
        cache.has(index) ||
        pending.has(index) ||
        failed.has(index) ||
        pending.size >= 6 ||
        disposed
      )
        return
      pending.add(index)
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => {
        pending.delete(index)
        if (disposed) return
        cache.set(index, image)
        if (cache.size > 28) {
          const farthest = [...cache.keys()].sort(
            (a, b) => Math.abs(b - target) - Math.abs(a - target),
          )[0]
          cache.delete(farthest)
        }
        schedule()
        prefetch()
      }
      image.onerror = () => {
        pending.delete(index)
        failed.add(index)
        if (!disposed) prefetch()
      }
      image.src = source(index)
    }

    const prefetch = () => {
      load(target)
      if (reducedMotion || pausedRef.current) return
      for (let d = 1; d <= 5; d++) {
        load(target + d)
        load(target - d)
      }
    }

    updateTargetRef.current = (progress: number) => {
      if (reducedMotion) return
      const isPaused = pausedRef.current
      if (isPaused) {
        target = FREEZE_FRAME
      } else {
        const fullProgress = clamp(progress / 0.36)
        target = Math.round(fullProgress * (FRAME_COUNT - 1)) + 1
      }
      prefetch()
      schedule()
    }

    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 2)
      const nextWidth = Math.round(window.innerWidth * pixelRatio)
      const nextHeight = Math.round(window.innerHeight * pixelRatio)
      // Ignore minor height-only resizes caused by mobile browser URL bars collapsing
      if (nextWidth === width && Math.abs(nextHeight - height) < 140) return
      width = nextWidth
      height = nextHeight
      canvas.width = width
      canvas.height = height
      drawn = -1
      prefetch()
      schedule()
    }

    resize()
    window.addEventListener('resize', resize, { passive: true })

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      cache.clear()
    }
  }, [reducedMotion])

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    updateTargetRef.current(latest)
  })

  if (reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-75"
      >
        <picture className="absolute inset-0 flex h-full w-full items-center justify-center bg-zinc-950">
          <source media="(max-width: 760px)" srcSet="/frames/mobile/0060.webp" />
          <img
            src="/frames/desktop/0060.webp"
            alt=""
            width={1920}
            height={1080}
            decoding="async"
            className="h-auto w-full object-contain sm:h-full sm:object-cover"
            fetchPriority="high"
          />
        </picture>
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,8,10,0.9) 0%, rgba(8,8,10,0.62) 48%, rgba(8,8,10,0.28) 100%), linear-gradient(0deg, rgba(8,8,10,0.82) 0%, transparent 45%, rgba(8,8,10,0.35) 100%)',
          }}
        />
      </div>
    )
  }

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden will-change-transform"
      style={
        isMobileViewport
          ? { opacity }
          : {
              perspective: 1200,
              opacity,
              scale,
              rotateX,
              rotateY: paused ? 0 : mouseRotateY,
              filter,
            }
      }
    >
      <motion.div
        className="absolute inset-0"
        style={paused ? undefined : { rotateX: mouseRotateX }}
      >
        <picture className="absolute inset-0 flex h-full w-full items-center justify-center bg-zinc-950">
          <source media="(max-width: 760px)" srcSet="/frames/mobile/0060.webp" />
          <img
            src="/frames/desktop/0060.webp"
            alt=""
            width={1920}
            height={1080}
            decoding="async"
            className="h-auto w-full object-contain sm:h-full sm:object-cover"
            fetchPriority="high"
          />
        </picture>
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300 data-[ready=true]:opacity-100"
        />
      </motion.div>

      {/* Readability scrim so the hero headline is crisp */}
      <div
        className="absolute inset-0"
        style={{
          opacity: 0.9,
          background:
            'linear-gradient(90deg, rgba(8,8,10,0.92) 0%, rgba(8,8,10,0.68) 46%, rgba(8,8,10,0.22) 100%), linear-gradient(0deg, rgba(8,8,10,0.8) 0%, transparent 45%, rgba(8,8,10,0.35) 100%)',
        }}
      />

      {!paused && (
        <motion.div
          className="absolute inset-0"
          style={{ background: spotlightBg, mixBlendMode: 'screen' }}
        />
      )}
    </motion.div>
  )
}
