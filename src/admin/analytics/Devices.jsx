import { useMemo } from 'react'
import { Panel } from '../ui'
import { Columns } from './charts'
import { against, decimal, duration, groups, keyText, number, percent, rank, SCREENS, series, showDay } from './data'
import { Change, NotRecorded, PageFrame, Quiet, RankingTable } from './parts'
import { useAnalytics } from './useAnalytics'

const KINDS = ['Desktop', 'Mobile', 'Tablet']
const ROWS = [['Pages a visit', 'pagesPerVisit', decimal, 1], ['Time on site', 'length', duration, 1], ['One page only', 'onePage', percent, -1], ['Returning', 'returning', percent, 1], ['Interactions per 100 visits', 'interactions', decimal, 1]]

export default function Devices() {
  const { model, now, prev, filters, setView } = useAnalytics()
  const kinds = useMemo(() => { const all = groups(now, (v) => v.device, prev); return KINDS.map((k) => all.find((x) => x.name === k)).filter(Boolean) }, [now, prev])
  const names = kinds.map((k) => k.name)
  const grain = now.days > 31 ? 'week' : 'day'
  const time = useMemo(() => {
    const each = KINDS.map((k) => series({ ...now, visits: now.visits.filter((v) => v.device === k), views: [] }, grain))
    return each[0].map((d, i) => ({ key: d.key, label: `${keyText(d.key, grain)}${d.part ? ' (part)' : ''}`, tick: showDay(d.key), value: each.reduce((n, e) => n + e[i].visits, 0), parts: KINDS.map((name, k) => ({ name, value: each[k][i].visits })) }))
  }, [now, grain])
  const list = (key) => against(rank(now.visits, (v) => v[key]), prev && rank(prev.visits, (v) => v[key]))
  const screens = rank(now.visits, (v) => v.screen)
  return (
    <PageFrame id="devices" sub="What people use, and whether the site works as well on each" exports={['devices', 'browsers']}>
      <section className="an-frames" aria-label="Visits by device">
        {kinds.length ? kinds.map((k) => (
          <button key={k.name} type="button" className="an-frame" data-kind={k.name} aria-pressed={filters.device === k.name} onClick={() => setView({ filters: { ...filters, device: filters.device === k.name ? '' : k.name } })}>
            <span className="an-screen"><i style={{ height: `${k.share}%` }} /><strong>{percent(k.share)}</strong></span>
            <span className="foot"><b>{k.name}</b><span>{number(k.visits)} visits</span>{k.was === null ? null : <Change now={k.visits} then={k.was} />}</span>
          </button>
        )) : <Quiet />}
      </section>
      <p className="an-hint">Each screen is filled to its share of visits. Select one to filter every analytics page by it.</p>
      <Panel title="How the site does on each" sub="The best figure in each row is marked">
        {kinds.length ? (
          <div className="an-table an-versus-table" tabIndex={0} role="region" aria-label="Devices compared">
            <table>
              <thead><tr><td />{names.map((n) => <th key={n} scope="col">{n}</th>)}</tr></thead>
              <tbody>{ROWS.map(([label, key, format, way]) => {
                const values = kinds.map((k) => k[key]).filter((v) => v !== null)
                const best = kinds.length > 1 && values.length ? Math.max(...values.map((v) => v * way)) * way : null
                const top = Math.max(...values, 0.0001)
                return <tr key={key}><th scope="row">{label}</th>{kinds.map((k) => <td key={k.name} data-best={k[key] === best && best !== null ? '' : undefined}>{format(k[key])}{k[key] === best && best !== null ? <span className="sr-only"> (best)</span> : null}<i><i style={{ width: `${((k[key] ?? 0) / top) * 100}%` }} /></i></td>)}</tr>
              })}</tbody>
            </table>
          </div>
        ) : <Quiet />}
        {kinds.some((k) => k.visits < 20) ? <p className="an-note">{kinds.filter((k) => k.visits < 20).map((k) => k.name).join(' and ')} has fewer than 20 visits here, too few to judge by.</p> : null}
      </Panel>
      <Panel title="Over time"><Columns label={`Visits per ${grain} by device`} parts={KINDS} items={time} height={180} every={Math.ceil(time.length / 6)} /></Panel>
      <div className="an-trio">
        <Panel title="Browsers">{model.has.browser ? <RankingTable label="Browsers" items={list('browser')} /> : <NotRecorded what="Browsers are" />}</Panel>
        <Panel title="Operating systems">{model.has.os ? <RankingTable label="Operating systems" items={list('os')} /> : <NotRecorded what="Operating systems are" />}</Panel>
        <Panel title="Screen width" sub="In pixels, from each step up">{model.has.screen ? <Columns label="Visits by screen width" height={170} items={SCREENS.map((s) => ({ key: s, label: `${s} pixels`, tick: s.replace(/ to .*/, '').replace('Under ', '<').replace(' and over', '+'), value: screens.find((x) => x.name === s)?.count ?? 0 }))} /> : <NotRecorded what="Screen sizes are" />}</Panel>
      </div>
    </PageFrame>
  )
}
