import { useState } from 'react'
import { Columns2, X } from 'lucide-react'
import { APPEARANCE, changes, CHOICES, defaultsFor } from '../prefs'
import { useStore } from '../store'
import { Dialog } from '../ui'
import { Pick } from './controls'
import Mini from './Mini'
import { useLook } from './useLook'
import './settings.css'

export function Changes({ from, to }) {
  const list = changes(from, to)
  if (!list.length) return <p className="st-changes">Nothing would change.</p>
  return <ul className="st-changes">{list.map((c) => <li key={c.key}><span>{c.name}</span> <s>{c.from}</s> <strong>{c.to}</strong></li>)}</ul>
}

/** Shown on every admin page while changes are being tried, so they can be judged on real pages. */
export function TrialBar() {
  const { toast } = useStore()
  const { trial, applyTrial, setTrial, setPreviewing } = useLook()
  if (!trial) return null
  const n = Object.keys(trial.set).length
  const apply = () => toast(`${trial.name} applied`, applyTrial())
  return (
    <div className="trial-bar" role="region" aria-label="Changes being previewed">
      <p role="status"><strong>{trial.name}</strong><span>Preview, {n} {n === 1 ? 'change' : 'changes'} not saved</span></p>
      <button type="button" className="btn quiet" onClick={() => setPreviewing(true)}><Columns2 aria-hidden />Compare</button>
      <button type="button" className="btn" onClick={() => setTrial(null)}>Discard</button>
      <button type="button" className="btn primary" onClick={apply}>Apply</button>
    </div>
  )
}

export default function AppearancePreview() {
  return useLook().previewing ? <Studio /> : null
}

function Studio() {
  const { toast } = useStore()
  const { saved, prefs, trial, tryOut, setTrial, applyTrial, setPreviewing } = useLook()
  const [before] = useState(trial)
  const [both, setBoth] = useState(Boolean(trial))
  const close = () => setPreviewing(false)
  const cancel = () => { setTrial(before); close() }
  const change = (key) => (value) => tryOut({ [key]: value }, trial?.name)
  const apply = () => { toast(`${trial.name} applied`, applyTrial()); close() }
  return (
    <Dialog label="Preview appearance" className="st-studio" onClose={cancel}>
      <header>
        <h2>Preview appearance</h2>
        <button type="button" className="btn" aria-pressed={both} onClick={() => setBoth(!both)}><Columns2 aria-hidden />Before and after</button>
        <button type="button" className="icon-btn" aria-label="Close without applying" onClick={cancel}><X /></button>
      </header>
      <div className="stage" data-both={both || undefined}>
        {both ? <figure><Mini prefs={saved} full /><figcaption>Now</figcaption></figure> : null}
        <figure><Mini prefs={prefs} full /><figcaption>{trial ? 'Proposed' : 'Now, nothing changed yet'}</figcaption></figure>
      </div>
      <Changes from={saved} to={prefs} />
      <footer>
        <div className="picks">
          <Pick of="theme" value={prefs.theme} onChange={change('theme')} />
          <label className="st-pick"><span className="sr-only">Background</span><select value={prefs.backdrop} onChange={(e) => change('backdrop')(e.target.value)}>{CHOICES.backdrop[1].map(([v, t]) => <option key={v} value={v}>{v === 'None' ? 'No background' : t}</option>)}</select></label>
          <Pick of="density" value={prefs.density} onChange={change('density')} />
          <Pick of="collapsed" value={prefs.collapsed} onChange={change('collapsed')} />
        </div>
        <div className="actions">
          <button type="button" className="btn quiet" onClick={() => tryOut(defaultsFor(APPEARANCE), 'Defaults')}>Restore defaults</button>
          <button type="button" className="btn" onClick={cancel}>Cancel</button>
          <button type="button" className="btn primary" disabled={!trial} onClick={apply}>Apply</button>
        </div>
      </footer>
    </Dialog>
  )
}
