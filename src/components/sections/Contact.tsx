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

gsap.registerPlugin(ScrollTrigger)

export const TRANSMISSIONS_KEY = 'admin_transmissions'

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
      <label htmlFor={id} className="mb-1.5 block font-mono-data text-[11px] uppercase text-zinc-300">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'min-h-12 w-full rounded-[var(--radius-control)] border bg-[var(--color-carbon-900)] px-4 py-3 font-mono-data text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-[var(--color-f1-lime)] focus:outline-none focus:ring-2 focus:ring-[var(--color-f1-lime)]/30 disabled:opacity-50',
          error ? 'border-[var(--color-f1-red)]' : 'border-white/15',
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 font-mono-data text-xs text-[#ff5555]">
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
      <label htmlFor={id} className="mb-1.5 block font-mono-data text-[11px] uppercase text-zinc-300">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'w-full resize-none rounded-[var(--radius-control)] border bg-[var(--color-carbon-900)] px-4 py-3 font-mono-data text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-[var(--color-f1-lime)] focus:outline-none focus:ring-2 focus:ring-[var(--color-f1-lime)]/30 disabled:opacity-50',
          error ? 'border-[var(--color-f1-red)]' : 'border-white/15',
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 font-mono-data text-xs text-[#ff5555]">
          {error}
        </p>
      )}
    </div>
  )
}

export function Contact() {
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
      if (reduceEffects || !cardRef.current || !sectionRef.current) return

      // Chequered-flag clip-path arrival wipe + float up from depth
      gsap.fromTo(
        cardRef.current,
        {
          clipPath: 'inset(18% 12% 18% 12%)',
          z: -240,
          scale: 0.9,
          opacity: 0.1,
        },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          z: 0,
          scale: 1,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            end: 'top 25%',
            scrub: 0.5,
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
      className="sector-stage section-padding relative mx-auto max-w-6xl"
    >
      <header className="mb-10 max-w-2xl">
        <p className="mb-3 flex items-center gap-2.5 font-mono-data text-xs uppercase text-zinc-400">
          <span className="h-3 w-0.5 bg-[var(--color-f1-lime)]" aria-hidden />
          <span className="text-[var(--color-f1-lime)]">SECTOR 05</span>
          <span className="text-zinc-600" aria-hidden>//</span>
          <span>PODIUM FINISH</span>
        </p>
        <h2
          id="contact-heading"
          className="font-display text-3xl font-extrabold uppercase tracking-[0.04em] text-[var(--color-f1-white)] sm:text-4xl lg:text-5xl"
        >
          Team Radio
        </h2>
        <div
          className="mt-4 h-0.5 max-w-28 bg-gradient-to-r from-[var(--color-f1-lime)] to-transparent"
          aria-hidden
        />
      </header>

      <div className="sector-plane">
        <div
          ref={cardRef}
          className="glass-hud relative mx-auto max-w-xl overflow-hidden border-[var(--color-f1-lime)]/35 p-6 sm:p-8"
        >
          {/* Chequered finish banner */}
          <div
            className="absolute inset-x-0 top-0 h-1.5 bg-[repeating-linear-gradient(90deg,#d4ff00_0,#d4ff00_12px,#0a0a0a_12px,#0a0a0a_24px)]"
            aria-hidden
          />

          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2 font-mono-data text-xs uppercase text-[var(--color-f1-lime)]">
              <Radio className="h-4 w-4" aria-hidden />
              <span>Channel 77 — Finish Line Open</span>
            </div>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-white/15 bg-zinc-900 px-3 py-1.5 font-mono-data text-[11px] uppercase text-zinc-200 transition-colors hover:border-[var(--color-f1-lime)]/50 hover:text-[var(--color-f1-lime)]"
            >
              {copiedEmail ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
              {copiedEmail ? 'Copied Email' : 'Copy Email'}
            </button>
          </div>

          {sent ? (
            <div role="status" aria-live="polite" className="flex flex-col items-center py-10 text-center">
              <CheckCircle2 className="h-14 w-14 text-[var(--color-f1-lime)]" strokeWidth={1.6} />
              <h3 className="mt-5 font-display text-xl font-bold uppercase tracking-[0.06em] text-white">
                Transmission Confirmed
              </h3>
              <p className="mt-2 max-w-sm text-sm text-zinc-300">
                Your message reached the pit wall. I&apos;ll get back to you shortly.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 min-h-11 cursor-pointer rounded-[var(--radius-control)] border border-white/15 bg-zinc-900 px-4 py-2 font-mono-data text-xs uppercase text-zinc-200 hover:border-white/35 hover:text-white"
              >
                Send Another
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormInput
                id="contact-name"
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
              <FormInput
                id="contact-email"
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
              <FormTextarea
                id="contact-message"
                label="Transmission"
                placeholder="Tell me about your project or idea..."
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
                  className="rounded-[var(--radius-control)] border border-[var(--color-f1-red)]/50 bg-[var(--color-f1-red)]/10 px-3.5 py-2.5 font-mono-data text-xs text-[#ff6b6b]"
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
                    Send Transmission
                  </>
                )}
              </MagneticButton>
            </form>
          )}

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
            <span className="font-mono-data text-[11px] uppercase text-zinc-400">Direct Links</span>
            <div className="flex flex-wrap gap-2">
              {socialLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={link.name}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/10 bg-zinc-900 px-3 py-2 font-mono-data text-[11px] uppercase text-zinc-300 transition-colors hover:border-[var(--color-f1-lime)]/50 hover:text-[var(--color-f1-lime)]"
                >
                  {link.icon === 'mail' && <Mail size={14} aria-hidden />}
                  <span>{link.name}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
