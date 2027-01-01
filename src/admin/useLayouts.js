import { useCallback, useEffect, useState } from 'react'
import { boardOf, isLayoutKey, isUnsaved, load, save, SAVED } from './layouts'

/** Saved layouts. Every change reads what is stored first, so an undo or a second tab never writes over newer work. */
export function useLayouts() {
  const [{ data, recovered, failed }, setState] = useState(() => ({ ...load(), failed: false }))
  const commit = useCallback((change) => {
    const now = load().data
    const next = { ...now, ...change(now), at: new Date().toISOString() }
    save(next)
  }, [])
  useEffect(() => {
    const read = () => setState({ ...load(), failed: isUnsaved() })
    const sync = (e) => { if (isLayoutKey(e.key)) read() }
    window.addEventListener('storage', sync)
    window.addEventListener(SAVED, read)
    return () => { window.removeEventListener('storage', sync); window.removeEventListener(SAVED, read) }
  }, [])
  const setBoard = useCallback((preset, change) => commit((d) => ({ boards: { ...d.boards, [preset]: change(boardOf(d, preset)) } })), [commit])
  return { data, recovered, failed, commit, setBoard }
}
