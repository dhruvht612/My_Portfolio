import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Data, Reset, Shortcuts } from './Advanced'
import { Backgrounds, Interface, Motion, Presets, Themes } from './Appearance'
import { SaveStatus } from './controls'
import { GROUPS, PreviewIcon, search, SECTIONS } from './nav'
import { ContactForm, PublicSite } from './Site'
import { useLook } from './useLook'
import { Dashboards, Opening, Sidebar } from './Workspace'

/** The section being read: the last one whose top has passed the upper third. */
function useSection(root, hash) {
  const [here, setHere] = useState(SECTIONS[0].id)
  useEffect(() => {
    let frame = 0
    const look = () => {
      frame = 0
      if (!root.current) return
      const list = [...root.current.querySelectorAll('[data-section]')]
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      const passed = list.filter((el) => el.getBoundingClientRect().top < window.innerHeight * 0.33).at(-1) ?? list[0]
      /* The last sections are too short to reach the top, so at the end the address decides. */
      const asked = end && list.find((el) => el.dataset.section === hash && el.getBoundingClientRect().top < window.innerHeight)
      setHere((asked || passed).dataset.section)
    }
    const soon = () => { frame ||= requestAnimationFrame(look) }
    soon()
    window.addEventListener('scroll', soon, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', soon) }
  }, [root, hash])
  return here
}

function Finder() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const input = useRef(null)
  const hits = search(query)
  const go = (hit) => { if (hit) { setQuery(''); navigate(`#${hit.to}`) } }

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return
      e.preventDefault()
      input.current.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step && hits.length) { e.preventDefault(); setAt((at + step + hits.length) % hits.length) }
    if (e.key === 'Enter') { e.preventDefault(); go(hits[at]) }
    if (e.key === 'Escape') setQuery('')
  }
  return (
    <div className="st-find" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setQuery('') }}>
      <Search aria-hidden />
      <input ref={input} type="text" role="combobox" aria-expanded={Boolean(query)} aria-controls="st-hits" aria-activedescendant={hits[at] ? `st-hit-${at}` : undefined} aria-label="Search settings" placeholder="Search settings" autoComplete="off"
        value={query} onChange={(e) => { setQuery(e.target.value); setAt(0) }} onKeyDown={onKeyDown} />
      {query ? null : <kbd aria-hidden>/</kbd>}
      {query.trim() ? (
        <div className="hits" id="st-hits" role="listbox" aria-label="Settings found">
          {hits.map((h, i) => <div key={h.label} id={`st-hit-${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => e.preventDefault()} onPointerMove={() => i !== at && setAt(i)} onClick={() => go(h)}><span>{h.label}</span><small>{SECTIONS.find((s) => s.id === h.to).label}</small></div>)}
          {hits.length ? null : <p>No setting matches “{query}”.</p>}
        </div>
      ) : null}
    </div>
  )
}

export default function Settings() {
  const { hash, key } = useLocation()
  const navigate = useNavigate()
  const { save, error, trial, retry, prefs, setPreviewing } = useLook()
  const body = useRef(null)
  const asked = hash.slice(1)
  const here = useSection(body, asked)

  /* An address such as #themes, from the menu, a search or a link. After the shell's own scroll to the top. */
  useEffect(() => {
    if (!SECTIONS.some((s) => s.id === asked)) return undefined
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(`set-${asked}`)
      const still = prefs.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
      el.querySelector('h2').focus({ preventScroll: true })
      el.dataset.found = ''
      setTimeout(() => delete el.dataset.found, 1400)
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new address scrolls, not a change of motion
  }, [asked, key])

  return (
    <div className="st">
      <header className="page-head">
        <div><h1 tabIndex={-1}>Settings</h1><p>Your website’s switches, and an admin that looks and works your way</p></div>
        <div className="actions"><SaveStatus save={{ how: save, error }} trial={trial} retry={retry} /><button type="button" className="btn" onClick={() => setPreviewing(true)}><PreviewIcon aria-hidden />Preview appearance</button></div>
      </header>
      <div className="st-body">
        <div className="st-nav">
          <Finder />
          <select className="jump" aria-label="Go to a section" value={here} onChange={(e) => navigate(`#${e.target.value}`)}>
            {GROUPS.map((g) => <optgroup key={g.title} label={g.title}>{g.items.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>)}
          </select>
          {GROUPS.map((g) => (
            <nav key={g.title} aria-label={`Settings: ${g.title}`}>
              <h2>{g.title}</h2>
              {g.items.map(({ id, label, icon: Icon }) => <Link key={id} to={`#${id}`} aria-current={id === here ? 'true' : undefined}><Icon aria-hidden />{label}</Link>)}
            </nav>
          ))}
        </div>
        <div className="st-sections" ref={body}>
          <PublicSite /><ContactForm />
          <Presets /><Themes /><Backgrounds /><Interface /><Motion />
          <Sidebar /><Opening /><Dashboards />
          <Reset /><Shortcuts /><Data />
        </div>
      </div>
    </div>
  )
}
