import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Check, CheckCircle2, Copy, Mail, Radio, Send } from 'lucide-react'
import {
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { socialLinks } from '../../data/social'
import { useReduceEffects } from '../../hooks/useReduceEffects'
import { cn } from '../../utils/cn'
import { MagneticButton } from '../ui/MagneticButton'
import { TRANSMISSIONS_KEY } from './Contact'

gsap.registerPlugin(ScrollTrigger)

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

function GithubSvg() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M12 2.5a9.5 9.5 0 0 0-3.01 18.51c.48.09.66-.21.66-.47 0-.23-.01-.84-.01-1.65-2.69.59-3.26-1.3-3.26-1.3-.44-1.12-1.07-1.42-1.07-1.42-.88-.6.07-.59.07-.59.97.07 1.48 1 1.48 1 .86 1.47 2.26 1.04 2.81.8.09-.63.34-1.04.62-1.28-2.15-.25-4.42-1.08-4.42-4.82 0-1.06.38-1.93 1-2.61-.1-.24-.43-1.23.09-2.56 0 0 .82-.26 2.68 1a9.2 9.2 0 0 1 4.88 0c1.86-1.26 2.68-1 2.68-1 .52 1.33.19 2.32.09 2.56.62.68 1 1.55 1 2.61 0 3.75-2.28 4.56-4.44 4.81.35.3.66.88.66 1.78 0 1.28-.01 2.31-.01 2.62 0 .26.18.56.67.46A9.5 9.5 0 0 0 12 2.5Z" />
    </svg>
  )
}

function InstagramSvg() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 2.7A5.3 5.3 0 1 1 6.7 12 5.3 5.3 0 0 1 12 6.7Zm0 2A3.3 3.3 0 1 0 15.3 12 3.3 3.3 0 0 0 12 8.7Zm5.2-1.35a1.2 1.2 0 1 1-1.2 1.2 1.2 1.2 0 0 1 1.2-1.2Z" />
    </svg>
  )
}

function LinkedinSvg() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
      <path d="M6.5 4.5A1.75 1.75 0 1 1 6.5 8a1.75 1.75 0 0 1 0-3.5ZM5 9h3v10H5V9Zm5 0h2.9v1.37h.04C13.35 9.53 14.36 9 15.8 9c3.02 0 3.2 1.98 3.2 4.55V19h-3v-4.1c0-.98-.02-2.24-1.36-2.24s-1.57 1.06-1.57 2.16V19H10V9Z" />
    </svg>
  )
}

const iconByKey = {
  github: GithubSvg,
  instagram: InstagramSvg,
  linkedin: LinkedinSvg,
  mail: Mail,
} as const

function RadioInput({
  id,
  label,
  error,
  ...props
}: {
  id: string
  label: string
  error?: string
} & InputHTMLAttributes<HTMLInputElement>) {
  const errId = `${id}-error`
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-mono-data text-[11px] uppercase text-zinc-300">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errId : undefined}
        className={cn(
          'min-h-12 w-full rounded-[var(--radius-control)] border bg-[var(--color-carbon-900)] px-3.5 py-2.5 font-mono-data text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-[var(--color-f1-lime)] focus:outline-none focus:ring-2 focus:ring-[var(--color-f1-lime)]/30 disabled:opacity-50',
          error ? 'border-[var(--color-f1-red)]' : 'border-white/15',
        )}
        {...props}
      />
      {error && (
        <p id={errId} role="alert" className="mt-1 font-mono-data text-xs text-[#ff5555]">
          {error}
        </p>
      )}
    </div>
  )
}

function RadioTextarea({
  id,
  label,
  error,
  ...props
}: {
  id: string
  label: string
  error?: string
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const errId = `${id}-error`
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-mono-data text-[11px] uppercase text-zinc-300">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errId : undefined}
        className={cn(
          'w-full resize-none rounded-[var(--radius-control)] border bg-[var(--color-carbon-900)] px-3.5 py-2.5 font-mono-data text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-[var(--color-f1-lime)] focus:outline-none focus:ring-2 focus:ring-[var(--color-f1-lime)]/30 disabled:opacity-50',
          error ? 'border-[var(--color-f1-red)]' : 'border-white/15',
        )}
        {...props}
      />
      {error && (
        <p id={errId} role="alert" className="mt-1 font-mono-data text-xs text-[#ff5555]">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Station 06 — Podium Finish (Contact).
 * Right-aligned Team Radio console revealed via chequered-flag clip-path wipe,
 * keeping existing FormSubmit + localStorage `admin_transmissions` logic unchanged,
 * with a "Box box" submit CTA and accessible podium-step social links.
 */
export function ContactStation() {
  const { reduceEffects } = useReduceEffects()
  const sectionRef = useRef<HTMLElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' })
  const [errors, setErrors] = useState<FormErrors>({})
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [copiedEmail, setCopiedEmail] = useState(false)

  useGSAP(
    () => {
      if (reduceEffects || !sectionRef.current || !cardRef.current) return
      gsap.fromTo(
        cardRef.current,
        { clipPath: 'inset(14% 10% 14% 10%)', y: 28, opacity: 0.15 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          y: 0,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 82%',
            end: 'top 28%',
            scrub: 0.45,
          },
        },
      )
    },
    { scope: sectionRef, dependencies: [reduceEffects] },
  )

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
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          message: form.message,
          _subject: `Team Radio Transmission from ${form.name}`,
          _replyto: form.email,
        }),
      })
      if (!response.ok) throw new Error('Transmission failed')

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
      ref={sectionRef}
      aria-labelledby="contact-heading"
      className="relative flex min-h-[115svh] items-end pb-14 pt-24 sm:items-center sm:py-24"
    >
      {/* Right-side carbon scrim keeping the RB22 & finish podium visible on the left */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-full bg-gradient-to-t from-[#0a0a0a]/90 via-[#0a0a0a]/55 to-transparent sm:w-[56%] sm:bg-gradient-to-l sm:from-[#0a0a0a]/85 sm:via-[#0a0a0a]/55 sm:to-transparent"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl justify-end px-4 sm:px-6 lg:px-10">
        <div
          ref={cardRef}
          className="glass-hud relative w-full max-w-lg overflow-hidden border-[var(--color-f1-lime)]/40 p-6 sm:p-8"
        >
          {/* Chequered-flag finish banner */}
          <div
            className="absolute inset-x-0 top-0 h-1.5 bg-[repeating-linear-gradient(90deg,#d4ff00_0,#d4ff00_12px,#0a0a0a_12px,#0a0a0a_24px)]"
            aria-hidden
          />

          <p className="mb-2 mt-1 flex items-center gap-2.5 font-mono-data text-[11px] uppercase text-zinc-300">
            <span className="h-3 w-0.5 bg-[var(--color-f1-lime)]" aria-hidden />
            <span className="font-semibold text-[var(--color-f1-lime)]">
              SECTOR 06 // PODIUM FINISH
            </span>
          </p>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2
              id="contact-heading"
              className="font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-white sm:text-3xl"
            >
              Team Radio
            </h2>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-white/15 bg-zinc-900 px-3 py-1.5 font-mono-data text-[11px] uppercase text-zinc-200 transition-colors hover:border-[var(--color-f1-lime)]/60 hover:text-[var(--color-f1-lime)]"
            >
              {copiedEmail ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
              {copiedEmail ? 'Copied' : 'Copy Email'}
            </button>
          </div>

          <div className="mb-4 flex items-center gap-2 font-mono-data text-[11px] uppercase text-[var(--color-f1-lime)]">
            <Radio className="h-3.5 w-3.5" aria-hidden />
            <span>Channel 77 — Finish Line Open</span>
          </div>

          {sent ? (
            <div role="status" aria-live="polite" className="flex flex-col items-center py-8 text-center">
              <CheckCircle2 className="h-12 w-12 text-[var(--color-f1-lime)]" strokeWidth={1.6} />
              <h3 className="mt-4 font-display text-lg font-bold uppercase tracking-[0.06em] text-white">
                Copy That — Transmission Received
              </h3>
              <p className="mt-2 max-w-sm text-sm text-zinc-300">
                Pit wall confirmed your message. Standing by on race radio.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-5 min-h-11 cursor-pointer rounded-[var(--radius-control)] border border-white/15 bg-zinc-900 px-4 py-2 font-mono-data text-xs uppercase text-zinc-200 hover:border-white/35 hover:text-white"
              >
                Send Another
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              <RadioInput
                id="podium-name"
                label="Call Sign"
                placeholder="Your name"
                value={form.name}
                disabled={submitting}
                onChange={(e) => {
                  setForm((f) => ({ ...f, name: e.target.value }))
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }))
                }}
                error={errors.name}
                autoComplete="name"
                required
              />
              <RadioInput
                id="podium-email"
                label="Radio Frequency (Email)"
                placeholder="you@domain.com"
                type="email"
                value={form.email}
                disabled={submitting}
                onChange={(e) => {
                  setForm((f) => ({ ...f, email: e.target.value }))
                  if (errors.email) setErrors((p) => ({ ...p, email: undefined }))
                }}
                error={errors.email}
                autoComplete="email"
                required
              />
              <RadioTextarea
                id="podium-message"
                label="Transmission"
                placeholder="Share your project, role, or idea..."
                value={form.message}
                disabled={submitting}
                onChange={(e) => {
                  setForm((f) => ({ ...f, message: e.target.value }))
                  if (errors.message) setErrors((p) => ({ ...p, message: undefined }))
                }}
                error={errors.message}
                required
              />
              {submitError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-[var(--color-f1-red)]/50 bg-[var(--color-f1-red)]/10 px-3 py-2 font-mono-data text-xs text-[#ff6b6b]"
                >
                  {submitError}
                </p>
              )}
              <MagneticButton type="submit" variant="primary" className="w-full" disabled={submitting}>
                {submitting ? (
                  'Transmitting…'
                ) : (
                  <>
                    <Send size={16} aria-hidden />
                    Box Box — Send Transmission
                  </>
                )}
              </MagneticButton>
            </form>
          )}

          {/* Podium Steps Social Links */}
          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="mb-3 font-mono-data text-[10px] uppercase text-zinc-400">
              Podium Channels
            </p>
            <ul className="grid grid-cols-4 items-end gap-2" aria-label="Podium social links">
              {socialLinks.map((link, idx) => {
                const Icon = iconByKey[link.icon]
                const stepHeight = idx === 0 ? 'pt-3' : idx === 1 ? 'pt-1' : idx === 2 ? 'pt-4' : 'pt-2'
                return (
                  <li key={link.name} className={stepHeight}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={link.name}
                      className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] border border-white/15 bg-zinc-900/90 px-2 py-2 font-mono-data text-[10px] uppercase text-zinc-200 transition-colors hover:border-[var(--color-f1-lime)]/60 hover:text-[var(--color-f1-lime)]"
                    >
                      <Icon size={16} />
                      <span>{link.name}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
