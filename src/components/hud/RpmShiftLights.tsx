import { motion, useTransform } from 'framer-motion'
import { useF1Scroll } from '../../context/F1ScrollContext'
import { cn } from '../../utils/cn'

const LIGHT_COUNT = 12

export function RpmShiftLights() {
  const { rpmProgress } = useF1Scroll()

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[4.1rem] z-[var(--z-hud)] hidden justify-center px-4 md:flex"
      aria-hidden
    >
      <div className="flex gap-1 rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-950)]/85 px-2.5 py-1 backdrop-blur-md">
        {Array.from({ length: LIGHT_COUNT }).map((_, i) => (
          <RpmLight key={i} index={i} total={LIGHT_COUNT} progress={rpmProgress} />
        ))}
      </div>
    </div>
  )
}

function RpmLight({
  index,
  total,
  progress,
}: {
  index: number
  total: number
  progress: ReturnType<typeof useF1Scroll>['rpmProgress']
}) {
  const threshold = (index + 1) / total
  const opacity = useTransform(progress, (p) => (p >= threshold - 1 / total ? 1 : 0.14))

  const colorClass =
    index < total * 0.5
      ? 'bg-[var(--color-f1-lime)]'
      : index < total * 0.8
        ? 'bg-amber-400'
        : 'bg-[var(--color-f1-red)]'

  return (
    <motion.div
      className={cn('h-1.5 w-2 rounded-[2px]', colorClass)}
      style={{ opacity }}
    />
  )
}
