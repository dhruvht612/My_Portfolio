import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Pencil, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { PAGES, pathOf } from './analytics/nav'
import { ALL_NAV, CONTENT, TYPES } from './config'
import { addressOf, FIND } from './settings/nav'
import { useStore } from './store'
import { Dialog } from './ui'

export default function CommandPalette({ onClose }) {
  const { db, openEditor } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef(null)

  const commands = useMemo(() => [
    ...CONTENT.map((t) => ({ id: `new-${t}`, group: 'Create', label: `New ${TYPES[t].one}`, icon: Plus, run: () => openEditor(t) })),
    { id: 'new-blog', group: 'Create', label: 'New post', icon: Plus, run: () => navigate('/admin/blog/new') },
    ...ALL_NAV.map((n) => ({ id: n.to, group: 'Go to', label: n.label, icon: n.icon, run: () => navigate(n.to) })),
    ...PAGES.filter((p) => p.id).map((p) => ({ id: pathOf(p.id), group: 'Analytics', label: `Analytics: ${p.label}`, icon: BarChart3, run: () => navigate(pathOf(p.id)) })),
    ...FIND.map((f) => ({ id: `set-${f.label}`, group: 'Settings', label: f.label, words: f.words, icon: SlidersHorizontal, run: () => navigate(addressOf(f.to)) })),
    ...CONTENT.flatMap((t) => db[t].map((x) => ({ id: `${t}-${x.id}`, group: 'Edit', label: x.title, hint: TYPES[t].one, icon: Pencil, run: () => openEditor(t, x) }))),
    ...db.blog.map((b) => ({ id: `blog-${b.id}`, group: 'Edit', label: b.title, hint: 'post', icon: Pencil, run: () => navigate(`/admin/blog/edit/${b.id}`) })),
  ], [db, navigate, openEditor])

  const q = query.trim().toLowerCase()
  const hits = q
    ? commands.filter((c) => `${c.label} ${c.hint ?? ''} ${c.words ?? ''}`.toLowerCase().includes(q)).slice(0, 30)
    : commands.filter((c) => !['Edit', 'Settings'].includes(c.group))

  const run = (c) => { if (c) { onClose(); setTimeout(c.run) } }
  const move = (i) => {
    setActive(i)
    list.current.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' })
  }
  const onKeyDown = (e) => {
    if (!hits.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); move((active + 1) % hits.length) }
    if (e.key === 'ArrowUp') { e.preventDefault(); move((active - 1 + hits.length) % hits.length) }
    if (e.key === 'Enter') { e.preventDefault(); run(hits[active]) }
  }

  return (
    <Dialog label="Search" className="palette" onClose={onClose}>
      <div className="palette-input">
        <Search aria-hidden />
        <input
          autoFocus role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={hits[active] ? `cmd-${active}` : undefined}
          aria-label="Search pages and content" placeholder="Find a page, a project, or create something"
          value={query} onChange={(e) => { setQuery(e.target.value); setActive(0) }} onKeyDown={onKeyDown}
        />
        <kbd>Esc</kbd>
      </div>
      <div className="palette-list" id="palette-list" role="listbox" aria-label="Results" ref={list}>
        {hits.map((c, i) => (
          <div key={c.id}>
            {i === 0 || hits[i - 1].group !== c.group ? <div className="palette-group" role="presentation">{c.group}</div> : null}
            <div id={`cmd-${i}`} data-i={i} role="option" aria-selected={i === active} className="palette-item" onMouseMove={() => i !== active && setActive(i)} onClick={() => run(c)}>
              <c.icon aria-hidden /><span>{c.label}</span>{c.hint ? <small>{c.hint}</small> : null}
            </div>
          </div>
        ))}
        {hits.length ? null : <p className="menu-note">Nothing matches “{query}”.</p>}
      </div>
    </Dialog>
  )
}
