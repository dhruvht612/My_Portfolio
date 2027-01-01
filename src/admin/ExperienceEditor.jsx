import { useRef, useState } from 'react'
import { Check, Circle, X } from 'lucide-react'
import { experienceLog } from '../components/futuristic/portfolioSystems'
import { uploadToBucket } from '../lib/admin/storage'
import { CHECKS } from './config'
import { duration, formatDates, MONTHS, parseDates, problems, STARTS, typeOf } from './experienceData'
import { ListInput } from './Fields'
import { rebase, same } from './profileData'
import { useStore } from './store'
import { Dialog, Segmented } from './ui'
import './experiences.css'

const BLANK = { title: '', org: '', sub: '', type: '', dates: '', location: '', mode: '', logo: '', description: '', bullets: [], skills: [], order: 0, featured: false }
const NOWHERE = { unit: '', year: '' }
const NAMES = { title: 'Position title', org: 'Organization', sub: 'Part of', type: 'Employment type', dates: 'Dates', location: 'Location', mode: 'Work mode', logo: 'Logo', description: 'Description', bullets: 'Bullet points', skills: 'Skills', order: 'Display order', featured: 'Featured' }
const STATES = [['current', 'Currently working here'], ['ended', 'Ended'], ['incoming', 'Not started yet']]

/** Shrinks a logo to 128px and stores it. Resolves to its address. */
async function readLogo(file) {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 128 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.9))
  return (await uploadToBucket('logos', new File([blob], 'logo.webp', { type: 'image/webp' }))).publicUrl
}

/** The entry visitors get, built by the public site's own code and laid out like FuturisticExperience.jsx. */
function SitePreview({ x }) {
  const [e] = experienceLog([{ org: x.org, orgSub: x.sub, roles: [{ title: x.title, dateRange: x.dates, location: x.location, workMode: x.mode, logo: x.logo, description: x.description, bullets: x.bullets }] }])
  return (
    <div className="xp-site">
      <span className="ts">{e.start ?? '----.--'} → {e.end ?? '----.--'}</span>
      {e.logo ? <img src={e.logo} alt="" /> : null}
      <strong>{e.title || 'Position title'}</strong>
      <span className="org">{e.org || 'Organization'}</span>
      <span className="st" data-live={e.live || e.incoming || undefined}>{e.incoming ? 'Incoming' : e.live ? 'Active' : 'Closed'}</span>
      <div>
        <span className="where">{[e.org, e.orgSub, e.location, e.workMode].filter(Boolean).join(' · ')}</span>
        {e.description ? <p>{e.description}</p> : null}
        {e.bullets?.length ? <ul>{e.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
      </div>
    </div>
  )
}

const Field = ({ label, error, wide, children }) => (
  <label className={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}{error ? <em className="field-error">{error}</em> : null}</label>
)

function When({ label, value, units, error, onChange }) {
  return (
    <fieldset className="xp-when">
      <legend>{label}</legend>
      <select aria-label={`${label} month`} value={value.unit} aria-invalid={(error && !value.unit) || undefined} onChange={(e) => onChange({ unit: e.target.value })}>
        <option value="">Month</option>
        {units.map((u) => <option key={u}>{u}</option>)}
      </select>
      <input aria-label={`${label} year`} inputMode="numeric" maxLength={4} placeholder="Year" value={value.year} aria-invalid={(error && Boolean(value.unit)) || undefined} onChange={(e) => onChange({ year: e.target.value.replace(/\D/g, '') })} />
      {error ? <em className="field-error">{error}</em> : null}
    </fieldset>
  )
}

export default function ExperienceEditor({ item, onClose }) {
  const { db, save, latest, remove, toast } = useStore()
  const isNew = !item?.id
  const [start] = useState(() => ({ ...BLANK, ...item }))
  const [fields, setFields] = useState(start)
  /* Null until the dates are touched, so text the picker cannot show is never rewritten by accident. */
  const [when, setWhen] = useState(null)
  const [tried, setTried] = useState(false)
  const [state, setState] = useState('')
  const [clash, setClash] = useState(null)
  const [failure, setFailure] = useState('')
  const [logoError, setLogoError] = useState('')
  const form = useRef(null)

  const parsed = parseDates(start.dates)
  const saved = { start: parsed?.start ?? NOWHERE, end: parsed?.end ?? NOWHERE, state: parsed?.state ?? 'current' }
  const shown = when ?? saved
  const badDates = when ? problems({ title: 'x', org: 'x' }, when) : {}
  const draft = when ? { ...fields, dates: badDates.start || badDates.end ? '' : formatDates(when) } : fields
  const unreadable = !when && start.dates && !parsed
  const errors = problems(draft, when)
  const err = (k) => (tried ? errors[k] : undefined)
  const change = (next) => { setState(''); setFields((d) => ({ ...d, ...next })) }
  const set = (key) => (e) => change({ [key]: e.target.value })
  /* Each control changes only its own part, so quick changes cannot undo one another. */
  const setPoint = (key) => (part) => { setState(''); setWhen((w) => ({ ...(w ?? saved), [key]: { ...(w ?? saved)[key], ...part } })) }
  const dirty = when !== null || !same(draft, start)
  const checks = CHECKS.experiences.map((c) => [c.ok(draft), c.key === 'dates' ? 'Dates' : 'Description or bullet points'])
  const list = [[Boolean(draft.title.trim()), 'Position title'], [Boolean(draft.org.trim()), 'Organization'], ...checks.reverse()]
  const orgs = [...new Set(db.experiences.map((x) => x.org))].sort()
  const types = [...new Set(db.experiences.map(typeOf).filter(Boolean))].sort()

  const tryClose = () => (dirty && state !== 'leaving' ? setState('leaving') : onClose())
  const write = async (value, base) => {
    setState('saving')
    try {
      await save('experiences', value, base, true)
      toast(isNew ? 'Experience created' : 'Changes saved')
      onClose()
    } catch (e) {
      setFailure(e.message)
      setState('failed')
    }
  }
  const submit = async (e) => {
    e.preventDefault()
    if (state === 'saving') return
    if (Object.keys(errors).length) {
      setTried(true)
      requestAnimationFrame(() => { const el = form.current.querySelector('[aria-invalid]'); if (el) { el.closest('details').open = true; el.focus() } })
      return
    }
    const value = { ...draft, title: draft.title.trim(), org: draft.org.trim() }
    if (isNew) { write(value); return }
    setState('saving')
    let stored
    try {
      stored = (await latest('experiences')).find((x) => x.id === item.id)
    } catch (err) {
      setFailure(err.message)
      setState('failed')
      return
    }
    if (!stored) { setFailure('It has been deleted somewhere else.'); setState('failed'); return }
    /* Take anything another tab saved meanwhile. Ask only when both changed the same field. */
    const now = rebase({ base: start, value }, stored)
    if (now.clashes.length) { setState(''); setClash({ ...now, stored }); return }
    write(now.value, stored)
  }

  return (
    <Dialog label={isNew ? 'New experience' : 'Edit experience'} className="drawer xp-editor" onClose={tryClose}>
      <form ref={form} onSubmit={submit} noValidate>
        <header>
          <div>
            <h2>{isNew ? 'New experience' : draft.title || 'Edit experience'}</h2>
            <p className="muted">{isNew ? 'Start with the role and its dates. The rest can wait.' : draft.org}</p>
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={tryClose}><X /></button>
        </header>

        <div className="xp-body">
          <div className="xp-form">
            <details open>
              <summary>Role details</summary>
              <div className="xp-logo-field">
                {draft.logo ? <img className="xp-logo" src={draft.logo} alt="" /> : <span className="xp-logo no-image" />}
                <label className="btn small">{draft.logo ? 'Replace logo' : 'Upload logo'}
                  <input type="file" className="sr-only" accept="image/*" onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) readLogo(f).then((logo) => { setLogoError(''); change({ logo }) }, (err) => setLogoError(err.message || 'That picture could not be opened. Try a PNG or JPG.')) }} />
                </label>
                {draft.logo ? <button type="button" className="btn small quiet" onClick={() => change({ logo: '' })}>Remove</button> : null}
              </div>
              {logoError ? <p className="field-error" role="alert">{logoError}</p> : null}
              <div className="fields">
                <Field label="Position title" wide error={err('title')}><input value={draft.title} onChange={set('title')} aria-invalid={Boolean(err('title')) || undefined} /></Field>
                <Field label="Organization" error={err('org')}><input list="xp-orgs" value={draft.org} onChange={set('org')} aria-invalid={Boolean(err('org')) || undefined} /></Field>
                <Field label="Part of (optional)"><input value={draft.sub} onChange={set('sub')} placeholder="University or parent company" /></Field>
                <Field label="Employment type"><input list="xp-types" value={draft.type} onChange={set('type')} placeholder="Internship" /></Field>
                <Field label="Location"><input value={draft.location} onChange={set('location')} /></Field>
                <Field label="Work mode"><select value={draft.mode} onChange={set('mode')}><option value="">Not set</option>{['Remote', 'Hybrid', 'On-site'].map((m) => <option key={m}>{m}</option>)}</select></Field>
                <datalist id="xp-orgs">{orgs.map((o) => <option key={o} value={o} />)}</datalist>
                <datalist id="xp-types">{types.map((o) => <option key={o} value={o} />)}</datalist>
              </div>
            </details>

            <details open>
              <summary>Duration</summary>
              <Segmented label="Is this role current?" options={STATES} value={shown.state} onChange={(v) => { setState(''); setWhen((w) => ({ ...(w ?? saved), state: v })) }} />
              <div className="fields">
                <When label="Start" value={shown.start} units={STARTS} error={err('start')} onChange={setPoint('start')} />
                {shown.state === 'ended' ? <When label="End" value={shown.end} units={MONTHS.concat(STARTS.includes(shown.end.unit) && !MONTHS.includes(shown.end.unit) ? shown.end.unit : [])} error={err('end')} onChange={setPoint('end')} /> : null}
              </div>
              {unreadable ? <p className="xp-hint">Saved as “{start.dates}”, which your site cannot place in time. Choose a month and year to replace it.</p> : duration(draft.dates) ? <p className="xp-hint">{duration(draft.dates)}</p> : null}
            </details>

            <details open={!isNew}>
              <summary>Description</summary>
              <div className="fields">
                <Field label="What the role was" wide><textarea rows={5} value={draft.description} onChange={set('description')} /></Field>
                <Field label="Responsibilities and achievements, one per line" wide><ListInput rows={5} separator={'\n'} value={draft.bullets} onChange={(bullets) => change({ bullets })} /></Field>
              </div>
            </details>

            <details open={!isNew}>
              <summary>Skills</summary>
              <Field label="Skills used"><ListInput separator="," value={draft.skills} onChange={(skills) => change({ skills })} placeholder="Separate with commas" /></Field>
            </details>

            <details open={!isNew}>
              <summary>Display settings</summary>
              <label className="switch"><span>Feature this role</span><input type="checkbox" role="switch" checked={Boolean(draft.featured)} onChange={(e) => change({ featured: e.target.checked })} /></label>
              <Field label="Display order"><input type="number" step="1" value={draft.order} onChange={(e) => change({ order: Math.trunc(Number(e.target.value)) })} /></Field>
              <p className="xp-hint">Your site lists the newest role first. Order only decides between roles that started in the same month.</p>
            </details>
          </div>

          <aside className="xp-side" tabIndex={0} aria-label="Completion and preview">
            <section aria-label="Completion">
              <h3>{list.every(([ok]) => ok) ? 'Complete' : `${list.filter(([ok]) => !ok).length} to finish`}</h3>
              <ul className="xp-checks">{list.map(([ok, label]) => <li key={label} data-ok={ok || undefined}>{ok ? <Check aria-hidden /> : <Circle aria-hidden />}{label}<span className="sr-only">{ok ? ', done' : ', missing'}</span></li>)}</ul>
              {shown.state === 'incoming' && !draft.description && !draft.bullets.length ? <p className="xp-hint">A role that has not started needs no description yet.</p> : null}
            </section>
            <section aria-label="On your site">
              <h3>On your site</h3>
              <SitePreview x={draft} />
              <p className="xp-hint">Every experience here is public. Your site does not show the type, skills or featured mark yet.</p>
            </section>
          </aside>
        </div>

        {clash ? (
          <footer key="clash" role="alert">
            <span>{clash.clashes.map((k) => NAMES[k] ?? k).join(', ')} changed in another tab.</span>
            <button type="button" className="btn push" onClick={onClose}>Keep that version</button>
            <button type="button" className="btn primary" onClick={() => write(clash.value, clash.stored)}>Save mine</button>
          </footer>
        ) : state === 'leaving' ? (
          <footer key="leaving" role="alert">
            <span>Discard your changes?</span>
            <button type="button" className="btn push" onClick={onClose}>Discard</button>
            <button type="button" className="btn primary" onClick={() => setState('')}>Keep editing</button>
          </footer>
        ) : (
          <footer key="actions">
            {isNew ? null : <button type="button" className="btn quiet" onClick={() => { remove('experiences', [item.id], item.title); onClose() }}>Delete</button>}
            <span className={state === 'failed' ? 'field-error' : 'muted small-text'} role="status">{state === 'failed' ? `Save failed. ${failure}` : tried && Object.keys(errors).length ? 'Fix the marked fields to save.' : dirty ? 'Unsaved changes' : ''}</span>
            <button type="button" className="btn push" onClick={tryClose}>Cancel</button>
            <button className="btn primary" disabled={state === 'saving'}>{state === 'saving' ? 'Saving' : state === 'failed' ? 'Try again' : isNew ? 'Create' : 'Save changes'}</button>
          </footer>
        )}
      </form>
    </Dialog>
  )
}
