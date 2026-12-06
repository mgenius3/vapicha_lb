// Loads branding once, applies colours/favicon/title, and shares it with the app shell and settings.
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useGetBranding } from '../hooks/backend/setup'
import { applyBranding, DEFAULT_BRANDING, type Branding } from '../lib/branding'

type Ctx = { branding: Branding; refresh: () => void; loaded: boolean }

const BrandingContext = createContext<Ctx>({ branding: DEFAULT_BRANDING, refresh: () => undefined, loaded: false })

export function BrandingProvider({ children }: { children: ReactNode }) {
  const get = useGetBranding({ cachePolicy: 'stale-while-revalidate' })
  const { trigger } = get
  const refresh = useCallback(() => { trigger() }, [trigger])
  useEffect(() => { refresh() }, [refresh])
  const branding = useMemo<Branding>(() => (get.data ? { ...DEFAULT_BRANDING, ...(get.data as any) } : DEFAULT_BRANDING), [get.data])
  useEffect(() => { if (get.data) applyBranding(branding) }, [get.data, branding])
  const value = useMemo(() => ({ branding, refresh, loaded: Boolean(get.data) }), [branding, refresh, get.data])
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>
}

export function useBranding() {
  return useContext(BrandingContext)
}
