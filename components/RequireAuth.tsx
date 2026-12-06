// Gate for every dashboard route: sends signed-out users to /login and forces a
// password change before a temporary password can be used.
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { KeyRound, LogOut } from 'lucide-react'
import { useAuth } from '../lib/auth'
import AuthShell from './AuthShell'
import AppPreloader from './AppPreloader'
import ChangePasswordForm from './ChangePasswordForm'
import { Button } from '../lib/shadcn/button'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user, logout } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <AppPreloader />
  }

  if (status === 'anon' || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (user.mustChangePassword) {
    return (
      <AuthShell>
        <div className="mb-6 space-y-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <KeyRound className="h-5 w-5" />
          </span>
          <h2 className="text-2xl font-bold">Set a new password</h2>
          <p className="text-sm text-muted-foreground">
            Hi {user.fullName}, you signed in with a temporary password. Choose your own password to continue.
          </p>
        </div>
        <ChangePasswordForm currentLabel="Temporary password" submitLabel="Save and continue" />
        <Button variant="ghost" size="sm" className="mt-4 w-full text-muted-foreground" onClick={() => logout()}>
          <LogOut /> Sign out
        </Button>
      </AuthShell>
    )
  }

  return <>{children}</>
}
