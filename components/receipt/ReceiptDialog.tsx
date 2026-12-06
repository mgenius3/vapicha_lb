// Customer internet-banking receipt: on-screen view with PDF download and print.
import { useEffect, useState } from 'react'
import { Download, Printer, ReceiptText, ShieldCheck } from 'lucide-react'
import { useGetIbReceipt } from '../../hooks/backend/ib'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../lib/shadcn/dialog'
import { Button } from '../../lib/shadcn/button'
import { Badge } from '../../lib/shadcn/badge'
import { Skeleton } from '../../lib/shadcn/skeleton'
import { cn } from '../../lib/shadcn/utils'
import { formatNaira } from '../../lib/format'
import { downloadReceiptPdf, printReceiptPdf, type ReceiptData } from '../../utils/receiptPdf'

type Target = { transactionId?: number; reference?: string }
const STATUS: Record<string, { label: string; variant: 'default' | 'destructive' | 'secondary' }> = {
  successful: { label: 'Successful', variant: 'default' }, reversed: { label: 'Reversed', variant: 'destructive' },
  reversal: { label: 'Reversal', variant: 'secondary' }, pending: { label: 'Pending', variant: 'secondary' },
}

export function ReceiptDialog({ target, onClose }: { target: Target | null; onClose: () => void }) {
  const hook = useGetIbReceipt({ cachePolicy: 'stale-while-revalidate' })
  const key = target ? `${target.transactionId ?? ''}|${target.reference ?? ''}` : ''
  useEffect(() => {
    if (!target) return
    hook.trigger(target.transactionId ? { transactionId: target.transactionId } : { reference: target.reference })
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const r = hook.data as ReceiptData | null
  const ready = Boolean(r)
  const st = r ? STATUS[r.status] ?? { label: r.status, variant: 'secondary' as const } : null

  return (
    <Dialog open={target !== null} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ReceiptText className="h-5 w-5" /> Transaction receipt</DialogTitle>
          <DialogDescription>{r && ready ? `${r.bank.name} · ${r.receiptNo}` : 'Loading receipt…'}</DialogDescription>
        </DialogHeader>
        <div className="overflow-y-auto pr-1">
          {hook.error ? <p className="text-sm text-destructive">{hook.error}</p> : !r ? <Skeleton className="h-96 w-full" /> : (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-4 text-center">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{r.title}</p>
                <p className={cn('mt-1 text-3xl font-bold tabular-nums', r.direction === 'credit' ? 'text-green-700 dark:text-green-400' : '')}>
                  {r.direction === 'credit' ? '+' : r.direction === 'debit' ? '−' : ''}{formatNaira(r.amountKobo)}
                </p>
                {st ? <Badge variant={st.variant} className="mt-2">{st.label}</Badge> : null}
              </div>
              {r.sections.map((s) => (
                <div key={s.title} className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{s.title}</p>
                  {s.lines.map((l) => (
                    <div key={l.label} className="flex justify-between gap-4 text-sm">
                      <span className="shrink-0 text-muted-foreground">{l.label}</span>
                      <span className={cn('text-right', l.mono && 'font-mono text-xs', l.emphasis && 'font-semibold')}>{l.value}</span>
                    </div>
                  ))}
                </div>
              ))}
              <div className="space-y-1.5 border-t border-border pt-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="tabular-nums">{formatNaira(r.amountKobo)}</span></div>
                {r.charges.map((c) => (
                  <div key={c.reference} className="flex justify-between"><span className="text-muted-foreground">{c.label}</span><span className="tabular-nums">{formatNaira(c.amountKobo)}</span></div>
                ))}
                <div className="flex justify-between font-semibold"><span>{r.direction === 'credit' ? 'Total credited' : 'Total debited'}</span><span className="tabular-nums">{formatNaira(r.totalKobo)}</span></div>
              </div>
              <div className="flex items-center justify-between rounded-md bg-muted p-3">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" /> Verification code</span>
                <span className="font-mono text-sm font-semibold">{r.verification}</span>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                {[r.bank.branch ? `Branch: ${r.bank.branch}` : null, r.bank.cbnLicence ? `CBN licence ${r.bank.cbnLicence}` : null, r.bank.ndic ? `NDIC ${r.bank.ndic}` : null].filter(Boolean).join(' · ')}
              </p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={!r || !ready} onClick={() => r && printReceiptPdf(r)}><Printer className="h-4 w-4" /> Print</Button>
          <Button disabled={!r || !ready} onClick={() => r && downloadReceiptPdf(r)}><Download className="h-4 w-4" /> Download PDF</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ReceiptButton({ transactionId, reference, label }: Target & { scope?: string; label?: string }) {
  const [open, setOpen] = useState(false)
  const target: Target = transactionId ? { transactionId: Number(transactionId) } : { reference: reference ?? '' }
  return (
    <>
      <Button variant="ghost" size={label ? 'sm' : 'icon'} aria-label="View receipt" title="Receipt" onClick={(e) => { e.stopPropagation(); setOpen(true) }}>
        <ReceiptText className="h-4 w-4" />{label ? ` ${label}` : null}
      </Button>
      {open ? <ReceiptDialog target={target} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
