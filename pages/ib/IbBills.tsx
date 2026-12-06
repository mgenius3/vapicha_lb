// Web banking bills: pick a biller, verify the customer, confirm with 2FA; recent payments with tokens.
import { useEffect, useState } from 'react'
import { Loader2, Receipt } from 'lucide-react'
import { useGetIbBills, useIbBillAction } from '../../hooks/backend/ib'
import { BillReceipt, BillSelector, QuoteSummary, CATEGORY_ICON, draftReady, draftToRequest, emptyDraft, type BillCatalog, type BillDraft, type BillQuote, type BillResult } from '../../components/bills/BillSelector'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../lib/shadcn/select'
import { Badge } from '../../lib/shadcn/badge'
import { Button } from '../../lib/shadcn/button'
import { Label } from '../../lib/shadcn/label'
import { errorMessage } from '../../utils/errors'
import { money, TokenDialog, TwoFactorNotice, useIb, when } from './ibShared'
import { ReceiptButton } from '../../components/receipt/ReceiptDialog'

type Hist = { id: number; reference: string; biller_name: string; category: string; package_name: string | null; customer_ref: string; amount_kobo: string; token: string | null; status: string; error: string | null; created_at: string }

export default function IbBills() {
  const { data: ib, refresh } = useIb()
  const get = useGetIbBills({ cachePolicy: 'stale-while-revalidate' })
  const act = useIbBillAction()
  const [accountId, setAccountId] = useState('')
  const [draft, setDraft] = useState<BillDraft>(emptyDraft())
  const [quote, setQuote] = useState<BillQuote | null>(null)
  const [result, setResult] = useState<BillResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tokenOpen, setTokenOpen] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { get.trigger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const d = get.data as (BillCatalog & { history: Hist[] }) | null
  if (!ib || !d) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
  if (!ib.profile.canInitiate) return <p className="text-sm text-muted-foreground">Your web banking role cannot make payments.</p>
  const accounts = ib.accounts.filter((a) => a.status === 'active' && a.internet_enabled)
  const req = () => ({ ...draftToRequest(draft, d), accountId: Number(accountId) })

  const review = async () => {
    setError(null); setQuote(null)
    try { setQuote((await act.trigger({ action: 'quote', ...req() }).result) as BillQuote) } catch (e) { setError(errorMessage(e)) }
  }
  const confirm = async (code: string) => {
    setBusy(true); setTokenError(null)
    try {
      const r = (await act.trigger({ action: 'pay', ...req(), code }).result) as BillResult
      setTokenOpen(false); setResult(r); refresh(); get.trigger(undefined, { skipCache: true })
    } catch (e) { setTokenError(errorMessage(e)) } finally { setBusy(false) }
  }

  return (
    <>
      {!ib.profile.totpEnabled ? <TwoFactorNotice /> : null}
      {result ? (
        <Card className="mx-auto max-w-lg">
          <CardContent className="pt-6"><BillReceipt r={result} /></CardContent>
          <CardFooter className="justify-center gap-2">
            {result.reference && result.status !== 'pending' ? <ReceiptButton reference={result.reference} scope="customer" label="Full receipt" /> : null}
            <Button onClick={() => { setResult(null); setQuote(null); setDraft(emptyDraft(draft.category)) }}>Pay another bill</Button></CardFooter>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" /> Pay bills</CardTitle>
              <CardDescription>Airtime, data, electricity, cable TV, internet, education and water.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-1.5">
                <Label>Pay from</Label>
                <Select value={accountId} onValueChange={(v) => { setAccountId(v); setQuote(null) }}>
                  <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                  <SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.account_number} · {a.account_name} · {money(a.balance_kobo)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <BillSelector catalog={d} value={draft} onChange={(v) => { setDraft(v); setQuote(null); setError(null) }} />
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
            </CardContent>
            <CardFooter>
              <Button onClick={review} disabled={!accountId || !draftReady(draft, d) || act.loading}>{act.loading && !tokenOpen ? 'Checking…' : 'Continue'}</Button>
            </CardFooter>
          </Card>
          <Card className="h-fit">
            <CardHeader><CardTitle className="text-base">Review</CardTitle></CardHeader>
            <CardContent>
              {quote ? <QuoteSummary q={quote} /> : <p className="text-sm text-muted-foreground">We'll verify the details with the biller before you pay.</p>}
              {quote?.requiresApproval ? <p className="mt-3 rounded-md bg-muted p-2 text-xs text-muted-foreground">Goes to {quote.requiredApprovals} authoriser(s) before payment.</p> : null}
            </CardContent>
            {quote ? (
              <CardFooter>
                <Button className="w-full" disabled={!ib.profile.totpEnabled} onClick={() => { setTokenError(null); setTokenOpen(true) }}>
                  {quote.requiresApproval ? 'Submit for approval' : `Pay ${money(quote.totalKobo)}`}
                </Button>
              </CardFooter>
            ) : null}
          </Card>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Recent bill payments</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {d.history.map((h) => {
            const Icon = CATEGORY_ICON[h.category] ?? Receipt
            return (
              <div key={h.id} className="flex items-center gap-3 px-6 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="h-4 w-4 text-muted-foreground" /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{h.biller_name}{h.package_name ? ` · ${h.package_name}` : ''} — {h.customer_ref}</p>
                  <p className="text-xs text-muted-foreground">{when(h.created_at)} · {h.reference}{h.token ? <> · Token <span className="font-mono">{h.token}</span></> : null}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums">{money(h.amount_kobo)}</p>
                  <Badge variant={h.status === 'successful' ? 'default' : h.status === 'reversed' ? 'destructive' : 'secondary'} className="text-[10px]">{h.status === 'reversed' ? 'refunded' : h.status}</Badge>
                </div>
                <ReceiptButton reference={h.reference} scope="customer" />
              </div>
            )
          })}
          {!d.history.length ? <p className="px-6 py-6 text-sm text-muted-foreground">No bill payments yet.</p> : null}
        </CardContent>
      </Card>

      <TokenDialog open={tokenOpen} busy={busy} error={tokenError} onClose={() => setTokenOpen(false)} onSubmit={confirm}
        title="Authorise bill payment" description={quote ? `${quote.billerName}${quote.packageName ? ` ${quote.packageName}` : ''} for ${quote.customerRef} — ${money(quote.totalKobo)}` : ''} />
    </>
  )
}
