import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, CircleAlert, Eye, LoaderCircle, PencilLine, X } from 'lucide-react'
import { CHECKS } from './config'
import { missing } from './insights'
import { CardGrid, LineList } from './ProfileLists'
import { LINKS } from './profileIcons'
import ProfilePreview, { RoleLine } from './ProfilePreview'
import { ResumeField } from './ProfileUploads'
import { paragraphs, problems, publicStory, readDraft, rebase, same, tidy, writeDraft } from './profileData'
import { useStore } from './store'
import { Confirm, Dialog, Meter, PageHead } from './ui'
import './profile.css'

const SITE = 'https://www.thakardhruv.me/about'
const SECTIONS = [['introduction', 'Introduction'], ['story', 'Story'], ['links', 'Links'], ['resume', 'Resume'], ['interests', 'Interests'], ['facts', 'Fun facts']]
const WHERE = { name: 'introduction', roles: 'introduction', story: 'story', github: 'links', linkedin: 'links', instagram: 'links', email: 'links', badges: 'links', resume: 'resume', interests: 'interests', facts: 'facts' }
const NAMES = { name: 'Full name', roles: 'Roles', story: 'Story', github: 'GitHub', linkedin: 'LinkedIn', instagram: 'Instagram', email: 'Email', badges: 'Footer badges', resume: 'Resume', interests: 'Interests', facts: 'Fun facts' }

/**
 * Edits are kept as a draft in this browser on every change and published by save().
 * Saving first catches up with whatever is saved now, so an old tab never overwrites newer work.
 */
function useProfile() {
  const { db, latest, savePage } = useStore()
  const [edit, setRaw] = useState(() => ({ ...readDraft(db.profile), kept: true }))
  /* Every change goes through here, so the draft in the browser is never behind the screen. */
  const setEdit = useCallback((change) => setRaw((now) => {
    const next = change(now)
    try { writeDraft(next) } catch { return { ...next, kept: false } }
    return { ...next, kept: true }
  }), [])
  const [restored, setRestored] = useState(() => !same(edit.base, edit.value))
  const [state, setState] = useState('idle')
  const [clashes, setClashes] = useState(null)
  const [failure, setFailure] = useState('')
  const { kept } = edit
  const dirty = !same(edit.base, edit.value)

  /* The draft covers leaving the page. Ask only when it could not be kept. */
  useEffect(() => {
    if (kept || !dirty) return undefined
    const ask = (e) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [kept, dirty])

  const set = (key, next) => {
    setState((s) => (s === 'failed' ? s : 'idle'))
    setEdit((now) => ({ ...now, value: { ...now.value, [key]: typeof next === 'function' ? next(now.value[key]) : next } }))
  }

  const save = async (from = edit) => {
    setState('saving')
    try {
      const stored = await latest('profile')
      const caught = rebase({ ...from, value: tidy(from.value) }, stored)
      if (caught.clashes.length) { setClashes({ ...caught, stored }); setState('idle'); return }
      setClashes(null)
      await savePage('profile', caught.value, stored)
      /* Keep anything typed while the save was running. */
      setEdit((now) => (now.value === edit.value ? { base: caught.value, value: caught.value } : rebase({ base: from.value, value: now.value }, caught.value)))
      setRestored(false)
      setState('saved')
    } catch (e) {
      setFailure(e.message)
      setState('failed')
    }
  }
  const settle = (mine) => {
    const take = Object.fromEntries(clashes.clashes.map((k) => [k, clashes.stored[k]]))
    if (mine) { save({ base: { ...clashes.base, ...take }, value: clashes.value }); return }
    setEdit(() => ({ base: { ...clashes.base, ...take }, value: { ...clashes.value, ...take } }))
    setClashes(null)
  }
  const discard = () => { setEdit(() => ({ base: db.profile, value: db.profile })); setRestored(false); setState('idle') }

  return { value: edit.value, dirty, set, save, discard, state, failure, kept, restored, setRestored, clashes, setClashes, settle }
}

function Status({ state, failure, dirty, kept }) {
  const [Icon, text, note] = state === 'saving' ? [LoaderCircle, 'Saving']
    : state === 'failed' ? [CircleAlert, 'Save failed', `${failure} ${kept ? 'Your draft is safe in this browser.' : 'Keep this page open and try again.'}`]
    : dirty ? [PencilLine, 'Unsaved changes', kept ? 'Draft kept in this browser' : 'Draft could not be kept']
    : [Check, 'All changes saved']
  return <span className="studio-status" role="status" data-state={state === 'failed' ? 'failed' : dirty ? 'dirty' : 'saved'}><Icon aria-hidden /><span>{text}{note ? <small>{note}</small> : null}</span></span>
}

function Completion({ value }) {
  const gaps = missing('profile', value)
  const total = CHECKS.profile.length
  return (
    <div className="studio-done">
      <span className="num"><strong>{total - gaps.length} of {total}</strong> complete</span>
      <Meter value={((total - gaps.length) / total) * 100} label={`${total - gaps.length} of ${total} parts complete`} />
      {gaps.length ? <a href={`#${WHERE[gaps[0].key]}`}>{gaps[0].gap}</a> : null}
    </div>
  )
}

function Section({ id, title, sub, children }) {
  return (
    <section id={id} className="panel studio-section" aria-labelledby={`${id}-title`}>
      <header className="panel-head"><div><h2 id={`${id}-title`}>{title}</h2>{sub ? <p>{sub}</p> : null}</div></header>
      {children}
    </section>
  )
}

/** Paragraphs stay a list of strings; the box shows them with a blank line between. */
function Story({ value, onChange }) {
  const [typed, setTyped] = useState('')
  const text = same(paragraphs(typed), value) ? typed : value.join('\n\n')
  const skipped = value.length - publicStory(value).length
  return (
    <div className="story">
      <textarea aria-label="Your story" aria-describedby="story-count" value={text} placeholder={'Who you are and what you are working on.\n\nLeave a blank line to start a new paragraph.'} onChange={(e) => { setTyped(e.target.value); onChange(paragraphs(e.target.value)) }} />
      <p id="story-count" className="story-count"><span className="mono">{value.length} {value.length === 1 ? 'paragraph' : 'paragraphs'}, {value.join('').length.toLocaleString()} characters</span>{skipped ? <span>Your site skips paragraphs that start with a greeting</span> : null}</p>
    </div>
  )
}

function LinkCard({ link: { key, label, Icon, hint }, value, error, onChange, onBlur }) {
  const email = key === 'email'
  const tidyUp = () => {
    const v = value.trim()
    onChange(v && !email && !/^[a-z]+:/i.test(v) ? `https://${v}` : v)
    onBlur()
  }
  return (
    <div className="link-card" data-empty={!value || undefined}>
      <span className="link-icon"><Icon /></span>
      <strong>{label}</strong>
      <span className="card-tools">
        {value && !error ? <a className="icon-btn" href={email ? `mailto:${value}` : value} target="_blank" rel="noreferrer" aria-label={`Open ${label}`}><ArrowUpRight /></a> : null}
        {value ? <button type="button" className="icon-btn" aria-label={`Remove ${label}`} onClick={() => onChange('')}><X /></button> : <small>Not added</small>}
      </span>
      <input type={email ? 'email' : 'url'} value={value} placeholder={hint} aria-label={email ? 'Email address' : `${label} address`} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${key}-error` : undefined} onChange={(e) => onChange(e.target.value)} onBlur={tidyUp} />
      {error ? <em className="field-error" id={`${key}-error`}>{error}</em> : null}
    </div>
  )
}

function useCurrentSection() {
  const [current, setCurrent] = useState(SECTIONS[0][0])
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting)
      if (hit) setCurrent(hit.target.id)
    }, { rootMargin: '-170px 0px -65% 0px' })
    for (const [id] of SECTIONS) seen.observe(document.getElementById(id))
    return () => seen.disconnect()
  }, [])
  return current
}

export default function Profile() {
  const p = useProfile()
  const { value, set, dirty, state } = p
  const [touched, setTouched] = useState({})
  const [tried, setTried] = useState(false)
  const [dialog, setDialog] = useState(null)
  const current = useCurrentSection()
  const form = useRef(null)
  const nav = useRef(null)
  /* On a phone the section links scroll sideways; keep the current one in view. */
  useEffect(() => { nav.current.scrollTo({ left: nav.current.querySelector('[aria-current]').offsetLeft - nav.current.offsetLeft - 60 }) }, [current])
  const errors = problems(value)
  const error = (key) => ((tried || touched[key]) && errors[key]) || ''
  const touch = (key) => setTouched((t) => ({ ...t, [key]: true }))

  const submit = (e) => {
    e?.preventDefault()
    if (Object.keys(errors).length) {
      setTried(true)
      requestAnimationFrame(() => {
        const first = form.current.querySelector('[aria-invalid]') ?? document.getElementById(WHERE[Object.keys(errors)[0]])
        first?.scrollIntoView({ block: 'center' })
        first?.focus({ preventScroll: true })
      })
      return
    }
    setTried(false)
    setTouched({})
    if (dirty) p.save()
  }

  /* On the window, so it works wherever the focus is. Renewed each render to save the latest values. */
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return
      e.preventDefault()
      if (!document.querySelector('dialog[open]')) submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <form
      ref={form}
      className="studio"
      noValidate
      onSubmit={submit}
    >
      <div className="studio-in">
        <PageHead title="Profile Studio" sub="Manage your public identity, introduction and portfolio information.">
          <button type="button" className="btn preview-btn" onClick={() => setDialog('preview')}><Eye aria-hidden />Preview</button>
          <a className="btn" href={SITE} target="_blank" rel="noreferrer">View live page<ArrowUpRight aria-hidden /></a>
        </PageHead>
        <Completion value={tidy(value)} />

        <div className="studio-bar">
          <nav ref={nav} aria-label="Profile sections">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={current === id ? 'true' : undefined}>{label}</a>)}</nav>
          <div className="studio-save">
            <Status state={state} failure={p.failure} dirty={dirty} kept={p.kept} />
            {dirty ? <button type="button" className="btn quiet" onClick={() => setDialog('discard')}>Discard</button> : null}
            <button className="btn primary" disabled={!dirty || state === 'saving'}>{state === 'failed' ? 'Try again' : 'Save'}</button>
          </div>
        </div>

        {p.restored && dirty ? <p className="studio-note" role="status"><span>Your unsaved draft from last time is back.</span><button type="button" className="btn small quiet" onClick={() => p.setRestored(false)}>Got it</button></p> : null}

        <div className="studio-cols">
          <div className="stack">
            <Section id="introduction" title="Introduction" sub="The first thing people learn about you.">
              <div className="identity">
                <img className="identity-photo" src={value.photo} alt="" />
                <div className="identity-main">
                  <div className="identity-live"><strong>{value.name || 'Your name'}</strong><RoleLine roles={tidy(value).roles} /></div>
                  <label className="field">
                    <span>Full name</span>
                    <input value={value.name} autoComplete="name" aria-invalid={Boolean(error('name')) || undefined} onChange={(e) => set('name', e.target.value)} onBlur={() => touch('name')} />
                    {error('name') ? <em className="field-error">{error('name')}</em> : null}
                  </label>
                </div>
              </div>
              <h3>Rotating roles</h3>
              <p className="muted small-text">Shown one at a time under your name, in this order.</p>
              <LineList value={value.roles} onChange={(v) => set('roles', v)} label="Role" add="Add role" placeholder="Full-Stack Developer" />
              {error('roles') ? <p className="field-error" role="alert">{error('roles')}</p> : null}
            </Section>

            <Section id="story" title="Your story" sub="Plain text, one idea per paragraph.">
              <Story value={value.story} onChange={(v) => set('story', v)} />
            </Section>

            <Section id="links" title="Links" sub="Leave one empty and it is not shown.">
              <div className="link-grid">
                {LINKS.map((link) => <LinkCard key={link.key} link={link} value={value[link.key]} error={error(link.key)} onChange={(v) => set(link.key, v)} onBlur={() => touch(link.key)} />)}
              </div>
              <h3>Footer badges</h3>
              <p className="muted small-text">Addresses of small images, such as technology badges.</p>
              <LineList value={value.badges} onChange={(v) => set('badges', v)} label="Badge" add="Add badge" placeholder="https://img.shields.io/badge/…" invalid={(b) => tried && b.trim() && problems({ ...value, badges: [b] }).badges} lead={(b) => (/^https?:/.test(b) ? <img src={b} alt="" /> : null)} />
              {error('badges') ? <p className="field-error" role="alert">{error('badges')}</p> : null}
            </Section>

            <Section id="resume" title="Resume" sub="The PDF people can download.">
              <ResumeField value={value.resume} onChange={(v) => set('resume', v)} />
            </Section>

            <Section id="interests" title="Interests" sub="What you like working on and learning about.">
              <CardGrid value={value.interests} onChange={(v) => set('interests', v)} mark="icon" one="interest" showErrors={tried} />
              {error('interests') ? <p className="field-error" role="alert">{error('interests')}</p> : null}
            </Section>

            <Section id="facts" title="Fun facts" sub="Small things that make you easier to remember.">
              <CardGrid value={value.facts} onChange={(v) => set('facts', v)} mark="emoji" one="fun fact" showErrors={tried} />
              {error('facts') ? <p className="field-error" role="alert">{error('facts')}</p> : null}
            </Section>
          </div>

          <aside className="panel studio-preview" aria-label="Live preview"><ProfilePreview value={value} /></aside>
        </div>
      </div>

      {dialog === 'preview' ? (
        <Dialog label="Live preview" className="drawer studio-drawer" onClose={() => setDialog(null)}>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => setDialog(null)}><X /></button>
          <ProfilePreview value={value} />
        </Dialog>
      ) : null}
      {dialog === 'discard' ? <Confirm title="Discard your changes?" body="Your profile goes back to the last saved version. This cannot be undone." action="Discard" onClose={() => setDialog(null)} onConfirm={p.discard} /> : null}
      {p.clashes ? (
        <Dialog label="Changed somewhere else" className="confirm" onClose={() => p.setClashes(null)}>
          <h2>Changed somewhere else</h2>
          <p>{p.clashes.clashes.map((k) => NAMES[k]).join(', ')} {p.clashes.clashes.length === 1 ? 'was' : 'were'} saved in another tab or device after you started. Nothing has been overwritten.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => p.settle(false)}>Use the newer version</button>
            <button type="button" className="btn primary" onClick={() => p.settle(true)}>Save mine</button>
          </div>
        </Dialog>
      ) : null}
    </form>
  )
}
