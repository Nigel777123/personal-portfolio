export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-carbon-950)] px-4 text-center">
      <div className="surface-overlay max-w-md p-8">
        <p className="type-kicker text-[var(--color-f1-red)]">SECTOR 404 // OFF TRACK</p>
        <h1 className="type-section-title mt-3 font-extrabold uppercase text-[var(--color-f1-white)]">
          Route Not Found
        </h1>
        <p className="type-body mt-3 text-zinc-400">
          The page you requested isn&apos;t on this circuit. Return to the starting grid to explore
          the portfolio.
        </p>
        <a
          href="/"
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-[var(--color-f1-red)] px-6 py-3 font-display text-xs font-bold uppercase tracking-[0.1em] text-white f1-red-glow transition-colors hover:bg-[var(--color-f1-red-hover)]"
        >
          Return to Grid
        </a>
      </div>
    </main>
  )
}
