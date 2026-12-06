import { useEffect, useState } from 'react'
import { useVerifyIdentity } from '../../hooks/backend/identity'
import { Button } from '../../lib/shadcn/button'
import { Input } from '../../lib/shadcn/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../lib/shadcn/select'

export type BankOption = { name: string; code: string }

export function BankSelect({ value, onChange, ownBank, placeholder = 'Select bank' }: {
  value: string
  onChange: (bank: BankOption) => void
  ownBank?: string
  placeholder?: string
}) {
  const lookup = useVerifyIdentity()
  const [banks, setBanks] = useState<BankOption[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    lookup.trigger({ kind: 'banks' }).then((res: any) => {
      if (res?.banks) setBanks(res.banks)
      else setError(lookup.lastError() || 'The bank list could not be loaded')
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const options = [
    ...(ownBank ? [{ name: ownBank, code: '' }] : []),
    ...banks,
    ...(value && !banks.some((bank) => bank.name === value) && value !== ownBank ? [{ name: value, code: '' }] : []),
  ]

  return (
    <div className="grid gap-1">
      <Select value={value} onValueChange={(name) => onChange(options.find((bank) => bank.name === name) ?? { name, code: '' })}>
        <SelectTrigger><SelectValue placeholder={lookup.loading && !banks.length ? 'Loading banks…' : placeholder} /></SelectTrigger>
        <SelectContent className="max-h-64">
          {options.map((bank) => <SelectItem key={`${bank.code}-${bank.name}`} value={bank.name}>{bank.name}</SelectItem>)}
        </SelectContent>
      </Select>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

export function AccountNameField({ bankCode, accountNumber, value, onChange }: {
  bankCode: string
  accountNumber: string
  value: string
  onChange: (name: string) => void
}) {
  const lookup = useVerifyIdentity()
  const [error, setError] = useState<string | null>(null)
  const resolve = async () => {
    setError(null)
    const res: any = await lookup.trigger({ kind: 'resolve', accountNumber, bankCode })
    if (!res?.accountName) { setError(lookup.lastError() || 'The account name could not be resolved'); return }
    onChange(res.accountName)
  }
  return (
    <div className="grid gap-1">
      <div className="flex gap-2">
        <Input placeholder="Account name" value={value} onChange={(e) => onChange(e.target.value)} />
        <Button type="button" variant="outline" disabled={accountNumber.replace(/\D/g, '').length !== 10 || !bankCode || lookup.loading} onClick={resolve}>{lookup.loading ? 'Checking…' : 'Resolve'}</Button>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
