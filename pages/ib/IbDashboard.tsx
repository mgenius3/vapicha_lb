// Web banking overview: balances, quick actions, limits and recent activity.
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, ClipboardCheck, Receipt, Wallet } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Badge } from '../../lib/shadcn/badge'
import { Button } from '../../lib/shadcn/button'
import { Progress } from '../../lib/shadcn/progress'
import { Skeleton } from '../../lib/shadcn/skeleton'
import { ACCOUNT_TYPE, money, TwoFactorNotice, useIb, when } from './ibShared'
import { ReceiptButton } from '../../components/receipt/ReceiptDialog'

export default function IbDashboard() {
  const { data, error } = useIb()
  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!data) return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div>
  const { profile, accounts, recent, limits } = data
  const total = accounts.reduce((s, a) => s + Number(a.balance_kobo), 0)
  const dailyCap = limits.userDailyKobo > 0 ? Math.min(limits.userDailyKobo, limits.tierDailyKobo) : limits.tierDailyKobo
  const usedPct = dailyCap > 0 ? Math.min(100, (limits.usedTodayKobo / dailyCap) * 100) : 0
  const hour = new Date().getHours()

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'},</p>
          <h1 className="text-2xl font-bold">{profile.displayName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile.canInitiate ? <Button asChild><Link to="/transfer"><ArrowLeftRight className="h-4 w-4" /> New transfer</Link></Button> : null}
          {profile.canInitiate ? <Button asChild variant="outline"><Link to="/bills"><Receipt className="h-4 w-4" /> Pay bills</Link></Button> : null}
          {profile.userType === 'corporate' && data.pendingApprovals > 0 ? (
            <Button asChild variant="outline"><Link to="/approvals"><ClipboardCheck className="h-4 w-4" /> {data.pendingApprovals} pending approval(s)</Link></Button>
          ) : null}
        </div>
      </div>

      {!profile.totpEnabled && (profile.canInitiate || profile.canAuthorize) ? <TwoFactorNotice /> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="bg-primary text-primary-foreground lg:col-span-1">
          <CardHeader className="pb-2">
            <CardDescription className="text-primary-foreground/80">Total balance</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{money(total)}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-primary-foreground/80">{accounts.length} account(s) · KYC tier {limits.kycTier}</CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Today's transfer limit</CardTitle>
            <CardDescription>{limits.userDailyKobo > 0 ? `Web banking limit ${money(limits.userDailyKobo)} · ` : ''}KYC tier {limits.kycTier}: {limits.tierLabel}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={usedPct} aria-label="Daily limit used" />
            <p className="text-sm text-muted-foreground">{money(limits.usedTodayKobo)} used of {money(dailyCap)} today</p>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Accounts</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accounts.map((a) => (
            <Link key={a.id} to={`/accounts/${a.id}`} className="group">
              <Card className="h-full transition-colors group-hover:border-primary">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardDescription className="flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> {ACCOUNT_TYPE[a.account_type] ?? a.account_type}</CardDescription>
                    {a.status !== 'active' ? <Badge variant="destructive">{a.status}</Badge> : !a.internet_enabled ? <Badge variant="secondary">View only</Badge> : null}
                  </div>
                  <CardTitle className="text-2xl tabular-nums">{money(a.balance_kobo)}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-sm text-muted-foreground">
                  <span><span className="font-mono">{a.account_number}</span> · {a.account_name}</span>
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </CardContent>
              </Card>
            </Link>
          ))}
          {!accounts.length ? <p className="text-sm text-muted-foreground">No accounts yet.</p> : null}
        </div>
      </section>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent activity</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {recent.map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-6 py-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${t.direction === 'credit' ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300' : 'bg-muted text-muted-foreground'}`}>
                {t.direction === 'credit' ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.narration || t.counterparty_name || t.type.replace(/_/g, ' ')}</p>
                <p className="text-xs text-muted-foreground">{when(t.created_at)} · {t.account_number}</p>
              </div>
              <p className={`text-sm font-semibold tabular-nums ${t.direction === 'credit' ? 'text-green-700 dark:text-green-400' : ''}`}>
                {t.direction === 'credit' ? '+' : '−'}{money(t.amount_kobo)}
              </p>
              <ReceiptButton transactionId={t.id} scope="customer" />
            </div>
          ))}
          {!recent.length ? <p className="px-6 py-6 text-sm text-muted-foreground">No transactions yet.</p> : null}
        </CardContent>
      </Card>
    </>
  )
}
