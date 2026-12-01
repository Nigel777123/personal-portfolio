import { motion, useScroll, useSpring, useTransform, useVelocity } from 'framer-motion'
import { navLinks, sectionIds } from '../../data/navigation'
import { useActiveSection } from '../../hooks/useActiveSection'
import { cn } from '../../utils/cn'

/**
 * Fixed left-side vertical navigation rail.
 * Displays the gear-mapped section links (HOME G1 – CONTACT G8) along a
 * scroll-reactive vertical track line with a gliding F1 marker and checkered active pill.
 */
export function SideNavRail() {
  const activeId = useActiveSection(sectionIds)
  const { scrollYProgress } = useScroll()
  const scrollVelocity = useVelocity(scrollYProgress)
  const smoothVelocity = useSpring(scrollVelocity, { stiffness: 160, damping: 24 })
  const railGlowOpacity = useTransform(smoothVelocity, [-0.5, 0, 0.5], [1, 0.45, 1])
  const markerTop = useTransform(scrollYProgress, [0, 1], ['6%', '88%'])

  return (
    <nav
      aria-label="Section rail navigation"
      className="fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 md:flex xl:left-6"
    >
      <div className="relative flex flex-col gap-5 py-3 pl-6">
        {/* Straight vertical base track line */}
        <div
          aria-hidden
          className="absolute bottom-3 left-[6px] top-3 w-px bg-white/10"
        />
        {/* Scroll-linked straight progress line */}
        <motion.div
          aria-hidden
          className="absolute bottom-3 left-[6px] top-3 w-[2px] -translate-x-[0.5px] origin-top bg-gradient-to-b from-[#E10600] via-white to-[#d4ff00]"
          style={{ scaleY: scrollYProgress, opacity: railGlowOpacity }}
        />

        {/* Telemetry ruler micro-ticks */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-4 left-[2px] top-4 flex flex-col justify-between"
        >
          {Array.from({ length: 13 }, (_, idx) => (
            <span
              key={idx}
              className={cn(
                'block h-px bg-white/15',
                idx % 3 === 0 ? 'w-2.5' : 'w-1.5',
              )}
            />
          ))}
        </div>

        {/* Smoothly gliding top-down F1 racecar driven directly by vertical scroll */}
        <motion.span
          aria-hidden
          style={{ top: markerTop }}
          className="pointer-events-none absolute -left-[6px] z-20 flex h-7 w-6 items-center justify-center drop-shadow-[0_0_8px_rgba(225,6,0,0.85)]"
        >
          <svg viewBox="0 0 24 34" className="h-7 w-5" fill="none">
            {/* Rear wing */}
            <rect x="5" y="2" width="14" height="3.2" rx="0.8" fill="#E10600" />
            {/* Rear tires */}
            <rect x="2.5" y="6" width="4" height="6.5" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
            <rect x="17.5" y="6" width="4" height="6.5" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
            {/* Sidepods & chassis */}
            <path d="M8.5 5.5H15.5L17 14L14.5 24H9.5L7 14L8.5 5.5Z" fill="#E10600" />
            {/* Cockpit / Halo */}
            <ellipse cx="12" cy="14" rx="2" ry="3.2" fill="#09090b" stroke="#d4ff00" strokeWidth="0.9" />
            {/* Front tires */}
            <rect x="2.5" y="21" width="4" height="6" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
            <rect x="17.5" y="21" width="4" height="6" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
            {/* Nose cone */}
            <path d="M10.2 24H13.8L12.8 31H11.2L10.2 24Z" fill="#f4f4f5" />
            {/* Front wing */}
            <path d="M4 29.5L12 32.5L20 29.5L19 31.5L12 33.5L5 31.5L4 29.5Z" fill="#E10600" />
            {/* Rear rain light */}
            <circle cx="12" cy="3.6" r="1" fill="#d4ff00" />
          </svg>
        </motion.span>

        {navLinks.map((link) => {
          const isActive = activeId === link.id
          return (
            <a
              key={link.id}
              href={link.href}
              className="group relative flex items-center"
            >
              {/* Static stop node */}
              <span
                className={cn(
                  'absolute -left-6 flex h-3 w-3 items-center justify-center rounded-full border transition-colors duration-200',
                  isActive
                    ? 'border-[#d4ff00]/80 bg-zinc-950'
                    : 'border-white/25 bg-zinc-950 group-hover:border-white/60',
                )}
              >
                <span
                  className={cn(
                    'h-1 w-1 rounded-full transition-colors',
                    isActive ? 'bg-[#d4ff00]' : 'bg-white/30 group-hover:bg-white/70',
                  )}
                />
              </span>

              <span className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5">
                {isActive && (
                  <motion.span
                    layoutId="side-nav-pill"
                    className="checkered-active absolute inset-0 rounded-sm border border-[#d4ff00]/40 bg-[#d4ff00]/10"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span
                  className={cn(
                    'font-display text-[11px] font-bold uppercase tracking-wider transition-all duration-200',
                    isActive
                      ? 'relative z-10 text-white opacity-100'
                      : 'hidden text-zinc-400 group-hover:inline group-hover:text-white',
                  )}
                >
                  {link.label}
                </span>
                <span
                  className={cn(
                    'relative z-10 font-mono-data text-[9px] transition-colors',
                    isActive ? 'text-[#d4ff00]' : 'text-zinc-600 group-hover:text-zinc-400',
                  )}
                >
                  G{link.gear}
                </span>
              </span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}

