// Shared bills UI: category/biller/package picker, quote summary and receipt — used by the back office and web banking.
import { Smartphone, Wifi, Zap, Tv, Globe, GraduationCap, Droplets, CheckCircle2, XCircle, type LucideIcon } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../lib/shadcn/select'
import { Input } from '../../lib/shadcn/input'
import { Label } from '../../lib/shadcn/label'
import { cn } from '../../lib/shadcn/utils'
import { formatNaira, nairaToKobo } from '../../lib/format'

export type BillPackage = { id: number; code: string; name: string; amount_kobo: string | number; validity: string | null; status: string }
export type Biller = {
  code: string; name: string; category: string; service: string; customer_label: string; customer_hint: string | null
  requires_validation: boolean; amount_type: 'variable' | 'package'; min_kobo: string | number; max_kobo: string | number
  fee_kobo: string | number; tokenized: boolean; provider: string | null; status: string; packages: BillPackage[]
}
export type BillCatalog = { categories: { key: string; label: string }[]; billers: Biller[] }
export type BillDraft = { category: string; billerCode: string; packageCode: string; amount: string; customerRef: string }
export type BillQuote = {
  billerCode: string; billerName: string; category: string; packageName: string | null; customerRef: string; customerName: string | null
  details: Record<string, unknown>; amountKobo: number; feeKobo: number; totalKobo: number; requiresApproval?: boolean; requiredApprovals?: number
}
export type BillResult = BillQuote & { status: string; reference?: string; error?: string | null; provider?: string | null; providerRef?: string | null; token?: string | null; units?: string | null; requestId?: number }

export const emptyDraft = (category = 'airtime'): BillDraft => ({ category, billerCode: '', packageCode: '', amount: '', customerRef: '' })
export const CATEGORY_ICON: Record<string, LucideIcon> = { airtime: Smartphone, data: Wifi, electricity: Zap, cable: Tv, internet: Globe, education: GraduationCap, water: Droplets }
const money = (k: unknown) => formatNaira(Number(k ?? 0))

export function draftToRequest(d: BillDraft, catalog: BillCatalog | null) {
  const b = catalog?.billers.find((x) => x.code === d.billerCode)
  return {
    billerCode: d.billerCode, customerRef: d.customerRef.trim(),
    ...(b?.amount_type === 'package' ? { packageCode: d.packageCode } : { amountKobo: nairaToKobo(d.amount) }),
  }
}

export function draftReady(d: BillDraft, catalog: BillCatalog | null): boolean {
  const b = catalog?.billers.find((x) => x.code === d.billerCode)
  if (!b || !d.customerRef.trim()) return false
  return b.amount_type === 'package' ? Boolean(d.packageCode) : nairaToKobo(d.amount) > 0
}

export function BillSelector({ catalog, value: d, onChange }: { catalog: BillCatalog; value: BillDraft; onChange: (d: BillDraft) => void }) {
  const billers = catalog.billers.filter((b) => b.category === d.category)
  const biller = catalog.billers.find((b) => b.code === d.billerCode)
  const set = (patch: Partial<BillDraft>) => onChange({ ...d, ...patch })
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {catalog.categories.map((c) => {
          const Icon = CATEGORY_ICON[c.key] ?? Zap
          const active = c.key === d.category
          return (
            <button key={c.key} type="button" onClick={() => onChange(emptyDraft(c.key))}
              className={cn('flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs font-medium transition-colors',
                active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground')}>
              <Icon className="h-5 w-5" /> {c.label}
            </button>
          )
        })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label>Biller</Label>
          <Select value={d.billerCode} onValueChange={(v) => set({ billerCode: v, packageCode: '', amount: '' })}>
            <SelectTrigger><SelectValue placeholder="Select biller" /></SelectTrigger>
            <SelectContent>{billers.map((b) => <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {biller?.amount_type === 'package' ? (
          <div className="grid gap-1.5">
            <Label>Package</Label>
            <Select value={d.packageCode} onValueChange={(v) => set({ packageCode: v })}>
              <SelectTrigger><SelectValue placeholder="Select package" /></SelectTrigger>
              <SelectContent>{biller.packages.map((p) => <SelectItem key={p.code} value={p.code}>{p.name} · {money(p.amount_kobo)}{p.validity ? ` · ${p.validity}` : ''}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        ) : (
          <div className="grid gap-1.5">
            <Label htmlFor="bill-amount">Amount (₦)</Label>
            <Input id="bill-amount" inputMode="decimal" placeholder="0.00" value={d.amount} disabled={!biller} onChange={(e) => set({ amount: e.target.value.replace(/[^\d.,]/g, '') })} />
            {biller ? <p className="text-xs text-muted-foreground">{money(biller.min_kobo)} – {money(biller.max_kobo)}</p> : null}
          </div>
        )}
      </div>
      {biller ? (
        <div className="grid gap-1.5">
          <Label htmlFor="bill-ref">{biller.customer_label}</Label>
          <Input id="bill-ref" value={d.customerRef} placeholder={biller.customer_hint ?? ''} onChange={(e) => set({ customerRef: e.target.value.trim() })} />
          <p className="text-xs text-muted-foreground">
            {biller.requires_validation ? 'Verified with the biller before payment.' : biller.customer_hint}
            {Number(biller.fee_kobo) > 0 ? ` Convenience fee ${money(biller.fee_kobo)}.` : ''}
          </p>
        </div>
      ) : null}
    </div>
  )
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return <div className={cn('flex justify-between gap-4', strong && 'border-t border-border pt-3 font-semibold')}><span className={strong ? '' : 'text-muted-foreground'}>{k}</span><span className="text-right tabular-nums">{v}</span></div>
}

export function QuoteSummary({ q }: { q: BillQuote }) {
  const d = q.details ?? {}
  return (
    <div className="space-y-2.5 text-sm">
      <Row k="Biller" v={`${q.billerName}${q.packageName ? ` · ${q.packageName}` : ''}`} />
      <Row k="Customer reference" v={q.customerRef} />
      {q.customerName ? <Row k="Customer name" v={q.customerName} /> : null}
      {d['address'] ? <Row k="Address" v={String(d['address'])} /> : null}
      {d['tariff'] ? <Row k="Tariff" v={String(d['tariff'])} /> : null}
      <Row k="Amount" v={money(q.amountKobo)} />
      <Row k="Convenience fee" v={money(q.feeKobo)} />
      <Row k="Total debit" v={money(q.totalKobo)} strong />
    </div>
  )
}

export function BillReceipt({ r }: { r: BillResult }) {
  const ok = r.status === 'successful'
  const pending = r.status === 'pending'
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-2 text-center">
        {ok || pending ? <CheckCircle2 className={cn('h-12 w-12', pending ? 'text-amber-500' : 'text-green-600 dark:text-green-400')} /> : <XCircle className="h-12 w-12 text-destructive" />}
        <p className="text-lg font-semibold">{pending ? 'Sent for authorisation' : ok ? 'Payment successful' : 'Payment failed — refunded'}</p>
        {pending ? <p className="text-sm text-muted-foreground">Needs {r.requiredApprovals ?? 1} authoriser approval(s).</p> : null}
        {!ok && !pending && r.error ? <p className="text-sm text-muted-foreground">{r.error}</p> : null}
      </div>
      {r.token ? (
        <div className="rounded-lg border border-primary bg-primary/10 p-4 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Token</p>
          <p className="font-mono text-xl font-bold tracking-wider">{r.token}</p>
          {r.units ? <p className="text-xs text-muted-foreground">{r.units}</p> : null}
        </div>
      ) : null}
      <QuoteSummary q={r} />
      {r.reference ? <Row k="Reference" v={r.reference} /> : null}
      {r.provider ? <Row k="Processed by" v={`${r.provider}${r.providerRef ? ` · ${r.providerRef}` : ''}`} /> : null}
    </div>
  )
}
