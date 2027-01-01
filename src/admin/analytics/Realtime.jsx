import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import { Panel } from '../ui'
import { Columns, DistributionChart } from './charts'
import { live, minutes, number, pageName } from './data'
import { PageFrame, Quiet, RankingTable } from './parts'
import { useAnalytics } from './useAnalytics'
import { latest } from './useTimeline'

const ASK = 15_000
const HALF_HOUR = 30 * 60_000

export default function Realtime() {
  const { model, refresh } = useAnalytics()
  const [now, setNow] = useState(() => Date.now())
  const [paused, setPaused] = useState(false)
  /* The clock moves every 5 seconds so people drop off on time. The database is asked every 15, only
     while this tab is in view, and at once when you come back to it. */
  useEffect(() => {
    if (paused) return undefined
    const ask = () => { if (!document.hidden) { refresh(); setNow(Date.now()) } }
    ask()
    const asking = setInterval(ask, ASK)
    const tick = setInterval(() => setNow(Date.now()), 5000)
    document.addEventListener('visibilitychange', ask)
    return () => { clearInterval(asking); clearInterval(tick); document.removeEventListener('visibilitychange', ask) }
  }, [paused, refresh])

  const { here, pages, sources, devices } = useMemo(() => live(model, now), [model, now])
  const [views, events] = useMemo(() => [model.views, model.events].map((l) => l.filter((x) => now - x.at < HALF_HOUR && x.at <= now)), [model, now])
  const bars = useMemo(() => minutes(views, now), [views, now])
  const log = useMemo(() => latest(views, events, 14), [views, events])
  return (
    <PageFrame id="realtime" sub="People on the site now. Always live, so dates and filters do not apply here." live>
      <section className="panel an-now" aria-label="Right now">
        <div className="an-now-count">
          <span className="an-beat" data-on={!paused && here.length ? '' : undefined} aria-hidden />
          <strong aria-live="polite" aria-atomic="true">{number(here.length)}<span className="sr-only"> {here.length === 1 ? 'person' : 'people'} on the site</span></strong>
          <p>{here.length === 1 ? 'person' : 'people'} in the last 5 minutes</p>
          <button type="button" className="btn small" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? <Play aria-hidden /> : <Pause aria-hidden />}{paused ? 'Resume' : 'Pause'}</button>
        </div>
        <Columns label="Pageviews a minute, last 30 minutes" unit="pageviews" height={150} items={bars.map((value, i) => ({ key: i, value, label: i === 29 ? 'This minute' : `${29 - i} min ago`, tick: i === 0 ? '30 min ago' : i === 29 ? 'Now' : '' }))} />
      </section>
      <div className="an-live">
        <Panel title="As it happens" sub="Last 30 minutes" className="an-feed">
          {log.length ? (
            <ol><AnimatePresence initial={false}>{log.map((e) => (
              <motion.li key={e.id} layout="position" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} data-kind={e.kind}>
                <time dateTime={new Date(e.at).toISOString()}>{now - e.at < 60_000 ? 'now' : `${Math.floor((now - e.at) / 60_000)} min`}</time><i aria-hidden /><p><strong>{e.title}</strong><span>{e.detail}</span></p>
              </motion.li>
            ))}</AnimatePresence></ol>
          ) : <Quiet>No one has visited in the last 30 minutes. This page fills in by itself when they do.</Quiet>}
        </Panel>
        <div className="an-main-col">
          <Panel title="Pages open now"><RankingTable label="Pages open now" items={pages} name={(x) => pageName(x.name)} unit="people" empty="No page is open." /></Panel>
          <Panel title="Came from"><RankingTable label="Sources now" items={sources} unit="people" empty="No one is here." /></Panel>
          <Panel title="Using">{devices.length ? <DistributionChart items={devices} label="Devices now" /> : <Quiet>No one is here.</Quiet>}</Panel>
        </div>
      </div>
    </PageFrame>
  )
}
