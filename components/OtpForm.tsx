// Second sign-in step: enter the 6-digit code emailed to the user.
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowLeft, Loader2, MailCheck, ShieldCheck } from 'lucide-react'
import { OtpError, useAuth, type OtpChallenge } from '../lib/auth'
import { Button } from '../lib/shadcn/button'
import { cn } from '../lib/shadcn/utils'

const LENGTH = 6
const RESEND_COOLDOWN_S = 30

export default function OtpForm({
  challenge, onVerified, onRestart,
}: { challenge: OtpChallenge; onVerified: () => void; onRestart: (message?: string) => void }) {
  const { verifyOtp, resendOtp } = useAuth()
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(''))
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_S)
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => { inputs.current[0]?.focus() }, [])
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const submit = async (code: string) => {
    if (verifying) return
    setError(null); setInfo(null); setVerifying(true)
    try {
      await verifyOtp(code)
      onVerified()
    } catch (err) {
      if (err instanceof OtpError && err.restart) return onRestart(err.message)
      setError((err as Error).message)
      setDigits(Array(LENGTH).fill(''))
      inputs.current[0]?.focus()
    } finally {
      setVerifying(false)
    }
  }

  const setAt = (i: number, value: string) => {
    const next = [...digits]
    next[i] = value
    setDigits(next)
    if (value && i < LENGTH - 1) inputs.current[i + 1]?.focus()
    if (next.every((d) => d !== '')) void submit(next.join(''))
  }

  const onChange = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '')
    if (d.length > 1) return fillFrom(d) // autofill / typed fast
    setAt(i, d)
  }

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault()
      const next = [...digits]; next[i - 1] = ''; setDigits(next)
      inputs.current[i - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && i > 0) inputs.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < LENGTH - 1) inputs.current[i + 1]?.focus()
  }

  const fillFrom = (text: string) => {
    const d = text.replace(/\D/g, '').slice(0, LENGTH).split('')
    if (!d.length) return
    const next = Array(LENGTH).fill('').map((_, i) => d[i] ?? '')
    setDigits(next)
    inputs.current[Math.min(d.length, LENGTH - 1)]?.focus()
    if (d.length === LENGTH) void submit(next.join(''))
  }

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    fillFrom(e.clipboardData.getData('text'))
  }

  const onResend = async () => {
    setError(null); setInfo(null)
    try {
      await resendOtp()
      setInfo('A new code has been sent.')
      setCooldown(RESEND_COOLDOWN_S)
      setDigits(Array(LENGTH).fill(''))
      inputs.current[0]?.focus()
    } catch (err) {
      if (err instanceof OtpError && err.restart) return onRestart(err.message)
      if (err instanceof OtpError && err.retryInSeconds) setCooldown(err.retryInSeconds)
      setError((err as Error).message)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const code = digits.join('')
    if (code.length < LENGTH) return setError(`Enter all ${LENGTH} digits`)
    void submit(code)
  }

  return (
    <div>
      <div className="mb-8 space-y-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <MailCheck className="h-5 w-5" />
        </span>
        <h2 className="text-2xl font-bold">Check your email</h2>
        <p className="text-sm text-muted-foreground">
          We sent a {LENGTH}-digit verification code to <span className="font-medium text-foreground">{challenge.email}</span>.
          It expires in {Math.round(challenge.expiresInSeconds / 60)} minutes.
        </p>
      </div>

      <form onSubmit={onSubmit} className="grid gap-5" noValidate>
        <div className="flex justify-between gap-2 sm:gap-3" role="group" aria-label="Verification code">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { inputs.current[i] = el }}
              value={d}
              onChange={(e) => onChange(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={onPaste}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={LENGTH}
              aria-label={`Digit ${i + 1}`}
              disabled={verifying}
              className={cn(
                'h-14 w-full rounded-lg border border-input bg-transparent text-center font-heading text-2xl font-bold tabular-nums shadow-sm transition-colors',
                'focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60',
                error && 'border-destructive',
              )}
            />
          ))}
        </div>

        {error ? (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        ) : info ? (
          <p className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">{info}</p>
        ) : null}

        <Button type="submit" className="h-10" disabled={verifying}>
          {verifying ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
          {verifying ? 'Verifying…' : 'Verify and sign in'}
        </Button>

        <div className="flex items-center justify-between text-sm">
          <button type="button" onClick={() => onRestart()} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          {cooldown > 0 ? (
            <span className="text-muted-foreground">Resend code in {cooldown}s</span>
          ) : (
            <button type="button" onClick={onResend} className="font-medium text-primary hover:underline">Resend code</button>
          )}
        </div>
      </form>
    </div>
  )
}
