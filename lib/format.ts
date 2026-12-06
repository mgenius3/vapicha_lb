// Formatting helpers for Nigerian Naira amounts stored in kobo.

/** Format kobo (string or number) as Nigerian Naira, e.g. ₦12,450.75 */
export function formatNaira(kobo: string | number | null | undefined, opts?: { compact?: boolean }): string {
  const n = Number(kobo ?? 0) / 100
  if (opts?.compact && Math.abs(n) >= 1_000_000) {
    return `₦${(n / 1_000_000).toFixed(2)}M`
  }
  if (opts?.compact && Math.abs(n) >= 1_000) {
    return `₦${(n / 1_000).toFixed(1)}K`
  }
  return `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Convert a naira UI input string to kobo integer. */
export function nairaToKobo(naira: string | number): number {
  const n = typeof naira === 'string' ? Number(naira.replace(/[, ]/g, '')) : naira
  if (!Number.isFinite(n)) return NaN
  return Math.round(n * 100)
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return d.toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return d.toLocaleString('en-NG', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export const TXN_TYPE_LABELS: Record<string, string> = {
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  transfer_in: 'Transfer In',
  transfer_out: 'Transfer Out',
  fee: 'Fee + VAT',
  stamp_duty: 'Stamp Duty',
  loan_disbursement: 'Loan Disbursed',
  loan_repayment: 'Loan Repayment',
  interest: 'Interest Credit',
}

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  savings: 'Savings',
  current: 'Current',
  domiciliary: 'Domiciliary',
  fixed_deposit: 'Fixed Deposit',
}
