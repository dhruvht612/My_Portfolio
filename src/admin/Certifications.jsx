import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, CircleDashed, GalleryVerticalEnd, LayoutGrid, List, Plus, Star, X } from 'lucide-react'
import { byDate, find, isDone, SHOW, SORTS, statusOf } from './certData'
import { FileButton, Thumb } from './CertificateFile'
import { storeCertificate } from './certFiles'
import CertificateViewer from './CertificateViewer'
import { CHECKS } from './config'
import { useStore } from './store'
import { Confirm, Empty, PageHead } from './ui'
import './experiences.css'
import './certifications.css'

const VIEWS = [['grid', 'Grid', LayoutGrid], ['list', 'List', List], ['timeline', 'Timeline', GalleryVerticalEnd]]
const plural = (n) => `${n} ${n === 1 ? 'certification' : 'certifications'}`
const namesOf = (list, key) => [...new Set(list.map((c) => c[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b))

const Status = ({ c }) => <span className="ct-status">{isDone(c) ? <Check aria-hidden /> : <CircleDashed aria-hidden />}{statusOf(c)}</span>

/** One certificate. The title is the button and covers the card; a file can be dropped anywhere on it. */
function Card({ c, busy, onOpen, onFile, heading: Heading = 'h2', children }) {
  const [over, setOver] = useState(false)
  return (
    <li
      className="ct-card"
      data-over={over || undefined}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(c, f) }}
    >
      {children}
      <Thumb image={c.image} busy={busy}><FileButton label="Add certificate" name={c.title} onFile={(f) => onFile(c, f)} /></Thumb>
      <div className="ct-caption">
        <Heading><button type="button" onClick={() => onOpen(c.id)}>{c.title}</button>{c.featured ? <Star className="ct-star" role="img" aria-label="Featured" /> : null}</Heading>
        <p>{c.issuer}</p>
        <div className="ct-meta">{c.issued ? <span>{c.issued}</span> : null}<Status c={c} /></div>
      </div>
    </li>
  )
}

export default function Certifications() {
  const { db, complain, openEditor, reorder, patch, remove, toast } = useStore()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState([])
  const [picks, setPicks] = useState([])
  const [deleting, setDeleting] = useState(null)
  const all = db.certifications

  /* ?facet=, ?gap=, ?show=gaps and ?edit= are the addresses the dashboard already uses. */
  const get = (k) => params.get(k) || ''
  const [category, issuer, openId, editId] = [get('facet'), get('issuer'), get('cert'), get('edit')]
  const gap = CHECKS.certifications.find((x) => x.key === get('gap'))
  const show = SHOW[get('show')] ? get('show') : ''
  const sort = SORTS[get('sort')] ? get('sort') : 'newest'
  const view = VIEWS.some(([id]) => id === get('view')) ? get('view') : 'grid'
  const update = (change) => {
    const p = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(change)) if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }

  useEffect(() => {
    if (!editId) return
    const item = all.find((x) => x.id === editId)
    if (item) openEditor('certifications', item)
    setParams((p) => { p.delete('edit'); return p }, { replace: true })
  }, [editId, all, openEditor, setParams])

  /* A timeline only reads in date order. */
  const order = view === 'timeline' && sort === 'title' ? 'newest' : sort
  const list = find(all, { query, category, issuer, show, gap, sort: order })
  const clear = () => { setQuery(''); update({ facet: '', issuer: '', show: '', gap: '' }) }
  const filters = [
    query.trim() && [`“${query.trim()}”`, () => setQuery('')],
    category && [category, () => update({ facet: '' })],
    issuer && [issuer, () => update({ issuer: '' })],
    show && [SHOW[show][0], () => update({ show: '' })],
    gap && [gap.gap, () => update({ gap: '' })],
  ].filter(Boolean)

  const current = all.find((c) => c.id === openId)
  const at = list.findIndex((c) => c.id === openId)
  const open = (id) => update({ cert: id })
  const setImage = (id, image) => reorder('certifications', (rows) => rows.map((c) => (c.id === id ? { ...c, image } : c)))
  const attach = async (c, file) => {
    setBusy((b) => [...b, c.id])
    try {
      const image = await storeCertificate(file)
      if (await setImage(c.id, image)) toast(c.image ? 'Certificate replaced' : 'Certificate added', c.image ? () => setImage(c.id, c.image) : undefined)
    } catch (e) {
      complain(e, '')
    }
    setBusy((b) => b.filter((id) => id !== c.id))
  }
  const askDelete = (rows) => setDeleting({ ids: rows.map((c) => c.id), label: rows.length === 1 ? rows[0].title : plural(rows.length) })

  const picked = view === 'list' ? list.filter((c) => picks.includes(c.id)) : []
  const feature = async (on) => { setPicks([]); if (await patch('certifications', picked.map((c) => c.id), { featured: on })) toast(`${plural(picked.length)} ${on ? 'featured' : 'no longer featured'}`) }
  const card = (c, heading) => (
    <Card key={c.id} c={c} busy={busy.includes(c.id)} onOpen={open} onFile={attach} heading={heading}>
      {view === 'list' ? <label className="xp-pick"><input type="checkbox" aria-label={`Select ${c.title}`} checked={picks.includes(c.id)} onChange={() => setPicks((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))} /></label> : null}
    </Card>
  )
  const figure = (key, label) => <button type="button" aria-pressed={show === key} onClick={() => update({ show: show === key ? '' : key })}><strong>{all.filter(SHOW[key][1]).length}</strong>{label}</button>

  return (
    <div className="xp ct">
      <PageHead title="Certifications" sub="Browse and inspect every credential you have earned.">
        <button type="button" className="btn primary" onClick={() => openEditor('certifications')}><Plus aria-hidden />New certification</button>
      </PageHead>

      <div className="ct-top">
      <div className="xp-overview" role="group" aria-label="Overview">
        <button type="button" aria-pressed={!filters.length} onClick={clear}><strong>{all.length}</strong>{all.length === 1 ? 'certification' : 'certifications'}</button>
        {figure('done', 'completed')}
        {figure('progress', 'in progress')}
        {figure('file', 'with a certificate')}
      </div>
        <div className="seg" role="group" aria-label="View">
          {VIEWS.map(([id, label, Icon]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => update({ view: id === 'grid' ? '' : id })}><Icon aria-hidden />{label}</button>)}
        </div>
      </div>

      <div className="xp-tools">
        <input type="search" placeholder="Search certifications" aria-label="Search certifications" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Category" value={category} onChange={(e) => update({ facet: e.target.value })}>
          <option value="">All categories</option>
          {namesOf(all, 'category').map((x) => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Provider" value={issuer} onChange={(e) => update({ issuer: e.target.value })}>
          <option value="">All providers</option>
          {namesOf(all, 'issuer').map((x) => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Status" value={show} onChange={(e) => update({ show: e.target.value })}>
          <option value="">Any status</option>
          {Object.entries(SHOW).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select aria-label="Sort by" value={order} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
          {Object.entries(SORTS).filter(([k]) => view !== 'timeline' || k !== 'title').map(([k, [label]]) => <option key={k} value={k}>Sort: {label.toLowerCase()}</option>)}
        </select>
      </div>
      {filters.length ? (
        <div className="xp-filters">
          <span role="status">{list.length} of {all.length} shown</span>
          {filters.map(([label, off]) => <button key={label} type="button" className="chip" onClick={off}>{label}<X aria-hidden /><span className="sr-only">Remove filter</span></button>)}
          <button type="button" className="btn small quiet" onClick={clear}>Clear all</button>
        </div>
      ) : null}

      {!all.length ? (
        <Empty title="No certifications yet"><button type="button" className="btn primary" onClick={() => openEditor('certifications')}>Add the first one</button></Empty>
      ) : !list.length ? (
        <Empty title="No certification matches"><button type="button" className="btn" onClick={clear}>Show all</button></Empty>
      ) : (
        <motion.div key={view} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
          {view === 'timeline' ? (
            <ol className="ct-timeline">
              {byDate(list).map(({ label, rows }) => (
                <li key={label}>
                  <h2>{label}<small>{plural(rows.length)}</small></h2>
                  <ul>{rows.map((c) => card(c, 'h3'))}</ul>
                </li>
              ))}
            </ol>
          ) : <ul className={view === 'list' ? 'ct-list' : 'ct-grid'}>{list.map((c) => card(c))}</ul>}
        </motion.div>
      )}

      <AnimatePresence>
        {picked.length ? (
          <motion.div className="bulkbar" role="toolbar" aria-label="Selected certifications" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <span>{picked.length} selected</span>
            {picked.some((c) => !c.featured) ? <button type="button" className="btn" onClick={() => feature(true)}>Feature</button> : null}
            {picked.some((c) => c.featured) ? <button type="button" className="btn" onClick={() => feature(false)}>Unfeature</button> : null}
            <button type="button" className="btn" onClick={() => askDelete(picked)}>Delete</button>
            <button type="button" className="icon-btn" aria-label="Clear selection" onClick={() => setPicks([])}><X /></button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {current ? (
        <CertificateViewer
          c={current}
          at={at}
          total={at < 0 ? 1 : list.length}
          busy={busy.includes(current.id)}
          onStep={(step) => open(list[(at + step + list.length) % list.length].id)}
          onFile={(f) => attach(current, f)}
          onClear={async () => { const { id, image } = current; if (await setImage(id, '')) toast('Certificate removed', () => setImage(id, image)) }}
          onEdit={() => openEditor('certifications', current)}
          onDelete={() => askDelete([current])}
          onClose={() => update({ cert: '' })}
        />
      ) : null}
      {deleting ? <Confirm title={`Delete ${deleting.label}?`} body="It will disappear from your site. You can undo this for 10 seconds." action="Delete" onClose={() => setDeleting(null)} onConfirm={() => { remove('certifications', deleting.ids, deleting.label); setPicks([]); if (deleting.ids.includes(openId)) update({ cert: '' }) }} /> : null}
    </div>
  )
}
