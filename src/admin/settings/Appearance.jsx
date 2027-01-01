import { useState, useSyncExternalStore } from 'react'
import { ChevronDown } from 'lucide-react'
import { changes, CHOICES, DEFAULTS, defaultsFor, LOOK_KEYS, PRESETS } from '../prefs'
import { useStore } from '../store'
import { THEMES, themeOf } from '../themes'
import { Pick, Row, Section, Switch, Tile, Undo } from './controls'
import Mini, { Swatch } from './Mini'
import { useLook } from './useLook'

export function Presets() {
  const { saved, trial, tryOut } = useLook()
  return (
    <Section id="presets" scope="browser" sub="Several settings at once. Choosing one shows it on the whole admin first; nothing is kept until you apply it.">
      <div className="st-tiles two">
        {PRESETS.map((p) => {
          const list = changes(saved, p.set)
          return (
            <Tile key={p.id} on={!list.length} name={p.name} about={p.about} data-trying={trial?.name === p.name || undefined} onClick={() => tryOut(p.set, p.name, true)}>
              <Mini prefs={{ ...saved, ...p.set }} />
              <span className="st-diff">{list.length ? list.map((c) => <span key={c.key}>{c.name}: {c.to}</span>) : <span>Matches your settings</span>}</span>
            </Tile>
          )
        })}
      </div>
    </Section>
  )
}

const NOTES = {
  contrast: 'How far cards stand out from the page',
  border: 'Lines around and between things. The edges of fields stay clear',
  card: 'How each block sits on the page',
  radius: 'Cards, buttons and fields',
  sidebar: 'How much of the background shows through',
  density: 'Space inside lists',
}

/** Changes are tried on the whole admin and kept with Apply. */
function Lab() {
  const { toast } = useStore()
  const { saved, prefs, trial, tryOut, applyTrial, setTrial } = useLook()
  const [open, setOpen] = useState(false)
  const custom = LOOK_KEYS.filter((k) => saved[k] !== DEFAULTS[k]).length
  return (
    <div className="st-lab" data-open={open || undefined}>
      <button type="button" className="opener" aria-expanded={open} aria-controls="theme-lab" onClick={() => setOpen(!open)}>
        <span><strong>Theme Lab</strong><span>{custom ? `${custom} of your own ${custom === 1 ? 'adjustment' : 'adjustments'} to ${themeOf(saved.theme).name}` : 'Adjust contrast, borders, cards, corners and the sidebar'}</span></span><ChevronDown aria-hidden />
      </button>
      {open ? (
        <div id="theme-lab">
          <div className="st-pair">
            <figure><Mini prefs={saved} /><figcaption>Now</figcaption></figure>
            <figure><Mini prefs={prefs} /><figcaption>{trial ? 'Proposed' : 'Proposed, no changes yet'}</figcaption></figure>
          </div>
          {[...LOOK_KEYS, 'density'].map((k) => (
            <Row key={k} title={CHOICES[k][0]} note={NOTES[k]}><Pick of={k} value={prefs[k]} onChange={(v) => tryOut({ [k]: v }, 'Theme Lab')} /></Row>
          ))}
          <p className="st-foot">Every combination keeps text easy to read. The sidebar and nav bar keep their size and shape.</p>
          <div className="actions">
            <button type="button" className="btn primary" disabled={!trial} onClick={() => toast(`${trial.name} applied`, applyTrial())}>Apply changes</button>
            <button type="button" className="btn" disabled={!trial} onClick={() => setTrial(null)}>Discard preview</button>
            <button type="button" className="btn quiet" disabled={LOOK_KEYS.every((k) => prefs[k] === DEFAULTS[k])} onClick={() => tryOut(defaultsFor(LOOK_KEYS), 'Theme defaults')}>Restore theme defaults</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function Themes() {
  const { prefs, setPref } = useLook()
  return (
    <Section id="themes" scope="browser" sub="Colours, type and shape of every admin page. Your choice is used and saved at once.">
      <div className="st-tiles two" role="group" aria-label="Theme">
        {THEMES.map((t) => <Tile key={t.id} on={t.id === prefs.theme} name={t.name} about={t.about} onClick={() => setPref({ theme: t.id })}><Mini prefs={{ ...prefs, theme: t.id }} /></Tile>)}
      </div>
      {prefs.theme !== DEFAULTS.theme ? <Undo onClick={() => setPref({ theme: DEFAULTS.theme })}>Back to {themeOf(DEFAULTS.theme).name}</Undo> : null}
      <Lab />
    </Section>
  )
}

export function Backgrounds() {
  const { prefs, setPref } = useLook()
  const [over, setOver] = useState(null)
  const shown = over ?? prefs.backdrop
  const look = (name) => ({ onPointerEnter: (e) => { if (e.pointerType === 'mouse') setOver(name) }, onPointerLeave: () => setOver(null), onFocus: () => setOver(name), onBlur: () => setOver(null) })
  return (
    <Section id="backgrounds" scope="browser" sub="Shown behind every admin page. They are kept dim enough for text on top to stay readable.">
      <figure className="st-stage">
        <Mini prefs={{ ...prefs, backdrop: shown }} full />
        <figcaption><strong>{shown === 'None' ? 'No background' : shown}</strong> {shown === prefs.backdrop ? 'In use' : 'Preview. Select it to use it'}</figcaption>
      </figure>
      <div className="st-tiles grounds" role="group" aria-label="Background">
        {CHOICES.backdrop[1].map(([name]) => <Tile key={name} on={name === prefs.backdrop} name={name} onClick={() => setPref({ backdrop: name })} {...look(name)}><Swatch prefs={{ ...prefs, backdrop: name }} /></Tile>)}
      </div>
      <p className="st-foot">Point at a background to compare it above. They move slowly, and stand still when motion is reduced.</p>
    </Section>
  )
}

const Lines = ({ gap }) => <span className="st-lines" data-gap={gap} aria-hidden>{[70, 52, 62, 44, 58].map((w) => <span key={w}><i /><b style={{ width: `${w}%` }} /></span>)}</span>
const Cells = ({ gap }) => <span className="st-cells" data-gap={gap} aria-hidden>{Array.from({ length: 21 }, (_, i) => <b key={i} />)}</span>

export function Interface() {
  const { prefs, setPref } = useLook()
  const both = (key, Picture) => (
    <div className="st-tiles two slim" role="group" aria-label={CHOICES[key][0]}>
      {CHOICES[key][1].map(([v, name]) => <Tile key={v} on={prefs[key] === v} name={name} onClick={() => setPref({ [key]: v })}><Picture gap={v} /></Tile>)}
    </div>
  )
  return (
    <Section id="interface" scope="browser" sub="How much fits on a page.">
      <h3>Row spacing</h3><p className="st-foot">Lists of projects, posts, messages and the like.</p>
      {both('density', Lines)}
      <h3>Table spacing</h3><p className="st-foot">Tables of figures, such as those in Analytics.</p>
      {both('tables', Cells)}
      <Switch title="Show page descriptions" note="The line under each page’s title" checked={prefs.hints} onChange={(hints) => setPref({ hints })} />
    </Section>
  )
}

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
const watch = (f) => { calm.addEventListener('change', f); return () => calm.removeEventListener('change', f) }

export function Motion() {
  const { prefs, setPref } = useLook()
  const reduced = useSyncExternalStore(watch, () => calm.matches)
  const still = reduced || prefs.motion === 'reduced'
  return (
    <Section id="motion" scope="browser" sub="Reduced turns off animation that is only there for looks, and holds the background still.">
      <Row title="Animation" note={`Your device asks for ${reduced ? 'reduced' : 'normal'} motion, so the admin is ${still ? 'still' : 'animated'} now.`}>
        <Pick of="motion" value={prefs.motion} onChange={(motion) => setPref({ motion })} />
      </Row>
      <span className="st-motion" data-still={still || undefined} aria-hidden><i /></span>
    </Section>
  )
}
