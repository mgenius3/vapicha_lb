// Change-password form, used on the forced first-login screen and in the sidebar dialog.
import { useState, type FormEvent } from 'react'
import { Check, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { Button } from '../lib/shadcn/button'
import { Input } from '../lib/shadcn/input'
import { Label } from '../lib/shadcn/label'
import { cn } from '../lib/shadcn/utils'

const RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'Contains a letter', test: (p: string) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p: string) => /\d/.test(p) },
]

export default function ChangePasswordForm({
  onDone, submitLabel = 'Update password', currentLabel = 'Current password',
}: { onDone?: () => void; submitLabel?: string; currentLabel?: string }) {
  const { changePassword } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const rulesOk = RULES.every((r) => r.test(next))
  const matches = next.length > 0 && next === confirm

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!rulesOk) return setError('The new password does not meet the requirements')
    if (!matches) return setError('The new passwords do not match')
    setSaving(true)
    try {
      await changePassword(current, next)
      setCurrent(''); setNext(''); setConfirm('')
      onDone?.()
    } catch (err: any) {
      setError(err?.message ?? 'Could not change password')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-1.5">
        <Label htmlFor="cp-current">{currentLabel}</Label>
        <Input id="cp-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cp-new">New password</Label>
        <Input id="cp-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        <ul className="mt-1 grid gap-1">
          {RULES.map((r) => {
            const ok = r.test(next)
            return (
              <li key={r.label} className={cn('flex items-center gap-1.5 text-xs', ok ? 'text-primary' : 'text-muted-foreground')}>
                {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />} {r.label}
              </li>
            )
          })}
        </ul>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cp-confirm">Confirm new password</Label>
        <Input id="cp-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        {confirm && !matches ? <p className="text-xs text-destructive">Passwords do not match</p> : null}
      </div>
      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={saving || !current || !next || !confirm}>{saving ? 'Saving…' : submitLabel}</Button>
    </form>
  )
}
