import { ArrowUp } from 'lucide-react'
import { socialLinks } from '../../data/social'
import { scrollTelemetry, triggerWarpBoost } from '../../state/scrollTelemetry'

export function Footer() {
  const year = new Date().getFullYear()

  const handleBackToGrid = () => {
    triggerWarpBoost(1.0)
    if (scrollTelemetry.lenis) {
      scrollTelemetry.lenis.scrollTo(0, { duration: 1.55 })
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <footer className="relative z-[var(--z-content)] border-t border-white/10 bg-[var(--color-carbon-950)]/90 px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 sm:flex-row">
        <div className="text-center sm:text-left">
          <p className="font-display text-sm font-bold uppercase tracking-[0.12em] text-white">
            Nigel Fernandes
          </p>
          <p className="mt-1 font-mono-data text-[11px] uppercase text-zinc-400">
            © {year} — Pit Lane to Podium
          </p>
        </div>

        <ul className="flex flex-wrap items-center justify-center gap-2" aria-label="Social links">
          {socialLinks.map((link) => (
            <li key={link.name}>
              <a
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-white/10 bg-zinc-900 px-3 py-2 font-mono-data text-[11px] uppercase text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
              >
                {link.name}
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={handleBackToGrid}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-white/15 bg-zinc-900 px-4 py-2 font-mono-data text-xs uppercase text-zinc-200 transition-colors hover:border-[var(--color-f1-red)] hover:text-white"
        >
          <ArrowUp size={15} aria-hidden />
          Back to the Grid
        </button>
      </div>
    </footer>
  )
}
