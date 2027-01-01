import { useMemo, useState } from 'react'
import { Panel } from '../ui'
import { Columns, Spark } from './charts'
import { decimal, eventGroups, eventName, keyText, number, pageName, percent, pulse, rank, scrollDepth, series, showDay } from './data'
import { Change, EventTimeline, NotRecorded, PageFrame, Quiet, RankingTable } from './parts'
import { useAnalytics } from './useAnalytics'
import { latest } from './useTimeline'

/* series() counts visits by day, and an event has a day too. */
const perDay = (now, events, grain) => series({ ...now, visits: events, views: [] }, grain)

export default function Engagement() {
  const { model, now, prev } = useAnalytics()
  const [kind, setKind] = useState(null)
  const grain = now.days > 31 ? 'week' : 'day'
  const actions = useMemo(() => now.events.filter((e) => e.name !== 'scroll_depth'), [now])
  const list = useMemo(() => eventGroups(now.events, now.visits, prev), [now, prev])
  const picked = list.some((x) => x.name === kind) ? kind : null
  const shown = useMemo(() => (picked ? actions.filter((e) => e.name === picked) : actions), [actions, picked])
  const trend = useMemo(() => perDay(now, shown, grain), [now, shown, grain])
  const lines = useMemo(() => new Map(list.map((x) => [x.name, pulse(actions.filter((e) => e.name === x.name), now)])), [list, now, actions])
  const active = now.visits.filter((v) => v.events).length
  const depth = useMemo(() => scrollDepth(now.events), [now])
  const what = picked ? eventName(picked).toLowerCase() : 'interactions'
  return (
    <PageFrame id="engagement" sub="What people do once they are here" exports={['events']}>
      <div className="an-engage">
        <section className="an-actions" aria-label="Interactions">
          <p className="an-lede"><strong>{percent(now.visits.length ? (active / now.visits.length) * 100 : null)}</strong> of visits did more than read</p>
          {list.length ? (
            <ol>{list.map((x) => (
              <li key={x.name}><button type="button" aria-pressed={picked === x.name} onClick={() => setKind(picked === x.name ? null : x.name)}>
                <span className="name"><strong>{x.title}</strong><small>{decimal(x.per100)} per 100 visits</small></span><Spark values={lines.get(x.name)} /><span className="n">{number(x.count)}{x.was === null ? null : <Change now={x.count} then={x.was} />}</span>
              </button></li>
            ))}</ol>
          ) : <Quiet>No interactions in this period.</Quiet>}
          {model.has.events ? null : <NotRecorded what="Most interactions are">Only project links are counted today. Resume downloads, contact buttons, GitHub and other links, menu use and scroll depth start with the tracking update.</NotRecorded>}
        </section>
        <div className="an-main-col">
          <Panel title={picked ? eventName(picked) : 'All interactions'} sub={`Per ${grain}`}>
            {shown.length ? <Columns label={`${what} per ${grain}`} unit={what} height={190} every={Math.ceil(trend.length / 6)} items={trend.map((d) => ({ key: d.key, label: `${keyText(d.key, grain)}${d.part ? ' (part)' : ''}`, tick: showDay(d.key), value: d.visits }))} /> : <Quiet>Nothing to draw.</Quiet>}
          </Panel>
          <div className="an-duo">
            <Panel title="What they selected"><RankingTable label="What was selected" unit="times" items={rank(shown, (e) => e.label || eventName(e.name))} most={6} empty="Nothing in this period." /></Panel>
            <Panel title="Where it happened"><RankingTable label="Pages with interactions" unit="times" items={rank(shown, (e) => e.path)} name={(x) => pageName(x.name)} most={6} empty="Nothing in this period." /></Panel>
          </div>
        </div>
      </div>
      <Panel title="How far down people read" sub="Share of pageviews that reached each point of the page">
        {!model.has.scroll ? <NotRecorded what="Scroll depth is" /> : depth.count ? (
          <ol className="an-depth">{depth.steps.map((s) => <li key={s.at} style={{ '--w': `${s.share}%` }}><span>{s.at === 100 ? 'The end' : `${s.at}% down`}</span><i><i /></i><strong>{percent(s.share)}</strong></li>)}</ol>
        ) : <Quiet>No scroll depth in this period.</Quiet>}
      </Panel>
      <Panel title="Latest" sub={picked ? `Only ${what}` : 'Every interaction, newest first'}><EventTimeline items={latest([], shown, 14)} /></Panel>
    </PageFrame>
  )
}
