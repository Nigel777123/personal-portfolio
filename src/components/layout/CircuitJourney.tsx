import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import './circuit-journey.css'

gsap.registerPlugin(ScrollTrigger)

const route = 'M110 355 L65 270 Q50 240 84 224 L210 175 Q235 164 240 135 L250 90 Q255 65 285 80 L440 165 Q460 176 485 165 L555 135 Q585 120 600 150 L630 215 Q640 240 615 255 L535 300 Q515 312 530 330 L562 372 Q577 395 550 410 L485 444 Q463 455 440 437 L345 365 Q325 350 305 367 L245 420 Q220 443 195 423 Z'
const sectors = [
  { id: 'home', label: 'Starting grid', short: 'Grid', distance: 0, x: 60, y: 0, scale: 1, rotation: -14 },
  { id: 'about', label: 'The driver', short: 'Driver', distance: .23, x: 170, y: 120, scale: 1.65, rotation: 12 },
  { id: 'projects', label: 'The garage', short: 'Garage', distance: .46, x: -190, y: 60, scale: 1.4, rotation: -18 },
  { id: 'experience', label: 'Track record', short: 'Record', distance: .7, x: -120, y: -120, scale: 1.7, rotation: 18 },
  { id: 'contact', label: 'Team radio', short: 'Radio', distance: .9, x: 100, y: -50, scale: 1.15, rotation: -8 },
]

export function CircuitJourney() {
  const root = useRef<HTMLDivElement>(null)
  const [sector, setSector] = useState(0)
  const reduced = useReducedMotion()

  useEffect(() => {
    const element = root.current
    if (!element) return
    const path = element.querySelector<SVGPathElement>('.journey-route')!
    const camera = element.querySelector('.circuit-camera')!
    const markers = element.querySelectorAll('.journey-marker')
    const traces = element.querySelectorAll<SVGPathElement>('.journey-trace')
    const counter = element.querySelector('.lap-counter')!
    const length = path.getTotalLength()
    let offsets: number[] = []
    let currentSector = -1
    let refreshFrame = 0
    let disposed = false
    const measure = () => {
      const maximum = ScrollTrigger.maxScroll(window)
      offsets = sectors.map(s => s.id === 'home' ? 0 : Math.min(maximum, Math.max(0, (document.getElementById(s.id)?.getBoundingClientRect().top ?? 0) + window.scrollY - 88)))
    }
    element.querySelectorAll<SVGGElement>('[data-checkpoint]').forEach((node, index) => {
      const point = path.getPointAtLength(sectors[index % sectors.length].distance * length)
      node.setAttribute('transform', `translate(${point.x} ${point.y})`)
    })
    traces.forEach(trace => { trace.style.strokeDasharray = `${length}` })

    const paint = (scroll: number) => {
      let index = 0
      for (let i = 1; i < offsets.length; i++) if (scroll >= offsets[i] - 2) index = i
      const end = offsets[index + 1] ?? ScrollTrigger.maxScroll(window)
      const fraction = gsap.utils.clamp(0, 1, (scroll - offsets[index]) / Math.max(1, end - offsets[index]))
      const from = sectors[index]
      const to = sectors[index + 1] ?? { ...from, distance: 1 }
      const distance = gsap.utils.interpolate(from.distance, to.distance, fraction)
      const point = path.getPointAtLength(distance * length)
      markers.forEach(marker => marker.setAttribute('transform', `translate(${point.x} ${point.y})`))
      traces.forEach(trace => { trace.style.strokeDashoffset = `${length * (1 - distance)}` })
      counter.textContent = `${Math.round(distance * 100).toString().padStart(2, '0')}%`
      if (!reduced) {
        const small = window.innerWidth < 761
        gsap.set(camera, {
          x: gsap.utils.interpolate(from.x, to.x, fraction) * (small ? .35 : 1),
          y: gsap.utils.interpolate(from.y, to.y, fraction) * (small ? .35 : 1),
          scale: gsap.utils.interpolate(from.scale, to.scale, fraction),
          rotation: gsap.utils.interpolate(from.rotation, to.rotation, fraction),
          transformOrigin: '50% 50%',
        })
      }
      if (index !== currentSector) { currentSector = index; setSector(index) }
    }
    const context = gsap.context(() => {
      measure()
      const proxy = { scroll: window.scrollY }
      gsap.fromTo(proxy, { scroll: 0 }, {
        scroll: () => ScrollTrigger.maxScroll(window), ease: 'none',
        onUpdate: () => paint(proxy.scroll),
        scrollTrigger: {
          start: 0, end: () => ScrollTrigger.maxScroll(window),
          scrub: reduced ? true : .65, invalidateOnRefresh: true,
          onRefresh: self => { measure(); paint(self.scroll()) },
        },
      })
      if (!reduced) {
        document.querySelectorAll<HTMLElement>('.section-label').forEach(label => {
          gsap.fromTo(label, { clipPath: 'inset(0 100% 0 0)' }, {
            clipPath: 'inset(0 0% 0 0)', ease: 'none',
            scrollTrigger: { trigger: label, start: 'top 92%', end: 'top 65%', scrub: .4 },
          })
        })
      }
    }, element)
    // Filters, expanded experience, images and fonts can all change sector positions.
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(refreshFrame)
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh())
    })
    const main = document.querySelector('main')
    if (main) observer.observe(main)
    void document.fonts.ready.then(() => { if (!disposed) ScrollTrigger.refresh() })
    return () => {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(refreshFrame)
      context.revert()
    }
  }, [reduced])

  return <div className="circuit-journey" ref={root}>
    <div className="journey-backdrop" aria-hidden="true">
      <div className="journey-grid"/>
      <svg className="circuit-camera" viewBox="0 0 700 520" fill="none">
        <path d={route} className="journey-road"/>
        <path d={route} className="journey-route"/>
        <path d={route} className="journey-lane"/>
        <path d={route} className="journey-trace"/>
        {sectors.map((s, i) => <g key={s.id} data-checkpoint="true" className={`world-checkpoint ${sector === i ? 'current' : ''}`}><circle r="15"/><text x="23" y="-10">SECTOR 0{i}</text><text x="23" y="5">{s.label.toUpperCase()}</text></g>)}
        <g className="journey-marker"><circle className="marker-halo" r="20"/><circle r="5"/><path d="M0 -27V-17M0 17V27M-27 0H-17M17 0H27"/><text x="30" y="4">YOU ARE HERE</text></g>
      </svg>
      <div className="sector-watermark" key={sector}>0{sector}</div>
      <div className="journey-vignette"/>
    </div>
    <a className="journey-brand wordmark" href="#home" aria-label="Nigel Fernandes — starting grid">n<span>f</span><i>19</i></a>
    <div className="journey-status"><span className="status-dot"/> LIVE LAP <span>/</span> SCROLL TO DRIVE</div>
    <nav className="circuit-navigation" aria-label="Circuit sectors">
      <div className="circuit-nav-heading"><span>THE PORTFOLIO CIRCUIT</span><span className="lap-counter">00%</span></div>
      <svg className="circuit-minimap" viewBox="0 0 700 520" fill="none" aria-hidden="true">
        <path d={route} className="minimap-road"/>
        <path d={route} className="journey-trace"/>
        {sectors.map((s, i) => <g key={s.id} data-checkpoint="true" className={`map-checkpoint ${sector === i ? 'current' : ''}`}><circle r="12"/><text x="19" y="5">0{i}</text></g>)}
        <g className="journey-marker"><circle className="marker-halo" r="22"/><circle r="9"/></g>
      </svg>
      <div className="current-sector" aria-live="polite" aria-atomic="true"><span>YOU ARE HERE / SECTOR 0{sector}</span><strong key={sector}>{sectors[sector].label}<ArrowUpRight size={19}/></strong></div>
      <div className="sector-links">{sectors.map((s, i) => <a key={s.id} href={`#${s.id}`} aria-current={sector === i ? 'location' : undefined}><span className="sector-node">0{i}</span><span className="sector-link-label">{s.label}</span><span className="sector-short">{s.short}</span><i/></a>)}</div>
      <div className="circuit-nav-footer"><ArrowDown size={12}/><span>SCROLL OR SELECT A SECTOR</span></div>
    </nav>
  </div>
}
