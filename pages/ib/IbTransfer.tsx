// Web banking transfer: choose source and beneficiary, review name + charges, then confirm with a 2FA code.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, Loader2 } from 'lucide-react'
import { useIbTransfer } from '../../hooks/backend/ib'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../lib/shadcn/select'
import { Tabs, TabsList, TabsTrigger } from '../../lib/shadcn/tabs'
import { Input } from '../../lib/shadcn/input'
import { Label } from '../../lib/shadcn/label'
import { Button } from '../../lib/shadcn/button'
import { Checkbox } from '../../lib/shadcn/checkbox'
import { errorMessage } from '../../utils/errors'
import { nairaToKobo } from '../../lib/format'
import { money, TokenDialog, TwoFactorNotice, useIb } from './ibShared'
import { BankSelect } from '../../components/banks/BankSelect'
import { ReceiptButton } from '../../components/receipt/ReceiptDialog'

type Mode = 'own' | 'intra' | 'other'
type Preview = { beneficiaryName: string | null; fees: { fee: number; vat: number; stampDuty: number; total: number }; amountKobo: number; totalDebitKobo: number; requiresApproval: boolean; requiredApprovals: number }

export default function IbTransfer() {
  const { data, refresh } = useIb()
  const act = useIbTransfer()
  const [mode, setMode] = useState<Mode>('intra')
  const [src, setSrc] = useState('')
  const [ownDest, setOwnDest] = useState('')
  const [benAcct, setBenAcct] = useState('')
  const [bank, setBank] = useState('')
  const [benName, setBenName] = useState('')
  const [amount, setAmount] = useState('')
  const [narration, setNarration] = useState('')
  const [save, setSave] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tokenOpen, setTokenOpen] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ status: string; reference?: string; requiredApprovals?: number } | null>(null)

  const bankName = data?.bankName ?? ''
  const accounts = useMemo(() => (data?.accounts ?? []).filter((a) => a.status === 'active'), [data])
  const debitable = accounts.filter((a) => a.internet_enabled)
  const source = accounts.find((a) => String(a.id) === src)
  const ownTarget = accounts.find((a) => String(a.id) === ownDest)

  if (!data) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
  if (!data.profile.canInitiate) return <p className="text-sm text-muted-foreground">Your web banking role can view accounts but cannot initiate payments.</p>

  const target = mode === 'own'
    ? { account: ownTarget?.account_number ?? '', bank: bankName }
    : { account: benAcct.trim(), bank: mode === 'intra' ? bankName : bank }

  const params = () => ({
    sourceAccountId: Number(src), beneficiaryAccount: target.account, beneficiaryBank: target.bank,
    amountKobo: nairaToKobo(amount), narration, beneficiaryName: benName, saveBeneficiary: save && mode !== 'own',
  })

  const review = async () => {
    setError(null)
    setPreview(null)
    try {
      const r = (await act.trigger({ action: 'preview', ...params() }).result) as Preview
      setPreview(r)
      if (r.beneficiaryName) setBenName(r.beneficiaryName)
    } catch (e) { setError(errorMessage(e)) }
  }

  const confirm = async (code: string) => {
    setBusy(true)
    setTokenError(null)
    try {
      const r = (await act.trigger({ action: 'submit', ...params(), code }).result) as { status: string; reference?: string; requiredApprovals?: number }
      setTokenOpen(false)
      setDone(r)
      refresh()
    } catch (e) { setTokenError(errorMessage(e)) } finally { setBusy(false) }
  }

  const reset = () => { setDone(null); setPreview(null); setAmount(''); setNarration(''); setBenAcct(''); setBenName(''); setSave(false) }
  const pickBeneficiary = (id: string) => {
    const b = data.beneficiaries.find((x) => String(x.id) === id)
    if (!b) return
    setMode(b.bank === bankName ? 'intra' : 'other')
    setBenAcct(b.account_number); setBank(b.bank); setBenName(b.name); setPreview(null)
  }
  const edit = (f: () => void) => { f(); setPreview(null) }

  if (done) {
    const pending = done.status === 'pending'
    return (
      <Card className="mx-auto max-w-lg text-center">
        <CardHeader className="items-center">
          {pending ? <Clock className="h-12 w-12 text-amber-500" /> : <CheckCircle2 className="h-12 w-12 text-green-600 dark:text-green-400" />}
          <CardTitle>{pending ? 'Sent for authorisation' : 'Transfer successful'}</CardTitle>
          <CardDescription>
            {pending ? `Your payment needs ${done.requiredApprovals ?? 1} authoriser approval(s) under your company's signing mandate.` : `Reference ${done.reference}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-2xl font-bold tabular-nums">{money(preview?.amountKobo)}</CardContent>
        <CardFooter className="justify-center gap-2">
          {!pending && done.reference ? <ReceiptButton reference={done.reference} scope="customer" label="Receipt" /> : null}
          <Button variant="outline" onClick={reset}>New transfer</Button>
          <Button asChild><Link to={pending ? '/approvals' : '/'}>{pending ? 'View approvals' : 'Back to overview'}</Link></Button>
        </CardFooter>
      </Card>
    )
  }

  const canReview = src && target.account.length === 10 && target.bank && nairaToKobo(amount) > 0 && (mode !== 'other' || benName.trim())

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHeader>
          <CardTitle>Transfer money</CardTitle>
          <CardDescription>Payments are confirmed with your authenticator code.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!data.profile.totpEnabled ? <TwoFactorNotice /> : null}
          <div className="grid gap-1.5">
            <Label>From account</Label>
            <Select value={src} onValueChange={(v) => edit(() => setSrc(v))}>
              <SelectTrigger><SelectValue placeholder="Select account to debit" /></SelectTrigger>
              <SelectContent>
                {debitable.map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.account_number} · {a.account_name} · {money(a.balance_kobo)}</SelectItem>)}
              </SelectContent>
            </Select>
            {!debitable.length ? <p className="text-xs text-destructive">None of your accounts is enabled for internet banking. Contact your bank.</p> : null}
          </div>

          <Tabs value={mode} onValueChange={(v) => edit(() => setMode(v as Mode))}>
            <TabsList className="w-full">
              <TabsTrigger value="own" className="flex-1">Own account</TabsTrigger>
              <TabsTrigger value="intra" className="flex-1">{bankName}</TabsTrigger>
              <TabsTrigger value="other" className="flex-1">Other bank</TabsTrigger>
            </TabsList>
          </Tabs>

          {mode === 'own' ? (
            <div className="grid gap-1.5">
              <Label>To account</Label>
              <Select value={ownDest} onValueChange={(v) => edit(() => setOwnDest(v))}>
                <SelectTrigger><SelectValue placeholder="Select your account to credit" /></SelectTrigger>
                <SelectContent>{accounts.filter((a) => String(a.id) !== src).map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.account_number} · {a.account_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          ) : (
            <>
              {data.beneficiaries.length ? (
                <div className="grid gap-1.5">
                  <Label>Saved beneficiary (optional)</Label>
                  <Select value="" onValueChange={pickBeneficiary}>
                    <SelectTrigger><SelectValue placeholder="Choose a saved beneficiary" /></SelectTrigger>
                    <SelectContent>{data.beneficiaries.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.nickname || b.name} · {b.account_number} · {b.bank}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="tr-acct">Account number</Label>
                  <Input id="tr-acct" inputMode="numeric" maxLength={10} placeholder="10-digit NUBAN" value={benAcct} onChange={(e) => edit(() => setBenAcct(e.target.value.replace(/\D/g, '')))} />
                </div>
                {mode === 'other' ? (
                  <div className="grid gap-1.5">
                    <Label>Bank</Label>
                    <BankSelect value={bank} onChange={(item) => edit(() => setBank(item.name))} />
                  </div>
                ) : null}
              </div>
              {mode === 'other' ? (
                <div className="grid gap-1.5">
                  <Label htmlFor="tr-name">Beneficiary name</Label>
                  <Input id="tr-name" value={benName} onChange={(e) => edit(() => setBenName(e.target.value))} placeholder="As shown on the beneficiary's account" />
                </div>
              ) : null}
            </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="tr-amt">Amount (₦)</Label>
              <Input id="tr-amt" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => edit(() => setAmount(e.target.value.replace(/[^\d.,]/g, '')))} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tr-narr">Narration</Label>
              <Input id="tr-narr" maxLength={60} value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="What's it for?" />
            </div>
          </div>
          {mode !== 'own' ? (
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={save} onCheckedChange={(v) => setSave(v === true)} /> Save as beneficiary</label>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
        <CardFooter>
          <Button onClick={review} disabled={!canReview || act.loading}>{act.loading && !tokenOpen ? 'Checking…' : 'Review transfer'}</Button>
        </CardFooter>
      </Card>

      <Card className="h-fit">
        <CardHeader><CardTitle className="text-base">Review</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {!preview ? <p className="text-muted-foreground">Fill in the details and select Review to see the beneficiary name and charges.</p> : (
            <>
              <Row k="From" v={source ? `${source.account_number} · ${source.account_name}` : ''} />
              <Row k="To" v={`${preview.beneficiaryName ?? benName}`} />
              <Row k="Account / bank" v={`${target.account} · ${target.bank}`} />
              <Row k="Amount" v={money(preview.amountKobo)} />
              <Row k="Transfer fee + VAT" v={money(preview.fees.fee + preview.fees.vat)} />
              {preview.fees.stampDuty ? <Row k="Stamp duty" v={money(preview.fees.stampDuty)} /> : null}
              <div className="flex justify-between border-t border-border pt-3 font-semibold"><span>Total debit</span><span className="tabular-nums">{money(preview.totalDebitKobo)}</span></div>
              {preview.requiresApproval ? <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">This payment will be sent to {preview.requiredApprovals} authoriser(s) before it is posted.</p> : null}
            </>
          )}
        </CardContent>
        {preview ? (
          <CardFooter>
            <Button className="w-full" disabled={!data.profile.totpEnabled} onClick={() => { setTokenError(null); setTokenOpen(true) }}>
              {preview.requiresApproval ? 'Submit for approval' : 'Confirm & send'}
            </Button>
          </CardFooter>
        ) : null}
      </Card>

      <TokenDialog open={tokenOpen} busy={busy} error={tokenError} onClose={() => setTokenOpen(false)} onSubmit={confirm}
        title="Authorise transfer" description={`${money(preview?.totalDebitKobo)} will be debited from ${source?.account_number ?? 'your account'}.`} />
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><span className="text-muted-foreground">{k}</span><span className="text-right font-medium">{v}</span></div>
}
