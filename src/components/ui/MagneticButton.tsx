import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode, RefObject } from 'react'
import { DURATION, EASE_OUT_EXPO } from '../../config/motion'
import { useMagnetic } from '../../hooks/useMagnetic'
import { cn } from '../../utils/cn'

interface MagneticButtonProps {
  children: ReactNode
  href?: string
  onClick?: () => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
  onTouchStart?: () => void
  onTouchEnd?: () => void
  variant?: 'primary' | 'secondary' | 'ghost'
  className?: string
  type?: 'button' | 'submit'
  disabled?: boolean
}

const variants = {
  primary:
    'bg-[var(--color-f1-red)] text-white font-bold uppercase tracking-[0.1em] f1-red-glow hover:bg-[var(--color-f1-red-hover)] border border-white/15',
  secondary:
    'border border-white/20 bg-[var(--color-carbon-900)]/90 text-[var(--color-f1-white)] font-semibold uppercase tracking-[0.08em] hover:border-white/40 hover:bg-[var(--color-carbon-800)]',
  ghost: 'text-zinc-300 hover:text-white uppercase tracking-[0.08em]',
}

export function MagneticButton({
  children,
  href,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onTouchStart,
  onTouchEnd,
  variant = 'primary',
  className,
  type = 'button',
  disabled,
}: MagneticButtonProps) {
  const reducedMotion = useReducedMotion()
  const { ref, onMouseMove, onMouseLeave: onMagneticMouseLeave } = useMagnetic(0.14)
  const classes = cn(
    'inline-flex min-h-12 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-[var(--radius-control)] px-5 py-3 font-display text-xs transition-[background-color,border-color,box-shadow,color] duration-[var(--duration-fast)] sm:px-6 sm:text-sm',
    variants[variant],
    disabled && 'pointer-events-none opacity-50',
    className,
  )

  const motionProps = reducedMotion
    ? {}
    : {
        whileHover: { scale: 1.02 },
        whileTap: { scale: 0.98 },
        transition: { duration: DURATION.fast, ease: EASE_OUT_EXPO },
      }

  if (href) {
    return (
      <motion.a
        ref={ref as RefObject<HTMLAnchorElement>}
        href={href}
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={() => {
          onMouseLeave?.()
          onMagneticMouseLeave()
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={() => {
          onTouchEnd?.()
          onMouseLeave?.()
          onMagneticMouseLeave()
        }}
        className={classes}
        onMouseMove={onMouseMove}
        {...motionProps}
      >
        {children}
      </motion.a>
    )
  }

  return (
    <motion.button
      ref={ref as RefObject<HTMLButtonElement>}
      type={type}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={() => {
        onMouseLeave?.()
        onMagneticMouseLeave()
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={() => {
        onTouchEnd?.()
        onMouseLeave?.()
        onMagneticMouseLeave()
      }}
      disabled={disabled}
      className={classes}
      onMouseMove={onMouseMove}
      {...motionProps}
    >
      {children}
    </motion.button>
  )
}
