import { useEffect, useState } from 'react'
import { useToast } from '../../../hooks/useToast'
import { supabase } from '../../../lib/supabase'

const btn = 'theme-btn px-4 py-2 text-sm disabled:opacity-50'

/** Turn authenticator-app (TOTP) sign-in on or off. The login page asks for the code. */
export default function TwoFactorCard() {
  const toast = useToast()
  const [factor, setFactor] = useState(undefined) // undefined = loading, null = off
  const [setup, setSetup] = useState(null) // { id, qr, secret } while enrolling
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmOff, setConfirmOff] = useState(false)

  useEffect(() => {
    let live = true
    supabase?.auth.mfa.listFactors().then(({ data, error: e }) => {
      if (!live) return
      if (e) setError(e.message)
      else setFactor(data.totp[0] ?? null)
    })
    return () => {
      live = false
    }
  }, [])

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const ok = ({ data, error: e }) => {
    if (e) throw e
    return data
  }

  const start = () =>
    run(async () => {
      /* an abandoned setup leaves an unverified factor that blocks a new one */
      const { all } = ok(await supabase.auth.mfa.listFactors())
      for (const f of all) {
        if (f.factor_type === 'totp' && f.status !== 'verified') ok(await supabase.auth.mfa.unenroll({ factorId: f.id }))
      }
      const { id, totp } = ok(await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'Portfolio admin' }))
      setSetup({ id, qr: totp.qr_code, secret: totp.secret })
    })

  const verify = (e) => {
    e.preventDefault()
    run(async () => {
      ok(await supabase.auth.mfa.challengeAndVerify({ factorId: setup.id, code: code.trim() }))
      setFactor({ id: setup.id })
      setSetup(null)
      setCode('')
      toast.success('Two-factor login is on')
    })
  }

  const turnOff = () =>
    run(async () => {
      ok(await supabase.auth.mfa.unenroll({ factorId: factor.id }))
      setFactor(null)
      setConfirmOff(false)
      toast.success('Two-factor login is off')
    })

  if (!supabase) return null

  return (
    <section className="acc-glass-card space-y-3 p-4" aria-labelledby="two-factor-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="two-factor-title" className="text-sm font-semibold text-slate-100">Two-factor login</h3>
        <span className="text-xs text-slate-400">{factor === undefined ? '' : factor ? 'On' : 'Off'}</span>
      </div>
      {setup ? (
        <form onSubmit={verify} className="space-y-3">
          <p className="text-sm text-slate-400">Scan this with an authenticator app, then enter the 6-digit code it shows.</p>
          <img src={setup.qr} alt="QR code for your authenticator app" className="h-44 w-44 rounded-lg bg-white p-2" />
          <p className="break-all text-xs text-slate-400">
            Can&apos;t scan? Enter this key: <code className="text-slate-200">{setup.secret}</code>
          </p>
          <label className="block text-xs font-medium text-slate-400">
            6-digit code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\s*[0-9]{6}\s*"
              title="The 6 digits from your authenticator app"
              required
              className="admin-field-input mt-1 block w-40 rounded-xl border border-slate-500/25 px-3 py-2 text-sm"
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={`${btn} theme-btn-primary`}>Turn on</button>
            <button type="button" disabled={busy} onClick={() => setSetup(null)} className={`${btn} theme-btn-secondary`}>Cancel</button>
          </div>
        </form>
      ) : factor ? (
        <>
          <p className="text-sm text-slate-400">Signing in needs your password and a code from your authenticator app.</p>
          {confirmOff ? (
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={turnOff} className={`${btn} border-red-500 bg-red-600 text-white`}>Yes, turn off</button>
              <button type="button" disabled={busy} onClick={() => setConfirmOff(false)} className={`${btn} theme-btn-secondary`}>Keep it on</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmOff(true)} className={`${btn} theme-btn-secondary`}>Turn off</button>
          )}
        </>
      ) : factor === null ? (
        <>
          <p className="text-sm text-slate-400">Ask for a code from your phone as well as your password.</p>
          <button type="button" disabled={busy} onClick={start} className={`${btn} theme-btn-primary`}>Set up</button>
        </>
      ) : null}
      {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}
    </section>
  )
}
