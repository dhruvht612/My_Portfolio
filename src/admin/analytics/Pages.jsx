import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Panel, Segmented } from '../ui'
import { Spark, TrafficChart } from './charts'
import { around, decimal, duration, number, pageName, pageStats, percent, pulse, rank, series, totals } from './data'
import { MetricCard, Metrics, PageFrame, PageLabel, Quiet, ReportTable } from './parts'
import { useAnalytics } from './useAnalytics'

const RANKS = { views: 'Pageviews', entries: 'Entry', exits: 'Exit' }
const SAYS = { views: 'pageviews', entries: 'visits started here', exits: 'visits ended here' }
const only = (s, path) => ({ ...s, views: s.views.filter((v) => v.path === path), visits: s.visits.filter((v) => v.pages.some((p) => p.path === path)) })

function Flow({ visits, path }) {
  const { from, to } = useMemo(() => around(visits, path), [visits, path])
  const side = (title, list) => <div><h3>{title}</h3><ol>{list.slice(0, 5).map((x) => <li key={x.name} data-end={x.name.startsWith('/') ? undefined : ''}><i style={{ width: `${x.share}%` }} /><span>{x.name.startsWith('/') ? pageName(x.name) : x.name}</span><strong>{percent(x.share)}</strong></li>)}</ol></div>
  return <div className="an-flow">{side('Just before', from)}<p><strong>{pageName(path)}</strong></p>{side('Just after', to)}</div>
}

export default function Pages() {
  const { now, prev } = useAnalytics()
  const [params, setParams] = useSearchParams()
  const [by, setBy] = useState('views')
  const [other, setOther] = useState('')
  const pages = useMemo(() => pageStats(now), [now])
  const old = useMemo(() => prev && new Map(pageStats(prev).map((p) => [p.path, p])), [prev])
  const list = [...pages].sort((a, b) => b[by] - a[by])
  const top = Math.max(1, ...list.map((p) => p[by]))
  const page = pages.find((p) => p.path === params.get('page')) ?? pages[0]
  const rival = pages.find((p) => p.path === other && p !== page)
  const grain = now.days > 120 ? 'week' : 'day'
  const trends = useMemo(() => new Map(pages.map((p) => [p.path, pulse(now.views.filter((v) => v.path === p.path), now)])), [pages, now])
  const [mine, before] = useMemo(() => (page ? [only(now, page.path), prev && only(prev, page.path)] : []), [now, prev, page])
  const was = page && (old ? old.get(page.path) ?? { views: 0, visitors: 0, entries: 0, exits: 0, exitRate: null } : undefined)
  const pick = (path) => setParams({ page: path }, { replace: true, preventScrollReset: true })
  return (
    <PageFrame id="pages" sub="What people open, where they start and where they stop" exports={['pages']}>
      {page ? (
        <div className="an-master">
          <section className="panel an-pagelist" aria-label="Pages">
            <Segmented label="Rank by" value={by} onChange={setBy} options={Object.entries(RANKS)} />
            <ol>{list.map((p) => (
              <li key={p.path}><button type="button" aria-pressed={p === page} onClick={() => pick(p.path)}>
                <span className="name"><strong>{pageName(p.path)}</strong><small>{p.path}</small></span><Spark values={trends.get(p.path)} />
                <span className="n">{number(p[by])}</span><i className="under"><i style={{ width: `${(p[by] / top) * 100}%` }} /></i><span className="sr-only">{SAYS[by]}</span>
              </button></li>
            ))}</ol>
          </section>
          <section className="panel an-pagedetail" aria-labelledby="an-page">
            <header>
              <h2 id="an-page"><PageLabel path={page.path} /></h2>
              <label>Compare with <select value={rival ? other : ''} onChange={(e) => setOther(e.target.value)}><option value="">{prev ? 'Period before' : 'Nothing'}</option>{pages.filter((p) => p !== page).map((p) => <option key={p.path} value={p.path}>{pageName(p.path)}</option>)}</select></label>
            </header>
            <Metrics>
              {[['views', 'Pageviews'], ['visitors', 'Visitors'], ['entries', 'Visits started here'], ['exits', 'Visits ended here']].map(([k, label]) => (rival
                ? <MetricCard key={k} label={label} value={number(page[k])} note={`${number(rival[k])} for ${pageName(rival.path)}`} />
                : <MetricCard key={k} label={label} value={number(page[k])} now={page[k]} then={was?.[k]} lowerIsBetter={k === 'exits'} />))}
            </Metrics>
            <TrafficChart measure="views" grain={grain} height={230} data={series(mine, grain)} previous={rival ? series(only(now, rival.path), grain) : before && series(before, grain)} names={rival ? [pageName(page.path), pageName(rival.path)] : undefined} />
            <Flow visits={now.visits} path={page.path} />
          </section>
        </div>
      ) : <Quiet />}
      <Panel title="Every page" sub="Select a column to sort by it"><ReportTable kind="pages" idKey="path" picked={page?.path} onPick={pick} nameOf={(r) => <PageLabel path={r.path} />} /></Panel>
      <Journeys now={now} />
    </PageFrame>
  )
}

/** The commonest whole visits, page by page. */
function Journeys({ now }) {
  const paths = useMemo(() => rank(now.visits.filter((v) => v.pages.length > 1), (v) => v.pages.map((p) => p.path).filter((p, i, a) => p !== a[i - 1]).slice(0, 4).join(' > '), 6), [now])
  const t = useMemo(() => totals(now), [now])
  return (
    <Panel title="Common routes" sub={`The first four pages of visits that opened more than one. A visit opens ${decimal(t.pagesPerVisit)} pages, over ${duration(t.length)}.`}>
      {paths.length ? <ol className="an-routes">{paths.map((r) => <li key={r.name}><ol>{r.name.split(' > ').map((p, i) => <li key={i}>{pageName(p)}</li>)}</ol><span>{number(r.count)} visits</span></li>)}</ol> : <Quiet>No visit opened more than one page.</Quiet>}
    </Panel>
  )
}
