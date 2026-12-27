import { ArrowDownToLine, Compass, Flag, Monitor, Volume2, VolumeX } from 'lucide-react'
import { backToGarage } from '../../../state/garageActions'
import { setGarageState, useGarage } from '../../../state/garageStore'
import { setRaceMode, setWorldActive } from '../../../state/scrollTelemetry'

export function DoorPanel() {
  const { doorOpen, doorSound, doorTicker } = useGarage()

  const handleToggleDoor = () => {
    setGarageState({ doorOpen: !doorOpen })
  }

  const handleEnterTrack = () => {
    setGarageState({ doorOpen: true, panelOpen: false, active: 'overview' })
    setWorldActive(true)
    setRaceMode(true)
    document.documentElement.style.setProperty('--world-opacity', '1')
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <button
        type="button"
        onClick={handleToggleDoor}
        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--color-f1-lime)]/50 bg-[var(--color-f1-lime)]/12 px-4 py-2.5 font-display text-xs font-extrabold uppercase tracking-[0.1em] text-[var(--color-f1-lime)] transition-colors hover:bg-[var(--color-f1-lime)]/20"
      >
        <ArrowDownToLine
          size={14}
          className={doorOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
          aria-hidden
        />
        {doorOpen ? 'Close Garage Door' : 'Roll Up Garage Door'}
      </button>

      <button
        type="button"
        onClick={handleEnterTrack}
        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-[var(--color-f1-red)] px-4 py-2.5 font-display text-xs font-extrabold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[var(--color-f1-red-hover)]"
      >
        <Flag size={14} aria-hidden />
        Drive Albert Park Circuit
      </button>

      {/* Optional Living Door toggles (both OFF by default) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={doorSound}
          onClick={() => setGarageState({ doorSound: !doorSound })}
          className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
            doorSound
              ? 'border-[var(--color-f1-lime)]/60 bg-[var(--color-f1-lime)]/15 text-[var(--color-f1-lime)]'
              : 'border-white/12 bg-black/40 text-zinc-400 hover:text-white'
          }`}
        >
          {doorSound ? <Volume2 size={13} aria-hidden /> : <VolumeX size={13} aria-hidden />}
          SFX: {doorSound ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          aria-pressed={doorTicker}
          onClick={() => setGarageState({ doorTicker: !doorTicker })}
          className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
            doorTicker
              ? 'border-[var(--color-f1-lime)]/60 bg-[var(--color-f1-lime)]/15 text-[var(--color-f1-lime)]'
              : 'border-white/12 bg-black/40 text-zinc-400 hover:text-white'
          }`}
        >
          <Monitor size={13} aria-hidden />
          Ticker: {doorTicker ? 'ON' : 'OFF'}
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          setGarageState({ doorOpen: false })
          backToGarage()
        }}
        className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/10 bg-black/40 px-3 font-mono-data text-[10px] uppercase tracking-[0.1em] text-zinc-400 hover:text-white"
      >
        <Compass size={13} aria-hidden />
        Return to Garage Bay
      </button>
    </div>
  )
}
