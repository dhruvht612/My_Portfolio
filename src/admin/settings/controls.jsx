import { useId } from 'react'
import { Check, Globe, LayoutDashboard, Monitor, Undo2 } from 'lucide-react'
import { CHOICES } from '../prefs'
import { useStore } from '../store'
import { Segmented } from '../ui'
import { SECTIONS } from './nav'

const SCOPES = {
  public: { icon: Globe, text: 'Visitors see this', tip: 'Changes what visitors to your website experience' },
  browser: { icon: Monitor, text: 'Only this browser', tip: 'Changes the admin in this browser. Visitors and your other devices are not affected' },
  layouts: { icon: LayoutDashboard, text: 'Your dashboard', tip: 'Changes how the dashboard is arranged. Your content is not affected' },
}
export function Scope({ of }) {
  const { icon: Icon, text, tip } = SCOPES[of]
  return <span className="st-scope" data-scope={of} title={tip}><Icon aria-hidden />{text}</span>
}

export function Section({ id, title, sub, scope, children }) {
  const label = title ?? SECTIONS.find((s) => s.id === id).label
  return (
    <section className="panel st-section" id={`set-${id}`} data-section={id} aria-labelledby={`set-${id}-h`}>
      <header><div><h2 id={`set-${id}-h`} tabIndex={-1}>{label}</h2>{sub ? <p>{sub}</p> : null}</div>{scope ? <Scope of={scope} /> : null}</header>
      {children}
    </section>
  )
}

/** A setting: name and what it does on the left, its control on the right. */
export function Row({ title, note, children }) {
  return <div className="st-row"><div><strong>{title}</strong>{note ? <p>{note}</p> : null}</div>{children}</div>
}
export function Switch({ title, note, checked, onChange, disabled }) {
  const id = useId()
  return (
    <label className="st-row switch"><span><strong>{title}</strong>{note ? <span id={id} className="note">{note}</span> : null}</span>
      <input type="checkbox" role="switch" aria-label={title} aria-describedby={note ? id : undefined} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

/** One preference as a row of buttons, with the words from prefs.js. */
export function Pick({ of, value, onChange, label }) {
  const [name, options] = CHOICES[of]
  return <Segmented label={label ?? name} options={options} value={value} onChange={onChange} />
}

/** A choice shown as a picture. */
export function Tile({ on, name, about, className = '', children, ...rest }) {
  return (
    <button type="button" className={`st-tile ${className}`} aria-pressed={on} {...rest}>
      {children}
      <span className="cap"><strong>{name}</strong>{on ? <span className="in-use"><Check aria-hidden />In use</span> : null}{about ? <span className="about">{about}</span> : null}</span>
    </button>
  )
}

/** Saving, saved, unsaved or failed, for the browser preferences and the website settings together. */
export function SaveStatus({ save, trial, retry }) {
  const { flagSave, retryFlags } = useStore()
  if (flagSave.how === 'failed') return <span className="st-save" role="alert" data-how="failed">Website setting not saved. {flagSave.error} <button type="button" className="link" onClick={retryFlags}>Try again</button></span>
  if (save.how === 'failed') return <span className="st-save" role="alert" data-how="failed">Not saved: this browser refused the change. <button type="button" className="link" onClick={retry}>Try again</button></span>
  const how = [flagSave.how, save.how].includes('saving') ? 'saving' : trial ? 'trial' : 'saved'
  return <span className="st-save" role="status" data-how={how}>{how === 'saved' ? <Check aria-hidden /> : <i aria-hidden />}{{ saving: 'Saving', trial: 'Unsaved changes', saved: 'Saved' }[how]}</span>
}

export function Undo(props) {
  return <button type="button" className="btn quiet small" {...props}><Undo2 aria-hidden />{props.children}</button>
}
