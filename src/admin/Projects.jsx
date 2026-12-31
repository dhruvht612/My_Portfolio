import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotionConfig } from 'framer-motion'
import { ArrowLeft, ArrowRight, Ellipsis, ExternalLink, Eye, EyeOff, FolderGit2, Pencil, Plus, Star, Trash2, X } from 'lucide-react'
import { CHECKS } from './config'
import { move } from './experienceData'
import Folder, { EmptyFolder, FolderShapes } from './Folder'
import { filterProjects, SORTS, STATUS } from './projectData'
import { useStore } from './store'
import { Confirm, Empty, Menu, Meter, PageHead } from './ui'
import './experiences.css' /* the overview, filter row and chips */
import './projects.css'

/** The project library. Filters live in the URL, so dashboard links open the right folders. */
export default function Projects() {
  const { db, editor, openEditor, patch, remove, reorder, toast } = useStore()
  const all = db.projects
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState([])
  const [deleting, setDeleting] = useState(null)
  const [opening, setOpening] = useState(null)
  const timer = useRef(0)
  const still = useReducedMotionConfig()

  const facet = params.get('facet') || ''
  const tech = params.get('tech') || ''
  const gap = CHECKS.projects.find((c) => c.key === params.get('gap'))
  const wanted = params.get('status') || params.get('show')
  const status = !gap && STATUS[wanted] ? wanted : ''
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'order'
  const editId = params.get('edit')
  /* From the address bar, which is ahead of the last render when two changes come quickly. */
  const update = (change) => {
    const p = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(change)) if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }
  const setStatus = (v) => update({ status: v, gap: '', show: '' })

  /* ?edit=id opens a project directly, so activity links land on the thing itself. */
  useEffect(() => {
    if (!editId) return
    const item = all.find((x) => x.id === editId)
    if (item) openEditor('projects', item)
    setParams((p) => { p.delete('edit'); return p }, { replace: true })
  }, [editId, all, openEditor, setParams])

  /* The folder opens first, then the editor. It stays open until the editor closes. */
  useEffect(() => () => clearTimeout(timer.current), [])
  const open = (p) => {
    clearTimeout(timer.current)
    if (still) { openEditor('projects', p); return }
    setOpening(p.id)
    timer.current = setTimeout(() => { openEditor('projects', p); setOpening(null) }, 260)
  }

  const names = (key) => [...new Set(all.flatMap((p) => p[key]))].sort((a, b) => a.localeCompare(b))
  const complete = all.filter(STATUS.complete[1]).length
  const attention = all.length - complete
  const list = filterProjects(all, { query, facet, tech, status, gap: gap?.key, sort })

  const clear = () => { setQuery(''); update({ status: '', gap: '', show: '', facet: '', tech: '' }) }
  const filters = [
    query.trim() && [`“${query.trim()}”`, () => setQuery('')],
    facet && [facet, () => update({ facet: '' })],
    tech && [tech, () => update({ tech: '' })],
    (status || gap) && [gap?.gap ?? STATUS[status][0], () => setStatus('')],
  ].filter(Boolean)

  /* Only what is on screen can be acted on, so a filter never hides part of a selection. */
  const picked = list.filter((x) => selected.includes(x.id))
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const count = `${picked.length} ${picked.length === 1 ? 'project' : 'projects'}`
  const change = async (rows, next, said) => { setSelected([]); if (await patch('projects', rows.map((x) => x.id), next)) toast(said) }
  const feature = (rows, featured, label) => change(rows, { featured }, `${label} ${featured ? 'featured' : 'no longer featured'}`)
  const movable = sort === 'order' && !filters.length
  const lead = list.find((p) => p.featured)?.id
  const figure = (n, label, value) => <button type="button" aria-pressed={status === value && !gap} onClick={() => setStatus(status === value ? '' : value)}><strong>{n}</strong>{label}</button>
  const pick = (label, value, any, options, set) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{any}</option>
      {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
    </select>
  )

  return (
    <div className="xp pj">
      <FolderShapes />
      <PageHead title="Projects" sub="Organize your work, experiments and featured builds.">
        <button type="button" className="btn primary" onClick={() => openEditor('projects')}><Plus aria-hidden />New project</button>
      </PageHead>

      {all.length ? (
        <>
          <div className="xp-overview" role="group" aria-label="Overview">
            {figure(all.length, all.length === 1 ? 'project' : 'projects', '')}
            {figure(complete, 'complete', 'complete')}
            {figure(attention, attention === 1 ? 'needs attention' : 'need attention', 'gaps')}
            <Meter value={(complete / all.length) * 100} label={`${complete} of ${all.length} complete`} />
          </div>
          <div className="xp-tools">
            <input type="search" placeholder="Search projects" aria-label="Search projects" value={query} onChange={(e) => setQuery(e.target.value)} />
            {pick('Category', facet, 'All categories', names('categories'), (v) => update({ facet: v }))}
            {pick('Technology', tech, 'All technologies', names('tech'), (v) => update({ tech: v }))}
            {pick('Status', status, 'Any status', Object.entries(STATUS).map(([k, [label]]) => [k, label]), setStatus)}
            <select aria-label="Sort by" value={sort} onChange={(e) => update({ sort: e.target.value === 'order' ? '' : e.target.value })}>
              {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>Sort: {label.toLowerCase()}</option>)}
            </select>
          </div>
          {filters.length ? (
            <div className="xp-filters">
              <span role="status">{list.length} of {all.length} shown</span>
              {filters.map(([label, off]) => <button key={label} type="button" className="chip" onClick={off}>{label}<X aria-hidden /><span className="sr-only">Remove filter</span></button>)}
              <button type="button" className="btn small quiet" onClick={clear}>Clear all</button>
            </div>
          ) : null}
        </>
      ) : null}

      {all.length && !list.length ? (
        <Empty title={status === 'gaps' && filters.length === 1 ? 'Every project is complete' : 'No project matches'}><button type="button" className="btn" onClick={clear}>Show all</button></Empty>
      ) : (
        <div className="pj-library">
          <ul className="pj-grid">
            <AnimatePresence initial={false}>
              {list.map((p, i) => (
                <motion.li
                  key={p.id}
                  className="pj-item"
                  data-lead={p.id === lead || undefined}
                  data-open={opening === p.id || (editor?.type === 'projects' && editor.item?.id === p.id) || undefined}
                  data-picked={selected.includes(p.id) || undefined}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                >
                  <button type="button" className="pj-open" onClick={() => open(p)}><Folder p={p} look={i} /></button>
                  <div className="pj-tools">
                    <label className="pj-pick"><input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.title}`} /></label>
                    <Menu className="icon-btn" label={`More for ${p.title}`} trigger={<Ellipsis />}>
                      <button type="button" onClick={() => open(p)}><Pencil aria-hidden />Edit</button>
                      {p.live ? <a href={p.live} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Open live site</a> : null}
                      {p.code ? <a href={p.code} target="_blank" rel="noreferrer"><FolderGit2 aria-hidden />Open repository</a> : null}
                      <button type="button" onClick={() => feature([p], !p.featured, p.title)}><Star aria-hidden />{p.featured ? 'Stop featuring' : 'Feature'}</button>
                      <button type="button" onClick={() => change([p], { hidden: !p.hidden }, `${p.title} ${p.hidden ? 'shown on your site' : 'hidden from your site'}`)}>{p.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}{p.hidden ? 'Show on site' : 'Hide from site'}</button>
                      {movable && i > 0 ? <button type="button" onClick={() => reorder('projects', (rows) => move(rows, p.id, -1))}><ArrowLeft aria-hidden />Move earlier</button> : null}
                      {movable && i < list.length - 1 ? <button type="button" onClick={() => reorder('projects', (rows) => move(rows, p.id, 1))}><ArrowRight aria-hidden />Move later</button> : null}
                      <hr />
                      <button type="button" onClick={() => setDeleting({ ids: [p.id], label: p.title })}><Trash2 aria-hidden />Delete</button>
                    </Menu>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
            {filters.length ? null : (
              <li className="pj-item">
                <button type="button" className="pj-open pj-new" onClick={() => openEditor('projects')}><EmptyFolder /><span><Plus aria-hidden />{all.length ? 'New project' : 'Add your first project'}</span></button>
              </li>
            )}
          </ul>
        </div>
      )}

      <AnimatePresence>
        {picked.length ? (
          <motion.div className="bulkbar" role="toolbar" aria-label="Selected projects" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <span>{picked.length} selected</span>
            {picked.some((x) => !x.featured) ? <button type="button" className="btn" onClick={() => feature(picked, true, count)}>Feature</button> : null}
            {picked.some((x) => x.featured) ? <button type="button" className="btn" onClick={() => feature(picked, false, count)}>Unfeature</button> : null}
            <button type="button" className="btn" onClick={() => setDeleting({ ids: picked.map((x) => x.id), label: count })}>Delete</button>
            <button type="button" className="icon-btn" aria-label="Clear selection" onClick={() => setSelected([])}><X /></button>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {deleting ? <Confirm title={`Delete ${deleting.label}?`} body="It will disappear from your site. You can undo this for 10 seconds." action="Delete" onClose={() => setDeleting(null)} onConfirm={() => { remove('projects', deleting.ids, deleting.label); setSelected([]) }} /> : null}
    </div>
  )
}
