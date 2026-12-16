import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, CheckCircle2, Copy, Mail, Radio, Send } from 'lucide-react'
import {
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { DURATION, EASE_OUT_EXPO, fadeUp, reducedMotionFade, VIEWPORT_ONCE } from '../../config/motion'
import { socialLinks } from '../../data/social'
import { cn } from '../../utils/cn'
import { MagneticButton } from '../ui/MagneticButton'
import { SectionHeading } from '../ui/SectionHeading'

interface FormState {
  name: string
  email: string
  message: string
}

interface FormErrors {
  name?: string
  email?: string
  message?: string
}

function validate({ name, email, message }: FormState): FormErrors {
  const errors: FormErrors = {}
  if (!name.trim()) errors.name = 'Call sign is required.'
  if (!email.trim()) {
    errors.email = 'Email address is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  if (!message.trim()) errors.message = 'Message is required.'
  else if (message.trim().length < 10) errors.message = 'Please enter at least 10 characters.'
  return errors
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current">
      <path d="M12 2.5a9.5 9.5 0 0 0-3.01 18.51c.48.09.66-.21.66-.47 0-.23-.01-.84-.01-1.65-2.69.59-3.26-1.3-3.26-1.3-.44-1.12-1.07-1.42-1.07-1.42-.88-.6.07-.59.07-.59.97.07 1.48 1 1.48 1 .86 1.47 2.26 1.04 2.81.8.09-.63.34-1.04.62-1.28-2.15-.25-4.42-1.08-4.42-4.82 0-1.06.38-1.93 1-2.61-.1-.24-.43-1.23.09-2.56 0 0 .82-.26 2.68 1a9.2 9.2 0 0 1 4.88 0c1.86-1.26 2.68-1 2.68-1 .52 1.33.19 2.32.09 2.56.62.68 1 1.55 1 2.61 0 3.75-2.28 4.56-4.44 4.81.35.3.66.88.66 1.78 0 1.28-.01 2.31-.01 2.62 0 .26.18.56.67.46A9.5 9.5 0 0 0 12 2.5Z" />
    </svg>
  )
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current">
      <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 2.7A5.3 5.3 0 1 1 6.7 12 5.3 5.3 0 0 1 12 6.7Zm0 2A3.3 3.3 0 1 0 15.3 12 3.3 3.3 0 0 0 12 8.7Zm5.2-1.35a1.2 1.2 0 1 1-1.2 1.2 1.2 1.2 0 0 1 1.2-1.2Z" />
    </svg>
  )
}

function LinkedinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current">
      <path d="M6.5 4.5A1.75 1.75 0 1 1 6.5 8a1.75 1.75 0 0 1 0-3.5ZM5 9h3v10H5V9Zm5 0h2.9v1.37h.04C13.35 9.53 14.36 9 15.8 9c3.02 0 3.2 1.98 3.2 4.55V19h-3v-4.1c0-.98-.02-2.24-1.36-2.24s-1.57 1.06-1.57 2.16V19H10V9Z" />
    </svg>
  )
}

const socialIconMap = {
  github: GithubIcon,
  instagram: InstagramIcon,
  linkedin: LinkedinIcon,
  mail: Mail,
} as const

function FormInput({
  id,
  label,
  error,
  ...props
}: {
  id: string
  label: string
  error?: string
} & InputHTMLAttributes<HTMLInputElement>) {
  const errorId = `${id}-error`
  return (
    <div>
      <label
        htmlFor={id}
        className="type-kicker mb-1.5 block text-[11px] font-semibold text-zinc-300"
      >
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'min-h-12 w-full rounded-[var(--radius-control)] border bg-[var(--color-carbon-900)] px-4 py-3 font-mono-data text-sm text-white placeholder:text-zinc-500 transition-colors duration-[var(--duration-fast)] focus:border-[var(--color-f1-red)] focus:outline-none focus:ring-2 focus:ring-[var(--color-f1-red)]/35 disabled:cursor-not-allowed disabled:opacity-50',
          error ? 'border-[var(--color-f1-red)]' : 'border-white/15',
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 font-mono-data text-xs text-[#ff4d4d]">
          {error}
        </p>
      )}
    </div>
  )
}

function FormTextarea({
  id,
  label,
  error,
  ...props
}: {
  id: string
  label: string
  error?: string
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const errorId = `${id}-error`
  return (
    <div>
      <label
        htmlFor={id}
        className="type-kicker mb-1.5 block text-[11px] font-semibold text-zinc-300"
      >
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'w-full resize-none rounded-[var(--radius-control)] border bg-[var(--color-carbon-900)] px-4 py-3 font-mono-data text-sm text-white placeholder:text-zinc-500 transition-colors duration-[var(--duration-fast)] focus:border-[var(--color-f1-red)] focus:outline-none focus:ring-2 focus:ring-[var(--color-f1-red)]/35 disabled:cursor-not-allowed disabled:opacity-50',
          error ? 'border-[var(--color-f1-red)]' : 'border-white/15',
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 font-mono-data text-xs text-[#ff4d4d]">
          {error}
        </p>
      )}
    </div>
  )
}

export const TRANSMISSIONS_KEY = 'admin_transmissions'

const QUICK_TOPICS = [
  { label: 'Project', starter: 'Hey Nigel, I have a project idea I would love to build together: ' },
  { label: 'Collab', starter: 'Hey Nigel, reaching out about a creative collaboration on ' },
  { label: 'Freelance', starter: 'Hi Nigel, are you available for a freelance engagement around ' },
  { label: 'Say Hello', starter: 'Hey Nigel, loved the portfolio — just wanted to connect!' },
]

export function Contact() {
  const reducedMotion = useReducedMotion()
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' })
  const [errors, setErrors] = useState<FormErrors>({})
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [copiedEmail, setCopiedEmail] = useState(false)

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('nigelfrcrce22@gmail.com')
      setCopiedEmail(true)
      window.setTimeout(() => setCopiedEmail(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError(null)
    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)

    try {
      const response = await fetch('https://formsubmit.co/ajax/nigelfrcrce22@gmail.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          message: form.message,
          _subject: `Team Radio Transmission from ${form.name}`,
          _replyto: form.email,
        }),
      })

      if (!response.ok) {
        throw new Error('Transmission failed')
      }

      try {
        const existing = JSON.parse(localStorage.getItem(TRANSMISSIONS_KEY) ?? '[]')
        const newMsg = {
          id: Date.now().toString(),
          name: form.name,
          email: form.email,
          message: form.message,
          timestamp: new Date().toISOString(),
          read: false,
        }
        localStorage.setItem(TRANSMISSIONS_KEY, JSON.stringify([newMsg, ...existing]))
      } catch {
        // ignore storage errors
      }

      setSent(true)
      setForm({ name: '', email: '', message: '' })
      setErrors({})
    } catch {
      setSubmitError(
        'Radio signal failed. Please try again or email nigelfrcrce22@gmail.com directly.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="section-padding mx-auto max-w-6xl"
    >
      <SectionHeading
        id="contact-heading"
        sector="SECTOR 05"
        eyebrow="Radio"
        title="Team Radio"
        subtitle="Transmit a message to the pit wall — validated before green light."
      />

      <motion.div
        className="surface-overlay relative mx-auto max-w-xl overflow-hidden p-5 sm:p-8"
        variants={reducedMotion ? reducedMotionFade : fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={VIEWPORT_ONCE}
      >
        <div className="racing-stripe absolute inset-x-0 top-0" aria-hidden />

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 font-mono-data text-xs uppercase text-zinc-300">
            <Radio className="h-4 w-4 text-[var(--color-f1-red)]" aria-hidden />
            <span>Channel 77 — Encrypted</span>
          </div>

          <button
            type="button"
            onClick={handleCopyEmail}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-white/15 bg-[var(--color-carbon-900)] px-3 py-1.5 font-mono-data text-[11px] uppercase text-zinc-200 transition-colors duration-[var(--duration-fast)] hover:border-white/30 hover:text-white active:scale-[0.98]"
          >
            {copiedEmail ? (
              <Check size={13} className="text-[var(--color-f1-lime)]" aria-hidden />
            ) : (
              <Copy size={13} aria-hidden />
            )}
            <span className={copiedEmail ? 'text-[var(--color-f1-lime)]' : undefined}>
              {copiedEmail ? 'Copied Email' : 'Copy Email'}
            </span>
          </button>
        </div>

        <AnimatePresence mode="wait">
          {sent ? (
            <motion.div
              key="success"
              role="status"
              aria-live="polite"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: DURATION.base, ease: EASE_OUT_EXPO }}
              className="flex flex-col items-center py-10 text-center"
            >
              <CheckCircle2
                className="h-14 w-14 text-[var(--color-f1-lime)]"
                strokeWidth={1.6}
                aria-hidden
              />
              <h3 className="mt-5 font-display text-xl font-bold uppercase tracking-[0.06em] text-white">
                Transmission Confirmed
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-300">
                Your message has been delivered to the pit wall. I&apos;ll respond shortly.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 min-h-11 cursor-pointer rounded-[var(--radius-control)] border border-white/15 bg-[var(--color-carbon-800)] px-4 py-2 font-mono-data text-xs uppercase text-zinc-200 transition-colors hover:border-white/30 hover:text-white"
              >
                Send another message
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              onSubmit={handleSubmit}
              noValidate
              className="space-y-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick message starters">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.label}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setForm((f) => ({ ...f, message: topic.starter }))
                      setErrors((prev) => ({ ...prev, message: undefined }))
                    }}
                    className="min-h-8 cursor-pointer rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-900)] px-2.5 py-1 font-mono-data text-[11px] uppercase text-zinc-300 transition-colors duration-[var(--duration-fast)] hover:border-white/25 hover:text-white disabled:opacity-50"
                  >
                    + {topic.label}
                  </button>
                ))}
              </div>

              <FormInput
                id="contact-name"
                label="Call Sign"
                placeholder="Your name"
                value={form.name}
                disabled={submitting}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }))
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
                }}
                error={errors.name}
                autoComplete="name"
                required
              />

              <FormInput
                id="contact-email"
                label="Radio Frequency (Email)"
                placeholder="you@domain.com"
                type="email"
                value={form.email}
                disabled={submitting}
                onChange={(e) => {
                  setForm((f) => ({ ...f, email: e.target.value }))
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                }}
                error={errors.email}
                autoComplete="email"
                required
              />

              <FormTextarea
                id="contact-message"
                label="Transmission"
                placeholder="Tell me about your project or idea..."
                value={form.message}
                disabled={submitting}
                onChange={(e) => {
                  setForm((f) => ({ ...f, message: e.target.value }))
                  if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }))
                }}
                error={errors.message}
                required
              />

              {submitError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-[var(--color-f1-red)]/50 bg-[var(--color-f1-red)]/10 px-3.5 py-2.5 font-mono-data text-xs text-[#ff6b6b]"
                >
                  {submitError}
                </p>
              )}

              <MagneticButton
                type="submit"
                variant="primary"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? (
                  'Transmitting…'
                ) : (
                  <>
                    <Send size={16} aria-hidden />
                    Send Transmission
                  </>
                )}
              </MagneticButton>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
          <span className="type-kicker text-[11px] text-zinc-400">Direct Channels</span>
          <ul className="flex items-center gap-2">
            {socialLinks.map((link) => {
              const Icon = socialIconMap[link.icon]
              return (
                <li key={link.name}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={link.name}
                    className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] border border-white/10 bg-[var(--color-carbon-900)] text-zinc-300 transition-all duration-[var(--duration-fast)] hover:border-white/30 hover:text-white active:scale-[0.98]"
                  >
                    <Icon size={18} />
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      </motion.div>
    </section>
  )
}
