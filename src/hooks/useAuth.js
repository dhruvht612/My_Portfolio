import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

/**
 * Supabase Auth session for the admin portal.
 * When env is not configured, `configured` is false and no network calls run.
 */
export function useAuth() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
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

  /* A session alone isn't enough: only users listed in public.admin_users count as
     admin (see supabase/sql/p0-02-admin-rls.sql). RLS is the real gate; this check
     only keeps non-admins out of the console. Any error counts as "not admin". */
  const userId = session?.user?.id ?? null
  const [adminCheck, setAdminCheck] = useState({ userId: null, isAdmin: false })

  useEffect(() => {
    if (!userId || !supabase) return undefined
    let live = true
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (live) setAdminCheck({ userId, isAdmin: !error && data === true })
    })
    return () => {
      live = false
    }
  }, [userId])

  const adminChecking = Boolean(userId) && adminCheck.userId !== userId

  return {
    session,
    loading: loading || adminChecking,
    isAdmin: Boolean(userId) && adminCheck.userId === userId && adminCheck.isAdmin,
    configured: isSupabaseConfigured,
    signOut,
  }
}
