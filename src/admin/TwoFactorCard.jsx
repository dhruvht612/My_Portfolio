import { useEffect, useState } from 'react'
import { useToast } from '../hooks/useToast'
import { supabase } from '../lib/supabase'
import { Panel } from './ui'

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
    <Panel title="Two-factor login" sub={factor === undefined ? undefined : factor ? 'On. Signing in needs your password and a code from your authenticator app.' : 'Ask for a code from your phone as well as your password.'}>
      {setup ? (
        <form onSubmit={verify} className="two-factor">
          <p>Scan this with an authenticator app, then enter the 6-digit code it shows.</p>
          <img src={setup.qr} alt="QR code for your authenticator app" />
          <p className="muted">Can&apos;t scan? Enter this key: <code>{setup.secret}</code></p>
          <label className="field">
            <span>6-digit code</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\s*[0-9]{6}\s*"
              title="The 6 digits from your authenticator app"
              required
            />
          </label>
          <div className="actions">
            <button disabled={busy} className="btn primary">Turn on</button>
            <button type="button" disabled={busy} onClick={() => setSetup(null)} className="btn">Cancel</button>
          </div>
        </form>
      ) : factor && confirmOff ? (
        <div className="actions">
          <button type="button" disabled={busy} onClick={turnOff} className="btn primary danger">Yes, turn off</button>
          <button type="button" disabled={busy} onClick={() => setConfirmOff(false)} className="btn">Keep it on</button>
        </div>
      ) : factor ? (
        <button type="button" onClick={() => setConfirmOff(true)} className="btn">Turn off</button>
      ) : factor === null ? (
        <button type="button" disabled={busy} onClick={start} className="btn">Set up</button>
      ) : null}
      {error ? <p role="alert" className="field-error">{error}</p> : null}
    </Panel>
  )
}
