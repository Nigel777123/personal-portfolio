import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { useF1Scroll } from '../../context/F1ScrollContext'

type SectionKey = 'home' | 'about' | 'projects' | 'experience' | 'contact'

type GlowLayer = {
  color: string
  x: number
  y: number
  opacity: number
  scale: number
  size: number
}

type AtmospherePreset = {
  primary: GlowLayer
  secondary: GlowLayer
}

/**
 * Disciplined carbon + F1 red + neutral atmosphere presets.
 * Keeps ambient lighting restrained so body copy maintains high WCAG AA contrast.
 */
const atmospherePresets: Record<SectionKey, AtmospherePreset> = {
  home: {
    primary: {
      color: 'rgba(225, 6, 0, 1)',
      x: -48,
      y: -40,
      opacity: 0.04,
      scale: 1.02,
      size: 520,
    },
    secondary: {
      color: 'rgba(255, 255, 255, 1)',
      x: 76,
      y: 84,
      opacity: 0.015,
      scale: 0.9,
      size: 320,
    },
  },
  about: {
    primary: {
      color: 'rgba(225, 6, 0, 1)',
      x: 52,
      y: -44,
      opacity: 0.032,
      scale: 1.0,
      size: 480,
    },
    secondary: {
      color: 'rgba(255, 255, 255, 1)',
      x: -76,
      y: 80,
      opacity: 0.016,
      scale: 0.88,
      size: 280,
    },
  },
  projects: {
    primary: {
      color: 'rgba(225, 6, 0, 1)',
      x: -56,
      y: 56,
      opacity: 0.034,
      scale: 1.02,
      size: 500,
    },
    secondary: {
      color: 'rgba(255, 255, 255, 1)',
      x: 72,
      y: -64,
      opacity: 0.015,
      scale: 0.86,
      size: 280,
    },
  },
  experience: {
    primary: {
      color: 'rgba(255, 255, 255, 1)',
      x: 64,
      y: 48,
      opacity: 0.022,
      scale: 1.0,
      size: 460,
    },
    secondary: {
      color: 'rgba(225, 6, 0, 1)',
      x: -76,
      y: -60,
      opacity: 0.02,
      scale: 0.84,
      size: 280,
    },
  },
  contact: {
    primary: {
      color: 'rgba(225, 6, 0, 1)',
      x: 56,
      y: 52,
      opacity: 0.036,
      scale: 1.02,
      size: 480,
    },
    secondary: {
      color: 'rgba(255, 255, 255, 1)',
      x: -72,
      y: -64,
      opacity: 0.014,
      scale: 0.86,
      size: 260,
    },
  },
}

export function RaceAtmosphereBackdrop() {
  const reducedMotion = useReducedMotion()
  const { activeSection } = useF1Scroll()
  const { scrollY } = useScroll()
  const scrollVelocity = useVelocity(scrollY)
  const velocitySpring = useSpring(scrollVelocity, {
    stiffness: 130,
    damping: 26,
    mass: 0.18,
  })

  const meshY = useTransform(scrollY, (value) => (reducedMotion ? 0 : -value * 0.22))
  const velocityMagnitude = useTransform(velocitySpring, (value) => Math.min(Math.abs(value), 2400))
  const vignetteOpacity = useTransform(velocityMagnitude, [0, 2400], [0.22, 0.34])

  const preset =
    atmospherePresets[(activeSection as SectionKey) || 'home'] ?? atmospherePresets.home

  return (
    <div className="fixed inset-0 -z-20 overflow-hidden bg-[var(--color-carbon-950)]" aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(225,6,0,0.06),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.025),transparent_30%)]" />

      <motion.div
        className="absolute inset-0 hidden will-change-transform md:block"
        style={{ y: meshY }}
      >
        <svg
          className="absolute inset-0 h-[120%] w-[120%] opacity-60"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="carbon-weave" width="26" height="26" patternUnits="userSpaceOnUse">
              <path d="M0 13H26" stroke="rgba(255,255,255,0.016)" strokeWidth="1" />
              <path d="M13 0V26" stroke="rgba(255,255,255,0.012)" strokeWidth="1" />
              <path d="M0 0L26 26" stroke="rgba(255,255,255,0.01)" strokeWidth="0.8" />
              <path d="M26 0L0 26" stroke="rgba(255,255,255,0.01)" strokeWidth="0.8" />
            </pattern>
            <pattern id="technical-grid" width="64" height="64" patternUnits="userSpaceOnUse">
              <path d="M64 0H0V64" fill="none" stroke="rgba(113,113,122,0.22)" strokeWidth="0.8" />
              <path d="M32 0V64M0 32H64" fill="none" stroke="rgba(63,63,70,0.18)" strokeWidth="0.6" />
            </pattern>
          </defs>

          <rect width="100%" height="100%" fill="url(#carbon-weave)" />
          <rect width="100%" height="100%" fill="url(#technical-grid)" opacity="0.85" />
        </svg>
      </motion.div>

      {!reducedMotion && (
        <>
          <motion.div
            className="absolute left-[-18%] top-[-20%] rounded-full blur-3xl mix-blend-screen will-change-transform"
            style={{
              width: preset.primary.size,
              height: preset.primary.size,
              background: `radial-gradient(circle, ${preset.primary.color} 0%, rgba(255,255,255,0.05) 38%, transparent 72%)`,
            }}
            animate={{
              x: preset.primary.x,
              y: preset.primary.y,
              opacity: preset.primary.opacity,
              scale: preset.primary.scale,
            }}
            transition={{ type: 'spring', stiffness: 55, damping: 20, mass: 0.6 }}
          />

          <motion.div
            className="absolute right-[-16%] bottom-[-18%] rounded-full blur-3xl mix-blend-screen will-change-transform"
            style={{
              width: preset.secondary.size,
              height: preset.secondary.size,
              background: `radial-gradient(circle, ${preset.secondary.color} 0%, rgba(255,255,255,0.04) 42%, transparent 74%)`,
            }}
            animate={{
              x: preset.secondary.x,
              y: preset.secondary.y,
              opacity: preset.secondary.opacity,
              scale: preset.secondary.scale,
            }}
            transition={{ type: 'spring', stiffness: 52, damping: 22, mass: 0.6 }}
          />
        </>
      )}

      <motion.div
        className="absolute inset-0"
        style={{ opacity: reducedMotion ? 0.25 : vignetteOpacity }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(10,10,10,0.72)_100%)]" />
      </motion.div>
    </div>
  )
}
