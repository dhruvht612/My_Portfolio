import { useMemo } from 'react'
import { Panel } from '../ui'
import { Columns } from './charts'
import { cohorts, decimal, duration, frequency, keyText, number, percent, series, showDay, slice, totals } from './data'
import { MetricCard, Metrics, PageFrame, Quiet } from './parts'
import { useAnalytics } from './useAnalytics'

const LENGTHS = [['Under 30s', 0, 30], ['30s to 1m', 30, 60], ['1 to 3m', 60, 180], ['3 to 10m', 180, 600], ['Over 10m', 600, Infinity]]

export default function Audience() {
  const { model, now, prev, filters } = useAnalytics()
  const [t, p] = useMemo(() => [totals(now), prev && totals(prev)], [now, prev])
  const grain = now.days > 31 ? 'week' : 'day'
  const split = useMemo(() => {
    const [fresh, back] = [false, true].map((r) => series({ ...now, visits: now.visits.filter((v) => v.returning === r), views: [] }, grain))
    return fresh.map((d, i) => ({ key: d.key, label: `${keyText(d.key, grain)}${d.part ? ' (part)' : ''}`, tick: showDay(d.key), value: d.visits + back[i].visits, parts: [{ name: 'New', value: d.visits }, { name: 'Returning', value: back[i].visits }] }))
  }, [now, grain])
  const often = useMemo(() => frequency(now.visits), [now])
  const deep = now.visits.filter((v) => v.pages.length > 1)
  const lengths = LENGTHS.map(([label, a, b]) => ({ key: label, label, value: deep.filter((v) => { const s = (v.end - v.start) / 1000; return s >= a && s < b }).length }))
  const sizes = [1, 2, 3, 4, 5, 6].map((n) => ({ key: n, label: n === 6 ? '6 or more pages' : `${n} ${n === 1 ? 'page' : 'pages'}`, tick: n === 6 ? '6+' : n, value: now.visits.filter((v) => (n === 6 ? v.pages.length >= 6 : v.pages.length === n)).length }))
  /* Retention looks at every week kept, so only the filters apply. "Returning" would empty it, so that one is left out. */
  const weeks = useMemo(() => (model.first ? cohorts(slice(model, { from: model.first, to: model.visits.at(-1).day }, { ...filters, visitor: '' }).visits) : []), [model, filters])
  const back = t.returning ?? 0
  return (
    <PageFrame id="audience" sub="Whether people come back, and how long they stay" exports={['days', 'weeks', 'devices', 'countries']}>
      <section className="panel an-people" aria-label="New and returning">
        <div className="an-balance">
          <div style={{ flexGrow: Math.max(18, 100 - back) }}><strong>{t.visits ? percent(100 - back) : 'No data'}</strong><span>of visits are from new visitors</span></div>
          <div style={{ flexGrow: Math.max(18, back) }}><strong>{percent(t.returning)}</strong><span>from people who came back</span></div>
        </div>
        {split.length ? <Columns label={`New and returning visits per ${grain}`} parts={['New', 'Returning']} items={split} height={180} every={Math.ceil(split.length / 6)} /> : null}
      </section>
      <Metrics className="panel">
        <MetricCard label="Unique visitors" value={number(t.visitors)} now={t.visitors} then={p?.visitors} />
        <MetricCard label="Visits a visitor" value={decimal(t.visitors ? t.visits / t.visitors : null)} />
        <MetricCard label="Pages a visit" value={decimal(t.pagesPerVisit)} now={t.pagesPerVisit} then={p?.pagesPerVisit} />
        <MetricCard label="Typical time on site" value={duration(t.length)} now={t.length} then={p?.length} note="visits of 2+ pages" />
        <MetricCard label="One page only" value={percent(t.onePage)} now={t.onePage} then={p?.onePage} lowerIsBetter />
      </Metrics>
      <div className="an-trio">
        <Panel title="How often" sub="Visits each person made in this period"><Often items={often} /></Panel>
        <Panel title="How many pages" sub="Pages opened in a visit"><Columns label="Visits by pages opened" items={sizes} height={160} /></Panel>
        <Panel title="How long" sub="First page to last, visits of 2+ pages"><Columns label="Visits by length" items={lengths.map((x) => ({ ...x, tick: x.label.replace(' to ', '–').replace('Under ', '<').replace('Over ', '>') }))} height={160} /></Panel>
      </div>
      <Panel title="Who comes back" sub="Of the people first seen in a week, the share who visited again in each week after. All weeks kept, not only the dates above.">
        {weeks.length ? (
          <div className="an-table an-cohorts" tabIndex={0} role="region" aria-label="Weekly retention">
            <table>
              <thead><tr><th scope="col">First seen</th><th scope="col">People</th>{weeks[0].kept.map((_, i) => <th key={i} scope="col">+{i + 1} wk</th>)}</tr></thead>
              <tbody>{weeks.map((w) => <tr key={w.week}><th scope="row">{showDay(w.week)}</th><td>{number(w.size)}</td>{w.kept.map((k, i) => <td key={i} className={k === null ? 'none' : 'cell'} style={k === null ? undefined : { '--k': Math.min(1, k / 40) }} data-deep={k > 22 ? '' : undefined}>{k === null ? <span className="sr-only">Not over yet</span> : percent(k)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ) : <Quiet>This needs at least one full week of visits.</Quiet>}
      </Panel>
      <p className="an-note">A visitor is one browser. Someone on a phone and a computer counts twice, and clearing browser data makes them new. Visits older than 180 days are not loaded, so a person last seen before then counts as new.</p>
    </PageFrame>
  )
}

function Often({ items }) {
  const all = items.reduce((n, x) => n + x.count, 0)
  if (!all) return <Quiet />
  return <ul className="an-often">{items.map((x) => <li key={x.name}><span>{x.name}</span><i><i style={{ width: `${(x.count / all) * 100}%` }} /></i><strong>{number(x.count)}</strong><em>{percent((x.count / all) * 100)}</em></li>)}</ul>
}
