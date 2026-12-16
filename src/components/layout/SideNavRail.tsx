import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { navLinks, sectionIds } from '../../data/navigation'
import { useActiveSection } from '../../hooks/useActiveSection'
import { cn } from '../../utils/cn'

export function SideNavRail() {
  const reducedMotion = useReducedMotion()
  const activeId = useActiveSection(sectionIds)
  const { scrollYProgress } = useScroll()
  const markerTop = useTransform(scrollYProgress, [0, 1], ['6%', '88%'])

  return (
    <nav
      aria-label="Section rail navigation"
      className="fixed left-4 top-1/2 z-[var(--z-rail)] hidden -translate-y-1/2 lg:flex xl:left-6"
    >
      <div className="relative flex flex-col gap-5 py-3 pl-6">
        {/* Vertical base track */}
        <div
          aria-hidden
          className="absolute bottom-3 left-[6px] top-3 w-px bg-white/12"
        />
        {/* Scroll-linked progress line */}
        <motion.div
          aria-hidden
          className="absolute bottom-3 left-[6px] top-3 w-[2px] -translate-x-[0.5px] origin-top bg-[var(--color-f1-red)]"
          style={{ scaleY: reducedMotion ? 0 : scrollYProgress }}
        />

        {/* Gliding F1 marker */}
        {!reducedMotion && (
          <motion.span
            aria-hidden
            style={{ top: markerTop }}
            className="pointer-events-none absolute -left-[6px] z-20 flex h-7 w-6 items-center justify-center"
          >
            <svg viewBox="0 0 24 34" className="h-6 w-5" fill="none">
              <rect x="5" y="2" width="14" height="3.2" rx="0.8" fill="#E10600" />
              <rect x="2.5" y="6" width="4" height="6.5" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
              <rect x="17.5" y="6" width="4" height="6.5" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
              <path d="M8.5 5.5H15.5L17 14L14.5 24H9.5L7 14L8.5 5.5Z" fill="#E10600" />
              <ellipse cx="12" cy="14" rx="2" ry="3.2" fill="#0a0a0a" stroke="#f5f5f5" strokeWidth="0.9" />
              <rect x="2.5" y="21" width="4" height="6" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
              <rect x="17.5" y="21" width="4" height="6" rx="1.2" fill="#18181b" stroke="#52525b" strokeWidth="0.8" />
              <path d="M10.2 24H13.8L12.8 31H11.2L10.2 24Z" fill="#f5f5f5" />
              <path d="M4 29.5L12 32.5L20 29.5L19 31.5L12 33.5L5 31.5L4 29.5Z" fill="#E10600" />
              <circle cx="12" cy="3.6" r="1" fill="#d4ff00" />
            </svg>
          </motion.span>
        )}

        {navLinks.map((link) => {
          const isActive = activeId === link.id
          return (
            <a
              key={link.id}
              href={link.href}
              aria-current={isActive ? 'page' : undefined}
              className="group relative flex min-h-8 items-center rounded-[var(--radius-control)]"
            >
              <span
                className={cn(
                  'absolute -left-6 flex h-3 w-3 items-center justify-center rounded-full border transition-colors duration-[var(--duration-fast)]',
                  isActive
                    ? 'border-[var(--color-f1-red)] bg-[var(--color-carbon-950)]'
                    : 'border-white/25 bg-[var(--color-carbon-950)] group-hover:border-white/60',
                )}
                aria-hidden
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full transition-colors',
                    isActive ? 'bg-[var(--color-f1-red)]' : 'bg-white/30 group-hover:bg-white/70',
                  )}
                />
              </span>

              <span className="relative inline-flex items-center gap-1.5 px-2.5 py-1">
                {isActive && (
                  <motion.span
                    layoutId={reducedMotion ? undefined : 'side-nav-pill'}
                    className="absolute inset-0 rounded-[var(--radius-control)] border border-[var(--color-f1-red)]/55 bg-[var(--color-f1-red)]/12"
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
                <span
                  className={cn(
                    'font-display text-[11px] font-bold uppercase tracking-[0.06em] transition-colors duration-[var(--duration-fast)]',
                    isActive
                      ? 'relative z-10 text-white'
                      : 'hidden text-zinc-400 group-hover:inline group-hover:text-white group-focus-visible:inline',
                  )}
                >
                  {link.label}
                </span>
                <span
                  className={cn(
                    'relative z-10 font-mono-data text-[10px] transition-colors',
                    isActive
                      ? 'text-[var(--color-f1-lime)]'
                      : 'text-zinc-500 group-hover:text-zinc-300',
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
