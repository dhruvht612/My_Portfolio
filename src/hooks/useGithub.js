import { useEffect, useState } from 'react'
import { fetchGithub } from '../lib/github'

/** useGithub('scope=overview') → { data, error, loading }. A null query is idle. */
export function useGithub(query) {
  const [state, setState] = useState({ query: null })
  useEffect(() => {
    if (!query) return undefined
    let live = true
    fetchGithub(query).then(
      (data) => live && setState({ query, data }),
      (error) => live && setState({ query, error }),
    )
    return () => {
      live = false
    }
  }, [query])
  if (!query) return { loading: false }
  return state.query === query ? { data: state.data, error: state.error, loading: false } : { loading: true }
}
