// Saved beneficiaries: add (with name enquiry for our bank) and remove.
import { useState } from 'react'
import { Plus, Trash2, Users } from 'lucide-react'
import { useIbBeneficiaryAction } from '../../hooks/backend/ib'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../lib/shadcn/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../lib/shadcn/select'
import { Input } from '../../lib/shadcn/input'
import { Label } from '../../lib/shadcn/label'
import { Button } from '../../lib/shadcn/button'
import { errorMessage } from '../../utils/errors'
import { useIb } from './ibShared'
import { BankSelect } from '../../components/banks/BankSelect'

export default function IbBeneficiaries() {
  const { data, refresh } = useIb()
  const act = useIbBeneficiaryAction()
  const [acct, setAcct] = useState('')
  const [bank, setBank] = useState('')
  const [name, setName] = useState('')
  const [nick, setNick] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  if (!data) return null
  const ours = bank === data.bankName
  const canEdit = data.profile.canInitiate

  const add = async () => {
    setMsg(null)
    try {
      const r = (await act.trigger({ action: 'add', accountNumber: acct, bank, name, nickname: nick }).result) as { beneficiary: { name: string } }
      setMsg({ ok: true, text: `Saved ${r.beneficiary.name}` })
      setAcct(''); setName(''); setNick('')
      refresh()
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }) }
  }
  const remove = async (id: number) => {
    try { await act.trigger({ action: 'delete', id }).result; refresh() } catch (e) { setMsg({ ok: false, text: errorMessage(e) }) }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Beneficiaries</CardTitle>
          <CardDescription>People and businesses you pay regularly.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Account</TableHead><TableHead>Bank</TableHead>{canEdit ? <TableHead className="w-12" /> : null}</TableRow></TableHeader>
            <TableBody>
              {data.beneficiaries.map((b) => (
                <TableRow key={b.id}>
                  <TableCell><p className="font-medium">{b.nickname || b.name}</p>{b.nickname ? <p className="text-xs text-muted-foreground">{b.name}</p> : null}</TableCell>
                  <TableCell className="font-mono">{b.account_number}</TableCell>
                  <TableCell>{b.bank}</TableCell>
                  {canEdit ? (
                    <TableCell><Button variant="ghost" size="icon" aria-label={`Remove ${b.name}`} onClick={() => remove(b.id)}><Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" /></Button></TableCell>
                  ) : null}
                </TableRow>
              ))}
              {!data.beneficiaries.length ? <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No saved beneficiaries yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canEdit ? (
        <Card className="h-fit">
          <CardHeader><CardTitle className="text-base">Add beneficiary</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-1.5">
              <Label>Bank</Label>
              <BankSelect value={bank} ownBank={data.bankName} onChange={(item) => setBank(item.name)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="bn-acct">Account number</Label>
              <Input id="bn-acct" inputMode="numeric" maxLength={10} value={acct} onChange={(e) => setAcct(e.target.value.replace(/\D/g, ''))} />
            </div>
            {!ours ? (
              <div className="grid gap-1.5"><Label htmlFor="bn-name">Account name</Label><Input id="bn-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            ) : <p className="text-xs text-muted-foreground">The account name is verified automatically for {data.bankName} accounts.</p>}
            <div className="grid gap-1.5"><Label htmlFor="bn-nick">Nickname (optional)</Label><Input id="bn-nick" value={nick} onChange={(e) => setNick(e.target.value)} /></div>
            {msg ? <p className={`text-sm ${msg.ok ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{msg.text}</p> : null}
            <Button onClick={add} disabled={act.loading || acct.length !== 10 || !bank || (!ours && !name.trim())}><Plus className="h-4 w-4" /> Save beneficiary</Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
