import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DURATION, EASE_OUT_EXPO } from '../../config/motion'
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
  onDismissHint?: () => void
}

export function Navbar({
  isHudVisible,
  onToggleHud,
  isFramesPaused,
  onToggleFrames,
  highlightControls = false,
  onDismissHint,
}: NavbarProps) {
  const reducedMotion = useReducedMotion()
  const activeId = useActiveSection(sectionIds)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [hasScrolled, setHasScrolled] = useState(false)
  const [isScrolling, setIsScrolling] = useState(false)
  const scrollDebounceRef = useRef<number | null>(null)

  const { scrollYProgress } = useScroll()
  const ersRaw = useTransform(scrollYProgress, [0, 1], [100, 0])
  const ersRounded = useTransform(ersRaw, (v) => Math.round(v))

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const scrolled = typeof latest === 'number' ? latest > 0.02 : false
    setHasScrolled(scrolled)

    setIsScrolling(true)
    if (scrollDebounceRef.current) {
      window.clearTimeout(scrollDebounceRef.current)
    }
    scrollDebounceRef.current = window.setTimeout(() => {
      setIsScrolling(false)
      scrollDebounceRef.current = null
    }, 150)
  })

  useEffect(() => {
    return () => {
      if (scrollDebounceRef.current) {
        window.clearTimeout(scrollDebounceRef.current)
      }
    }
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-[var(--z-navbar)] px-2 pt-[max(env(safe-area-inset-top),0.5rem)] sm:px-6 sm:pt-3.5">
      <nav
        className={cn(
          'surface-overlay mx-auto flex min-h-[48px] w-full max-w-2xl items-center justify-between gap-1 overflow-hidden rounded-[var(--radius-pill)] px-2.5 py-1 transition-colors duration-[var(--duration-base)] sm:gap-2 sm:px-6 lg:justify-center lg:gap-8',
          hasScrolled
            ? 'border-lime-500/30 shadow-[0_0_24px_rgba(132,204,22,0.1)]'
            : 'border-white/10',
        )}
        aria-label="Main navigation"
      >
        <a
          href="#home"
          className="flex min-h-10 min-w-0 shrink-0 items-center gap-1 rounded-full pr-0.5 transition-opacity duration-[var(--duration-fast)] hover:opacity-90 sm:min-h-11 sm:gap-2 sm:pr-1"
        >
          <span className="-mr-2 origin-left scale-[0.76] sm:mr-0 sm:scale-95">
            <TrackMapLogo />
          </span>
          <span className="whitespace-nowrap font-display text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--color-f1-white)] sm:text-xs sm:tracking-[0.14em]">
            Race Control
          </span>
        </a>

        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap font-mono-data text-[10px] uppercase leading-none sm:gap-2 sm:text-xs lg:gap-6">
          <button
            type="button"
            onClick={onToggleFrames}
            title={
              isFramesPaused
                ? 'Enable scroll-driven backdrop frames'
                : 'Pause scroll-driven backdrop frames'
            }
            aria-pressed={!isFramesPaused}
            aria-label={
              isFramesPaused
                ? 'Enable scroll-driven backdrop frames'
                : 'Pause scroll-driven backdrop frames'
            }
            className={cn(
              'min-h-10 cursor-pointer rounded-full px-1.5 py-1.5 transition-all duration-[var(--duration-fast)] active:scale-[0.98] sm:min-h-11 sm:px-2',
              isFramesPaused
                ? highlightControls
                  ? 'text-emerald-300'
                  : 'text-zinc-500 hover:text-zinc-300'
                : hasScrolled
                  ? 'font-bold text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.45)] hover:text-emerald-300'
                  : 'text-emerald-500/80 hover:text-emerald-400',
            )}
          >
            DRS: {isFramesPaused ? 'ENABLE' : isScrolling ? 'ENABLED' : 'AVAILABLE'}
          </button>

          <span
            className="hidden items-center text-cyan-400 sm:inline-flex"
            title="Scroll energy remaining"
          >
            ERS:&nbsp;<motion.span className="tabular-nums">{ersRounded}</motion.span>%
          </span>

          <button
            type="button"
            onClick={onToggleHud}
            title={isHudVisible ? 'Hide telemetry HUD' : 'Show telemetry HUD'}
            aria-pressed={isHudVisible}
            aria-label={isHudVisible ? 'Hide telemetry HUD' : 'Show telemetry HUD'}
            className={cn(
              'hidden min-h-11 cursor-pointer rounded-full px-2 py-1.5 transition-all duration-[var(--duration-fast)] active:scale-[0.98] sm:inline-flex sm:items-center',
              isHudVisible
                ? 'text-[#d4ff00] hover:text-white hover:drop-shadow-[0_0_6px_rgba(212,255,0,0.5)]'
                : 'text-zinc-500 hover:text-zinc-300',
            )}
          >
            HUD: {isHudVisible ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-200 transition-colors duration-[var(--duration-fast)] hover:bg-white/10 hover:text-white active:scale-[0.98] sm:h-11 sm:w-11 lg:hidden touch-manipulation"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
          </button>
        </div>
      </nav>

      {/* Non-overlapping, dismissible 7.5s control hint */}
      <AnimatePresence>
        {highlightControls && !mobileOpen && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: DURATION.fast, ease: EASE_OUT_EXPO }}
            className="surface-overlay mx-auto mt-2 flex w-fit max-w-full items-center gap-3 rounded-[var(--radius-pill)] px-3.5 py-1.5 font-mono-data text-[11px] text-zinc-300"
            role="status"
          >
            <span>
              Tip: toggle <strong className="text-[var(--color-f1-lime)]">DRS</strong> for scroll
              frames or <strong className="text-[var(--color-f1-lime)]">HUD</strong> for telemetry
            </span>
            {onDismissHint && (
              <button
                type="button"
                onClick={onDismissHint}
                aria-label="Dismiss tip"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X size={12} aria-hidden />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Thumb-friendly mobile navigation menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-nav-menu"
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: DURATION.fast, ease: EASE_OUT_EXPO }}
            className="surface-overlay mx-auto mt-2 max-w-3xl p-3 lg:hidden"
          >
            <ul className="flex flex-col gap-1">
              {navLinks.map((link) => {
                const isActive = activeId === link.id
                return (
                  <li key={link.id}>
                    <a
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex min-h-12 items-center justify-between rounded-[var(--radius-control)] px-4 py-2.5 font-display text-sm font-bold uppercase tracking-[0.08em] transition-colors',
                        isActive
                          ? 'border border-[var(--color-f1-red)]/60 bg-[var(--color-f1-red)]/15 text-white'
                          : 'text-zinc-300 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <span>{link.label}</span>
                      {link.gear && (
                        <span className="font-mono-data text-[11px] text-zinc-400">
                          G{link.gear}
                        </span>
                      )}
                    </a>
                  </li>
                )
              })}
              <li className="mt-1.5 border-t border-white/10 pt-2 sm:hidden">
                <button
                  type="button"
                  onClick={onToggleHud}
                  aria-pressed={isHudVisible}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] px-4 py-2.5 font-mono-data text-xs uppercase text-zinc-300 hover:bg-white/5"
                >
                  <span>Telemetry HUD</span>
                  <span
                    className={
                      isHudVisible ? 'font-semibold text-[var(--color-f1-lime)]' : 'text-zinc-500'
                    }
                  >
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
