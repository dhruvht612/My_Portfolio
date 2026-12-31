import { useEffect, useState } from 'react'
import { FileText, Pause, Play } from 'lucide-react'
import { publicStory, tidy } from './profileData'
import { FaIcon, LINKS } from './profileIcons'
import { useStore } from './store'
import { Segmented } from './ui'

/** One role at a time. Holds still on request, and from the start when motion is reduced. */
export function RoleLine({ roles }) {
  const { prefs } = useStore()
  const [at, setAt] = useState(0)
  const [paused, setPaused] = useState(() => prefs.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const still = paused || roles.length < 2
  useEffect(() => {
    if (still) return undefined
    const timer = setInterval(() => setAt((n) => n + 1), 2600)
    return () => clearInterval(timer)
  }, [still])
  if (!roles.length) return <p className="role-line muted">No roles yet</p>
  const role = roles[at % roles.length]
  return (
    <p className="role-line">
      <span key={role}>{role}</span>
      {roles.length > 1 ? <button type="button" className="icon-btn" aria-label={paused ? 'Play roles' : 'Pause roles'} onClick={() => setPaused(!paused)}>{paused ? <Play /> : <Pause />}</button> : null}
    </p>
  )
}

/** Everything being edited, laid out as a profile. */
function Full({ v }) {
  const links = LINKS.filter((l) => v[l.key])
  return (
    <div className="pv">
      <header>
        {v.photo ? <img src={v.photo} alt="" /> : <span className="no-image">No photo</span>}
        <h3>{v.name || 'No name yet'}</h3>
        <RoleLine roles={v.roles} />
        {links.length ? <ul className="pv-links">{links.map(({ key, label, Icon }) => <li key={key} title={v[key]}><Icon /><span>{label}</span></li>)}</ul> : null}
        <p className={`pv-resume ${v.resume ? '' : 'muted'}`}><FileText aria-hidden />{v.resume ? 'Resume available' : 'No resume to download'}</p>
      </header>
      <section><h4>Story</h4>{v.story.length ? v.story.map((p, i) => <p key={i}>{p}</p>) : <p className="muted">Nothing written yet</p>}</section>
      <section><h4>Interests</h4>{v.interests.length ? <ul className="pv-list">{v.interests.map((x, i) => <li key={i}><FaIcon name={x.icon} /><span><strong>{x.title}</strong>{x.copy}</span></li>)}</ul> : <p className="muted">None yet</p>}</section>
      <section><h4>Fun facts</h4>{v.facts.length ? <ul className="pv-list">{v.facts.map((x, i) => <li key={i}><i aria-hidden>{x.emoji}</i><span><strong>{x.title}</strong>{x.copy}</span></li>)}</ul> : <p className="muted">None yet</p>}</section>
      {v.badges.length ? <section><h4>Footer badges</h4><div className="pv-badges">{v.badges.map((b, i) => <img key={i} src={b} alt="" />)}</div></section> : null}
    </div>
  )
}

/** The Identity section of the public About page, with its fixed heading (FuturisticAbout.jsx). */
function OnSite({ v }) {
  const story = publicStory(v.story)
  return (
    <div className="pv-site">
      <h3>I&apos;m Dhruv.<br />I build systems that think, connect, and scale.</h3>
      {story.map((p, i) => <p key={i} className={i ? '' : 'lead'}>{p}</p>)}
      {v.interests.length ? <dl><dt>Modules</dt><dd>{v.interests.map((x, i) => <span key={i}>{x.title}</span>)}</dd></dl> : null}
    </div>
  )
}

export default function ProfilePreview({ value }) {
  const [view, setView] = useState('full')
  const v = tidy(value)
  return (
    <>
      <header className="pv-head">
        <h2>Live preview</h2>
        <Segmented label="Preview" options={[['full', 'Full profile'], ['site', 'On your site']]} value={view} onChange={setView} />
      </header>
      <div className="pv-scroll" tabIndex={0} role="region" aria-label="Live preview">{view === 'full' ? <Full v={v} /> : <OnSite v={v} />}</div>
      <p className="pv-note">{view === 'full' ? 'Everything you are editing. Your site shows only part of it today.' : 'Your site takes only the story and interest titles from here. It skips paragraphs that start with a greeting.'}</p>
    </>
  )
}
