import { useEffect, useRef } from 'react'
import { BACKDROPS, startBackdrop } from './backdrops'
import { backdropColours } from './prefs'
import { useStore } from './store'

export default function Backdrop() {
  const { prefs } = useStore()
  const host = useRef(null)
  const [dark, light] = backdropColours(prefs)

  useEffect(() => {
    if (!BACKDROPS.includes(prefs.backdrop)) return undefined
    const still = prefs.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return startBackdrop(host.current, prefs.backdrop, [dark, light], still)
  }, [prefs.backdrop, prefs.motion, dark, light])

  return <div ref={host} className="backdrop" aria-hidden />
}
