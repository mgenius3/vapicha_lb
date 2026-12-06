// Client-side session state. Sign-in is two steps: /auth/login (password) then /auth/verify-otp
// (6-digit emailed code). The session itself lives in an HttpOnly cookie set after the code is verified.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type AuthUser = { id: number; email: string; fullName: string; role: string; mustChangePassword: boolean }
type Status = 'loading' | 'authed' | 'anon'

/** Result of the password step: the server emailed a code to `email` (masked). */
export type OtpChallenge = { email: string; expiresInSeconds: number }

/** Error from the OTP step; `restart` means the pending sign-in is gone and the user must sign in again. */
export class OtpError extends Error {
  constructor(message: string, public restart = false, public retryInSeconds?: number) { super(message) }
}

type AuthContextValue = {
  user: AuthUser | null
  status: Status
  login: (email: string, password: string, remember: boolean) => Promise<OtpChallenge>
  verifyOtp: (code: string) => Promise<AuthUser>
  resendOtp: () => Promise<void>
  logout: () => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
}

/** Fired by the API client when the server says the session is gone. */
export const UNAUTHORIZED_EVENT = 'vp:unauthorized'

const AuthContext = createContext<AuthContextValue | null>(null)
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

async function call(path: string, method: 'GET' | 'POST', body?: unknown) {
  const res = await fetch(`${API_URL}/auth/${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    let cancelled = false
    const check = () =>
      call('me', 'GET')
        .then(({ ok, data }) => {
          if (cancelled) return
          if (ok && data.user) { setUser(data.user); setStatus('authed') } else { setUser(null); setStatus('anon') }
        })
        .catch(() => { if (!cancelled) { setUser(null); setStatus('anon') } })
    check()
    const onUnauthorized = () => { setUser(null); setStatus('anon') }
    // The browser's back/forward cache can restore a page frozen while signed in
    // (e.g. Back after signing out): hide it until the session is re-checked.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) { setStatus('loading'); check() }
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      cancelled = true
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const { ok, data } = await call('login', 'POST', { email, password, remember })
    if (!ok) throw new Error(data?.error || 'Sign in failed')
    return { email: data.email, expiresInSeconds: data.expiresInSeconds } as OtpChallenge
  }, [])

  const verifyOtp = useCallback(async (code: string) => {
    const { ok, data } = await call('verify-otp', 'POST', { code })
    if (!ok) throw new OtpError(data?.error || 'Verification failed', Boolean(data?.restart))
    setUser(data.user)
    setStatus('authed')
    return data.user as AuthUser
  }, [])

  const resendOtp = useCallback(async () => {
    const { ok, data } = await call('resend-otp', 'POST')
    if (!ok) throw new OtpError(data?.error || 'Could not resend the code', Boolean(data?.restart), data?.retryInSeconds)
  }, [])

  const logout = useCallback(async () => {
    try { await call('logout', 'POST') } finally { setUser(null); setStatus('anon') }
  }, [])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const { ok, status: code, data } = await call('change-password', 'POST', { currentPassword, newPassword })
    if (code === 401) { setUser(null); setStatus('anon') }
    if (!ok) throw new Error(data?.error || 'Could not change password')
    setUser(data.user)
  }, [])

  const value = useMemo(
    () => ({ user, status, login, verifyOtp, resendOtp, logout, changePassword }),
    [user, status, login, verifyOtp, resendOtp, logout, changePassword],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
