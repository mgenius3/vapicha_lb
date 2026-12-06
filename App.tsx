import { useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import RequireAuth from './components/RequireAuth'
import { BrandingProvider } from './components/BrandingProvider'
import AppPreloader from './components/AppPreloader'
import Login from './pages/Login'
import IbApp from './pages/ib/IbApp'
import { useGetIbSession } from './hooks/backend/ib'

function ProtectedApp() {
  return (
    <RequireAuth>
      <PortalGate />
    </RequireAuth>
  )
}

function PortalGate() {
  const session = useGetIbSession({ cachePolicy: 'stale-while-revalidate' })
  const { trigger } = session
  useEffect(() => { trigger() }, [trigger])
  const s = session.data as { portal: 'staff' | 'customer'; isStaff: boolean } | null
  if (!s && !session.error) return <AppPreloader />
  return <IbApp isStaff={Boolean(s?.isStaff)} />
}

export default function App() {
  return (
    <BrandingProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<ProtectedApp />} />
      </Routes>
    </BrandingProvider>
  )
}
