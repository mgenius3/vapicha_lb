// Each hook POSTs to /api/<module>/<fn> on the standalone backend server.
import { useCallback, useRef, useState } from 'react'

type Opts = { cachePolicy?: string }
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export function makeHook(path: string) {
  return function useBackend(_opts?: Opts) {
    const [data, setData] = useState<any>(undefined)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const seq = useRef(0)
    // Synchronous view of the latest error, readable right after `await trigger()`.
    const lastErrorRef = useRef<string | null>(null)
    const lastError = useCallback(() => lastErrorRef.current, [])
    // `await trigger()` resolves to the response body (undefined on error, see `error`/`lastError`);
    // `await trigger().result` resolves to the body or rejects with the error, as Retool's hooks do.
    const run = useCallback(async (params: any = {}) => {
      const id = ++seq.current
      setLoading(true)
      setError(null)
      lastErrorRef.current = null
      try {
        const res = await fetch(`${API_URL}/api/${path}`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(params ?? {}),
        })
        const body = await res.json()
        // Session expired or signed out elsewhere: let AuthProvider send the user to /login.
        if (res.status === 401) window.dispatchEvent(new Event('vp:unauthorized'))
        if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`)
        if (id === seq.current) setData(body)
        return body
      } catch (e: any) {
        lastErrorRef.current = e?.message ?? String(e)
        if (id === seq.current) setError(lastErrorRef.current)
        throw e instanceof Error ? e : new Error(lastErrorRef.current ?? 'Request failed')
      } finally {
        if (id === seq.current) setLoading(false)
      }
    }, [])
    const trigger = useCallback((params: any = {}) => {
      const result = run(params)
      const settled = result.catch(() => undefined) as Promise<any> & { result: Promise<any> }
      settled.result = result
      return settled
    }, [run])
    return { data, error, loading, trigger, lastError }
  }
}
