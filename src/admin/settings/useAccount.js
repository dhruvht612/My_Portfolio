import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { explain, hasEnded } from './accountRules'

const { auth } = supabase ?? {} // ProtectedRoute keeps this page closed without it

const ok = ({ data, error }) => { if (error) throw error; return data }

/** The signed-in account, straight from the sign-in service. Nothing here is stored by the page. */
export function useAccount() {
  const [account, setAccount] = useState({ state: 'loading' })
  const turn = useRef(0)

  const load = useCallback(async () => {
    const mine = ++turn.current
    try {
      const [{ user }, held, { totp }] = (await Promise.all([auth.getUser(), auth.getClaims(), auth.mfa.listFactors()])).map(ok)
      if (!held) throw Object.assign(new Error('No session'), { code: 'session_not_found' })
      if (mine === turn.current) setAccount({ state: 'ready', user, claims: held.claims, factors: totp })
    } catch (e) {
      if (mine === turn.current) setAccount((a) => (hasEnded(e) ? { ...a, state: 'ended' } : a.user ? a : { state: 'failed', error: explain(e) }))
    }
  }, [])
  useEffect(() => {
    load()
    return () => { turn.current += 1 }
  }, [load])

  /** Runs one request. Throws an Error that carries the words to show; an ended session also changes the page. */
  const ask = useCallback(async (fn) => {
    try { return ok(await fn(auth)) } catch (e) {
      if (hasEnded(e)) setAccount((a) => ({ ...a, state: 'ended' }))
      throw Object.assign(new Error(explain(e)), { code: e.code })
    }
  }, [])
  return { ...account, load, ask }
}

/** One button's work: { busy, error, run }. Never starts twice. */
export function useTask() {
  const [state, setState] = useState({ busy: false, error: '' })
  const busy = useRef(false)
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const set = (next) => { if (live.current) setState(next) }
  const run = async (fn) => {
    if (busy.current) return
    busy.current = true
    set({ busy: true, error: '' })
    try { await fn(); set({ busy: false, error: '' }) } catch (e) { set({ busy: false, error: e.message, code: e.code }) } finally { busy.current = false }
  }
  return { ...state, run, clear: () => set({ busy: false, error: '' }) }
}
