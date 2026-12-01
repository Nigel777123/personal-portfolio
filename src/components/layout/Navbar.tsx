import { AnimatePresence, motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { navLinks } from '../../data/navigation'
import { useActiveSection } from '../../hooks/useActiveSection'
import { cn } from '../../utils/cn'
import { TrackMapLogo } from '../ui/TrackMapLogo'

const sectionIds = navLinks.map((l) => l.id)

interface NavbarProps {
  isHudVisible: boolean
  onToggleHud: () => void
  isFramesPaused: boolean
  onToggleFrames: () => void
  highlightControls?: boolean
}

export function Navbar({
  isHudVisible,
  onToggleHud,
  isFramesPaused,
  onToggleFrames,
  highlightControls = false,
}: NavbarProps) {
  const activeId = useActiveSection(sectionIds)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [hasScrolled, setHasScrolled] = useState(false)
  const [isScrolling, setIsScrolling] = useState(false)
  const scrollDebounceRef = useRef<number | null>(null)

  // Framer Motion scroll values
  const { scrollYProgress } = useScroll()
  const ersRaw = useTransform(scrollYProgress, [0, 1], [100, 0])
  const ersRounded = useTransform(ersRaw, (v) => Math.round(v))

  // useMotionValueEvent to track scroll progress and debounce "isScrolling" state
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    // Toggle hasScrolled based on a small threshold (2% scroll)
    const scrolled = typeof latest === 'number' ? latest > 0.02 : false
    setHasScrolled(scrolled)

    // Handle DRS scrolling indicator with a short debounce
    setIsScrolling(true)
    if (scrollDebounceRef.current) {
      window.clearTimeout(scrollDebounceRef.current)
    }
    scrollDebounceRef.current = window.setTimeout(() => {
      setIsScrolling(false)
      scrollDebounceRef.current = null
    }, 150)
  })

  // clean up any outstanding timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollDebounceRef.current) {
        window.clearTimeout(scrollDebounceRef.current)
      }
    }
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-2 pt-[max(env(safe-area-inset-top),0.5rem)] sm:px-6 sm:pt-4">
      <motion.nav
        layout
        animate={{ width: 'min(42rem, calc(100vw - 1rem))' }}
        transition={{ type: 'spring', stiffness: 160, damping: 28 }}
        className={cn(
          'glass-hud mx-auto flex w-full max-w-2xl items-center justify-between gap-1.5 rounded-full border-2 px-3.5 py-1.5 min-h-[52px] transform-gpu will-change-transform sm:gap-2 sm:px-6 lg:justify-center lg:gap-8 lg:py-2',
          highlightControls ? 'overflow-visible' : 'overflow-hidden',
          hasScrolled
            ? 'border-lime-500/30 shadow-[0_0_30px_rgba(132,204,22,0.12)]'
            : 'border-white/10',
        )}
        aria-label="Main navigation"
      >
        <a
          href="#home"
          className={cn(
            'group flex min-w-0 shrink-0 items-center gap-1.5 transform-gpu will-change-transform transition-all duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] sm:gap-2',
            hasScrolled ? 'translate-x-0 scale-95' : 'translate-x-0 scale-100',
          )}
        >
          <span className="scale-[0.78] origin-left -mr-2 sm:mr-0 sm:scale-100">
            <TrackMapLogo />
          </span>
          <span className="whitespace-nowrap font-display text-[9px] font-bold uppercase tracking-[0.12em] text-white sm:text-sm sm:tracking-[0.18em]">
            Race Control
          </span>
        </a>

        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          className={cn(
            'flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap font-mono text-[10px] uppercase tracking-wider leading-none sm:text-xs lg:gap-6',
            highlightControls ? 'overflow-visible' : 'overflow-hidden',
          )}
        >
          <button
            type="button"
            onClick={onToggleFrames}
            className={cn(
              'relative cursor-pointer rounded-sm px-1.5 py-1 font-mono text-[10px] uppercase tracking-wider leading-none sm:text-xs transition-colors duration-150',
              isFramesPaused
                ? highlightControls
                  ? 'text-emerald-300'
                  : 'text-zinc-500 hover:text-zinc-300'
                : hasScrolled
                  ? 'text-emerald-400 font-bold drop-shadow-[0_0_8px_rgba(52,211,153,0.5)] hover:text-emerald-300'
                  : 'text-emerald-500/70 hover:text-emerald-400',
            )}
            aria-pressed={isFramesPaused}
            aria-label={isFramesPaused ? 'Resume frame scroll animation' : 'Pause frame scroll animation'}
          >
            {highlightControls && (
              <>
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-sm border border-emerald-400/75"
                  animate={{ opacity: [0.35, 1, 0.35], scale: [1, 1.07, 1] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.span
                  aria-hidden
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.75, duration: 0.3 }}
                  className="absolute left-1/2 top-full mt-3 -translate-x-1/2 whitespace-nowrap rounded-sm border border-emerald-400/40 bg-neutral-950/95 px-2 py-1 font-mono text-[9px] tracking-widest text-emerald-300 shadow-lg"
                >
                  <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-l border-t border-emerald-400/40 bg-neutral-950" />
                  Click · Scroll Video
                </motion.span>
              </>
            )}
            DRS: {isFramesPaused ? 'ENABLE' : isScrolling ? 'ENABLED' : 'AVAILABLE'}
          </button>
          <span className="hidden text-cyan-400 sm:inline">
            ERS: <motion.span>{ersRounded}</motion.span>%
          </span>
          <button
            type="button"
            onClick={onToggleHud}
            className={cn(
              'relative hidden cursor-pointer rounded-sm px-1.5 py-1 font-mono text-[10px] uppercase tracking-wider leading-none sm:inline-block sm:text-xs',
              'transition-all duration-150',
              isHudVisible
                ? 'text-[#d4ff00] hover:text-white hover:drop-shadow-[0_0_6px_rgba(212,255,0,0.6)]'
                : 'text-zinc-600 hover:text-zinc-400',
            )}
            aria-pressed={isHudVisible}
            aria-label={isHudVisible ? 'Hide telemetry HUD' : 'Show telemetry HUD'}
          >
            {highlightControls && (
              <>
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-sm border border-[#d4ff00]/75"
                  animate={{ opacity: [0.35, 1, 0.35], scale: [1, 1.07, 1] }}
                  transition={{ duration: 1.4, delay: 0.35, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.span
                  aria-hidden
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.95, duration: 0.3 }}
                  className="absolute left-1/2 top-full mt-3 -translate-x-1/2 whitespace-nowrap rounded-sm border border-[#d4ff00]/40 bg-neutral-950/95 px-2 py-1 font-mono text-[9px] tracking-widest text-[#d4ff00] shadow-lg"
                >
                  <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-l border-t border-[#d4ff00]/40 bg-neutral-950" />
                  Click · Telemetry
                </motion.span>
              </>
            )}
            HUD: {isHudVisible ? 'ON' : 'OFF'}
          </button>
        </motion.div>

        <button
          type="button"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white md:hidden touch-manipulation"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </motion.nav>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="glass-hud mx-auto mt-2 max-w-6xl rounded-sm border border-white/10 p-4 lg:hidden"
          >
            <ul className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.href}
                    onClick={() => {
                      setMobileOpen(false)
                    }}
                    className={cn(
                      'block rounded-sm px-4 py-3 font-display text-sm font-bold uppercase tracking-wider',
                      activeId === link.id
                        ? 'border border-[#E10600]/50 bg-[#E10600]/15 text-white'
                        : 'text-zinc-500 hover:bg-white/5 hover:text-white',
                    )}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li className="mt-2 border-t border-white/10 pt-2 sm:hidden">
                <button
                  type="button"
                  onClick={onToggleHud}
                  className="flex w-full items-center justify-between rounded-sm px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-zinc-300 hover:bg-white/5"
                >
                  <span>Telemetry HUD</span>
                  <span className={isHudVisible ? 'text-[#d4ff00]' : 'text-zinc-500'}>
                    {isHudVisible ? 'ON' : 'OFF'}
                  </span>
                </button>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
