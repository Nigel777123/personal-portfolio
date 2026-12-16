import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Code2, ExternalLink } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { DURATION, EASE_OUT_EXPO } from '../../config/motion'
import { getProjects, getPrototypeCover, projectFilters } from '../../data/projects'
import type { Project, ProjectCategory } from '../../types'
import { cn } from '../../utils/cn'
import { SectionHeading } from '../ui/SectionHeading'

function PitLaneCard({ project, index }: { project: Project; index: number }) {
  const reducedMotion = useReducedMotion()
  const [useFallback, setUseFallback] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const fallbackCover = getPrototypeCover(project)
  const imgSrc = useFallback ? fallbackCover : project.image
  const isImageUrl = /^(https?:\/\/|\/|data:image)/.test(imgSrc) && !imgFailed

  const handleImageError = () => {
    if (!useFallback && project.image !== fallbackCover) {
      setUseFallback(true)
    } else {
      setImgFailed(true)
    }
  }

  return (
    <article className="surface-raised group relative flex h-full flex-col overflow-hidden transition-[border-color,transform] duration-[var(--duration-fast)] hover:border-white/20">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-3 py-2.5">
        <span className="rounded-[var(--radius-control)] bg-[var(--color-f1-red)] px-2 py-0.5 font-mono-data text-[10px] font-semibold uppercase text-white">
          Bay {String(index + 1).padStart(2, '0')}
        </span>
        <span className="rounded-[var(--radius-control)] border border-white/15 bg-[var(--color-carbon-950)]/80 px-2 py-0.5 font-mono-data text-[10px] tabular-nums text-[var(--color-f1-lime)] backdrop-blur-sm">
          {project.performance}%
        </span>
      </div>

      {/* Consistent 16:9 aspect ratio prevents CLS across live screenshots and prototypes */}
      <div
        className="relative aspect-video w-full overflow-hidden border-b border-white/10 bg-[var(--color-carbon-900)]"
        style={
          isImageUrl
            ? undefined
            : {
                background: imgFailed
                  ? 'linear-gradient(135deg, #141418 0%, #24242b 100%)'
                  : project.image,
              }
        }
      >
        {isImageUrl && (
          <img
            src={imgSrc}
            alt={`${project.title} preview`}
            width={640}
            height={360}
            loading="lazy"
            decoding="async"
            onError={handleImageError}
            className="h-full w-full object-cover object-top transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--color-carbon-950)]/85 via-transparent to-[var(--color-carbon-950)]/30"
          aria-hidden
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-base font-bold uppercase tracking-[0.04em] text-[var(--color-f1-white)] sm:text-lg">
          {project.title}
        </h3>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-300">
          {project.description}
        </p>

        {/* Telemetry performance bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between font-mono-data text-[10px] uppercase text-zinc-400">
            <span>Telemetry</span>
            <span className="tabular-nums text-[var(--color-f1-lime)]">
              {project.performance}%
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full bg-[var(--color-f1-red)]"
              initial={reducedMotion ? { width: `${project.performance}%` } : { width: 0 }}
              whileInView={{ width: `${project.performance}%` }}
              viewport={{ once: true }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: DURATION.slow, ease: EASE_OUT_EXPO }
              }
            />
          </div>
        </div>

        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Technologies used">
          {project.tech.map((tag) => (
            <li
              key={tag}
              className="rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-800)]/90 px-2 py-0.5 font-mono-data text-[11px] uppercase text-zinc-300"
            >
              {tag}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center gap-2 border-t border-white/10 pt-4">
          <a
            href={project.liveUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--color-f1-red)] px-3 py-2 font-mono-data text-xs font-semibold uppercase text-white transition-all duration-[var(--duration-fast)] hover:bg-[var(--color-f1-red-hover)] active:scale-[0.98]"
          >
            <ExternalLink size={14} aria-hidden />
            Live
          </a>
          <a
            href={project.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-white/15 bg-[var(--color-carbon-800)] px-3 py-2 font-mono-data text-xs uppercase text-zinc-200 transition-all duration-[var(--duration-fast)] hover:border-white/30 hover:text-white active:scale-[0.98]"
          >
            <Code2 size={14} aria-hidden />
            Source
          </a>
        </div>
      </div>
    </article>
  )
}

export function Projects() {
  const reducedMotion = useReducedMotion()
  const [filter, setFilter] = useState<ProjectCategory>('all')
  const [activeSlide, setActiveSlide] = useState(0)
  const scrollerRef = useRef<HTMLUListElement>(null)
  const allProjects = getProjects()

  const filtered = useMemo(
    () => (filter === 'all' ? allProjects : allProjects.filter((p) => p.category === filter)),
    [filter, allProjects],
  )

  const handleMobileScroll = () => {
    const el = scrollerRef.current
    if (!el || filtered.length <= 1) return
    const cardWidth = el.scrollWidth / filtered.length
    const idx = Math.round(el.scrollLeft / Math.max(1, cardWidth))
    setActiveSlide(Math.max(0, Math.min(filtered.length - 1, idx)))
  }

  const scrollToSlide = (idx: number) => {
    const el = scrollerRef.current
    if (!el) return
    const child = el.children[idx] as HTMLElement | undefined
    child?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', inline: 'start', block: 'nearest' })
    setActiveSlide(idx)
  }

  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="section-padding mx-auto max-w-6xl"
    >
      <SectionHeading
        id="projects-heading"
        sector="SECTOR 03"
        eyebrow="Pit Lane"
        title="Project Garage"
        subtitle="Each build staged like a garage bay — live website previews, specs, and performance telemetry."
      />

      <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter projects by category">
        {projectFilters.map(({ label, value }) => {
          const isActive = filter === value
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setFilter(value)
                setActiveSlide(0)
              }}
              className={cn(
                'min-h-11 cursor-pointer rounded-[var(--radius-control)] px-4 py-2 font-display text-xs font-bold uppercase tracking-[0.08em] transition-all duration-[var(--duration-fast)] active:scale-[0.98]',
                isActive
                  ? 'bg-[var(--color-f1-red)] text-white f1-red-glow'
                  : 'border border-white/15 bg-[var(--color-carbon-900)] text-zinc-300 hover:border-white/30 hover:text-white',
              )}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Mobile swipe header & counter */}
      <div className="mb-3 flex items-center justify-between sm:hidden">
        <span className="type-kicker text-[11px] text-zinc-400">Swipe Bays</span>
        <span className="type-kicker text-[11px] tabular-nums text-[var(--color-f1-lime)]">
          {String(activeSlide + 1).padStart(2, '0')} / {String(filtered.length).padStart(2, '0')}
        </span>
      </div>

      <div className="relative">
        {/* Subtle mobile edge fade to signal horizontal scrollability */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[var(--color-carbon-950)] to-transparent sm:hidden"
          aria-hidden
        />

        <motion.ul
          ref={scrollerRef}
          onScroll={handleMobileScroll}
          layout={!reducedMotion}
          className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:pb-0"
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((project, idx) => (
              <motion.li
                key={project.id}
                layout={!reducedMotion}
                initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: DURATION.base, ease: EASE_OUT_EXPO }
                }
                className="w-[82vw] max-w-[360px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink"
              >
                <PitLaneCard project={project} index={idx} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      </div>

      {/* Mobile scroll progress dots */}
      {filtered.length > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2 sm:hidden" aria-label="Carousel pagination">
          {filtered.map((project, idx) => {
            const isActive = idx === activeSlide
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => scrollToSlide(idx)}
                aria-label={`View project ${idx + 1}: ${project.title}`}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'h-2 rounded-full transition-all duration-[var(--duration-fast)]',
                  isActive
                    ? 'w-6 bg-[var(--color-f1-red)]'
                    : 'w-2 bg-white/25 hover:bg-white/45',
                )}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
