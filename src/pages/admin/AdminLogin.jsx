import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import SkipLink from '../../components/SkipLink'
import { SupabaseConfigureHintBody } from '../../components/admin/SupabaseConfigureHint'
import { useAuth } from '../../hooks/useAuth'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'

export default function AdminLogin() {
  const navigate = useNavigate()
  const from = useLocation().state?.from ?? '/admin'
  const { session, loading, configured, mfaRequired, signOut } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [searchParams] = useSearchParams()
  const [error, setError] = useState(() =>
    searchParams.get('denied') === '1' ? 'This account does not have admin access.' : '',
  )
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!loading && configured && session && !mfaRequired) {
      navigate(from, { replace: true })
    }
  }, [loading, configured, session, mfaRequired, navigate, from])

  const inputClass =
    'admin-auth-input w-full rounded-xl border border-slate-600 bg-slate-950 px-4 py-3 text-slate-50 shadow-inner focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/35 transition-all'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }
    setSubmitting(true)
    const { error: signError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setSubmitting(false)
    if (signError) {
      setError(signError.message || 'Could not sign in.')
    }
    /* the effect above moves on once useAuth knows whether a code is needed */
  }

  const handleCode = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) throw listError
      /* The code may be from a backup authenticator, and it does not say which one. */
      let refused = new Error('No authenticator is set up for this account.')
      for (const { id } of data.totp) {
        refused = (await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: code.trim() })).error
        if (!refused || refused.code !== 'mfa_verification_failed') break
      }
      if (refused) throw refused
    } catch (err) {
      setError(err.message || 'Could not check that code.')
      setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && configured) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: 'transparent' }}>
        <div
          className="h-10 w-10 rounded-full border-2 border-[var(--color-accent)]/30 border-t-[var(--color-accent)]"
          style={{ animation: 'spin 0.7s linear infinite' }}
        />
      </div>
    )
  }

  return (
    <div className="admin-scope flex min-h-screen flex-col items-center justify-center px-4 py-12" style={{ background: 'transparent' }}>
      <SkipLink />
      <main id="main-content" className="w-full max-w-sm">
        <div className="glass-card rounded-2xl border border-[var(--color-border)] p-8 shadow-xl">
          <div className="mb-6 text-center">
            <span className="mb-2 inline-block rounded-full border border-[var(--color-accent)]/35 bg-[var(--color-accent)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[var(--color-accent)]">
              Admin
            </span>
            <h1 className="text-2xl font-bold text-[var(--color-text)]">Sign in</h1>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">Portfolio admin portal</p>
          </div>

          {!isSupabaseConfigured ? (
            <div
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100"
              role="status"
            >
              <p className="font-semibold text-amber-50">Supabase not configured</p>
              <SupabaseConfigureHintBody className="mt-2 text-amber-100/90" />
            </div>
          ) : mfaRequired ? (
            <form onSubmit={handleCode} className="space-y-4">
              <div>
                <label htmlFor="admin-code" className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                  6-digit code from your authenticator app
                </label>
                <input
                  id="admin-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  value={code}
                  onChange={(ev) => setCode(ev.target.value)}
                  className={inputClass}
                />
              </div>
              {error ? (
                <p className="text-sm text-red-300" role="alert">
                  {error}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={submitting}
                className="theme-btn theme-btn-primary w-full py-3 text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Checking…' : 'Continue'}
              </button>
              <button type="button" onClick={signOut} className="w-full text-xs text-[var(--color-text-muted)] hover:underline">
                Use a different account
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                  Email
                </label>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(ev) => setEmail(ev.target.value)}
                  className={inputClass}
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label htmlFor="admin-password" className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                  Password
                </label>
                <input
                  id="admin-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(ev) => setPassword(ev.target.value)}
                  className={inputClass}
                  placeholder="••••••••"
                />
              </div>
              {error ? (
                <p className="text-sm text-red-300" role="alert">
                  {error}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={submitting}
                className="theme-btn theme-btn-primary w-full py-3 text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-[var(--color-text-muted)]">
            <Link to="/home" className="text-[var(--color-accent)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] rounded">
              Back to site
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
