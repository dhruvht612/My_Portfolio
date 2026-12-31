import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowUp, Ellipsis, LayoutGrid, List, Pencil, Plus, Trash2, Waypoints, X } from 'lucide-react'
import Constellation from './Constellation'
import { gapText, missing } from './insights'
import { assign, clusters, LEVELS, levelText, moveInGroup, SORTS } from './skillData'
import SkillMark from './SkillMark'
import { useStore } from './store'
import { Ago, Confirm, Empty, Menu, PageHead } from './ui'
import './experiences.css'
import './skills.css'

const VIEWS = [['constellation', 'Constellation', Waypoints], ['grid', 'Grid', LayoutGrid], ['manage', 'Manage', List]]
const plural = (n) => `${n} ${n === 1 ? 'skill' : 'skills'}`

const Level = ({ x }) => <span className="sk-level"><SkillMark level={x.level} />{levelText(x.level)}</span>

/** Beside the map: the chosen skill, or the groups and what the marks mean. */
function Aside({ x, twins, tone, all, facet, onGroup, onClose, onEdit, onDelete, onEditGroup }) {
  if (x) {
    return (
      <aside className="panel sk-aside" data-chosen data-tone={tone} aria-label="Selected skill">
        <div aria-live="polite">
          <h2>{x.title}</h2>
          <Level x={x} />
          <dl>
            <div><dt>Group</dt><dd>{x.group}</dd></div>
            {x.details ? <div><dt>Details</dt><dd>{x.details.split('•').map((s) => s.trim()).filter(Boolean).join(', ')}</dd></div> : null}
            {twins.length ? <div><dt>Also listed in</dt><dd>{twins.map((t) => t.group).join(', ')}</dd></div> : null}
          </dl>
        </div>
        <div className="actions">
          <button type="button" className="btn primary" onClick={onEdit}><Pencil aria-hidden />Edit</button>
          <button type="button" className="btn" onClick={onDelete}><Trash2 aria-hidden />Delete</button>
        </div>
        <button type="button" className="icon-btn sk-close" aria-label="Clear selection" onClick={onClose}><X /></button>
      </aside>
    )
  }
  return (
    <aside className="panel sk-aside" aria-label="Groups and key">
      <h2>Groups</h2>
      <ul className="sk-groups">
        {all.map(({ group, total, tone: t }) => (
          <li key={group.id} data-tone={t}>
            <button type="button" aria-pressed={facet === group.title} onClick={() => onGroup(facet === group.title ? '' : group.title)}><i aria-hidden /><span>{group.title}</span><small>{total}</small></button>
            <button type="button" className="icon-btn" aria-label={`Edit group ${group.title}`} onClick={() => onEditGroup(group)}><Pencil /></button>
          </li>
        ))}
      </ul>
      <h2>Proficiency</h2>
      <ul className="sk-key">{[...LEVELS].reverse().map((l) => <li key={l}><SkillMark level={l} />{l}</li>)}</ul>
      <p>More proficient skills sit closer to their group. Select one to see its details.</p>
    </aside>
  )
}

function RowMenu({ x, movable, i, last, onEdit, onMove, onDelete }) {
  return (
    <Menu className="icon-btn" label={`More for ${x.title}, ${x.group}`} trigger={<Ellipsis />}>
      <button type="button" onClick={onEdit}><Pencil aria-hidden />Edit</button>
      {movable && i > 0 ? <button type="button" onClick={() => onMove(-1)}><ArrowUp aria-hidden />Move earlier</button> : null}
      {movable && i < last ? <button type="button" onClick={() => onMove(1)}><ArrowDown aria-hidden />Move later</button> : null}
      <hr />
      <button type="button" onClick={onDelete}><Trash2 aria-hidden />Delete</button>
    </Menu>
  )
}

export default function Skills() {
  const { db, openEditor, remove, reorder, toast } = useStore()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [picks, setPicks] = useState([])
  const [deleting, setDeleting] = useState(null)

  const { skills, groups } = db
  /* ?facet=, ?gap= and ?show=gaps are the addresses the dashboard already uses. */
  const facet = groups.some((g) => g.title === params.get('facet')) ? params.get('facet') : ''
  const level = params.get('level') || ''
  const gaps = Boolean(params.get('gap')) || params.get('show') === 'gaps'
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'order'
  const view = VIEWS.some(([id]) => id === params.get('view')) ? params.get('view') : 'constellation'
  const editId = params.get('edit')
  /* From the address bar, which is ahead of the last render when two changes come quickly. */
  const update = (change) => {
    const p = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(change)) if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }

  /* On a small screen the details cover the bottom of the map, so bring the chosen star above them. */
  useEffect(() => {
    if (selected) document.querySelector('.sk-star[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  useEffect(() => {
    if (!editId) return
    const item = skills.find((x) => x.id === editId)
    if (item) openEditor('skills', item)
    setParams((p) => { p.delete('edit'); return p }, { replace: true })
  }, [editId, skills, openEditor, setParams])

  const all = useMemo(() => clusters(groups, skills), [groups, skills])
  /* The map has its own arrangement, so sorting applies to the other two views. */
  const list = useMemo(() => clusters(groups, skills, { query, facet, level, gaps, sort: view === 'constellation' ? 'order' : sort }), [groups, skills, query, facet, level, gaps, sort, view])
  const shown = list.flatMap((c) => c.rows)
  const chosen = shown.find((x) => x.id === selected)
  const toneOf = (title) => all.find((c) => c.group.title === title)?.tone
  const others = [...new Set(skills.map((x) => x.level).filter((l) => l && !LEVELS.includes(l)))]
  const unset = skills.some((x) => !x.level)

  const setFacet = (v) => update({ facet: v })
  const clear = () => { setQuery(''); update({ facet: '', level: '', gap: '', show: '' }) }
  const filters = [
    query.trim() && [`“${query.trim()}”`, () => setQuery('')],
    facet && [facet, () => setFacet('')],
    level && [level, () => update({ level: '' })],
    gaps && ['Needs details', () => update({ gap: '', show: '' })],
  ].filter(Boolean)

  const edit = (x) => openEditor('skills', x)
  const add = (group) => openEditor('skills', { group: group || facet || all[0]?.group.title })
  const askDelete = (rows) => setDeleting({ ids: rows.map((x) => x.id), label: rows.length === 1 ? rows[0].title : plural(rows.length), group: rows.length === 1 ? rows[0].group : null })
  const setLevel = (rows, value) => { const ids = rows.map((x) => x.id); return reorder('skills', (r) => r.map((x) => (ids.includes(x.id) ? { ...x, level: value } : x))) }
  const setGroup = (rows, group) => reorder('skills', (r) => assign(r, rows.map((x) => x.id), group))

  /* Only what is on screen can be acted on, so a filter never hides part of a selection. */
  const picked = view === 'manage' ? shown.filter((x) => picks.includes(x.id)) : []
  const bulk = async (change, text) => { setPicks([]); if (await change) toast(text) }
  const movable = sort === 'order' && !query.trim() && !level && !gaps
  const menu = (x, i, last) => <RowMenu x={x} movable={movable} i={i} last={last} onEdit={() => edit(x)} onMove={(step) => reorder('skills', (r) => moveInGroup(r, x.id, step))} onDelete={() => askDelete([x])} />
  const levelOptions = (x) => <>{x.level ? null : <option value="">Not set</option>}{LEVELS.map((l) => <option key={l}>{l}</option>)}{others.map((l) => <option key={l}>{l}</option>)}</>

  return (
    <div className="xp sk">
      <PageHead title="Skills" sub="Explore and manage your technical capabilities.">
        <Menu className="btn" trigger="Groups">
          {all.map(({ group }) => <button key={group.id} type="button" onClick={() => openEditor('groups', group)}><Pencil aria-hidden />{group.title}</button>)}
          <hr />
          <button type="button" onClick={() => openEditor('groups')}><Plus aria-hidden />New group</button>
        </Menu>
        <button type="button" className="btn primary" onClick={() => add()}><Plus aria-hidden />New skill</button>
      </PageHead>

      <div className="xp-overview sk-overview" role="group" aria-label="Overview">
        <button type="button" aria-pressed={!filters.length} onClick={clear}><strong>{skills.length}</strong>{skills.length === 1 ? 'skill' : 'skills'}</button>
        <span><strong>{groups.length}</strong>{groups.length === 1 ? 'group' : 'groups'}</span>
        {[...[...LEVELS].reverse(), ...others].map((l) => (
          <button key={l} type="button" aria-pressed={level === l} onClick={() => update({ level: level === l ? '' : l })}><strong>{skills.filter((x) => x.level === l).length}</strong>{l}</button>
        ))}
        {unset ? <span><strong>{skills.filter((x) => !x.level).length}</strong>not set</span> : null}
      </div>

      <div className="xp-tools">
        <input type="search" placeholder="Search skills" aria-label="Search skills" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Group" value={facet} onChange={(e) => setFacet(e.target.value)}>
          <option value="">All groups</option>
          {all.map(({ group }) => <option key={group.id}>{group.title}</option>)}
        </select>
        {view === 'constellation' ? null : (
          <select aria-label="Sort by" value={sort} onChange={(e) => update({ sort: e.target.value === 'order' ? '' : e.target.value })}>
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>Sort: {label.toLowerCase()}</option>)}
          </select>
        )}
        <div className="seg" role="group" aria-label="View">
          {VIEWS.map(([id, label, Icon]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => update({ view: id === 'constellation' ? '' : id })}><Icon aria-hidden />{label}</button>)}
        </div>
      </div>
      {filters.length ? (
        <div className="xp-filters">
          <span role="status">{shown.length} of {skills.length} shown</span>
          {filters.map(([label, off]) => <button key={label} type="button" className="chip" onClick={off}>{label}<X aria-hidden /><span className="sr-only">Remove filter</span></button>)}
          <button type="button" className="btn small quiet" onClick={clear}>Clear all</button>
        </div>
      ) : null}

      {!groups.length ? (
        <Empty title="No groups yet"><button type="button" className="btn primary" onClick={() => openEditor('groups')}>Create the first group</button></Empty>
      ) : !list.length ? (
        <Empty title={gaps && filters.length === 1 ? 'Every skill has details' : 'No skill matches'}><button type="button" className="btn" onClick={clear}>Show all</button></Empty>
      ) : (
        <motion.div key={view} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
          {view === 'constellation' ? (
            <div className="sk-stage">
              <div className="panel sk-canvas"><Constellation list={list} selected={chosen?.id ?? null} onSelect={setSelected} facet={facet} onGroup={setFacet} /></div>
              <Aside
                x={chosen}
                tone={toneOf(chosen?.group)}
                twins={chosen ? skills.filter((x) => x.id !== chosen.id && x.title.toLowerCase() === chosen.title.toLowerCase()) : []}
                all={all}
                facet={facet}
                onGroup={setFacet}
                onClose={() => { document.querySelector('.sk-map [aria-pressed="true"].sk-star')?.focus(); setSelected(null) }}
                onEdit={() => edit(chosen)}
                onDelete={() => askDelete([chosen])}
                onEditGroup={(g) => openEditor('groups', g)}
              />
            </div>
          ) : view === 'grid' ? list.map(({ group, tone, rows }) => (
            <section key={group.id} className="sk-section" data-tone={tone} aria-label={group.title}>
              <header>
                <h2><i aria-hidden />{group.title}<small>{plural(rows.length)}</small></h2>
                <button type="button" className="btn small quiet" onClick={() => openEditor('groups', group)}><Pencil aria-hidden />Edit group<span className="sr-only"> {group.title}</span></button>
                <button type="button" className="btn small" onClick={() => add(group.title)}><Plus aria-hidden />Add skill<span className="sr-only"> to {group.title}</span></button>
              </header>
              {rows.length ? (
                <ul className="sk-grid">
                  {rows.map((x, i) => (
                    <li key={x.id} data-chosen={selected === x.id || undefined}>
                      <button type="button" className="sk-card" onClick={() => edit(x)}>
                        <strong>{x.title}</strong>
                        <Level x={x} />
                        <span className="sk-details">{x.details || gapText('skills', x)}</span>
                      </button>
                      {menu(x, i, rows.length - 1)}
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">No skills in this group yet.</p>}
            </section>
          )) : (
            <ul className="panel xp-list sk-list">
              {list.flatMap(({ tone, rows }) => rows.map((x, i) => (
                <li key={x.id} data-tone={tone} data-picked={picks.includes(x.id) || undefined}>
                  <label className="xp-pick"><input type="checkbox" checked={picks.includes(x.id)} onChange={() => setPicks((s) => (s.includes(x.id) ? s.filter((id) => id !== x.id) : [...s, x.id]))} aria-label={`Select ${x.title}, ${x.group}`} /></label>
                  <button type="button" className="sk-name" aria-label={`Edit ${x.title}, ${x.group}`} onClick={() => edit(x)}><SkillMark level={x.level} /><strong>{x.title}</strong></button>
                  <span className="sk-details">{missing('skills', x).length ? gapText('skills', x) : x.details}</span>
                  <select aria-label={`Group for ${x.title}, now ${x.group}`} value={x.group} onChange={async (e) => { const g = e.target.value; if (await setGroup([x], g)) toast(`${x.title} moved to ${g}`) }}>{all.map(({ group }) => <option key={group.id}>{group.title}</option>)}</select>
                  <select aria-label={`Proficiency for ${x.title}, ${x.group}`} value={x.level || ''} onChange={(e) => setLevel([x], e.target.value)}>{levelOptions(x)}</select>
                  {menu(x, i, rows.length - 1)}
                </li>
              )))}
            </ul>
          )}
        </motion.div>
      )}

      <AnimatePresence>
        {picked.length ? (
          <motion.div className="bulkbar sk-bulk" role="toolbar" aria-label="Selected skills" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <span>{picked.length} selected</span>
            <select aria-label="Move selected to group" value="" onChange={(e) => bulk(setGroup(picked, e.target.value), `${plural(picked.length)} moved to ${e.target.value}`)}><option value="" disabled>Move to group</option>{all.map(({ group }) => <option key={group.id}>{group.title}</option>)}</select>
            <select aria-label="Set proficiency of selected" value="" onChange={(e) => bulk(setLevel(picked, e.target.value), `${plural(picked.length)} set to ${e.target.value}`)}><option value="" disabled>Set proficiency</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
            <button type="button" className="btn" onClick={() => askDelete(picked)}>Delete</button>
            <button type="button" className="icon-btn" aria-label="Clear selection" onClick={() => setPicks([])}><X /></button>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {deleting ? (
        <Confirm
          title={`Delete ${deleting.label}?`}
          body={`${deleting.group ? `It will be removed from ${deleting.group}` : 'They will be removed'} and disappear from your site. You can undo this for 10 seconds.`}
          action="Delete"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            remove('skills', deleting.ids, deleting.label)
            setPicks([])
            setSelected(null)
            /* What had focus is gone, so hand it to the map or the page title. */
            requestAnimationFrame(() => (document.querySelector('.sk-map [tabindex="0"]') ?? document.querySelector('.sk h1'))?.focus())
          }}
        />
      ) : null}
    </div>
  )
}
