import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Award, Briefcase, FileText, FolderGit2, GraduationCap, Mail, Plus, Sparkles, UserRound } from 'lucide-react'
import { CONTENT, TYPES } from './config'
import { finishedCount, gapText, missing, portfolioScores, recommendations, trend } from './insights'
import { WIDGETS } from './layouts'
import { latest, overview, SERVICES, STATUS } from './healthChecks'
import { useStore } from './store'
import { useObservatory } from './useObservatory'
import { shares, within } from './visits'
import { Ago, Empty, Meter, Segmented } from './ui'

const TrafficChart = lazy(() => import('./TrafficChart'))
const share = (n, of) => (of ? Math.round((n / of) * 100) : 0)
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/* Every widget gets `width` (px) and `fit(rowHeight, taken)`: how many whole rows fit in what is left.
   Lists show that many, so nothing is cut in half and nothing invisible can take focus. */

const ROW_PX = 63

function Row({ to, onClick, title, sub, at, lead }) {
  const inner = <>{lead}<span className="txt"><strong>{title}</strong>{sub ? <span>{sub}</span> : null}</span>{at ? <Ago at={at} /> : null}</>
  return <li>{to ? <Link className="row" to={to}>{inner}</Link> : <button type="button" className="row" onClick={onClick}>{inner}</button>}</li>
}

function useTotals() {
  const { db } = useStore()
  const types = CONTENT.map((type) => ({ type, ...finishedCount(db, type) }))
  const finished = types.reduce((n, t) => n + t.finished, 0)
  const total = types.reduce((n, t) => n + t.total, 0)
  return { types, finished, total, open: total - finished }
}

/* One bar for the whole portfolio. Each part is as wide as the number of items in it. */
function Overview() {
  const { activity, openEditor } = useStore()
  const navigate = useNavigate()
  const { types, finished, total, open } = useTotals()
  const health = overview(useObservatory(false).checks)
  return (
    <div className="ov">
      <div className="ov-top">
        <strong className="ov-figure">{share(finished, total)}%</strong>
        <p><strong>{finished} of {total} items finished</strong><span>{open ? `${open} still need something` : 'Nothing left to do'}</span></p>
        <dl>
          <div><dt>Services</dt><dd><Link to="/admin/system-health">{!health.connected ? 'Checking' : health.down ? `${health.down} down` : health.slow ? `${health.slow} slow` : `All ${health.connected} responding`}</Link></dd></div>
          <div><dt>Last change</dt><dd>{activity[0] ? <Ago at={activity[0].at} /> : 'None yet'}</dd></div>
        </dl>
      </div>
      <ul className="ov-bar">
        {types.map((t) => (
          <li key={t.type} style={{ flexGrow: t.total }}>
            <Link to={TYPES[t.type].path}>
              <span className="ov-fill"><i style={{ width: `${share(t.finished, t.total)}%` }} /></span>
              <span className="ov-name">{TYPES[t.type].many}</span>
              <span className="ov-count">{t.finished}/{t.total}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="ov-create" role="group" aria-label="Create">
        <button type="button" className="btn" onClick={() => openEditor('projects')}><Plus aria-hidden />New project</button>
        <button type="button" className="btn" onClick={() => navigate('/admin/blog/new')}>Post</button>
        <button type="button" className="btn" onClick={() => openEditor('certifications')}>Certification</button>
        <button type="button" className="btn" onClick={() => openEditor('experiences')}>Experience</button>
      </div>
    </div>
  )
}

/* One cell per item. Tinted needs one thing, hollow needs more. One tab stop; arrow keys move between cells. */
function Matrix() {
  const { db, openEditor } = useStore()
  const cells = CONTENT.flatMap((type) => db[type].map((item) => ({ type, item, gaps: missing(type, item) })))
  const [current, setCurrent] = useState(null)
  const [stop, setStop] = useState(0)
  const root = useRef(null)
  const tabStop = Math.min(stop, cells.length - 1)
  const describe = (c) => `${c.item.title}: ${gapText(c.type, c.item).toLowerCase()}`

  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (tabStop + step + cells.length) % cells.length
    setStop(next)
    root.current.querySelectorAll('.cell')[next].focus()
  }

  return (
    <div className="map">
      <div ref={root} className="map-groups" onKeyDown={onKeyDown} onMouseLeave={() => setCurrent(null)}>
        {CONTENT.map((type) => {
          const { finished, total } = finishedCount(db, type)
          return (
            <div key={type} className="map-group" role="group" aria-label={TYPES[type].many}>
              <div className="map-label"><Link to={TYPES[type].path}>{TYPES[type].many}</Link><span>{finished}/{total}</span></div>
              <div className="cells">
                {cells.map((c, i) => (c.type !== type ? null : (
                  <button
                    key={c.item.id} type="button" className={`cell ${['done', 'near'][c.gaps.length] ?? ''}`} tabIndex={i === tabStop ? 0 : -1}
                    aria-label={`Edit ${describe(c)}`}
                    onMouseEnter={() => setCurrent(c)} onFocus={() => { setCurrent(c); setStop(i) }} onBlur={() => setCurrent(null)}
                    onClick={() => openEditor(type, c.item)}
                  />
                )))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="map-caption" aria-hidden>{current ? describe(current) : 'Tinted needs one thing, hollow more.'}</p>
    </div>
  )
}

function Spark({ values }) {
  const max = Math.max(...values, 1)
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${27 - (v / max) * 24}`).join(' ')
  return <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden><polyline points={points} /></svg>
}

const changeText = (change, days) => (change === null ? 'No earlier period to compare' : `${change >= 0 ? 'Up' : 'Down'} ${Math.abs(change)}% on the ${days} days before`)

function Kpis() {
  const { db } = useStore()
  const { finished, total } = useTotals()
  const visible = db.projects.filter((p) => !p.hidden).length
  const withId = db.certifications.filter((c) => c.credentialId).length
  const published = db.blog.filter((b) => b.published).length
  const drafts = db.blog.length - published
  const unread = db.messages.filter((m) => m.unread).length
  const recent = db.views.slice(-14)
  const change = trend(db.views, 14)

  const items = [
    { label: 'Complete', value: `${share(finished, total)}%`, note: `${finished} of ${total} items finished`, to: '/admin/projects?show=gaps', viz: <Meter value={share(finished, total)} /> },
    { label: 'Projects', value: db.projects.length, note: `${visible} visible on your site`, to: '/admin/projects', viz: <Meter value={share(visible, db.projects.length)} label={`${visible} of ${db.projects.length} visible`} /> },
    { label: 'Certifications', value: db.certifications.length, note: `${withId} with a credential ID`, to: '/admin/certifications', viz: <Meter value={share(withId, db.certifications.length)} label={`${withId} of ${db.certifications.length} with a credential ID`} /> },
    { label: 'Blog posts', value: published, note: drafts ? `${drafts} unpublished` : 'No drafts', to: '/admin/blog', viz: db.blog.length ? <Meter value={share(published, db.blog.length)} label={`${published} of ${db.blog.length} published`} /> : null },
    { label: 'Unread messages', value: unread, note: `${db.messages.length} in your inbox`, to: '/admin/messages', viz: db.messages.length ? <Meter value={share(unread, db.messages.length)} label={`${unread} of ${db.messages.length} unread`} /> : null },
    { label: 'Visits, 14 days', value: recent.length ? recent.reduce((n, d) => n + d.count, 0) : 'None', note: change === null ? 'No earlier period' : `${change >= 0 ? 'Up' : 'Down'} ${Math.abs(change)}% on prior 14`, to: '/admin/analytics', viz: recent.length > 1 ? <Spark values={recent.map((d) => d.count)} /> : null },
  ]
  return (
    <div className="metrics">
      {items.map((m) => (
        <Link key={m.label} to={m.to} className="metric">
          <span className="metric-label">{m.label}</span>
          <strong>{m.value}</strong>
          <span className="metric-note">{m.note}</span>
          <span className="metric-viz">{m.viz}</span>
        </Link>
      ))}
    </div>
  )
}

function Intelligence({ width, fit }) {
  const { db } = useStore()
  const s = portfolioScores(db)
  const recs = recommendations(db)
  const lines = [['Content completeness', s.content, '/admin/projects'], ['Profile quality', s.profile, '/admin/profile'], ['Project coverage', s.projects, '/admin/projects'], ['Experience coverage', s.experiences, '/admin/experiences']]
  return (
    <div className="intel">
      <div>
        <div className="health"><strong>{s.health.pct}</strong><span>out of 100<br />portfolio health</span></div>
        <ul className="scores">
          {lines.map(([label, score, to]) => (
            <li key={label}><Link to={to}>{label}</Link><span>{score.pct}%</span><Meter value={score.pct} label={`${score.passed} of ${score.total} checks pass`} /></li>
          ))}
        </ul>
      </div>
      <div>
        <h3>What would raise it most</h3>
        {recs.length ? (
          <ol className="recs">
            {recs.slice(0, width >= 480 ? fit(ROW_PX, 30) : fit(ROW_PX, 300)).map((r) => (
              <li key={r.id}>
                <Link to={r.to}>
                  <span><strong>{r.text}</strong><small>{r.type === 'profile' ? 'Profile' : r.items.slice(0, 2).map((x) => x.title).join(', ') + (r.items.length > 2 ? ` and ${r.items.length - 2} more` : '')}</small></span>
                  <span className="points">+{r.points < 1 ? r.points.toFixed(1) : Math.round(r.points)}<span className="sr-only"> points</span></span>
                </Link>
              </li>
            ))}
          </ol>
        ) : <Empty title="Nothing to fix">Every check passes.</Empty>}
      </div>
    </div>
  )
}

function Traffic({ width }) {
  const { db } = useStore()
  const [days, setDays] = useState(30)
  if (!db.views.length) return <Empty title="No visits recorded">Visits appear here once page tracking has data.</Empty>

  const views = db.views.slice(-days)
  const before = db.views.length >= days * 2 ? db.views.slice(-days * 2, -days) : null
  const total = views.reduce((n, d) => n + d.count, 0)
  const best = views.reduce((a, b) => (b.count > a.count ? b : a))
  const pages = shares(within(db.visits, days).filter((r) => !r.project_clicked), (r) => r.path, 5)
  return (
    <div className="traffic">
      <div className="traffic-top">
        <dl>
          <div><dt>Visits</dt><dd>{total}</dd></div>
          <div><dt>Per day</dt><dd>{Math.round(total / views.length)}</dd></div>
          <div><dt>Busiest day</dt><dd>{best.count}<small>{new Date(`${best.day}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</small></dd></div>
        </dl>
        <Segmented label="Period" value={days} onChange={setDays} options={[[7, '7 days'], [30, '30 days'], [90, '90 days']]} />
      </div>
      <p className="legend">
        <span><i />Last {days} days</span>
        {before ? <span><i className="dashed" />{days} days before</span> : null}
        <span className="legend-note">{changeText(trend(db.views, days), days)}</span>
      </p>
      <div className="traffic-body">
        <Suspense fallback={<div className="skeleton" />}><TrafficChart views={views} previous={before} height="100%" /></Suspense>
        {pages.length && width >= 720 ? (
          <div className="pages">
            <h3>Top pages</h3>
            <ul>{pages.map(([path, pct]) => <li key={path}><span>{path}</span><span>{pct}%</span><Meter value={pct} label={`${pct}% of visits`} /></li>)}</ul>
          </div>
        ) : null}
      </div>
    </div>
  )
}

const EVENT_ICONS = { projects: FolderGit2, experiences: Briefcase, certifications: Award, skills: Sparkles, groups: Sparkles, blog: FileText, message: Mail, education: GraduationCap }

function Activity({ fit }) {
  const { activity } = useStore()
  if (!activity.length) return <Empty title="No activity yet">Create or edit something and it will be listed here.</Empty>
  return (
    <ol className="timeline">
      {activity.slice(0, fit(60)).map((e) => {
        const Icon = EVENT_ICONS[e.kind] || UserRound
        return (
          <li key={e.id}>
            <span className="node"><Icon aria-hidden /></span>
            <Link to={e.to}><strong>{e.text}</strong>{e.subject ? <span>{e.subject}</span> : null}</Link>
            <Ago at={e.at} />
          </li>
        )
      })}
    </ol>
  )
}

function Messages({ fit }) {
  const { db } = useStore()
  if (!db.messages.length) return <Empty title="No messages">Notes from your contact form arrive here.</Empty>
  const list = [...db.messages].sort((a, b) => b.unread - a.unread || new Date(b.at) - new Date(a.at))
  return (
    <ul className="rows">
      {list.slice(0, fit(ROW_PX)).map((m) => (
        <Row key={m.id} to={`/admin/messages?id=${m.id}`} title={m.name} sub={m.text} at={m.at} lead={<span className={`unread ${m.unread ? 'on' : ''}`}>{m.unread ? <span className="sr-only">Unread</span> : null}</span>} />
      ))}
    </ul>
  )
}

function Projects({ width, height, fit }) {
  const { db, log, openEditor } = useStore()
  if (!db.projects.length) return <Empty title="No projects yet">Add one and it will show up here.</Empty>
  const edited = log.filter((e) => e.kind === 'projects').map((e) => e.to.split('edit=')[1])
  const rank = (p) => { const i = edited.indexOf(String(p.id)); return i < 0 ? 1e6 + (p.order ?? 0) : i }
  const list = [...db.projects].sort((a, b) => rank(a) - rank(b))
  const thumb = (p) => (p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="no-image">No image</span>)

  const cols = Math.max(1, Math.floor((width + 14) / 184))
  const card = ((width - (cols - 1) * 14) / cols) * 0.625 + 56
  if (cols > 1 && (!height || height >= card)) {
    const rows = height ? Math.floor((height + 14) / (card + 14)) : 2
    return (
      <ul className="cards" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {list.slice(0, cols * rows).map((p) => (
          <li key={p.id}><button type="button" onClick={() => openEditor('projects', p)}>{thumb(p)}<strong>{p.title}</strong><span>{gapText('projects', p)}</span></button></li>
        ))}
      </ul>
    )
  }
  return <ul className="rows">{list.slice(0, fit(ROW_PX)).map((p) => <Row key={p.id} onClick={() => openEditor('projects', p)} title={p.title} sub={gapText('projects', p)} lead={<span className="thumb-box">{thumb(p)}</span>} />)}</ul>
}

function Certifications({ width, fit }) {
  const { db, openEditor } = useStore()
  const list = db.certifications
  if (!list.length) return <Empty title="No certifications yet">Add one and it will be counted here.</Empty>
  const counts = Object.entries(list.reduce((m, c) => ({ ...m, [c.issuer]: (m[c.issuer] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])
  const newest = [...list].sort((a, b) => (Date.parse(`1 ${b.issued}`) || 0) - (Date.parse(`1 ${a.issued}`) || 0))
  const wide = width >= 400
  const rows = fit(ROW_PX, wide ? 104 : 270)
  return (
    <div className="certs">
      <dl className="small-figures">
        <div><dt>Earned</dt><dd>{list.length}</dd></div>
        <div><dt>Issuers</dt><dd>{counts.length}</dd></div>
        <div><dt>With an ID</dt><dd>{list.filter((c) => c.credentialId).length}</dd></div>
      </dl>
      <div className="certs-body">
        <div>
          <h3>By issuer</h3>
          <ul className="issuers">
            {counts.slice(0, wide ? fit(38, 104) : 3).map(([name, n]) => <li key={name}><span>{name}</span><span>{n}</span><Meter value={share(n, counts[0][1])} label={plural(n, 'certification')} /></li>)}
          </ul>
        </div>
        <div>
          <h3>Newest</h3>
          <ul className="rows">{newest.slice(0, rows).map((c) => <Row key={c.id} onClick={() => openEditor('certifications', c)} title={c.title} sub={[c.issuer, c.issued].filter(Boolean).join(', ')} />)}</ul>
        </div>
      </div>
    </div>
  )
}

function Productivity({ width, fit }) {
  const { db, log, openEditor } = useStore()
  const unread = db.messages.filter((m) => m.unread)
  const waiting = [
    ...(unread.length ? [{ key: 'mail', to: '/admin/messages', title: `Reply to ${plural(unread.length, 'message')}`, sub: unread.map((m) => m.name).join(', ') }] : []),
    ...db.blog.filter((b) => !b.published).map((b) => ({ key: b.id, to: `/admin/blog/edit/${b.id}`, title: 'Finish a draft', sub: b.title })),
    ...(db.errors.length ? [{ key: 'errors', to: '/admin/logs', title: `Look at ${plural(db.errors.length, 'error')}`, sub: db.errors[0].message }] : []),
    ...db.projects.filter((p) => p.hidden).map((p) => ({ key: p.id, onClick: () => openEditor('projects', p), title: 'Finish a hidden project', sub: p.title })),
  ]
  const next = recommendations(db).map((r) => ({ key: r.id, to: r.to, title: r.text, sub: `Raises health by ${r.points < 1 ? r.points.toFixed(1) : Math.round(r.points)} points` }))
  const edited = [...new Map(log.filter((e) => e.subject).reverse().map((e) => [e.to, e])).values()].reverse().map((e) => ({ key: e.id, to: e.to, title: e.subject, sub: e.text, at: e.at }))
  const groups = [
    ['Waiting for you', waiting, 'You are caught up.'],
    ['Suggested next', next, 'Every check passes.'],
    ['Recently edited', edited, 'Nothing edited this session.'],
  ]

  /* Side by side, each column fills its own height. Stacked, the groups share the height in order. */
  const wide = width >= 640
  let left = fit(ROW_PX, 64)
  const shown = groups.map(([title, items, none], n) => {
    const room = wide ? fit(ROW_PX, 32) : Math.min(left, n === 0 ? Math.max(2, left - 2) : left)
    const list = items.slice(0, room)
    if (!wide) left -= Math.max(list.length, 1)
    return { title, list, none, skip: !wide && room < 1 }
  }).filter((g) => !g.skip)

  return (
    <div className="todo">
      {shown.map((g) => (
        <div key={g.title}>
          <h3>{g.title}</h3>
          {g.list.length ? <ul className="rows">{g.list.map(({ key, ...item }) => <Row key={key} {...item} />)}</ul> : <p className="none">{g.none}</p>}
        </div>
      ))}
    </div>
  )
}

function Actions() {
  const { openEditor } = useStore()
  const items = [
    ['New project', FolderGit2, { onClick: () => openEditor('projects') }],
    ['New post', FileText, { to: '/admin/blog/new' }],
    ['New certificate', Award, { onClick: () => openEditor('certifications') }],
    ['New experience', Briefcase, { onClick: () => openEditor('experiences') }],
    ['New skill', Sparkles, { onClick: () => openEditor('skills') }],
    ['Edit profile', UserRound, { to: '/admin/profile' }],
    ['Edit education', GraduationCap, { to: '/admin/education' }],
    ['Read messages', Mail, { to: '/admin/messages' }],
  ]
  return (
    <ul className="quick">
      {items.map(([label, Icon, { to, onClick }]) => (
        <li key={label}>{to ? <Link to={to}><Icon aria-hidden />{label}</Link> : <button type="button" onClick={onClick}><Icon aria-hidden />{label}</button>}</li>
      ))}
    </ul>
  )
}

function System({ fit }) {
  const { db } = useStore()
  const now = latest(useObservatory(false).checks)
  return (
    <div className="system">
      <ul className="lines">
        {SERVICES.slice(0, fit(42, 92)).map(({ id, name }) => <li key={id}><span className={`state ${now[id]?.status === 'operational' ? 'done' : ''}`}>{name}</span><span>{!now[id] ? 'Checking' : now[id].ms === null ? STATUS[now[id].status] : `${now[id].ms} ms`}</span></li>)}
      </ul>
      <ul className="lines last">
        <li><Link to="/admin/logs">Errors recorded</Link><span>{db.errors.length || 'None'}</span></li>
        <li><Link to="/admin/cicd">Releases</Link><span>CI/CD</span></li>
      </ul>
    </div>
  )
}

const BODIES = {
  overview: { Body: Overview },
  matrix: { Body: Matrix },
  kpis: { Body: Kpis, bare: true },
  intelligence: { Body: Intelligence, sub: 'Each score is the share of checks that pass' },
  traffic: { Body: Traffic },
  activity: { Body: Activity },
  messages: { Body: Messages },
  projects: { Body: Projects },
  certifications: { Body: Certifications },
  productivity: { Body: Productivity },
  actions: { Body: Actions },
  system: { Body: System },
}

/** The card around a widget. `stacked` is the phone view, where height follows the content instead of the grid. */
export default function Widget({ id, stacked, inert, hidden, children }) {
  const { Body, sub, bare } = BODIES[id]
  const body = useRef(null)
  const [box, setBox] = useState(null)
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setBox({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) }))
    watch.observe(body.current)
    return () => watch.disconnect()
  }, [])
  const height = stacked ? 0 : box?.height ?? 0
  const fit = (row, taken = 0) => (height ? Math.max(1, Math.floor((height - taken + 1) / row)) : 5)

  return (
    <section className={`panel widget ${bare ? 'bare' : ''}`} data-widget={id} data-stacked={stacked || undefined} data-hidden={hidden || undefined} aria-labelledby={`w-${id}`}>
      <div className="widget-inner" inert={inert}>
        <header className={bare ? 'sr-only' : 'widget-head'}>
          <h2 id={`w-${id}`}>{WIDGETS[id].title}</h2>
          {sub ? <p>{sub}</p> : null}
        </header>
        <div className="widget-body" ref={body}>
          {box ? <Body width={box.width} height={height} fit={fit} /> : null}
        </div>
      </div>
      {children}
    </section>
  )
}
