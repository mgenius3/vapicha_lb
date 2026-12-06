// Customer-facing web banking shell: branded header, section tabs and sign-out — no back-office navigation.
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeftRight, Banknote, ClipboardCheck, Home, LogOut, ShieldCheck, Users, Building2, ArrowLeft, Receipt } from 'lucide-react'
import { cn } from '../../lib/shadcn/utils'
import { Button } from '../../lib/shadcn/button'
import { Badge } from '../../lib/shadcn/badge'
import { useBranding } from '../../components/BrandingProvider'
import { useAuth } from '../../lib/auth'
import { STAFF_URL } from '../../lib/urls'
import { ROLE_LABEL, useIb } from './ibShared'

export default function IbLayout({ children, isStaff }: { children: ReactNode; isStaff: boolean }) {
  const { pathname } = useLocation()
  const { branding } = useBranding()
  const { data } = useIb()
  const { logout } = useAuth()
  const [leaving, setLeaving] = useState(false)
  const profile = data?.profile
  const corporate = profile?.userType === 'corporate'

  const nav = [
    { to: '/', label: 'Overview', icon: Home, exact: true },
    { to: '/transfer', label: 'Transfer', icon: ArrowLeftRight },
    { to: '/bills', label: 'Pay bills', icon: Receipt },
    { to: '/beneficiaries', label: 'Beneficiaries', icon: Users },
    ...(corporate ? [{ to: '/approvals', label: 'Approvals', icon: ClipboardCheck, badge: data?.pendingApprovals ?? 0 }] : []),
    { to: '/security', label: 'Security', icon: ShieldCheck },
  ]

  const signOut = async () => {
    setLeaving(true)
    try { await logout() } catch { setLeaving(false) }
  }

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          {branding.logo ? (
            <img src={branding.logo.dataUrl} alt={`${branding.appName} logo`} className="h-9 max-w-[3.5rem] rounded-md object-contain" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Banknote className="h-5 w-5" /></div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight">{branding.appName}</p>
            <p className="truncate text-xs text-muted-foreground">{corporate ? 'Corporate Web Banking' : 'Personal Web Banking'}</p>
          </div>
          {profile ? (
            <div className="hidden text-right sm:block">
              <p className="flex items-center justify-end gap-1.5 text-sm font-medium">
                {corporate ? <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> : null}
                {corporate ? profile.businessName : profile.customerName}
              </p>
              <p className="text-xs text-muted-foreground">{profile.displayName}{corporate && profile.corporateRole ? ` · ${ROLE_LABEL[profile.corporateRole] ?? profile.corporateRole}` : ''}</p>
            </div>
          ) : null}
          {isStaff ? (
            <Button asChild variant="ghost" size="sm"><a href={STAFF_URL}><ArrowLeft className="h-3.5 w-3.5" /> Back office</a></Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={signOut} disabled={leaving}><LogOut className="h-3.5 w-3.5" /> {leaving ? 'Signing out…' : 'Sign out'}</Button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {nav.map((n) => {
            const active = n.exact ? pathname === '/' || pathname.startsWith('/accounts') : pathname.startsWith(n.to)
            return (
              <Link key={n.to} to={n.to} className={cn(
                'flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}>
                <n.icon className="h-4 w-4" /> {n.label}
                {'badge' in n && n.badge ? <Badge variant="destructive" className="h-5 px-1.5">{n.badge}</Badge> : null}
              </Link>
            )
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted-foreground">
        Never share your authenticator codes. {branding.appName} staff will never ask for them. · Licensed by CBN · Deposits insured by NDIC
      </footer>
    </div>
  )
}
