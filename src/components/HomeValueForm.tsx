'use client'
import { useState } from 'react'
import { attributionText, trackLead } from '@/lib/tracking'

const EMAIL_WORKER_URL = 'https://homegentic-email-relay.homegentic.workers.dev/send'

const TIMEFRAMES = ['Within 3 months', '3 to 6 months', '6 to 12 months', 'Just curious']

type Field = 'address' | 'name' | 'phone' | 'email'

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

function isValidPhone(v: string) {
  const digits = v.replace(/\D/g, '')
  return digits.length === 10 || (digits.length === 11 && digits[0] === '1')
}

function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 10)
  if (digits.length < 4) return digits
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

export default function HomeValueForm() {
  const [address, setAddress]     = useState('')
  const [name, setName]           = useState('')
  const [phone, setPhone]         = useState('')
  const [email, setEmail]         = useState('')
  const [timeframe, setTimeframe] = useState('')
  const [honeypot, setHoneypot]   = useState('')
  const [errors, setErrors]       = useState<Partial<Record<Field, string>>>({})
  const [status, setStatus]       = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  function validate() {
    const e: Partial<Record<Field, string>> = {}
    if (!address.trim()) e.address = 'Property address is required'
    if (!name.trim())    e.name    = 'Name is required'
    if (!phone.trim())   e.phone   = 'Phone is required'
    else if (!isValidPhone(phone)) e.phone = 'Enter a valid 10-digit phone number'
    if (!email.trim())   e.email   = 'Email is required'
    else if (!isValidEmail(email)) e.email = 'Enter a valid email address'
    return e
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault()
    if (honeypot) return
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return

    setStatus('sending')
    const via = attributionText()
    const message = [
      'Home value request.',
      timeframe && `Thinking of selling: ${timeframe}`,
      via && `Came from: ${via}`,
    ].filter(Boolean).join('\n')

    try {
      const res = await fetch(EMAIL_WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, address, message, source: 'home-value' }),
      })
      if (!res.ok) throw new Error()
      setStatus('sent')
      trackLead('home-value')
    } catch {
      setStatus('error')
      setTimeout(() => setStatus('idle'), 4000)
    }
  }

  if (status === 'sent') {
    return (
      <div className="bg-white rounded-2xl p-8 shadow-lg text-center">
        <p className="text-4xl mb-3">✓</p>
        <h2 className="text-2xl font-extrabold text-navy mb-2">Request received</h2>
        <p className="text-gray-500">
          We&apos;ll prepare your Pelican Bay home value and reach out within one business day.
          Questions now? Call <a href="tel:+13868527207" className="text-brand font-semibold">(386) 852-7207</a>.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-7 sm:p-8 shadow-lg" noValidate>
      <h2 className="text-xl font-extrabold text-navy mb-1">Get your free home value</h2>
      <p className="text-gray-500 text-sm mb-6">No obligation. A local broker prepares it, not an algorithm.</p>

      <input
        name="website" type="text" tabIndex={-1} aria-hidden="true" autoComplete="off" className="hidden"
        value={honeypot} onChange={e => setHoneypot(e.target.value)}
      />

      <Field label="Property address *" error={errors.address} className="mb-4">
        <input value={address} onChange={e => setAddress(e.target.value)} type="text" autoComplete="street-address" className={input(!!errors.address)} placeholder="123 Pelican Bay Dr" />
      </Field>
      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <Field label="Full name *" error={errors.name}>
          <input value={name} onChange={e => setName(e.target.value)} type="text" autoComplete="name" className={input(!!errors.name)} placeholder="Jane Smith" />
        </Field>
        <Field label="Phone *" error={errors.phone}>
          <input value={phone} onChange={e => setPhone(formatPhone(e.target.value))} type="tel" autoComplete="tel" className={input(!!errors.phone)} placeholder="(386) 555-0100" />
        </Field>
      </div>
      <Field label="Email *" error={errors.email} className="mb-4">
        <input value={email} onChange={e => setEmail(e.target.value)} type="email" autoComplete="email" className={input(!!errors.email)} placeholder="jane@example.com" />
      </Field>
      <Field label="When might you sell? (optional)" className="mb-6">
        <select value={timeframe} onChange={e => setTimeframe(e.target.value)} className={input(false)}>
          <option value="">Choose one</option>
          {TIMEFRAMES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </Field>

      {status === 'error' && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3">
          Something went wrong. Please try again or call (386) 852-7207.
        </div>
      )}

      <button type="submit" disabled={status === 'sending'} className="btn btn-cta w-full">
        {status === 'sending' ? 'Sending…' : 'Get My Home Value'}
      </button>
      <p className="text-center text-gray-400 text-xs mt-3">
        No spam, ever. See our <a href="/privacy/" className="underline">privacy policy</a>.
      </p>
    </form>
  )
}

function input(hasError: boolean) {
  return `w-full px-4 py-3 bg-white border rounded-xl text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal/40 transition ${
    hasError ? 'border-red-400' : 'border-gray-200'
  }`
}

function Field({ label, error, children, className = '' }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
        <span className="block mt-1.5 font-normal">{children}</span>
      </label>
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  )
}
