import { motion, useReducedMotion } from 'framer-motion'
import { fadeUp, reducedMotionFade, VIEWPORT_ONCE } from '../../config/motion'

interface SectionHeadingProps {
  id?: string
  sector?: string
  eyebrow: string
  title: string
  subtitle?: string
}

export function SectionHeading({ id, sector, eyebrow, title, subtitle }: SectionHeadingProps) {
  const reducedMotion = useReducedMotion()

  return (
    <motion.header
      className="mb-10 max-w-2xl md:mb-14"
      variants={reducedMotion ? reducedMotionFade : fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
    >
      <p className="type-kicker mb-3 flex items-center gap-2.5 text-zinc-400">
        <span className="inline-block h-3 w-0.5 bg-[var(--color-f1-red)]" aria-hidden />
        {sector && <span className="text-[var(--color-f1-red)]">{sector}</span>}
        {sector && <span className="text-zinc-600" aria-hidden>//</span>}
        <span>{eyebrow}</span>
      </p>
      <h2 id={id} className="type-section-title font-extrabold uppercase text-[var(--color-f1-white)]">
        {title}
      </h2>
      <div className="racing-stripe mt-4 max-w-28" aria-hidden />
      {subtitle && (
        <p className="type-body mt-4 text-zinc-300">{subtitle}</p>
      )}
    </motion.header>
  )
}
