import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, Play, RefreshCw, Square } from 'lucide-react'
import { early, median, onlineAfter, span, stateText, STOPS, stopOf, typical } from '../../api/_lib/pipeline'
import Timetable from './Timetable'
import { Mark } from './Topology'
import { Ago, Empty, PageHead, Segmented } from './ui'
import './releases.css'

const REASON = {
  rate_limited: (r) => `GitHub’s hourly limit is used up. Try again in ${Math.max(1, Math.ceil((r ?? 60) / 60))} min, or add GITHUB_TOKEN to the server settings.`,
  bad_token: () => 'GitHub rejected the token. Replace GITHUB_TOKEN.',
  not_found: () => 'GitHub has no such repository.',
  timeout: () => 'GitHub took too long to answer.',
  network: () => 'GitHub could not be reached.',
}
const MARK = { passed: 'operational', failed: 'down', running: 'degraded', cancelled: 'not_configured' }
const FILTERS = [['all', 'All'], ['live', 'Live site'], ['preview', 'Previews'], ['stopped', 'Stopped']]
const matches = { all: () => true, live: (r) => r.deployment?.live, preview: (r) => r.deployment && !r.deployment.live, stopped: (r) => r.result === 'failed' || r.result === 'cancelled' }
const when = (at) => new Date(at).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

function usePipeline() {
  const [state, setState] = useState({ busy: true })
  const load = useCallback(async () => {
    setState((s) => ({ ...s, busy: true }))
    try {
      const res = await fetch('/api/pipeline', { cache: 'no-store', signal: AbortSignal.timeout(30_000) })
      const body = /json/i.test(res.headers.get('content-type') ?? '') ? await res.json() : {}
      setState((s) => (body.runs ? { data: body } : { data: s.data, error: REASON[body.error]?.(body.retryAfter) ?? 'The pipeline data could not be loaded.' }))
    } catch {
      setState((s) => ({ data: s.data, error: 'The pipeline data could not be loaded.' }))
    }
  }, [])
  useEffect(() => {
    const first = setTimeout(load) /* one tick later, so StrictMode's double mount asks once */
    const id = setInterval(() => { if (!document.hidden) load() }, 60_000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [load])
  return { ...state, load }
}

/** Letters turn over like a station board when the text changes. */
function Flap({ children }) {
  return <span className="rl-flap"><span className="sr-only">{children}</span><span aria-hidden>{[...String(children)].map((c, i) => <i key={`${i}${c}`} style={{ '--i': i }}>{c === ' ' ? '\u00a0' : c}</i>)}</span></span>
}

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>

function Trip({ run, usual }) {
  const online = onlineAfter(run)
  const most = Math.max(...run.stops.map((s) => (s.to ?? s.from) - s.from), ...Object.values(usual).map((n) => n ?? 0), 1)
  return (
    <div className="rl-trip">
      <div className="rl-trip-head">
        <p><Flap>{`Run ${run.number}`}</Flap><Flap>{run.seconds === null ? 'Running' : span(run.seconds)}</Flap></p>
        <h3>{run.title}</h3>
        <p className="rl-note"><Mark status={MARK[run.result]} />{stateText(run)}, {when(run.at)}, on {run.branch}</p>
        <p className="rl-links">
          <Out href={run.url}>Run on GitHub</Out>
          {run.deployment?.url ? <Out href={run.deployment.url}>{run.deployment.live ? 'This release' : 'Preview site'}</Out> : null}
        </p>
      </div>
      <ol>
        {STOPS.map(({ key, name, about }) => {
          const s = run.stops.find((x) => x.key === key)
          const took = s && s.to !== null ? s.to - s.from : null
          return (
            <li key={key} data-result={s?.result ?? 'none'}>
              <span><strong>{name}</strong><code>{about}</code></span>
              <span className="rl-gauge" aria-hidden>{took !== null ? <i style={{ width: `${(100 * took) / most}%` }} /> : null}{usual[key] !== null ? <b style={{ left: `${(100 * usual[key]) / most}%` }} /> : null}</span>
              <span className="rl-took">{!s ? 'Not reached' : s.result === 'running' ? 'Now' : `${s.result === 'failed' ? 'Failed, ' : s.result === 'cancelled' ? 'Cancelled, ' : ''}${took} s`}</span>
              <span className="rl-usual">{usual[key] === null ? '' : `usually ${usual[key]} s`}</span>
            </li>
          )
        })}
        <li data-result={online === null ? 'none' : 'passed'}><span><strong>Online</strong><code>Vercel</code></span><span /><span className="rl-took">{online !== null ? `after ${span(online)}` : run.deployment?.result === 'passed' ? 'Before this run' : run.deployment?.result === 'failed' ? 'Failed' : 'Not deployed'}</span><span className="rl-usual">{run.deployment ? (run.deployment.live ? 'live site' : 'preview') : ''}</span></li>
      </ol>
    </div>
  )
}

export default function Releases() {
  const { data, error, busy, load } = usePipeline()
  const [picked, setPicked] = useState(null)
  const [filter, setFilter] = useState('all')
  const [replay, setReplay] = useState(false)
  const stop = useCallback(() => setReplay(false), [])
  const select = useCallback((id) => { setReplay(false); setPicked(id) }, [])

  const head = (
    <PageHead title="CI/CD" sub="Every change, from push to online">
      {data ? <span className="rl-note">{data.stale ? 'Saved copy, updated' : 'Updated'} <Ago at={data.fetchedAt} /></span> : null}
      <button type="button" className="btn" aria-disabled={busy} onClick={() => { if (!busy) load() }}><RefreshCw aria-hidden className={busy ? 'turning' : ''} />{busy ? 'Loading' : 'Refresh'}</button>
    </PageHead>
  )
  if (!data) return <div className="rl">{head}{error ? <Empty title="No runs to show">{error}</Empty> : <div className="skeleton rl-wait" role="status"><span className="sr-only">Loading runs</span></div>}</div>
  if (!data.runs.length) return <div className="rl">{head}<Empty title="No runs yet">Runs appear here after your first push to GitHub.</Empty></div>

  const { runs } = data
  const run = runs.find((r) => r.id === picked) ?? runs[0]
  const usual = typical(runs)
  const live = runs.filter((r) => r.deployment?.live && r.deployment.result === 'passed').sort((a, b) => Date.parse(b.deployment.at) - Date.parse(a.deployment.at))[0]
  const slowest = STOPS.reduce((a, s) => ((usual[s.key] ?? -1) > (usual[a.key] ?? -1) ? s : a))
  const ahead = early(runs)
  const board = runs.filter(matches[filter])

  return (
    <div className="rl">
      {head}
      {error ? <p className="rl-error" role="alert">{error} Showing what was loaded before.</p> : null}

      {live ? (
        <section className="rl-live" aria-label="Latest release">
          <p>Latest release</p>
          <h2>{live.title}</h2>
          <p className="rl-note">Released <Ago at={live.deployment.at} /> from commit {live.sha}{onlineAfter(live) !== null ? `, ${span(onlineAfter(live))} after the push` : ''}</p>
        </section>
      ) : null}

      <section aria-labelledby="rl-time">
        <header>
          <div><h2 id="rl-time">Timetable</h2><p>Each line is one run, in seconds after the push. Steeper is quicker. A cross is where it stopped.</p></div>
          <button type="button" className="btn" disabled={!run.stops.length} onClick={() => setReplay(!replay)}>{replay ? <Square aria-hidden /> : <Play aria-hidden />}{replay ? 'Stop' : `Replay run ${run.number}`}</button>
        </header>
        <Timetable runs={runs} selected={run.id} onSelect={select} replay={replay} onReplayEnd={stop} />
        <Trip run={run} usual={usual} />
      </section>

      {ahead.count ? (
        <aside className="rl-signal" aria-label="Releases do not wait for checks">
          <h2>Releases go online before their checks finish</h2>
          <p>{ahead.count} of the last {ahead.of} did. A change that fails its checks on main would already be in front of visitors. Vercel can hold a release until GitHub’s checks pass.</p>
          <Out href="https://vercel.com/docs/deployment-checks">How to hold releases</Out>
        </aside>
      ) : null}

      <section aria-labelledby="rl-board">
        <header>
          <div><h2 id="rl-board">Departures</h2><p>The last {runs.length} runs. Select one to put it on the timetable.</p></div>
          <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
        </header>
        {board.length ? (
          <ul className="rl-board">
            {board.map((r) => (
              <li key={r.id}>
                <button type="button" aria-pressed={r.id === run.id} onClick={() => select(r.id)}>
                  <time dateTime={r.at}>{when(r.at)}</time>
                  <span className="rl-change"><strong>{r.title}</strong><span>{r.branch}</span></span>
                  <span className="rl-to">{r.id === live?.id ? 'Latest release' : r.deployment?.live ? 'Live site' : r.deployment ? 'Preview' : 'Not deployed'}</span>
                  <span className="rl-num">{r.number}</span>
                  <span className="rl-secs">{r.seconds === null ? '' : span(r.seconds)}</span>
                  <span className="rl-state"><Mark status={MARK[r.result]} />{stateText(r)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="rl-note">None of the last {runs.length} runs match.</p>}
      </section>

      <section className="rl-also" aria-label="Summary">
        <dl>
          <div><dt>Checks passed</dt><dd>{data.passed} of {data.finished}</dd><dd>recent runs, cancelled ones left out</dd></div>
          <div><dt>Usual run</dt><dd>{span(median(runs.filter((r) => r.result === 'passed').map((r) => r.seconds)))}</dd><dd>{usual[slowest.key] === null ? '' : `${stopOf(slowest.key).name} takes longest, ${usual[slowest.key]} s`}</dd></div>
          {data.others.map((r) => <div key={r.name}><dt>{r.name}</dt><dd>{stateText(r)}</dd><dd><Ago at={r.at} />, <Out href={r.url}>open run</Out></dd></div>)}
        </dl>
        <p className="rl-note">Live data from GitHub and Vercel’s deployment records. Starting, repeating and rolling back releases stays in GitHub and Vercel.</p>
      </section>
    </div>
  )
}
