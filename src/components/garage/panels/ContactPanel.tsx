import { Briefcase, Camera, CheckCircle2, Code2, Mail, Radio } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { socialLinks } from '../../../data/social'
import { TRANSMISSIONS_KEY } from '../../sections/Contact'

const SOCIAL_ICONS = {
  github: Code2,
  instagram: Camera,
  linkedin: Briefcase,
  mail: Mail,
} as const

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

function validate(form: FormState): FormErrors {
  const errs: FormErrors = {}
  if (!form.name.trim()) errs.name = 'Callsign / name is required.'
  if (!form.email.trim()) {
    errs.email = 'Frequency / email is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errs.email = 'Enter a valid email address.'
  }
  if (form.message.trim().length < 6) {
    errs.message = 'Transmission must be at least 6 characters.'
  }
  return errs
}

export function ContactPanel() {
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' })
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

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
        'Radio signal failed. Please retry or email nigelfrcrce22@gmail.com directly.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      {sent ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--color-f1-lime)]/40 bg-[var(--color-f1-lime)]/10 p-4 text-center"
        >
          <CheckCircle2
            size={28}
            className="mx-auto text-[var(--color-f1-lime)]"
            aria-hidden
          />
          <p className="mt-2 font-display text-sm font-bold uppercase text-white">
            Copy That — Transmission Confirmed
          </p>
          <p className="mt-1 text-xs text-zinc-300">
            Your message is logged on the pit wall. I&apos;ll respond shortly.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="mt-3 min-h-11 cursor-pointer rounded border border-white/20 bg-black/50 px-3 py-1.5 font-mono-data text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-200 hover:text-white"
          >
            New transmission
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <div>
            <label
              htmlFor="radio-name"
              className="block font-mono-data text-[10px] uppercase tracking-[0.14em] text-zinc-400"
            >
              Callsign / Name
            </label>
            <input
              id="radio-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              aria-invalid={Boolean(errors.name)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/55 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[var(--color-f1-red)] focus:outline-none"
              placeholder="Race engineer name"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-400">{errors.name}</p>}
          </div>

          <div>
            <label
              htmlFor="radio-email"
              className="block font-mono-data text-[10px] uppercase tracking-[0.14em] text-zinc-400"
            >
              Frequency / Email
            </label>
            <input
              id="radio-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              aria-invalid={Boolean(errors.email)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/55 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[var(--color-f1-red)] focus:outline-none"
              placeholder="you@domain.com"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email}</p>}
          </div>

          <div>
            <label
              htmlFor="radio-message"
              className="block font-mono-data text-[10px] uppercase tracking-[0.14em] text-zinc-400"
            >
              Transmission
            </label>
            <textarea
              id="radio-message"
              rows={3}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              aria-invalid={Boolean(errors.message)}
              className="mt-1 w-full resize-none rounded-lg border border-white/15 bg-black/55 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[var(--color-f1-red)] focus:outline-none"
              placeholder="Project brief, collab or hello..."
            />
            {errors.message && <p className="mt-1 text-xs text-rose-400">{errors.message}</p>}
          </div>

          {submitError && (
            <p role="alert" className="text-xs text-rose-400">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-[var(--color-f1-red)] px-4 py-2.5 font-display text-xs font-extrabold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[var(--color-f1-red-hover)] disabled:opacity-50"
          >
            <Radio size={14} aria-hidden />
            {submitting ? 'Transmitting...' : 'Box box — Send'}
          </button>
        </form>
      )}

      {/* Console social plaques */}
      <div className="border-t border-white/10 pt-3">
        <p className="font-mono-data text-[9px] uppercase tracking-[0.16em] text-zinc-400">
          Direct channels
        </p>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {socialLinks.map((link) => {
            const Icon = SOCIAL_ICONS[link.icon]
            return (
              <a
                key={link.name}
                href={link.href}
                target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                rel={link.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-white/12 bg-white/[0.04] px-2.5 font-mono-data text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-200 transition-colors hover:border-[var(--color-f1-lime)]/50 hover:text-white"
              >
                <Icon size={13} className="text-[var(--color-f1-lime)]" aria-hidden />
                {link.name}
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}
