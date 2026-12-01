import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { F1ScrollProvider } from './context/F1ScrollContext'
import { RaceAtmosphereBackdrop } from './components/layout/RaceAtmosphereBackdrop'
import { HeroVideoBackdrop } from './components/layout/HeroVideoBackdrop'
import { F1DataDustBackground } from './components/layout/F1DataDustBackground'
import { TelemetryCursor } from './components/ui/TelemetryCursor'
import { Navbar } from './components/layout/Navbar'
import { SideNavRail } from './components/layout/SideNavRail'
import { Footer } from './components/layout/Footer'
import { RpmShiftLights } from './components/hud/RpmShiftLights'
import { SpeedometerHUD } from './components/hud/SpeedometerHUD'
import { Hero } from './components/sections/Hero'

const About = lazy(() =>
  import('./components/sections/About').then((m) => ({ default: m.About })),
)
const Projects = lazy(() =>
  import('./components/sections/Projects').then((m) => ({ default: m.Projects })),
)
const Experience = lazy(() =>
  import('./components/sections/Experience').then((m) => ({ default: m.Experience })),
)
const Contact = lazy(() =>
  import('./components/sections/Contact').then((m) => ({ default: m.Contact })),
)

function SectionFallback() {
  return (
    <div className="section-padding mx-auto max-w-6xl">
      <div className="h-64 animate-pulse rounded-sm border border-white/10 bg-neutral-900/50" />
    </div>
  )
}

function HeroScrollSection({
  children,
  reducedMotion,
}: {
  children: ReactNode
  reducedMotion: boolean | null
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  })

  const opacity = useTransform(scrollYProgress, [0, 0.6, 0.95], [1, 1, 0])
  const y = useTransform(scrollYProgress, [0, 0.6, 0.95], [0, 0, -36])
  const scale = useTransform(scrollYProgress, [0, 0.6, 0.95], [1, 1, 0.97])

  if (reducedMotion) return <>{children}</>

  return (
    <motion.div ref={ref} style={{ opacity, y, scale }} className="will-change-transform">
      {children}
    </motion.div>
  )
}

function RaceScrollSection({
  children,
  reducedMotion,
}: {
  children: ReactNode
  reducedMotion: boolean | null
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })

  const opacity = useTransform(scrollYProgress, [0, 0.14, 0.84, 0.98], [0, 1, 1, 0])
  const y = useTransform(scrollYProgress, [0, 0.14, 0.84, 0.98], [36, 0, 0, -36])
  const scale = useTransform(scrollYProgress, [0, 0.14, 0.84, 0.98], [0.97, 1, 1, 0.97])

  if (reducedMotion) return <>{children}</>

  return (
    <motion.div ref={ref} style={{ opacity, y, scale }} className="will-change-transform">
      {children}
    </motion.div>
  )
}

export default function App() {
  const reducedMotion = useReducedMotion()
  const [isHudVisible, setIsHudVisible] = useState(true)
  const [isFramesPaused, setIsFramesPaused] = useState(true)
  const [showControlHint, setShowControlHint] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setShowControlHint(false), 7500)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <F1ScrollProvider>
      <div className="relative isolate min-h-screen overflow-x-clip bg-zinc-950">
        <RaceAtmosphereBackdrop />
        <HeroVideoBackdrop paused={isFramesPaused} />
        <F1DataDustBackground />
        <TelemetryCursor />
        <SideNavRail />
        <RpmShiftLights />
        <Navbar
          isHudVisible={isHudVisible}
          onToggleHud={() => {
            setIsHudVisible((v) => !v)
            setShowControlHint(false)
          }}
          isFramesPaused={isFramesPaused}
          onToggleFrames={() => {
            setIsFramesPaused((v) => !v)
            setShowControlHint(false)
          }}
          highlightControls={showControlHint && !reducedMotion}
        />
        <SpeedometerHUD isVisible={isHudVisible} />
        <main className="relative z-10">
          <HeroScrollSection reducedMotion={reducedMotion}>
            <Hero />
          </HeroScrollSection>
          <Suspense fallback={<SectionFallback />}>
            <RaceScrollSection reducedMotion={reducedMotion}>
              <About />
            </RaceScrollSection>
            <RaceScrollSection reducedMotion={reducedMotion}>
              <Projects />
            </RaceScrollSection>
            <RaceScrollSection reducedMotion={reducedMotion}>
              <Experience />
            </RaceScrollSection>
            <RaceScrollSection reducedMotion={reducedMotion}>
              <Contact />
            </RaceScrollSection>
          </Suspense>
        </main>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.15 }}
          transition={reducedMotion ? { duration: 0 } : { duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <Footer />
        </motion.div>
      </div>
    </F1ScrollProvider>
  )
}
