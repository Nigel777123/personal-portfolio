import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { DURATION, EASE_OUT_EXPO } from './config/motion'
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
    <div className="section-padding mx-auto max-w-6xl" aria-hidden="true">
      <div className="mb-10 max-w-md space-y-3">
        <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
        <div className="h-9 w-64 animate-pulse rounded bg-white/10" />
        <div className="h-4 w-full animate-pulse rounded bg-white/5" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="surface-base h-72 animate-pulse" />
        <div className="surface-base h-72 animate-pulse" />
      </div>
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

  const opacity = useTransform(scrollYProgress, [0, 0.72, 1], [1, 1, 0.2])
  const y = useTransform(scrollYProgress, [0, 0.72, 1], [0, 0, -20])

  if (reducedMotion) return <>{children}</>

  return (
    <motion.div ref={ref} style={{ opacity, y }} className="will-change-transform">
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

  // Subtle entrance & exit; never hides content at edges during fast scrolls
  const opacity = useTransform(scrollYProgress, [0, 0.08, 0.92, 1], [0.45, 1, 1, 0.55])
  const y = useTransform(scrollYProgress, [0, 0.1, 0.9, 1], [20, 0, 0, -20])

  if (reducedMotion) return <>{children}</>

  return (
    <motion.div ref={ref} style={{ opacity, y }} className="will-change-transform">
      {children}
    </motion.div>
  )
}

export default function App() {
  const reducedMotion = useReducedMotion()
  const [isHudVisible, setIsHudVisible] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  )
  const [isFramesPaused, setIsFramesPaused] = useState(true)
  const [showControlHint, setShowControlHint] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setShowControlHint(false), 7500)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <F1ScrollProvider>
      <div className="relative isolate min-h-screen overflow-x-clip bg-[var(--color-carbon-950)]">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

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
          onDismissHint={() => setShowControlHint(false)}
        />
        <SpeedometerHUD isVisible={isHudVisible} />
        <main id="main-content" className="relative z-[var(--z-content)]">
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
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={
            reducedMotion ? { duration: 0 } : { duration: DURATION.base, ease: EASE_OUT_EXPO }
          }
        >
          <Footer />
        </motion.div>
      </div>
    </F1ScrollProvider>
  )
}
