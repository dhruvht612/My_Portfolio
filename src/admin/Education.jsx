import { useEffect, useRef, useState } from 'react'
import { useReducedMotionConfig } from 'framer-motion'
import { Check, CircleAlert, LoaderCircle, PencilLine, Plus, Trash2, X } from 'lucide-react'
import { addAreas, percent, problems, splitAreas, tidy } from './educationData'
import { partOf } from './educationScene'
import EducationVisuals from './EducationVisuals'
import Fields from './Fields'
import { LineList } from './ProfileLists'
import { moved, same } from './profileData'
import { useStore } from './store'
import { Meter, PageHead, Panel } from './ui'
import { useReorder } from './useReorder'
import './education.css'

const DETAILS = [['school', 'School name'], ['degree', 'Degree'], ['active', 'Currently enrolled', 'switch'], ['logo', 'School logo', 'image', 'logos']]
const STATES = {
  saved: [Check, 'All changes saved'],
  dirty: [PencilLine, 'Unsaved changes'],
  saving: [LoaderCircle, 'Saving'],
  failed: [CircleAlert, 'Not saved'],
}

function Status({ state, note, ...props }) {
  const [Icon, text] = STATES[state]
  return <span className="edu-status" data-state={state} {...props}><Icon aria-hidden /><span>{note || text}</span></span>
}

function Progress({ value, error, onChange }) {
  return (
    <div className="edu-progress">
      <label className="field">
        <span>Degree progress</span>
        <span className="edu-percent">
          <input type="number" inputMode="numeric" min="0" max="100" value={value} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? 'edu-progress-error' : undefined} onChange={(e) => onChange(percent(e.target.value))} />
          <span aria-hidden>%</span>
        </span>
      </label>
      <div aria-hidden><Meter value={value || 0} /></div>
      {error ? <em className="field-error" id="edu-progress-error">{error}</em> : null}
    </div>
  )
}

/** Enter or a comma adds. Drag a chip, or use the arrow keys on it, to change the order. */
function FocusAreas({ value, onChange }) {
  const [text, setText] = useState('')
  const [repeated, setRepeated] = useState('')
  const input = useRef(null)
  const { root, item, grip } = useReorder(value.length, (from, to) => onChange(moved(value, from, to)))
  const add = (names, rest) => {
    const result = addAreas(value, names)
    if (result.next.length > value.length) onChange(result.next)
    setRepeated(result.repeated)
    setText(rest)
  }
  /* A repeated name stays in the box, so it can be corrected. */
  const finish = () => { if (text.trim()) add([text], addAreas(value, [text]).repeated ? text : '') }
  const type = (next) => {
    const parts = splitAreas(next)
    if (parts.length > 1) add(parts.slice(0, -1), parts.at(-1).trimStart())
    else { setText(next); setRepeated('') }
  }
  const drop = (i) => { onChange(value.filter((_, j) => j !== i)); setRepeated(''); input.current.focus() }
  return (
    <>
      {value.length ? (
        <ul className="edu-chips" ref={root}>
          {value.map((area, i) => (
            <li key={area} {...item(i)} data-repeated={area === repeated || undefined}>
              {grip(i, area, area)}
              <button type="button" className="icon-btn" aria-label={`Remove ${area}`} onClick={() => drop(i)} onKeyDown={(e) => { if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); drop(i) } }}><X /></button>
            </li>
          ))}
        </ul>
      ) : <p className="edu-none">None yet. Your site shows its built-in list until you add one.</p>}
      <div className="edu-add">
        <input
          ref={input}
          value={text}
          aria-label="Add a focus area"
          aria-describedby="edu-areas-hint"
          placeholder="Add a focus area"
          enterKeyHint="done"
          onChange={(e) => type(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); finish() }
            /* Goes to the last chip first, so one key press too many does not delete it. */
            if (e.key === 'Backspace' && !text) root.current?.querySelector('li:last-child .icon-btn:last-child')?.focus()
          }}
        />
        <button type="button" className="btn" disabled={!text.trim()} onClick={finish}>Add</button>
      </div>
      <p id="edu-areas-hint" className="edu-hint" role="status">{repeated ? `${repeated} is already in the list.` : 'Press Enter to add. Drag to reorder.'}</p>
    </>
  )
}

function Highlights({ value, onChange }) {
  const { toast } = useStore()
  const { root, item, grip } = useReorder(value.length, (from, to) => onChange((list) => moved(list, from, to)))
  const set = (i, change) => onChange((list) => list.map((h, j) => (j === i ? { ...h, ...change } : h)))
  const add = () => {
    onChange((list) => [...list, { title: '', bullets: [''] }])
    requestAnimationFrame(() => root.current.querySelector(':scope > li:last-child .edu-title')?.focus())
  }
  const drop = (i) => {
    const group = value[i]
    onChange((list) => list.filter((_, j) => j !== i))
    if (group.title || group.bullets.some(Boolean)) toast(`${group.title || 'Group'} removed`, () => onChange((list) => [...list.slice(0, i), group, ...list.slice(i)]))
  }
  return (
    <>
      {value.length ? null : <p className="edu-none">None yet. Your site shows its built-in highlights until you add one.</p>}
      <ul className="edu-groups" ref={root}>
        {value.map((group, i) => (
          <li key={i} {...item(i)}>
            <div className="edu-group-head">
              {grip(i, group.title || 'group')}
              <input className="edu-title" value={group.title} placeholder="Group title" aria-label={`Title of group ${i + 1}`} onChange={(e) => set(i, { title: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />
              <button type="button" className="icon-btn" aria-label={`Remove group ${group.title || i + 1}`} onClick={() => drop(i)}><Trash2 /></button>
            </div>
            <LineList value={group.bullets} onChange={(bullets) => set(i, { bullets })} label={`${group.title || 'Group'} point`} add="Add point" placeholder="Describe one thing" />
          </li>
        ))}
      </ul>
      <button type="button" className="btn" onClick={add}><Plus aria-hidden />Add group</button>
    </>
  )
}

/* The Explore panel and the form point at the same parts, by the ids in educationScene.js. */
function fieldOf(form, id) {
  const { kind, i, p } = partOf(id)
  if (kind === 'root') return form.querySelector('.edu-cols input')
  if (kind === 'f') return form.querySelector(`.edu-chips > [data-i="${i}"] .grip`)
  const group = form.querySelector(`.edu-groups > [data-i="${i}"]`)
  return kind === 'g' ? group?.querySelector('.edu-title') : kind === 'p' ? group?.querySelector(`.line-list [data-i="${p}"] input`) : null
}
function partAt(el) {
  const chip = el.closest('.edu-chips > li')
  if (chip) return `f${chip.dataset.i}`
  const group = el.closest('.edu-groups > li')
  const point = el.closest('.line-list li')
  return group ? `g${group.dataset.i}${point ? `p${point.dataset.i}` : ''}` : null
}

export default function Education() {
  const { db, savePage } = useStore()
  const [{ base, draft }, setEdit] = useState({ base: db.education, draft: db.education })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)
  const [tried, setTried] = useState(false)
  const [hover, setHover] = useState(null)
  const [focused, setFocused] = useState(null)
  const still = useReducedMotionConfig()
  const form = useRef(null)
  const hot = hover ?? focused
  useEffect(() => {
    const row = hot && fieldOf(form.current, hot)?.closest('li')
    if (!row) return undefined
    row.setAttribute('data-hot', '')
    return () => row.removeAttribute('data-hot')
  }, [hot, draft])
  const pick = (id) => {
    const { kind, i } = partOf(id)
    /* Clicking the last raised tile lowers it, so 0% can be reached too. */
    if (kind === 't') { set('progress', i === draft.progress ? i - 1 : i); return }
    const field = fieldOf(form.current, id)
    field?.focus({ preventScroll: true })
    field?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
  }
  const set = (key, next) => {
    setFailure(null)
    setEdit((now) => ({ ...now, draft: { ...now.draft, [key]: typeof next === 'function' ? next(now.draft[key]) : next } }))
  }
  const dirty = !same(tidy(draft), tidy(base))
  const errors = tried ? problems(draft) : {}
  const state = busy ? 'saving' : failure ? 'failed' : dirty ? 'dirty' : 'saved'

  const submit = async (e) => {
    e.preventDefault()
    if (busy || !dirty) return
    if (Object.keys(problems(draft)).length) {
      setTried(true)
      requestAnimationFrame(() => form.current.querySelector('[aria-invalid]')?.focus())
      return
    }
    setTried(false)
    setBusy(true)
    try {
      const stored = await savePage('education', tidy(draft), base, Boolean(failure?.fields))
      /* Anything typed while it was saving is still there, and still unsaved. */
      setEdit((now) => ({ base: stored, draft: same(now.draft, draft) ? stored : now.draft }))
      setFailure(null)
    } catch (err) {
      setFailure(err)
    }
    setBusy(false)
  }
  const undo = () => { setEdit({ base, draft: base }); setFailure(null); setTried(false) }

  return (
    <form ref={form} className="edu" noValidate onSubmit={submit}>
      <PageHead title="Education" sub="Manage how your academic background appears on your website."><Status state={state} aria-hidden /></PageHead>
      <EducationVisuals value={draft} hot={hot} onHover={setHover} onPick={pick} set={set} />
      <div className="edu-cols" onPointerOver={(e) => setHover(partAt(e.target))} onPointerLeave={() => setHover(null)} onFocus={(e) => setFocused(partAt(e.target))} onBlur={() => setFocused(null)}>
        <Panel title="Academic information">
          <Fields fields={DETAILS} value={draft} errors={errors} onChange={(next) => { for (const [key] of DETAILS) if (next[key] !== draft[key]) set(key, next[key]) }} />
          <Progress value={draft.progress} error={errors.progress} onChange={(v) => set('progress', v)} />
        </Panel>
        <div className="stack">
          <Panel title="Focus areas"><FocusAreas value={draft.focus} onChange={(v) => set('focus', v)} /></Panel>
          <Panel title="Academic highlights"><Highlights value={draft.highlights} onChange={(v) => set('highlights', v)} /></Panel>
        </div>
      </div>
      <div className="savebar">
        <Status state={state} note={failure?.message} role="status" />
        <button type="button" className="btn" disabled={!dirty || busy} onClick={undo}>Undo changes</button>
        <button className="btn primary" disabled={!dirty || busy}>Save changes</button>
      </div>
    </form>
  )
}
