import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { Panel, Segmented } from '../ui'
import { Clock, Columns, TrafficChart } from './charts'
import { addDays, clock, keyText, MEASURES, number, pageName, rank, series, showDay, slice, totals } from './data'
import { AnalyticsDataTable, MetricCard, Metrics, PageFrame, RankingTable } from './parts'
import { useAnalytics } from './useAnalytics'

const hourText = (h) => new Date(2026, 0, 1, h).toLocaleTimeString('en-CA', { hour: 'numeric' })

function DayDetail({ day, onClose }) {
  const { model, filters } = useAnalytics()
  const s = useMemo(() => slice(model, { from: day, to: day }, filters), [model, filters, day])
  const hours = Array(24).fill(0)
  for (const v of s.visits) hours[new Date(v.start).getHours()] += 1
  return (
    <Panel className="an-day" title={showDay(day, { weekday: 'long', month: 'long', day: 'numeric' })} sub={`${number(s.visits.length)} visits, ${number(totals(s).visitors)} visitors, ${number(s.views.length)} pageviews`} action={<button type="button" className="icon-btn" aria-label="Close this day" onClick={onClose}><X /></button>}>
      <div className="an-day-in">
        <Columns label="Visits by hour" height={130} every={6} items={hours.map((value, h) => ({ key: h, label: hourText(h), value }))} />
        <div><RankingTable label="Pages that day" items={rank(s.views, (v) => v.path)} name={(x) => pageName(x.name)} most={4} unit="pageviews" /></div>
        <div><RankingTable label="Sources that day" items={rank(s.visits, (v) => v.source)} most={4} /></div>
      </div>
    </Panel>
  )
}

export default function Traffic() {
  const { model, now, prev, range, filters, setView } = useAnalytics()
  const [measure, setMeasure] = useState('visits')
  const [grain, setGrain] = useState('day')
  const [as, setAs] = useState('graph')
  const [day, setDay] = useState(null)
  const [t, p] = useMemo(() => [totals(now), prev && totals(prev)], [now, prev])
  const [rows, was] = useMemo(() => [series(now, grain), prev && series(prev, grain)], [now, prev, grain])
  const days = useMemo(() => series(now), [now])
  const peaks = [...days].sort((a, b) => b[measure] - a[measure]).slice(0, 5).filter((d) => d[measure])
  const grid = useMemo(() => clock(now.visits), [now])
  /* Everything loaded, whatever the dates above say. */
  const months = useMemo(() => series(slice(model, { from: model.first ?? range.from, to: range.to > (model.views.at(-1)?.day ?? '') ? range.to : model.views.at(-1).day }, filters), 'month'), [model, filters, range.from, range.to])
  const monthEnd = (key) => addDays(`${addDays(key, 32).slice(0, 7)}-01`, -1)
  const shownDay = day >= now.from && day <= now.to ? day : null
  const table = rows.map((r, i) => ({ ...r, was: was?.[i]?.[measure] ?? null }))
  return (
    <PageFrame id="traffic" sub="How many people come, and when" exports={['days', 'weeks', 'months']}>
      <section className="panel an-stage" aria-label="Traffic over time">
        <Metrics>
          {Object.entries(MEASURES).map(([k, label]) => <MetricCard key={k} label={label} value={number(t[k])} now={t[k]} then={p?.[k]} picked={measure === k} onPick={() => setMeasure(k)} />)}
          <MetricCard label="Average a day" value={t.perDay < 10 ? t.perDay.toFixed(1) : number(t.perDay)} note="visits" />
        </Metrics>
        <div className="an-stage-tools">
          <Segmented label="Group by" value={grain} onChange={setGrain} options={[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']]} />
          <Segmented label="View as" value={as} onChange={setAs} options={[['graph', 'Graph'], ['table', 'Table']]} />
        </div>
        {as === 'graph' ? (
          <>
            <TrafficChart data={rows} previous={was} measure={measure} grain={grain} height={340} picked={grain === 'day' ? shownDay : null} onPick={grain === 'day' ? setDay : undefined} />
            {grain === 'day' ? <p className="an-hint">Select a day in the graph to look inside it.</p> : rows.some((r) => r.part) ? <p className="an-hint">The first or last {grain} is not a full one, so it reads low.</p> : null}
          </>
        ) : (
          <AnalyticsDataTable
            key={grain} caption="Traffic over time" start={{ key: 'key', down: true }} most={14} rows={table} nameOf={(r) => keyText(r.key, grain)}
            columns={[{ key: 'key', label: grain[0].toUpperCase() + grain.slice(1) }, { key: 'visits', label: 'Visits', format: number }, { key: 'visitors', label: 'Visitors', format: number }, { key: 'views', label: 'Pageviews', format: number }, ...(was ? [{ key: 'was', label: `${MEASURES[measure]} before`, format: number }] : [])]}
          />
        )}
      </section>
      {shownDay ? <DayDetail day={shownDay} onClose={() => setDay(null)} /> : null}
      <div className="an-duo rev">
        <Panel title="Busiest days" sub={`By ${MEASURES[measure].toLowerCase()}`}>
          <ol className="an-peaks">{peaks.map((d) => <li key={d.key}><button type="button" onClick={() => setDay(d.key)}><strong>{number(d[measure])}</strong><span>{showDay(d.key, { weekday: 'long' })}<small>{showDay(d.key)}</small></span><em>{t.perDay && measure === 'visits' ? `${(d.visits / t.perDay).toFixed(1)}x a usual day` : ''}</em></button></li>)}</ol>
        </Panel>
        <Panel title="When people visit" sub="In your own time zone"><Clock grid={grid} /></Panel>
      </div>
      <Panel title="Month by month" sub="Everything kept, up to 180 days. Select a month to look at it.">
        <Columns
          label="Visits by month" height={170} onPick={(key) => setView({ preset: 'custom', from: key < model.first ? model.first : key, to: monthEnd(key) })} picked={months.find((m) => (m.key < model.first ? model.first : m.key) === range.from)?.key}
          items={months.map((m) => ({ key: m.key, label: `${showDay(m.key, { month: 'long', year: 'numeric' })}${m.part ? ' (part)' : ''}`, tick: showDay(m.key, { month: 'short' }), value: m.visits }))}
        />
      </Panel>
    </PageFrame>
  )
}
