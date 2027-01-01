import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

/** Assurance level in the access token: 'aal2' once a two-factor code was entered. */
function tokenAal(session) {
  try {
    return JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal ?? 'aal1'
  } catch {
    return 'aal1'
  }
}

/**
 * Supabase Auth session for the admin portal.
 * When env is not configured, `configured` is false and no network calls run.
 */
export function useAuth() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const signOut = useCallback(async () => {
    if (!supabase) return
    /* This browser only. The default logs out every browser the account uses. */
    await supabase.auth.signOut({ scope: 'local' })
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSession(null)
      setLoading(false)
      return undefined
    }

    let mounted = true

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return
      setSession(s)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!mounted) return
      setSession(s)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  /* A session alone isn't enough: the user must have entered their two-factor code
     (if they set one up) and be listed in public.admin_users. is_admin() checks both
     on the server, so RLS is the real gate; this only keeps others out of the
     console. Any error counts as "not admin". */
  const userId = session?.user?.id ?? null
  const aal = session ? tokenAal(session) : null
  const [check, setCheck] = useState({ userId: null, isAdmin: false, mfaRequired: false })

  useEffect(() => {
    if (!userId || !supabase) return undefined
    let live = true
    const run = async () => {
      const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2') return { isAdmin: false, mfaRequired: true }
      const { data, error } = await supabase.rpc('is_admin')
      return { isAdmin: !error && data === true, mfaRequired: false }
    }
    run()
      .catch(() => ({ isAdmin: false, mfaRequired: false }))
      .then((r) => {
        if (live) setCheck({ userId, ...r })
      })
    return () => {
      live = false
    }
  }, [userId, aal])

  const checked = Boolean(userId) && check.userId === userId

  return {
    session,
    loading: loading || (Boolean(userId) && !checked),
    isAdmin: checked && check.isAdmin,
    mfaRequired: checked && check.mfaRequired,
    configured: isSupabaseConfigured,
    signOut,
  }
}
