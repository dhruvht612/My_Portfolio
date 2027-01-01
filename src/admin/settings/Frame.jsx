import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { addressOf, GROUPS, search, SECTIONS } from './nav'
import { useLook } from './useLook'

/** The section being read: the last one whose top has passed the upper third. */
function useSection(root, hash, ready) {
  const [here, setHere] = useState(null)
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
      setHere((asked || passed)?.dataset.section)
    }
    const soon = () => { frame ||= requestAnimationFrame(look) }
    soon()
    window.addEventListener('scroll', soon, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', soon) }
  }, [root, hash, ready])
  return here
}

function Finder() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const input = useRef(null)
  const hits = search(query)
  const go = (hit) => { if (hit) { setQuery(''); navigate(addressOf(hit.to)) } }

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

/** `ready` turns true once sections that wait for data are there.
    The Settings menu beside a page's sections. Each page lists its own sections and links to the other's groups. */
export default function Frame({ title, sub, actions, ready = true, children }) {
  const { hash, key, pathname } = useLocation()
  const navigate = useNavigate()
  const { prefs } = useLook()
  const body = useRef(null)
  const asked = hash.slice(1)
  const mine = GROUPS.filter((g) => g.page === pathname)
  const here = useSection(body, asked, ready) ?? mine[0].items[0].id

  /* An address such as #themes, from the menu, a search or a link. After the shell's own scroll to the top. */
  useEffect(() => {
    if (!SECTIONS.some((s) => s.id === asked && s.page === pathname)) return undefined
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(`set-${asked}`)
      if (!el) return
      const still = prefs.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
      el.querySelector('h2').focus({ preventScroll: true })
      el.dataset.found = ''
      setTimeout(() => delete el.dataset.found, 1400)
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new address, or its sections arriving, scrolls
  }, [asked, key, ready])

  return (
    <div className="st">
      <header className="page-head">
        <div><h1 tabIndex={-1}>{title}</h1><p>{sub}</p></div>
        <div className="actions">{actions}</div>
      </header>
      <div className="st-body">
        <div className="st-nav">
          <Finder />
          <select className="jump" aria-label="Go to a section" value={here} onChange={(e) => navigate(addressOf(e.target.value))}>
            {GROUPS.map((g) => <optgroup key={g.title} label={g.title}>{g.items.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>)}
          </select>
          {GROUPS.map((g) => (mine.includes(g) ? (
            <nav key={g.title} aria-label={`Settings: ${g.title}`}>
              <h2>{g.title}</h2>
              {g.items.map(({ id, label, icon: Icon }) => <Link key={id} to={`#${id}`} aria-current={id === here ? 'true' : undefined}><Icon aria-hidden />{label}</Link>)}
            </nav>
          ) : <Link key={g.title} className="elsewhere" to={g.page === '/admin/account' ? g.page : addressOf(g.items[0].id)}><span>{g.title}</span><small>{g.note}</small></Link>))}
        </div>
        <div className="st-sections" ref={body}>{children}</div>
      </div>
    </div>
  )
}
