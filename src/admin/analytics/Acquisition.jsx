import { useMemo, useState } from 'react'
import { Panel } from '../ui'
import { DistributionChart, Spark, TrafficChart } from './charts'
import { decimal, groups, number, percent, rank, series } from './data'
import { Change, NotRecorded, PageFrame, Quiet, RankingTable, ReportTable } from './parts'
import { useAnalytics } from './useAnalytics'

const only = (s, key, name) => ({ ...s, visits: s.visits.filter((v) => v[key] === name), views: [] })

export default function Acquisition() {
  const { model, now, prev, filters, setView } = useAnalytics()
  const [channel, setChannel] = useState(null)
  const [pair, setPair] = useState([])
  const channels = useMemo(() => rank(now.visits, (v) => v.channel), [now])
  const sources = useMemo(() => groups(now, (v) => v.source, prev), [now, prev])
  const picked = channels.some((c) => c.name === channel) ? channel : null
  const inChannel = useMemo(() => (picked ? { ...now, visits: now.visits.filter((v) => v.channel === picked) } : now), [now, picked])
  const grain = now.days > 31 ? 'week' : 'day'
  const six = sources.slice(0, 6)
  const lines = useMemo(() => new Map(sources.slice(0, 6).map((x) => [x.name, series(only(now, 'source', x.name), grain).map((d) => d.visits)])), [sources, now, grain])
  const top = Math.max(1, ...[...lines.values()].flat())
  const [a, b] = [pair[0], pair[1]].map((n, i) => sources.find((s) => s.name === n) ?? sources.filter((s) => s.name !== pair[1 - i])[i ? (pair[0] ? 0 : 1) : 0])
  const choose = (i) => (e) => setPair(i ? [a.name, e.target.value] : [e.target.value, b.name])
  return (
    <PageFrame id="acquisition" sub="Where visits start, and which places send people who look around" exports={['channels', 'sources', 'campaigns']}>
      <section className="panel an-channels" aria-label="Channels">
        {channels.length ? <DistributionChart items={channels} label="Visits by channel" picked={picked} onPick={(n) => setChannel(n === picked ? null : n)} /> : <Quiet />}
        {picked ? (
          <div className="an-duo">
            <div><h3>{picked}: sites</h3><RankingTable label="Sources in this channel" items={rank(inChannel.visits, (v) => v.host ?? v.utmSource ?? 'No referring site')} most={5} /></div>
            <div><h3>{picked}: first page</h3><RankingTable label="First pages from this channel" items={rank(inChannel.visits, (v) => v.pages[0].path)} most={5} /></div>
          </div>
        ) : <p className="an-hint">Select a channel to see its sites and the pages it leads to.</p>}
      </section>
      <section aria-label="Sources over time" className="an-multiples">
        {six.map((s) => (
          <button key={s.name} type="button" className="panel" aria-pressed={filters.source === s.name} onClick={() => setView({ filters: { ...filters, source: filters.source === s.name ? '' : s.name } })}>
            <span className="an-label">{s.name}</span><strong>{number(s.visits)}</strong>{s.was === null ? null : <Change now={s.visits} then={s.was} />}
            <Spark values={lines.get(s.name)} top={top} label={`${s.name} per ${grain}`} />
          </button>
        ))}
      </section>
      {six.length ? <p className="an-hint">All drawn to the same scale. Select one to filter every analytics page by it.</p> : null}
      {a && b ? (
        <Panel title="Compare two sources" action={<div className="an-versus"><select aria-label="First source" value={a.name} onChange={choose(0)}>{sources.filter((s) => s !== b).map((s) => <option key={s.name}>{s.name}</option>)}</select><span>and</span><select aria-label="Second source" value={b.name} onChange={choose(1)}>{sources.filter((s) => s !== a).map((s) => <option key={s.name}>{s.name}</option>)}</select></div>}>
          <div className="an-compare2">
            <TrafficChart data={series(only(now, 'source', a.name), grain)} previous={series(only(now, 'source', b.name), grain)} names={[a.name, b.name]} grain={grain} height={230} />
            <table>
              <thead><tr><td /><th scope="col">{a.name}</th><th scope="col">{b.name}</th></tr></thead>
              <tbody>{[['Visits', 'visits', number], ['Pages a visit', 'pagesPerVisit', decimal], ['One page only', 'onePage', percent], ['Returning', 'returning', percent], ['Interactions per 100', 'interactions', decimal]].map(([label, k, f]) => <tr key={k}><th scope="row">{label}</th><td data-best={a[k] > b[k] === (k !== 'onePage') && a[k] !== b[k] ? '' : undefined}>{f(a[k])}</td><td data-best={b[k] > a[k] === (k !== 'onePage') && a[k] !== b[k] ? '' : undefined}>{f(b[k])}</td></tr>)}</tbody>
            </table>
          </div>
        </Panel>
      ) : null}
      <Panel title="Every source" sub="Referring sites and direct visits"><ReportTable kind="sources" /></Panel>
      <Panel title="Campaigns" sub="Links you tagged with utm_campaign">
        {model.has.campaign ? <ReportTable kind="campaigns" /> : <NotRecorded what="Campaign tags are">Once the tracking update is in place, a link such as <code>?utm_source=linkedin&amp;utm_campaign=launch</code> shows up here by name.</NotRecorded>}
      </Panel>
      <p className="an-note">“Direct” means no site was named: a typed address, a bookmark, a PDF, or an app that hides where the link was.</p>
    </PageFrame>
  )
}
