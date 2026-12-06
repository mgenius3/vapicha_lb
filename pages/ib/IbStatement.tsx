// Web banking account statement: date range, totals, searchable table and CSV export.
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { useGetIbStatement } from '../../hooks/backend/ib'
import DataTable from '../../components/DataTable'
import { ReceiptButton } from '../../components/receipt/ReceiptDialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Input } from '../../lib/shadcn/input'
import { Label } from '../../lib/shadcn/label'
import { Button } from '../../lib/shadcn/button'
import { Skeleton } from '../../lib/shadcn/skeleton'
import { ACCOUNT_TYPE, money, when, type IbTxn } from './ibShared'

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)

export default function IbStatement() {
  const { accountId } = useParams()
  const get = useGetIbStatement({ cachePolicy: 'stale-while-revalidate' })
  const [from, setFrom] = useState(daysAgo(30))
  const [to, setTo] = useState(daysAgo(0))
  const load = () => get.trigger({ accountId: Number(accountId), from, to, pageSize: 500 })
  useEffect(() => { load() }, [accountId]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = get.data as { account: any; rows: IbTxn[]; total: number; credits: number; debits: number } | null

  const columns = useMemo<ColumnDef<IbTxn, any>[]>(() => [
    { accessorKey: 'created_at', header: 'Date', cell: ({ getValue }) => <span className="whitespace-nowrap">{when(String(getValue()))}</span> },
    { accessorKey: 'narration', header: 'Description', cell: ({ row }) => (
      <div className="min-w-48">
        <p>{row.original.narration || row.original.type.replace(/_/g, ' ')}</p>
        {row.original.counterparty_name ? <p className="text-xs text-muted-foreground">{row.original.counterparty_name}</p> : null}
      </div>
    ) },
    { accessorKey: 'reference', header: 'Reference', cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
    { id: 'debit', header: 'Debit', accessorFn: (r) => (r.direction === 'debit' ? Number(r.amount_kobo) : 0), cell: ({ row }) => (row.original.direction === 'debit' ? <span className="tabular-nums">{money(row.original.amount_kobo)}</span> : null) },
    { id: 'credit', header: 'Credit', accessorFn: (r) => (r.direction === 'credit' ? Number(r.amount_kobo) : 0), cell: ({ row }) => (row.original.direction === 'credit' ? <span className="tabular-nums text-green-700 dark:text-green-400">{money(row.original.amount_kobo)}</span> : null) },
    { accessorKey: 'balance_after_kobo', header: 'Balance', cell: ({ getValue }) => <span className="tabular-nums">{money(getValue())}</span> },
    { id: 'receipt', header: '', cell: ({ row }) => <ReceiptButton transactionId={row.original.id} scope="customer" /> },
  ], [])

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/"><ArrowLeft className="h-4 w-4" /> Overview</Link></Button>
      {get.error ? <p className="text-sm text-destructive">{get.error}</p> : null}
      {!d ? <Skeleton className="h-40 w-full" /> : (
        <Card>
          <CardHeader>
            <CardDescription>{ACCOUNT_TYPE[d.account.account_type] ?? d.account.account_type} account · <span className="font-mono">{d.account.account_number}</span></CardDescription>
            <CardTitle className="text-2xl">{d.account.account_name}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">Available balance</p><p className="text-xl font-semibold tabular-nums">{money(d.account.balance_kobo)}</p></div>
            <div><p className="text-xs text-muted-foreground">Money in (period)</p><p className="text-xl font-semibold tabular-nums text-green-700 dark:text-green-400">{money(d.credits)}</p></div>
            <div><p className="text-xs text-muted-foreground">Money out (period)</p><p className="text-xl font-semibold tabular-nums">{money(d.debits)}</p></div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5"><Label htmlFor="st-from">From</Label><Input id="st-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="grid gap-1.5"><Label htmlFor="st-to">To</Label><Input id="st-to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></div>
        <Button onClick={load} disabled={get.loading}>{get.loading ? 'Loading…' : 'Apply'}</Button>
        {d && d.total > d.rows.length ? <p className="text-xs text-muted-foreground">Showing the latest {d.rows.length} of {d.total} transactions — narrow the dates to see older ones.</p> : null}
      </div>

      <Card>
        <CardContent className="pt-6">
          <DataTable columns={columns} data={d?.rows} pageSize={15} emptyMessage="No transactions in this period" exportFileName={`statement-${d?.account?.account_number ?? accountId}`} />
        </CardContent>
      </Card>
    </>
  )
}
