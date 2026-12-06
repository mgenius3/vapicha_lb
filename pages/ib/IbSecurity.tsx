// Web banking security: set up, confirm or remove the authenticator app used for 2FA.
import { useEffect, useState } from 'react'
import { KeyRound, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react'
import QRCode from 'qrcode'
import { useIbSecurity } from '../../hooks/backend/ib'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../lib/shadcn/card'
import { Badge } from '../../lib/shadcn/badge'
import { Button } from '../../lib/shadcn/button'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '../../lib/shadcn/input-otp'
import { errorMessage } from '../../utils/errors'
import { TokenDialog, useIb } from './ibShared'

export default function IbSecurity() {
  const { data, refresh } = useIb()
  const act = useIbSecurity()
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [disableOpen, setDisableOpen] = useState(false)
  const [disableError, setDisableError] = useState<string | null>(null)

  useEffect(() => {
    if (!setup) { setQr(null); return }
    QRCode.toDataURL(setup.uri, { width: 220, margin: 1 }).then(setQr).catch(() => setQr(null))
  }, [setup])

  if (!data) return null
  const enabled = data.profile.totpEnabled

  const begin = async () => {
    setMsg(null); setCode('')
    try { setSetup((await act.trigger({ action: 'begin' }).result) as { secret: string; uri: string }) } catch (e) { setMsg({ ok: false, text: errorMessage(e) }) }
  }
  const confirm = async () => {
    setMsg(null)
    try {
      await act.trigger({ action: 'confirm', code }).result
      setSetup(null)
      setMsg({ ok: true, text: 'Two-factor authentication is now active.' })
      refresh()
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }) }
  }
  const disable = async (c: string) => {
    setDisableError(null)
    try {
      await act.trigger({ action: 'disable', code: c }).result
      setDisableOpen(false)
      setMsg({ ok: true, text: 'Two-factor authentication turned off. Payments are blocked until you set it up again.' })
      refresh()
    } catch (e) { setDisableError(errorMessage(e)) }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Two-factor authentication</CardTitle>
              <CardDescription>Every transfer and approval is confirmed with a one-time code from an authenticator app on your phone.</CardDescription>
            </div>
            <Badge variant={enabled ? 'default' : 'secondary'}>{enabled ? 'Active' : 'Not set up'}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {msg ? <p className={`text-sm ${msg.ok ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{msg.text}</p> : null}
          {enabled ? (
            <p className="text-sm text-muted-foreground">Your authenticator app is linked. To move to a new phone, turn 2FA off with a current code and set it up again — or ask your bank to reset it if you lost your phone.</p>
          ) : setup ? (
            <div className="space-y-4">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Open Google Authenticator, Microsoft Authenticator or Authy.</li>
                <li>Scan this QR code, or enter the setup key manually.</li>
                <li>Type the 6-digit code the app shows to finish.</li>
              </ol>
              <div className="flex flex-wrap items-center gap-6">
                <div className="rounded-lg border border-border bg-white p-2">
                  {qr ? <img src={qr} alt="Authenticator setup QR code" className="h-[220px] w-[220px]" /> : <div className="h-[220px] w-[220px]" />}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><KeyRound className="h-3.5 w-3.5" /> Setup key</p>
                  <p className="break-all rounded-md bg-muted p-2 font-mono text-sm">{setup.secret.replace(/(.{4})/g, '$1 ').trim()}</p>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Verification code</p>
                <InputOTP maxLength={6} value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))}>
                  <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
                </InputOTP>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-border p-4 text-sm">
              <Smartphone className="h-8 w-8 shrink-0 text-muted-foreground" />
              <p>You'll need an authenticator app on your phone. Setup takes about a minute.</p>
            </div>
          )}
        </CardContent>
        <CardFooter className="gap-2">
          {enabled ? (
            <Button variant="outline" onClick={() => { setDisableError(null); setDisableOpen(true) }}><ShieldOff className="h-4 w-4" /> Turn off 2FA</Button>
          ) : setup ? (
            <>
              <Button onClick={confirm} disabled={code.length !== 6 || act.loading}>{act.loading ? 'Verifying…' : 'Activate'}</Button>
              <Button variant="ghost" onClick={() => setSetup(null)}>Cancel</Button>
            </>
          ) : (
            <Button onClick={begin} disabled={act.loading}><ShieldCheck className="h-4 w-4" /> Set up authenticator</Button>
          )}
        </CardFooter>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Sign-in</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          You sign in with your {data.bankName} account email. Sign-in two-factor authentication is managed by the bank's identity settings and applies before you reach this page.
        </CardContent>
      </Card>

      <TokenDialog open={disableOpen} busy={act.loading} error={disableError} onClose={() => setDisableOpen(false)} onSubmit={disable}
        title="Turn off two-factor authentication" description="Confirm with a current code. You won't be able to make payments until you set it up again." />
    </div>
  )
}
