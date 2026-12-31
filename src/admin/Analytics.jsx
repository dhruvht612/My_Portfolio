import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { trend } from './insights'
import { useStore } from './store'
import { Ago, Empty, Meter, PageHead, Panel, Segmented } from './ui'
import { bounceRate, byDay, count, deviceOf, liveVisitors, shares, sourceOf, within } from './visits'

const TrafficChart = lazy(() => import('./TrafficChart'))
const MEASURES = [['visits', 'Visits'], ['visitors', 'Visitors'], ['clicks', 'Project clicks']]
const options = (rows, key) => [...new Set(rows.map(key))].sort()

export default function Analytics() {
  const { db, failed, reload } = useStore()
  const [days, setDays] = useState(30)
  const [measure, setMeasure] = useState('visits')
  const [device, setDevice] = useState('')
  const [source, setSource] = useState('')

  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) reload(['visits']) }, 60_000)
    return () => clearInterval(id)
  }, [reload])

  const all = db.visits
  const rows = useMemo(() => all.filter((r) => (!device || deviceOf(r) === device) && (!source || sourceOf(r.referrer) === source)), [all, device, source])
  const now = within(rows, days)
  const visits = now.filter((r) => !r.project_clicked)
  const clicks = now.filter((r) => r.project_clicked)
  const series = byDay(rows, measure, all)
  const views = series.slice(-days)
  const change = trend(series, days)
  const bounce = bounceRate(visits)
  const titleOf = (id) => db.projects.find((p) => p.id === id)?.title ?? 'A deleted project'

  if (failed.visits) return <><PageHead title="Analytics" /><Empty title="Visits could not be loaded">{failed.visits} <button type="button" className="btn" onClick={() => reload(['visits'])}>Try again</button></Empty></>
  if (!all.length) return <><PageHead title="Analytics" /><Empty title="No visits recorded">Visits, top pages and devices appear here once page tracking has data.</Empty></>

  const download = () => {
    const url = URL.createObjectURL(new Blob([[`day,${measure}`, ...views.map((v) => `${v.day},${v.count}`)].join('\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `${measure}-${days}-days.csv` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const breakdown = (title, list, none = 'No visits in this period.') => (
    <Panel title={title}>
      {list.length ? <ul className="bars">{list.map(([name, pct, n]) => <li key={name}><span>{name}</span><span>{n}</span><Meter value={pct} label={`${pct}%`} /></li>)}</ul> : <p className="muted">{none}</p>}
    </Panel>
  )
  return (
    <>
      <PageHead title="Analytics" sub={`${liveVisitors(all)} on your site in the last 5 minutes`}>
        <button type="button" className="btn" onClick={download}><Download aria-hidden />Export CSV</button>
      </PageHead>
      <div className="toolbar">
        <Segmented label="Period" value={days} onChange={setDays} options={[[7, '7 days'], [14, '14 days'], [30, '30 days'], [90, '90 days']]} />
        <select aria-label="Device" value={device} onChange={(e) => setDevice(e.target.value)}><option value="">All devices</option>{options(all, deviceOf).map((d) => <option key={d}>{d}</option>)}</select>
        <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)}><option value="">All sources</option>{options(all, (r) => sourceOf(r.referrer)).map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      <div className="stack">
        <Panel title="Per day" action={<Segmented label="Measure" value={measure} onChange={setMeasure} options={MEASURES} />}>
          <dl className="figures">
            <div><dt>Visits</dt><dd>{count(now, 'visits')}</dd></div>
            <div><dt>Visitors</dt><dd>{count(now, 'visitors')}</dd></div>
            <div><dt>Project clicks</dt><dd>{clicks.length}</dd></div>
            <div><dt>Left after one page</dt><dd>{bounce === null ? 'No data' : `${bounce}%`}</dd></div>
            <div><dt>Messages</dt><dd>{within(db.messages.map((m) => ({ viewed_at: m.at })), days).length}</dd></div>
            <div><dt>Against previous {days} days</dt><dd>{change === null ? 'No data' : `${change > 0 ? '+' : ''}${change}%`}</dd></div>
          </dl>
          <Suspense fallback={<div className="skeleton" style={{ height: 280 }} />}><TrafficChart views={views} unit={measure === 'clicks' ? 'project clicks' : measure} height={260} /></Suspense>
        </Panel>
        <div className="cols three">
          {breakdown('Top pages', shares(visits, (r) => r.path))}
          {breakdown('Where visitors come from', shares(visits, (r) => sourceOf(r.referrer)))}
          {breakdown('Devices', shares(visits, deviceOf))}
        </div>
        <div className="cols">
          {breakdown('Projects opened', shares(clicks, (r) => titleOf(r.project_clicked)), 'No project was opened in this period.')}
          <Panel title="Latest visits">
            {now.length ? (
              <ul className="rows">{now.slice(0, 8).map((r, i) => <li key={`${r.viewed_at}${i}`} className="line"><span>{r.project_clicked ? `Opened ${titleOf(r.project_clicked)}` : r.path}<span className="muted">, {deviceOf(r).toLowerCase()}</span></span><Ago at={r.viewed_at} /></li>)}</ul>
            ) : <p className="muted">No visits in this period.</p>}
          </Panel>
        </div>
      </div>
    </>
  )
}
