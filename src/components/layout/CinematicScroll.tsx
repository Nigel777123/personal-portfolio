import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './cinematic-scroll.css'

gsap.registerPlugin(ScrollTrigger)
const frameCount = 246
const clamp = (value: number) => Math.max(0, Math.min(1, value))

/** A bounded decoded-frame cache keeps a 4K film practical on mobile devices. */
export function CinematicScroll() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !root || !context) return
    const staticMode = reduced || paused
    const mobile = matchMedia('(max-width: 760px)').matches
    const variant = mobile ? 'mobile' : 'desktop'
    const cache = new Map<number, HTMLImageElement>()
    const pending = new Set<number>()
    const failed = new Set<number>()
    let disposed = false
    let target = 1
    let drawn = -1
    let raf = 0
    let width = 0
    let height = 0
    let checkpoints: number[] = []
    const counter = root.querySelector('.film-frame')!
    const source = (index: number) => `/frames/${variant}/${String(index).padStart(4, '0')}.webp`

    const paint = () => {
      raf = 0
      if (disposed || !cache.size) return
      const index = cache.has(target) ? target : [...cache.keys()].reduce((a, b) => Math.abs(a - target) < Math.abs(b - target) ? a : b)
      if (index === drawn) return
      const image = cache.get(index)!
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      const w = image.naturalWidth * scale
      const h = image.naturalHeight * scale
      context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
      drawn = index
      root.dataset.ready = 'true'
      counter.textContent = `${String(index).padStart(3, '0')} / ${frameCount}`
    }
    const schedule = () => { if (!raf && !disposed) raf = requestAnimationFrame(paint) }
    const load = (index: number) => {
      if (index < 1 || index > frameCount || cache.has(index) || pending.has(index) || failed.has(index) || pending.size >= 6 || disposed) return
      pending.add(index)
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => {
        pending.delete(index)
        if (disposed) return
        cache.set(index, image)
        if (cache.size > 28) {
          const farthest = [...cache.keys()].sort((a, b) => Math.abs(b - target) - Math.abs(a - target))[0]
          cache.delete(farthest)
        }
        schedule()
        prefetch()
      }
      image.onerror = () => { pending.delete(index); failed.add(index); if (!disposed) prefetch() }
      image.src = source(index)
    }
    const prefetch = () => {
      load(target)
      if (staticMode) return
      for (let distance = 1; distance <= 5; distance++) {
        load(target + distance)
        load(target - distance)
      }
    }
    const measure = () => {
      const maximum = ScrollTrigger.maxScroll(window)
      checkpoints = ['home', 'about', 'projects', 'experience', 'contact'].map(id => id === 'home' ? 0 : Math.min(maximum, Math.max(0, (document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY - 80)))
      checkpoints.push(maximum)
    }
    const update = (scroll: number) => {
      const stops = [0, .38, .54, .74, .9, 1]
      let sector = 0
      for (let i = 1; i < checkpoints.length - 1; i++) if (scroll >= checkpoints[i]) sector = i
      const fraction = clamp((scroll - checkpoints[sector]) / Math.max(1, checkpoints[sector + 1] - checkpoints[sector]))
      const progress = stops[sector] + (stops[sector + 1] - stops[sector]) * fraction
      target = staticMode ? 60 : Math.round(progress * (frameCount - 1)) + 1
      root.style.setProperty('--film-progress', String(progress))
      prefetch()
      schedule()
    }
    const resize = () => {
      const pixelRatio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2)
      width = Math.round(innerWidth * pixelRatio)
      height = Math.round(innerHeight * pixelRatio)
      canvas.width = width
      canvas.height = height
      drawn = -1
      measure()
      update(window.scrollY)
    }
    resize()
    const animations = gsap.context(() => {
      ScrollTrigger.create({ start: 0, end: () => ScrollTrigger.maxScroll(window), onUpdate: self => update(self.scroll()), onRefresh: () => { measure(); update(window.scrollY) } })
      if (staticMode) return
      const intro = document.querySelector('.cinematic-intro')
      if (intro) {
        const timeline = gsap.timeline({ scrollTrigger: { trigger: intro, start: 'top top', end: 'bottom bottom', scrub: .45 } })
        timeline.to('.hero-content', { autoAlpha: 0, scale: .94, filter: 'blur(8px)', duration: .3 }, .05)
          .fromTo('.film-title', { autoAlpha: 0, y: 55 }, { autoAlpha: 1, y: 0, duration: .25 }, .32)
          .to('.film-title', { autoAlpha: 0, y: -45, duration: .2 }, .8)
          .fromTo(root, { '--letterbox': '0%' }, { '--letterbox': '7%', duration: .4 }, 0)
      }
      document.querySelectorAll<HTMLElement>('.section-shell').forEach(section => {
        gsap.fromTo(section, { y: 65, scale: .97 }, { y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'top 30%', scrub: .5 } })
      })
      gsap.fromTo('.manifesto h2', { xPercent: -8 }, { xPercent: 3, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: .6 } })
    })
    window.addEventListener('resize', resize)
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      animations.revert()
      cache.clear()
    }
  }, [reduced, paused])

  return <>
    <div ref={rootRef} className="cinematic-world" aria-hidden="true">
      <picture className="film-poster"><source media="(max-width: 760px)" srcSet="/frames/mobile/0060.webp"/><img src="/frames/desktop/0060.webp" alt="" fetchPriority="high"/></picture>
      <canvas ref={canvasRef}/><div className="film-grade"/><div className="film-grain"/>
      <div className="film-letterbox film-letterbox-top"/><div className="film-letterbox film-letterbox-bottom"/>
      <div className="film-telemetry"><span><i/> SCROLL SEQUENCE</span><span className="film-frame">001 / 246</span><div className="film-timeline"><i/></div></div>
    </div>
    {!reduced && <button className="film-motion-toggle" onClick={() => setPaused(value => !value)} aria-pressed={paused}>{paused ? 'Enable cinematic motion' : 'Pause cinematic motion'}</button>}
  </>
}
