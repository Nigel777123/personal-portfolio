import { useEffect, useState } from 'react'
import { useReduceEffects } from './hooks/useReduceEffects'
import { WorldLayer } from './components/world/WorldLayer'
import { RaceAtmosphereBackdrop } from './components/layout/RaceAtmosphereBackdrop'
import { F1DataDustBackground } from './components/layout/F1DataDustBackground'
import { Hero } from './components/sections/Hero'
import { TelemetryCursor } from './components/ui/TelemetryCursor'
import { About } from './components/sections/About'
import { Projects } from './components/sections/Projects'
import { Experience } from './components/sections/Experience'
import { Contact } from './components/sections/Contact'
import { Footer } from './components/layout/Footer'
import { F1ScrollProvider } from './context/F1ScrollContext'
import { RacetrackTelemetryHUD } from './components/hud/RacetrackTelemetryHUD'
import { scrollTelemetry, subscribeRaceMode } from './state/scrollTelemetry'
import { isWebGLAvailable } from './utils/webgl'

export default function App() {
  const { reduceEffects } = useReduceEffects()
  const [raceMode, setRaceMode] = useState(() => scrollTelemetry.raceMode)
  const use3DHub = !reduceEffects && isWebGLAvailable()

  useEffect(() => subscribeRaceMode(setRaceMode), [])

  return (
    <F1ScrollProvider>
      <div
        className="relative isolate min-h-screen overflow-x-clip bg-[var(--color-carbon-950)] text-zinc-100"
        data-reduce-effects={reduceEffects ? 'true' : 'false'}
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        {/* 2D Telemetry Carbon Backdrop for fallback mode */}
        <RaceAtmosphereBackdrop />
        {!use3DHub && !reduceEffects && <F1DataDustBackground />}

        {/* 3D FPP Red Bull RB22 on Albert Park Circuit (Melbourne) — activates & fades in only after About */}
        <WorldLayer reduceEffects={reduceEffects} />

        {/* Subtle unifying vignette */}
        <div className="world-vignette" aria-hidden="true" />

        {/* DOM-only cursor (auto-disabled on touch & reduced effects) */}
        {!reduceEffects && <TelemetryCursor />}

        {/* Live F1 Cockpit Telemetry Cluster — appears when the car enters the racetrack */}
        <RacetrackTelemetryHUD disabled={reduceEffects} />

        <main id="main-content" className="relative z-[var(--z-content)]">
          {/* 3D Explorable Pit Garage Hub (or 2D Hero fallback under Reduce effects) */}
          <div className={raceMode ? 'pointer-events-none hidden' : undefined}>
            <Hero reduceEffects={reduceEffects} />
          </div>

          {/* 2D fallback sections only when Reduce effects is enabled or WebGL is unavailable */}
          {!use3DHub && (
            <>
              <About />
              <Projects />
              <Experience />
              <Contact />
            </>
          )}
        </main>

        {!use3DHub && <Footer />}
      </div>
    </F1ScrollProvider>
  )
}
