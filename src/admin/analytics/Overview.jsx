import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Board from '../Board'
import { Segmented } from '../ui'
import { Clock, DistributionChart, TrafficChart } from './charts'
import { against, change, clock, insights, MEASURES, number, percent, rank, series, totals } from './data'
import { pathOf } from './nav'
import { EventTimeline, MetricCard, Metrics, PageFrame, PageLabel, Quiet, RankingTable } from './parts'
import { useAnalytics } from './useAnalytics'
import { useTimeline } from './useTimeline'

function Figures() {
  const { now, prev } = useAnalytics()
  const [t, p] = useMemo(() => [totals(now), prev && totals(prev)], [now, prev])
  const growth = p ? change(t.visits, p.visits) : null
  return (
    <Metrics className="fill">
      <MetricCard label="Total visits" value={number(t.visits)} now={t.visits} then={p?.visits} />
      <MetricCard label="Unique visitors" value={number(t.visitors)} now={t.visitors} then={p?.visitors} />
      <MetricCard label="Pageviews" value={number(t.views)} now={t.views} then={p?.views} />
      <MetricCard label="Average a day" value={t.perDay < 10 ? t.perDay.toFixed(1) : number(t.perDay)} note="visits" />
      <MetricCard label="Growth" value={growth === null ? 'No data' : `${growth > 0 ? '+' : ''}${Math.round(growth)}%`} note="in visits" />
    </Metrics>
  )
}
function Trend({ width, height }) {
  const { now, prev } = useAnalytics()
  const [measure, setMeasure] = useState('visits')
  const grain = now.days > 120 ? 'week' : 'day'
  return (
    <div className="an-trend">
      <Segmented label="Show" value={measure} onChange={setMeasure} options={Object.entries(MEASURES)} />
      <TrafficChart data={series(now, grain)} previous={prev && series(prev, grain)} measure={measure} grain={grain} height={height ? Math.max(140, height - (width < 420 ? 100 : 82)) : 220} />
    </div>
  )
}
function Insights() {
  const { now, prev } = useAnalytics()
  const list = useMemo(() => insights(now, prev), [now, prev])
  if (!list.length) return <Quiet>Too few visits in this period to say anything reliable.</Quiet>
  return <ul className="an-insights">{list.map((x) => <li key={x.id}><Link to={pathOf(x.to)}><strong>{x.title}</strong><span>{x.note}</span><ArrowRight aria-hidden /></Link></li>)}</ul>
}
function useRank(from, key) {
  const { now, prev } = useAnalytics()
  return useMemo(() => against(rank(now[from], key), prev && rank(prev[from], key)), [now, prev, from, key])
}
const byPath = (v) => v.path
const bySource = (v) => v.source
const byDevice = (v) => v.device
const TopPages = ({ fit }) => <RankingTable items={useRank('views', byPath)} label="Top pages" unit="pageviews" most={fit(39)} name={(x) => <PageLabel path={x.name} />} />
const Sources = ({ fit }) => <RankingTable items={useRank('visits', bySource)} label="Sources" most={fit(39)} />
function Devices() {
  const items = useRank('visits', byDevice)
  if (!items.length) return <Quiet />
  return <div className="an-devices-mini"><p><strong>{percent(items[0].share)}</strong> {items[0].name.toLowerCase()}</p><DistributionChart items={items} label="Visits by device" /></div>
}
function When() {
  const { now } = useAnalytics()
  const grid = useMemo(() => clock(now.visits), [now])
  return now.visits.length ? <Clock grid={grid} /> : <Quiet />
}
const Activity = ({ fit }) => <EventTimeline items={useTimeline(fit(47, 30))} />

const BODIES = {
  'an-figures': { Body: Figures, bare: true }, 'an-traffic': { Body: Trend }, 'an-insights': { Body: Insights }, 'an-pages': { Body: TopPages },
  'an-sources': { Body: Sources }, 'an-devices': { Body: Devices }, 'an-clock': { Body: When }, 'an-activity': { Body: Activity },
}
export default function Overview() {
  return (
    <PageFrame id="" sub="Who visits your portfolio, and what they look at" exports={['days', 'pages', 'sources', 'devices']}>
      <Board bodies={BODIES} fixed="visits" title="Analytics" />
    </PageFrame>
  )
}
