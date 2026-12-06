// Customer internet banking: loads the signed-in customer's overview once and routes its pages.
import { useCallback, useEffect, useMemo } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useGetIbOverview } from '../../hooks/backend/ib'
import IbLayout from './IbLayout'
import IbDashboard from './IbDashboard'
import IbStatement from './IbStatement'
import IbTransfer from './IbTransfer'
import IbBeneficiaries from './IbBeneficiaries'
import IbApprovals from './IbApprovals'
import IbSecurity from './IbSecurity'
import IbBills from './IbBills'
import { IbProvider, type IbOverview } from './ibShared'
import { STAFF_URL } from '../../lib/urls'

export default function IbApp({ isStaff }: { isStaff: boolean }) {
  const get = useGetIbOverview({ cachePolicy: 'stale-while-revalidate' })
  const { trigger } = get
  const refresh = useCallback(() => { trigger(undefined, { skipCache: true }) }, [trigger])
  useEffect(() => { trigger() }, [trigger])
  const value = useMemo(() => ({ data: (get.data as IbOverview | null) ?? null, error: get.error ?? null, refresh }), [get.data, get.error, refresh])
  const corporate = value.data?.profile.userType === 'corporate'

  return (
    <IbProvider value={value}>
      <IbLayout isStaff={isStaff}>
        {value.error && !value.data ? (
          <div className="rounded-lg border border-border bg-card p-6 text-sm">
            <p className="font-medium">Internet banking is not available for this sign-in</p>
            <p className="mt-1 text-muted-foreground">{value.error}</p>
            {isStaff ? (
              <a href={STAFF_URL} className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">Back to back office</a>
            ) : null}
          </div>
        ) : (
          <Routes>
            <Route index element={<IbDashboard />} />
            <Route path="accounts/:accountId" element={<IbStatement />} />
            <Route path="transfer" element={<IbTransfer />} />
            <Route path="bills" element={<IbBills />} />
            <Route path="beneficiaries" element={<IbBeneficiaries />} />
            <Route path="approvals" element={corporate || !value.data ? <IbApprovals /> : <Navigate to="/" replace />} />
            <Route path="security" element={<IbSecurity />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </IbLayout>
    </IbProvider>
  )
}
