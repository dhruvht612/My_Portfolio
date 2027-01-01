import { useLayoutEffect, useMemo, useRef } from 'react'
import { Bell, Search } from 'lucide-react'
import { backdropPicture, BACKDROPS } from '../backdrops'
import { ALL_NAV, NAV } from '../config'
import { backdropColours, skin } from '../prefs'
import { useStore } from '../store'

const usePicture = (prefs) => {
  const [dark, light] = backdropColours(prefs)
  return useMemo(() => (BACKDROPS.includes(prefs.backdrop) ? backdropPicture(prefs.backdrop, [dark, light]) : null), [prefs.backdrop, dark, light])
}

/** Only the background, for the gallery: the pattern with a card on it. */
export function Swatch({ prefs }) {
  const picture = usePicture(prefs)
  return <span className="st-swatch" {...skin(prefs)} aria-hidden>{picture ? <img src={picture} alt="" /> : null}<i><b /><b /></i></span>
}

const LINE = 'M0 26 L9 20 L18 23 L27 12 L36 16 L45 8 L54 14 L63 5 L72 11 L81 7 L90 13 L100 3'

/** A picture of the admin in the given preferences, drawn with the theme's own tokens, so any theme can
    be shown inside any other. It scales with its width. `full` adds the parts only readable when large. */
export default function Mini({ prefs, full, page = '/admin' }) {
  const { db } = useStore()
  const picture = usePicture(prefs)
  const inner = useRef(null)
  /* Not container units: with this many miniatures in nested grids they made every layout take seconds. */
  useLayoutEffect(() => {
    const el = inner.current
    const fit = () => { el.style.fontSize = `${el.clientWidth / (full ? 78 : 44)}px` }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [full])
  const here = ALL_NAV.find((n) => n.to === page) ?? ALL_NAV[0]
  const count = (n, one, many) => ({ n, label: n === 1 ? one : many })
  const figures = [count(db.projects.length, 'Project', 'Projects'), count(db.skills.length, 'Skill', 'Skills'), count(db.certifications.length, 'Certificate', 'Certificates')]
  const all = figures.reduce((n, f) => n + f.n, 0)
  return (
    <span className="mini" {...skin(prefs)} data-full={full || undefined} data-density={prefs.density} data-tables={prefs.tables} data-collapsed={prefs.collapsed || undefined} data-hints={prefs.hints ? undefined : 'off'} data-pattern={picture ? '' : undefined} aria-hidden>
      <span className="mini-in" ref={inner}>
        {picture ? <img className="mini-bg" src={picture} alt="" /> : null}
        <span className="mini-side">
          <span className="mini-brand"><i /><b>Portfolio admin</b></span>
          {NAV.slice(0, full ? 3 : 1).map((g) => (
            <span key={g.title} className="group">
              <small>{g.title}</small>
              {g.items.slice(0, full ? 8 : 6).map(({ to, label, icon: Icon }) => <span key={to} className="item" data-on={to === here.to || undefined}><Icon /><b>{label}</b></span>)}
            </span>
          ))}
        </span>
        <span className="mini-main">
          <span className="mini-top"><b>{here.label}</b><span className="find"><Search />Search</span><Bell /><i /></span>
          <span className="mini-head"><strong>{here.label}</strong><em>Your portfolio at a glance</em></span>
          <span className="mini-tools"><span className="go">New project</span><span>Edit layout</span></span>
          <span className="mini-row">{figures.map((f) => <span key={f.label} className="mini-card"><em>{f.label}</em><strong>{f.n}</strong></span>)}</span>
          <span className="mini-row two">
            <span className="mini-card"><b>Example chart</b><svg viewBox="0 0 100 30" preserveAspectRatio="none"><path d={`${LINE} V30 H0Z`} /><path d={LINE} /></svg></span>
            <span className="mini-card mini-list"><b>Projects</b>{db.projects.slice(0, full ? 5 : 3).map((p) => <span key={p.id}>{p.title}</span>)}</span>
          </span>
          {full ? (
            <span className="mini-card mini-table">
              <span className="head"><em>Content</em><em>Items</em><em>Share</em></span>
              {figures.map((f) => <span key={f.label}><span>{f.label}</span><span>{f.n}</span><span>{Math.round((100 * f.n) / Math.max(1, all))}%</span></span>)}
            </span>
          ) : null}
        </span>
      </span>
    </span>
  )
}
