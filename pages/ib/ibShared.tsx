// Shared web banking helpers: overview context, banks list, formatting and the 2FA code dialog.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../lib/shadcn/dialog'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '../../lib/shadcn/input-otp'
import { Button } from '../../lib/shadcn/button'
import { formatNaira } from '../../lib/format'

export type IbAccount = {
  id: number; account_number: string; account_name: string; account_type: string; currency: string
  balance_kobo: string | number; status: string; internet_enabled: boolean
}
export type IbTxn = {
  id: number; reference: string; type: string; direction: 'credit' | 'debit'; amount_kobo: string | number; narration: string | null
  counterparty_name: string | null; channel: string | null; created_at: string; account_number?: string; balance_after_kobo?: string | number
}
export type IbBeneficiary = { id: number; name: string; account_number: string; bank: string; nickname: string | null }
export type IbOverview = {
  profile: {
    displayName: string; customerName: string; businessName: string | null; userType: 'personal' | 'corporate'
    corporateRole: string | null; signingMandate: string | null; totpEnabled: boolean; canInitiate: boolean; canAuthorize: boolean
  }
  accounts: IbAccount[]; recent: IbTxn[]; beneficiaries: IbBeneficiary[]; pendingApprovals: number
  limits: { kycTier: number; tierLabel: string; tierSingleKobo: number; tierDailyKobo: number; userDailyKobo: number; usedTodayKobo: number }
  bankName: string
}

type Ctx = { data: IbOverview | null; error: string | null; refresh: () => void }
const IbContext = createContext<Ctx>({ data: null, error: null, refresh: () => undefined })
export const IbProvider = ({ value, children }: { value: Ctx; children: ReactNode }) => <IbContext.Provider value={value}>{children}</IbContext.Provider>
export const useIb = () => useContext(IbContext)

export const money = (kobo: unknown) => formatNaira(Number(kobo ?? 0))
export const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const ACCOUNT_TYPE: Record<string, string> = { savings: 'Savings', current: 'Current', domiciliary: 'Domiciliary', fixed_deposit: 'Fixed deposit' }
export const ROLE_LABEL: Record<string, string> = { admin: 'Administrator', initiator: 'Initiator', authorizer: 'Authoriser', viewer: 'Viewer' }
export const MANDATE_LABEL: Record<string, string> = { any_one: 'Any one authoriser', any_two: 'Any two authorisers', all_jointly: 'All authorisers jointly' }

/** Prompts for the 6-digit authenticator code, then calls onSubmit with it. */
export function TokenDialog({ open, title, description, busy, error, onSubmit, onClose }: {
  open: boolean; title: string; description: string; busy: boolean; error: string | null
  onSubmit: (code: string) => void; onClose: () => void
}) {
  const [code, setCode] = useState('')
  useEffect(() => { if (open) setCode('') }, [open])
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> {title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          <p className="text-sm text-muted-foreground">Enter the 6-digit code from your authenticator app</p>
          <InputOTP maxLength={6} value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))} onComplete={(v: string) => { if (!busy) onSubmit(v) }} autoFocus>
            <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
          </InputOTP>
          {error ? <p className="text-center text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={() => onSubmit(code)} disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Confirm'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function TwoFactorNotice() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Set up two-factor authentication to make payments and approvals.</span>
      <Button asChild size="sm" variant="outline"><Link to="/security">Set up now</Link></Button>
    </div>
  )
}
