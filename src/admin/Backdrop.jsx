import { useEffect, useMemo, useRef } from 'react'
import { BACKDROPS, backdropPreviews, startBackdrop } from './backdrops'
import { useStore } from './store'
import { themeOf } from './themes'

export default function Backdrop() {
  const { prefs } = useStore()
  const host = useRef(null)
  const colours = themeOf(prefs.theme).backdrop

  useEffect(() => {
    if (!BACKDROPS.includes(prefs.backdrop)) return undefined
    const still = prefs.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return startBackdrop(host.current, prefs.backdrop, colours, still)
  }, [prefs.backdrop, prefs.motion, colours])

  return <div ref={host} className="backdrop" aria-hidden />
}

/** The choices on the Settings page. */
export function BackdropPicker() {
  const { prefs, setPref } = useStore()
  const colours = themeOf(prefs.theme).backdrop
  const pictures = useMemo(() => backdropPreviews(colours), [colours])
  return (
    <div className="backdrop-pick" role="group" aria-label="Background">
      {['None', ...BACKDROPS].map((name) => (
        <button key={name} type="button" aria-pressed={prefs.backdrop === name} onClick={() => setPref({ backdrop: name })}>
          <span aria-hidden>{pictures[name] ? <img src={pictures[name]} alt="" /> : null}</span>
          {name}
        </button>
      ))}
    </div>
  )
}
