import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Download, RefreshCw } from 'lucide-react'
import { DEGRADED_MS, POLL_INTERVAL_MS } from '../hooks/useSystemHealth'
import { activity, headline, latest, nameOf, of, overview, runs, SERVICES, stateText, stats, toCsv } from './healthChecks'
import { Bars, Clock, History } from './ObservatoryCharts'
import Topology, { Mark } from './Topology'
import { PageHead } from './ui'
import { runChecks, setAuto, useObservatory } from './useObservatory'
import './observatory.css'

const ms = (n) => (n === null ? 'No data' : `${n} ms`)

function RunButton({ busy }) {
  const [done, setDone] = useState(false)
  const timer = useRef(null)
  const run = async () => {
    if (busy.length) return
    clearTimeout(timer.current)
    setDone(false)
    await runChecks()
    setDone(true)
    timer.current = setTimeout(() => setDone(false), 2400)
  }
  const state = busy.length ? 'busy' : done ? 'done' : 'idle'
  const Icon = state === 'done' ? Check : RefreshCw
  return (
    <button type="button" className="btn primary so-run" data-state={state} aria-disabled={busy.length > 0} onClick={run}>
      <Icon aria-hidden />{state === 'busy' ? `Checking, ${busy.length} left` : state === 'done' ? 'Checks complete' : 'Run checks'}
    </button>
  )
}

/** One tick per recent run: full when everything was operational, half when something was slow, hollow when something failed. */
function Ticks({ checks }) {
  const list = runs(checks).filter((r) => r.list.some((c) => c.status !== 'not_configured')).slice(-40)
  const worst = (r) => (r.list.some((c) => c.status === 'down') ? 'down' : r.list.some((c) => c.status === 'degraded') ? 'degraded' : 'operational')
  return <div className="so-ticks" aria-hidden>{Array.from({ length: 40 }, (_, i) => <i key={i} data-status={list[i - (40 - list.length)] ? worst(list[i - (40 - list.length)]) : undefined} />)}</div>
}

function Details({ s, checks, busy }) {
  const mine = of(checks, s.id)
  const c = mine.at(-1)
  const x = stats(mine)
  const facts = [
    ['Last checked', c ? <Clock t={c.t} /> : 'Not yet'],
    ['Last successful check', x.lastGood ? <Clock t={x.lastGood} /> : 'None yet'],
    ['Error rate', x.errorRate === null ? 'No data' : `${x.errorRate}%, ${x.failed} of ${x.total} checks`],
    ['Fastest', ms(x.fastest)],
    ['Typical', ms(x.typical)],
    ['Slowest', ms(x.slowest)],
  ]
  return (
    <div className="so-detail">
      <div>
        {c?.error ? <p className="so-error" role="alert">{c.error}</p> : null}
        <h3>Response time</h3>
        <History checks={mine} ids={[s.id]} height={180} />
      </div>
      <div>
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p>{s.how}{s.id === 'website' ? ` at ${window.location.host}` : ''}. Over {DEGRADED_MS} ms counts as slow.</p>
        <button type="button" className="btn small" aria-disabled={busy} onClick={() => { if (!busy) runChecks([s.id]) }}><RefreshCw aria-hidden />{busy ? 'Checking' : <>Check {s.name.toLowerCase() === 'backend api' ? 'the API' : s.name.toLowerCase()} now</>}</button>
      </div>
    </div>
  )
}

export default function Observatory() {
  const { checks, busy, started, auto } = useObservatory()
  const [open, setOpen] = useState(null)
  const [focus, setFocus] = useState(null)
  const [changes, setChanges] = useState(false)
  const now = useMemo(() => latest(checks), [checks])
  const o = useMemo(() => overview(checks), [checks])
  const log = useMemo(() => activity(checks), [checks])
  const shownLog = (changes ? log.filter((a) => a.kind === 'Change') : log).slice(0, 12)
  const last = checks.at(-1)
  const lastGood = checks.findLast((c) => c.status === 'operational' || c.status === 'degraded')
  const connected = SERVICES.filter(({ id }) => now[id] && now[id].status !== 'not_configured').map((s) => s.id)

  const showDetails = (id) => {
    setOpen(id)
    const row = document.getElementById(`so-row-${id}`)
    row.focus({ preventScroll: true })
    /* Once the panel has opened: framer-motion puts the scroll position back while it measures, which would stop this. */
    setTimeout(() => {
      row.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches || row.closest('[data-motion="reduced"]') ? 'auto' : 'smooth' })
    }, 280)
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(checks)], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: 'health-checks.csv' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="so">
      <PageHead title="System Health" sub="Infrastructure monitoring / Live diagnostics">
        <span className="so-last">Last checked {last ? <Clock t={last.t} /> : 'never'}</span>
        <RunButton busy={busy} />
      </PageHead>

      <section className="so-overview" aria-label="Health overview">
        <div className="so-score">
          <p><strong>{o.score ?? 'No data'}</strong>{o.score === null ? null : <span>of 100</span>}</p>
          <Ticks checks={checks} />
          <div role="status"><h2>{headline(o)}</h2></div>
          <p className="so-note">{o.total ? `Health score: the share of the last ${o.total} checks that came back operational.` : 'The health score appears after the first check.'}</p>
        </div>
        <dl>
          <div>
            <dt>Operational services</dt>
            <dd>{o.connected ? <>{o.operational}<span>of {o.connected}</span></> : 'No data'}</dd>
            <dd className="so-row-marks" aria-hidden>{SERVICES.map((s) => <Mark key={s.id} status={now[s.id]?.status} />)}</dd>
            <dd className="so-note">{o.unconnected ? `${o.unconnected} not connected, so not counted` : 'All five are connected'}</dd>
          </div>
          <div>
            <dt>Average response time</dt>
            <dd>{o.average === null ? 'No data' : <>{o.average}<span>ms</span></>}</dd>
            <dd className="so-note">{o.slowest ? `${nameOf(o.slowest.service)} is slowest at ${o.slowest.ms} ms` : 'Nothing has answered yet'}</dd>
          </div>
          <div>
            <dt>Error rate</dt>
            <dd>{o.errorRate === null ? 'No data' : <>{o.errorRate}<span>%</span></>}</dd>
            <dd className="so-note">{o.total ? `${o.failed} of ${o.total} checks failed` : 'No checks yet'}{lastGood ? <>. Last success <Clock t={lastGood.t} /></> : null}</dd>
          </div>
        </dl>
      </section>

      <section className="so-topology" aria-labelledby="so-map-title">
        <header><h2 id="so-map-title">Topology</h2><p>Each ring fills towards {DEGRADED_MS} ms, where a service counts as slow. Select one for its diagnostics.</p></header>
        <Topology now={now} busy={busy} started={started} open={open} onOpen={showDetails} />
      </section>

      <section aria-labelledby="so-services-title">
        <header><h2 id="so-services-title">Service diagnostics</h2></header>
        <ul className="so-services">
          {SERVICES.map((s) => {
            const c = now[s.id]
            const checking = busy.includes(s.id)
            const mine = of(checks, s.id).filter((r) => r.status !== 'not_configured')
            return (
              <li key={s.id} data-open={open === s.id || undefined}>
                <button type="button" id={`so-row-${s.id}`} className="so-service" aria-expanded={open === s.id} aria-controls={`so-${s.id}`} onClick={() => setOpen(open === s.id ? null : s.id)}>
                  <s.icon aria-hidden />
                  <span className="so-name"><strong>{s.name}</strong><span>{s.about}</span></span>
                  <Bars checks={mine} label={mine.length ? `Last ${Math.min(24, mine.length)} response times` : 'No response times yet'} />
                  <span className="so-ms">{c?.ms != null ? `${c.ms} ms` : 'No time'}</span>
                  <span className="so-state" data-busy={checking || undefined}><Mark status={c?.status} />{stateText(c, checking)}</span>
                  <ChevronDown className="so-chevron" aria-hidden />
                </button>
                <div id={`so-${s.id}`} role="region" aria-labelledby={`so-row-${s.id}`}>
                  <AnimatePresence initial={false}>
                    {open === s.id ? (
                      <motion.div key="d" className="so-fold" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}>
                        <Details s={s} checks={checks} busy={checking} />
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="so-deep">
        <section aria-labelledby="so-history-title">
          <header><h2 id="so-history-title">Response-time history</h2><p>In milliseconds. A cross marks a failed check.</p></header>
          <div className="so-legend" role="group" aria-label="Highlight a service">
            {connected.map((id) => (
              <button key={id} type="button" aria-pressed={focus === id} onClick={() => setFocus(focus === id ? null : id)}>
                <svg viewBox="0 0 24 6" aria-hidden><g data-line={SERVICES.findIndex((s) => s.id === id)}><path d="M0 3H24" /></g></svg>{nameOf(id)}
              </button>
            ))}
          </div>
          <History checks={checks} ids={connected} focus={connected.includes(focus) ? focus : null} />
        </section>
        <section aria-labelledby="so-log-title">
          <header>
            <h2 id="so-log-title">Recent activity</h2>
            <button type="button" className="btn small" aria-pressed={changes} onClick={() => setChanges(!changes)}>Changes only</button>
          </header>
          {shownLog.length ? (
            <ol className="so-log">{shownLog.map((a) => <li key={a.id} data-kind={a.kind}><Clock t={a.t} /><span>{a.text}{a.detail ? <small>{a.detail}</small> : null}</span><span>{a.kind}</span></li>)}</ol>
          ) : <p className="so-note">{changes ? 'No service has changed state since you opened the admin.' : 'Checks appear here as they finish.'}</p>}
        </section>
      </div>

      <footer className="so-foot">
        <p><strong>Live measurements.</strong> Timed from this browser since you opened the admin. Nothing on this page is sample data.</p>
        <label className="switch"><span>Check every {POLL_INTERVAL_MS / 1000} seconds</span><input type="checkbox" role="switch" checked={auto} onChange={(e) => setAuto(e.target.checked)} /></label>
        <button type="button" className="btn" disabled={!checks.length} onClick={download}><Download aria-hidden />Export CSV</button>
      </footer>
    </div>
  )
}
