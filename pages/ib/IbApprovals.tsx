// Corporate approvals: authorisers approve (2FA) or reject; initiators cancel; history tab.
import { useEffect, useState } from 'react'
import { Check, ClipboardCheck, X, Ban } from 'lucide-react'
import { useIbPaymentAction, useListIbPayments } from '../../hooks/backend/ib'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Tabs, TabsList, TabsTrigger } from '../../lib/shadcn/tabs'
import { Badge } from '../../lib/shadcn/badge'
import { Button } from '../../lib/shadcn/button'
import { Skeleton } from '../../lib/shadcn/skeleton'
import { errorMessage } from '../../utils/errors'
import { MANDATE_LABEL, money, TokenDialog, useIb, when } from './ibShared'

type Req = {
  id: number; beneficiary_name: string; beneficiary_account: string; beneficiary_bank: string; amount_kobo: string; narration: string | null
  status: string; required_approvals: number; approvals: { email: string; at: string }[]; initiated_by: string; decided_by: string | null
  reference: string | null; error: string | null; created_at: string; source_account_number: string; canApprove: boolean; canCancel: boolean
}
const STATUS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = { pending: 'secondary', executed: 'default', failed: 'destructive', rejected: 'destructive', cancelled: 'outline', processing: 'secondary' }

export default function IbApprovals() {
  const { data: ib, refresh } = useIb()
  const list = useListIbPayments()
  const act = useIbPaymentAction()
  const [tab, setTab] = useState<'pending' | 'history'>('pending')
  const [approving, setApproving] = useState<Req | null>(null)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const load = (t = tab) => list.trigger({ status: t })
  useEffect(() => { load(tab) }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = ((list.data as { rows?: Req[] } | null)?.rows ?? [])

  const run = async (params: Record<string, unknown>, ok: (r: any) => string) => {
    setMsg(null)
    const r = await act.trigger(params).result
    setMsg({ ok: true, text: ok(r) })
    load(); refresh()
  }
  const approve = async (code: string) => {
    if (!approving) return
    setTokenError(null)
    try {
      await run({ action: 'approve', requestId: approving.id, code }, (r) => r.status === 'executed' ? `Payment posted — reference ${r.reference}` : r.status === 'failed' ? `Approved, but posting failed: ${r.error}` : `Approved (${r.approvals}/${r.required}) — waiting for more authorisers`)
      setApproving(null)
    } catch (e) { setTokenError(errorMessage(e)) }
  }
  const simple = async (action: 'reject' | 'cancel', id: number) => {
    try { await run({ action, requestId: id }, () => (action === 'reject' ? 'Payment rejected' : 'Request cancelled')) } catch (e) { setMsg({ ok: false, text: errorMessage(e) }) }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><ClipboardCheck className="h-6 w-6" /> Approvals</h1>
          <p className="text-sm text-muted-foreground">Signing mandate: {MANDATE_LABEL[ib?.profile.signingMandate ?? ''] ?? 'Any one authoriser'} · initiators cannot approve their own payments</p>
        </div>
        <Tabs value={tab} onValueChange={(v) => setTab(v as 'pending' | 'history')}>
          <TabsList><TabsTrigger value="pending">Pending</TabsTrigger><TabsTrigger value="history">History</TabsTrigger></TabsList>
        </Tabs>
      </div>
      {msg ? <p className={`text-sm ${msg.ok ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{msg.text}</p> : null}
      {list.error ? <p className="text-sm text-destructive">{list.error}</p> : null}
      {!list.data ? <Skeleton className="h-40 w-full" /> : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-xl tabular-nums">{money(r.amount_kobo)}</CardTitle>
                    <CardDescription>To {r.beneficiary_name} · <span className="font-mono">{r.beneficiary_account}</span> · {r.beneficiary_bank}</CardDescription>
                  </div>
                  <Badge variant={STATUS[r.status] ?? 'outline'}>{r.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-end justify-between gap-3 text-sm">
                <div className="space-y-0.5 text-muted-foreground">
                  <p>From <span className="font-mono">{r.source_account_number}</span>{r.narration ? ` · ${r.narration}` : ''}</p>
                  <p>Initiated by {r.initiated_by} · {when(r.created_at)}</p>
                  <p>Approvals {r.approvals.length}/{r.required_approvals}{r.approvals.length ? `: ${r.approvals.map((a) => a.email).join(', ')}` : ''}</p>
                  {r.reference ? <p>Reference <span className="font-mono">{r.reference}</span></p> : null}
                  {r.error && r.status !== 'pending' ? <p className="text-destructive">{r.error}</p> : null}
                </div>
                <div className="flex gap-2">
                  {r.canCancel ? <Button variant="outline" size="sm" onClick={() => simple('cancel', r.id)} disabled={act.loading}><Ban className="h-3.5 w-3.5" /> Cancel</Button> : null}
                  {r.canApprove ? (
                    <>
                      <Button variant="outline" size="sm" onClick={() => simple('reject', r.id)} disabled={act.loading}><X className="h-3.5 w-3.5" /> Reject</Button>
                      <Button size="sm" disabled={!ib?.profile.totpEnabled || act.loading} onClick={() => { setTokenError(null); setApproving(r) }}><Check className="h-3.5 w-3.5" /> Approve</Button>
                    </>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
          {!rows.length ? <p className="py-8 text-center text-sm text-muted-foreground">{tab === 'pending' ? 'Nothing waiting for approval.' : 'No past requests.'}</p> : null}
        </div>
      )}
      <TokenDialog open={approving !== null} busy={act.loading} error={tokenError} onClose={() => setApproving(null)} onSubmit={approve}
        title="Approve payment" description={approving ? `${money(approving.amount_kobo)} to ${approving.beneficiary_name} (${approving.beneficiary_bank})` : ''} />
    </>
  )
}
