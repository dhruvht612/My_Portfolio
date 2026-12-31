import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, Ellipsis, List, Pencil, Plus, Star, StretchHorizontal, Trash2, X } from 'lucide-react'
import { byOrder, duration, initials, move, span, STATUS, statusOf, timeline, typeOf } from './experienceData'
import { missing } from './insights'
import { useStore } from './store'
import { Confirm, Empty, Menu, Meter, PageHead } from './ui'
import './experiences.css'

const SORTS = {
  order: ['Display order', byOrder],
  title: ['Name', (a, b) => a.title.localeCompare(b.title)],
  gaps: ['Most incomplete', (a, b) => missing('experiences', b).length - missing('experiences', a).length || byOrder(a, b)],
}
const NONE = 'none'

export const Logo = ({ x }) => (x.logo ? <img className="xp-logo" src={x.logo} alt="" /> : <span className="xp-logo" aria-hidden>{initials(x.org)}</span>)

export function Status({ x }) {
  const status = statusOf(x)
  const Icon = status === 'complete' ? CircleCheck : CircleAlert
  return <span className="xp-status" data-status={status}><Icon aria-hidden />{STATUS[status]}</span>
}

const Role = ({ x }) => (
  <span className="xp-role">
    <strong><span>{x.title}</span>{x.featured ? <Star className="star" aria-label="Featured" /> : null}</strong>
    <span>{x.org}{x.sub ? `, ${x.sub}` : ''}</span>
  </span>
)

/** Text without the copied length some rows carry; the real one is worked out beside it. */
const Dates = ({ x }) => {
  const state = span(x.dates)?.state
  return (
    <span className="xp-dates">
      <span>{x.dates ? x.dates.split('·')[0].trim() : 'No dates'}</span>
      {state === 'incoming' ? <em>Not started</em> : <small>{duration(x.dates)}</small>}
      {state === 'current' ? <em data-now>Current</em> : null}
    </span>
  )
}

function Timeline({ rows, onOpen }) {
  const t = timeline(rows)
  const lines = (label) => t.ticks.map(({ year, left }) => <i key={year} style={{ left: `${left}%` }}>{label ? year : null}</i>)
  return (
    <div className="panel xp-timeline">
      <div className="xp-axis" aria-hidden><span /><div className="xp-track">{lines(true)}<b style={{ left: `${t.today}%` }}>Today</b></div></div>
      {t.years.map(({ year, rows: list }) => (
        <section key={year} aria-label={`Started in ${year}`}>
          <h2>{year}<small>{list.length} started</small></h2>
          <ul>
            {list.map(({ x, state, left, width }) => (
              <li key={x.id}>
                <button type="button" onClick={() => onOpen(x)}>
                  <Logo x={x} />
                  <Role x={x} />
                  <span className="xp-track" aria-hidden>{lines(false)}<b style={{ left: `${t.today}%` }} /><s data-state={state} style={{ left: `${left}%`, width: `${width}%` }} /></span>
                  <Dates x={x} />
                  <Status x={x} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {t.undated.length ? (
        <section aria-label="Without readable dates">
          <h2>No readable dates</h2>
          <ul>{t.undated.map((x) => <li key={x.id}><button type="button" onClick={() => onOpen(x)}><Logo x={x} /><Role x={x} /><span className="xp-track" /><Dates x={x} /><Status x={x} /></button></li>)}</ul>
        </section>
      ) : null}
    </div>
  )
}

export default function Experiences() {
  const { db, openEditor, patch, remove, reorder, toast } = useStore()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState([])
  const [deleting, setDeleting] = useState(null)

  const all = db.experiences
  /* ?gap= and ?show=gaps come from the dashboard's recommendations. */
  const status = params.get('status') || { description: 'description', dates: 'info' }[params.get('gap')] || (params.get('show') === 'gaps' ? 'attention' : '')
  const type = params.get('type') || ''
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'order'
  const view = params.get('view') === 'timeline' ? 'timeline' : 'list'
  const editId = params.get('edit')
  /* From the address bar, which is ahead of the last render when two changes come quickly. */
  const update = (change) => {
    const p = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(change)) if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }
  const setStatus = (v) => update({ status: v, gap: '', show: '' })

  /* ?edit=id opens a role directly, so activity links land on the thing itself. */
  useEffect(() => {
    if (!editId) return
    const item = all.find((x) => x.id === editId)
    if (item) openEditor('experiences', item)
    setParams((p) => { p.delete('edit'); return p }, { replace: true })
  }, [editId, all, openEditor, setParams])

  const types = [...new Set(all.map(typeOf).filter(Boolean))].sort()
  const complete = all.filter((x) => statusOf(x) === 'complete').length
  const attention = all.length - complete
  const q = query.trim().toLowerCase()
  const list = all.filter((x) => (
    (!q || `${x.title} ${x.org} ${x.sub ?? ''}`.toLowerCase().includes(q))
    && (!type || (typeOf(x) || NONE) === type)
    && (!status || (status === 'attention' ? statusOf(x) !== 'complete' : statusOf(x) === status))
  )).sort(SORTS[sort][1])

  const clear = () => { setQuery(''); update({ status: '', gap: '', show: '', type: '' }) }
  const filters = [
    q && [`“${query.trim()}”`, () => setQuery('')],
    type && [type === NONE ? 'No type set' : type, () => update({ type: '' })],
    status && [status === 'attention' ? 'Needs attention' : STATUS[status], () => setStatus('')],
  ].filter(Boolean)

  /* Only what is on screen can be acted on, so a filter never hides part of a selection. */
  const picked = view === 'list' ? list.filter((x) => selected.includes(x.id)) : []
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const count = `${picked.length} ${picked.length === 1 ? 'experience' : 'experiences'}`
  const feature = async (rows, featured, label) => { setSelected([]); if (await patch('experiences', rows.map((x) => x.id), { featured })) toast(`${label} ${featured ? 'featured' : 'no longer featured'}`) }
  const open = (x) => openEditor('experiences', x)
  const movable = sort === 'order' && !filters.length
  const figure = (n, label, value) => <button type="button" aria-pressed={status === value} onClick={() => setStatus(status === value ? '' : value)}><strong>{n}</strong>{label}</button>

  return (
    <div className="xp">
      <PageHead title="Experience" sub="Manage your professional journey, leadership roles and achievements.">
        <button type="button" className="btn primary" onClick={() => openEditor('experiences')}><Plus aria-hidden />New experience</button>
      </PageHead>

      {all.length ? (
        <>
          <div className="xp-overview" role="group" aria-label="Overview">
            {figure(all.length, all.length === 1 ? 'experience' : 'experiences', '')}
            {figure(complete, 'complete', 'complete')}
            {figure(attention, attention === 1 ? 'needs attention' : 'need attention', 'attention')}
            <Meter value={(complete / all.length) * 100} label={`${complete} of ${all.length} complete`} />
          </div>

          <div className="xp-tools">
            <input type="search" placeholder="Search role or organization" aria-label="Search role or organization" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select aria-label="Employment type" value={type} onChange={(e) => update({ type: e.target.value })}>
              <option value="">All types</option>
              {types.map((t) => <option key={t}>{t}</option>)}
              {all.some((x) => !typeOf(x)) ? <option value={NONE}>No type set</option> : null}
            </select>
            <select aria-label="Completion" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="attention">Needs attention</option>
              {Object.entries(STATUS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
            {view === 'list' ? (
              <select aria-label="Sort by" value={sort} onChange={(e) => update({ sort: e.target.value === 'order' ? '' : e.target.value })}>
                {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>Sort: {label.toLowerCase()}</option>)}
              </select>
            ) : null}
            <div className="seg" role="group" aria-label="View">
              <button type="button" aria-pressed={view === 'list'} onClick={() => update({ view: '' })}><List aria-hidden />List</button>
              <button type="button" aria-pressed={view === 'timeline'} onClick={() => update({ view: 'timeline' })}><StretchHorizontal aria-hidden />Timeline</button>
            </div>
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

      {!all.length ? (
        <Empty title="No experiences yet"><button type="button" className="btn primary" onClick={() => openEditor('experiences')}>Add your first role</button></Empty>
      ) : !list.length ? (
        <Empty title={status === 'attention' && filters.length === 1 ? 'Every experience is complete' : 'No experience matches'}><button type="button" className="btn" onClick={clear}>Show all</button></Empty>
      ) : (
        <motion.div key={view} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
          {view === 'timeline' ? <Timeline rows={list} onOpen={open} /> : (
            <ul className="panel xp-list">
              {list.map((x, i) => (
                <li key={x.id} data-picked={selected.includes(x.id) || undefined}>
                  <label className="xp-pick"><input type="checkbox" checked={selected.includes(x.id)} onChange={() => toggle(x.id)} aria-label={`Select ${x.title}, ${x.org}`} /></label>
                  <button type="button" className="xp-row" onClick={() => open(x)}>
                    <Logo x={x} />
                    <Role x={x} />
                    <span className="xp-type">{typeOf(x) || <span className="muted">No type set</span>}</span>
                    <Dates x={x} />
                    <Status x={x} />
                  </button>
                  <button type="button" className="icon-btn xp-edit" aria-label={`Edit ${x.title}, ${x.org}`} onClick={() => open(x)}><Pencil /></button>
                  <Menu className="icon-btn" label={`More for ${x.title}, ${x.org}`} trigger={<Ellipsis />}>
                    <button type="button" onClick={() => open(x)}><Pencil aria-hidden />Edit</button>
                    <button type="button" onClick={() => openEditor('experiences', { org: x.org, sub: x.sub, type: typeOf(x), logo: x.logo })}><Plus aria-hidden />Add another role here</button>
                    <button type="button" onClick={() => feature([x], !x.featured, x.title)}><Star aria-hidden />{x.featured ? 'Stop featuring' : 'Feature'}</button>
                    {movable && i > 0 ? <button type="button" onClick={() => reorder('experiences', (rows) => move(rows, x.id, -1))}><ArrowUp aria-hidden />Move up</button> : null}
                    {movable && i < list.length - 1 ? <button type="button" onClick={() => reorder('experiences', (rows) => move(rows, x.id, 1))}><ArrowDown aria-hidden />Move down</button> : null}
                    <hr />
                    <button type="button" onClick={() => setDeleting({ ids: [x.id], label: x.title })}><Trash2 aria-hidden />Delete</button>
                  </Menu>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
      )}

      <AnimatePresence>
        {picked.length ? (
          <motion.div className="bulkbar" role="toolbar" aria-label="Selected experiences" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <span>{picked.length} selected</span>
            {picked.some((x) => !x.featured) ? <button type="button" className="btn" onClick={() => feature(picked, true, count)}>Feature</button> : null}
            {picked.some((x) => x.featured) ? <button type="button" className="btn" onClick={() => feature(picked, false, count)}>Unfeature</button> : null}
            <button type="button" className="btn" onClick={() => setDeleting({ ids: picked.map((x) => x.id), label: count })}>Delete</button>
            <button type="button" className="icon-btn" aria-label="Clear selection" onClick={() => setSelected([])}><X /></button>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {deleting ? <Confirm title={`Delete ${deleting.label}?`} body="It will disappear from your site. You can undo this for 10 seconds." action="Delete" onClose={() => setDeleting(null)} onConfirm={() => { remove('experiences', deleting.ids, deleting.label); setSelected([]) }} /> : null}
    </div>
  )
}
