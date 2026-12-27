import { ChevronLeft, ChevronRight, Code2, ExternalLink } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getProjects, projectFilters, PROJECTS_KEY } from '../../../data/projects'
import { setGarageState, useGarage } from '../../../state/garageStore'
import type { Project, ProjectCategory } from '../../../types'
import { cn } from '../../../utils/cn'

export function ProjectsPanel() {
  const { selectedProjectIndex } = useGarage()
  const [allProjects, setAllProjects] = useState<Project[]>(() => getProjects())
  const [filter, setFilter] = useState<ProjectCategory>('all')
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({})
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    const sync = () => setAllProjects(getProjects())
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === PROJECTS_KEY) sync()
    }
    window.addEventListener('storage', onStorage)
    sync()
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const filtered = useMemo(
    () => (filter === 'all' ? allProjects : allProjects.filter((p) => p.category === filter)),
    [allProjects, filter],
  )

  const currentProject = useMemo(() => {
    if (!filtered.length) return null
    const globalPick = allProjects[selectedProjectIndex]
    if (globalPick && filtered.some((p) => p.id === globalPick.id)) return globalPick
    return filtered[0]
  }, [allProjects, filtered, selectedProjectIndex])

  const filteredIdx = currentProject ? filtered.findIndex((p) => p.id === currentProject.id) : 0

  const selectFiltered = (nextFilteredIdx: number) => {
    if (!filtered.length) return
    const wrapped = (nextFilteredIdx + filtered.length) % filtered.length
    const target = filtered[wrapped]
    const globalIdx = allProjects.findIndex((p) => p.id === target.id)
    if (globalIdx >= 0) setGarageState({ selectedProjectIndex: globalIdx })
  }

  // Left/Right arrow keys switch project screens while Projects panel is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        selectFiltered(filteredIdx + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        selectFiltered(filteredIdx - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const isImageUrl =
    currentProject &&
    /^(https?:\/\/|\/|data:image)/.test(currentProject.image) &&
    !imgFailed[currentProject.id]

  return (
    <div className="mt-4 flex flex-col gap-3">
      {/* Filter chips */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter projects">
        {projectFilters.map((f) => {
          const active = filter === f.value
          return (
            <button
              key={f.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(f.value)
                const nextList =
                  f.value === 'all'
                    ? allProjects
                    : allProjects.filter((p) => p.category === f.value)
                if (nextList[0]) {
                  const idx = allProjects.findIndex((p) => p.id === nextList[0].id)
                  if (idx >= 0) setGarageState({ selectedProjectIndex: idx })
                }
              }}
              className={cn(
                'min-h-9 cursor-pointer rounded-md border px-2.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.12em] transition-colors',
                active
                  ? 'border-[var(--color-f1-red)] bg-[var(--color-f1-red)] text-white'
                  : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white',
              )}
            >
              {f.label}
            </button>
          )
        })}
      </div>

      {currentProject ? (
        <div
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return
            const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current
            touchStartX.current = null
            if (Math.abs(dx) > 40) selectFiltered(filteredIdx + (dx < 0 ? 1 : -1))
          }}
          className="overflow-hidden rounded-xl border border-white/12 bg-black/45"
        >
          {/* Monitor preview */}
          <div
            className="relative aspect-video w-full overflow-hidden border-b border-white/10 bg-zinc-900"
            style={
              isImageUrl
                ? undefined
                : {
                    background:
                      imgFailed[currentProject.id]
                        ? 'linear-gradient(135deg, #16161b 0%, #26262f 100%)'
                        : currentProject.image,
                  }
            }
          >
            {isImageUrl && (
              <img
                src={currentProject.image}
                alt={`${currentProject.title} preview`}
                width={480}
                height={270}
                loading="lazy"
                onError={() => setImgFailed((prev) => ({ ...prev, [currentProject.id]: true }))}
                className="h-full w-full object-cover object-top"
              />
            )}
            <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between">
              <span className="rounded bg-[var(--color-f1-red)] px-2 py-0.5 font-mono-data text-[10px] font-bold uppercase text-white">
                Bay {String(allProjects.findIndex((p) => p.id === currentProject.id) + 1).padStart(2, '0')}
              </span>
              <span className="rounded border border-white/15 bg-black/75 px-2 py-0.5 font-mono-data text-[10px] tabular-nums text-[var(--color-f1-lime)]">
                {currentProject.performance}%
              </span>
            </div>
          </div>

          <div className="p-3.5">
            <h3 className="font-display text-base font-extrabold uppercase tracking-[0.04em] text-white">
              {currentProject.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              {currentProject.description || 'Engineered and published on GitHub.'}
            </p>

            <ul className="mt-3 flex flex-wrap gap-1" aria-label="Technologies">
              {currentProject.tech.map((t) => (
                <li
                  key={t}
                  className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono-data text-[9px] uppercase text-zinc-300"
                >
                  {t}
                </li>
              ))}
            </ul>

            <div className="mt-3.5 flex gap-2">
              {currentProject.liveUrl && currentProject.liveUrl !== '#' && (
                <a
                  href={currentProject.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-[var(--color-f1-red)] px-3 font-mono-data text-[11px] font-bold uppercase text-white hover:bg-[var(--color-f1-red-hover)]"
                >
                  <ExternalLink size={13} aria-hidden />
                  Live
                </a>
              )}
              {currentProject.githubUrl && currentProject.githubUrl !== '#' && (
                <a
                  href={currentProject.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 font-mono-data text-[11px] font-bold uppercase text-zinc-200 hover:border-white/40 hover:text-white"
                >
                  <Code2 size={13} aria-hidden />
                  Source
                </a>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-white/10 bg-black/40 p-4 text-xs text-zinc-400">
          No projects in this category yet.
        </p>
      )}

      {/* Prev / Next screen controls */}
      {filtered.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => selectFiltered(filteredIdx - 1)}
            aria-label="Previous project screen"
            className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-black/45 px-2.5 font-mono-data text-[10px] font-bold uppercase text-zinc-200 hover:border-white/40 hover:text-white"
          >
            <ChevronLeft size={14} aria-hidden />
            Prev
          </button>
          <span className="font-mono-data text-[10px] tabular-nums text-zinc-400">
            SCREEN {filteredIdx + 1} / {filtered.length}
          </span>
          <button
            type="button"
            onClick={() => selectFiltered(filteredIdx + 1)}
            aria-label="Next project screen"
            className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-black/45 px-2.5 font-mono-data text-[10px] font-bold uppercase text-zinc-200 hover:border-white/40 hover:text-white"
          >
            Next
            <ChevronRight size={14} aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
