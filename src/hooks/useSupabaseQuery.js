import { useEffect, useRef, useState } from 'react'
import { isSupabaseConfigured, loadSupabase } from '../lib/supabaseEnv'

/**
 * Generic async read against Supabase. Skips when the client is not configured.
 *
 * @template T
 * @param {(client: import('@supabase/supabase-js').SupabaseClient) => Promise<T>} executor
 * @param {import('react').DependencyList} [deps]
 * @returns {{ data: T | null, loading: boolean, error: Error | null }}
 */
export function useSupabaseQuery(executor, deps = []) {
  const fnRef = useRef(executor)
  fnRef.current = executor
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setData(null)
      setError(null)
      setLoading(false)
      return undefined
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        const result = await fnRef.current(await loadSupabase())
        if (!cancelled) setData(result)
      } catch (e) {
        if (!cancelled) {
          setData(null)
          setError(e instanceof Error ? e : new Error(String(e)))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- executor ref; deps are caller-controlled
  }, [...deps])

  return { data, loading, error }
}
