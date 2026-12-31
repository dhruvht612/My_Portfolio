import { Database, Globe, HardDrive, KeyRound, Server } from 'lucide-react'
import { deriveStatus } from '../hooks/useSystemHealth'

/* The services and how they depend on each other, from the site's own code: the browser talks to
   Supabase directly, and the API reads the database. */
export const SERVICES = [
  { id: 'website', name: 'Website', icon: Globe, about: 'The pages visitors load', how: 'Loads the home page' },
  { id: 'api', name: 'Backend API', icon: Server, about: 'The site’s own server functions', how: 'Asks /api/health, which reads the database' },
  { id: 'database', name: 'Database', icon: Database, about: 'Projects, skills and everything you edit', how: 'Reads one profile row' },
  { id: 'storage', name: 'File storage', icon: HardDrive, about: 'Images, logos and documents', how: 'Lists one file' },
  { id: 'auth', name: 'Authentication', icon: KeyRound, about: 'Signing in to this admin', how: 'Asks the login service if it is ready' },
]
export const nameOf = (id) => SERVICES.find((s) => s.id === id).name
/* from, to, and whose check travels along it */
export const LINKS = [['website', 'api', 'api'], ['website', 'database', 'database'], ['website', 'storage', 'storage'], ['website', 'auth', 'auth'], ['api', 'database', 'api']]

export const STATUS = { operational: 'Operational', degraded: 'Slow', down: 'Down', not_configured: 'Not connected' }
export const stateText = (c, busy) => (c ? STATUS[c.status] : busy ? 'Checking' : 'Not checked')

/** A probe's answer → a check. `setup` means there is nothing to measure, so no number is kept. */
export function toCheck({ ms = null, error = null, setup = false }) {
  if (setup) return { status: 'not_configured', ms: null, error }
  return { status: deriveStatus(ms, error), ms: error ? null : ms, error }
}

const measured = (checks) => checks.filter((c) => c.status !== 'not_configured')
const share = (n, of) => (of ? Math.round((100 * n) / of) : null)
export const mean = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)
export const of = (checks, id) => checks.filter((c) => c.service === id)
export const latest = (checks) => Object.fromEntries(SERVICES.map(({ id }) => [id, checks.findLast((c) => c.service === id)]))

/** Everything on the page is worked out from the checks themselves. Nothing measured gives null, never 0. */
export function overview(checks) {
  const real = measured(checks)
  const now = Object.values(latest(checks)).filter(Boolean)
  const connected = measured(now)
  const count = (s) => now.filter((c) => c.status === s).length
  const timed = connected.filter((c) => c.ms !== null)
  return {
    score: share(real.filter((c) => c.status === 'operational').length, real.length),
    total: real.length,
    failed: real.filter((c) => c.status === 'down').length,
    errorRate: share(real.filter((c) => c.status === 'down').length, real.length),
    connected: connected.length,
    operational: count('operational'),
    slow: count('degraded'),
    down: count('down'),
    unconnected: count('not_configured'),
    average: mean(timed.map((c) => c.ms)),
    slowest: timed.reduce((a, c) => (!a || c.ms > a.ms ? c : a), null),
  }
}

export function headline(o) {
  if (!o.connected) return o.unconnected ? 'Nothing is connected' : 'Waiting for the first check'
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`
  if (o.down) return `${n(o.down, 'service is', 'services are')} down`
  if (o.slow) return `${n(o.slow, 'service is', 'services are')} slow`
  return o.unconnected ? 'Every connected service is operational' : 'All services operational'
}

export function stats(checks) {
  const real = measured(checks)
  const times = real.map((c) => c.ms).filter((ms) => ms !== null).sort((a, b) => a - b)
  const failed = real.filter((c) => c.status === 'down').length
  return {
    total: real.length,
    failed,
    errorRate: share(failed, real.length),
    fastest: times[0] ?? null,
    typical: mean(times.slice(Math.ceil(times.length / 2) - 1, Math.floor(times.length / 2) + 1)),
    slowest: times.at(-1) ?? null,
    lastGood: real.findLast((c) => c.status !== 'down')?.t ?? null,
  }
}

/** Runs, oldest first. */
export function runs(checks) {
  const byRun = new Map()
  for (const c of checks) byRun.set(c.run, [...(byRun.get(c.run) ?? []), c])
  return [...byRun].sort((a, b) => a[0] - b[0]).map(([run, list]) => ({ run, t: list[0].t, auto: list[0].auto, list }))
}

/** What happened, newest first: each run, and each time a service changed. */
export function activity(checks) {
  const before = {}
  const out = []
  for (const { run, t, auto, list } of runs(checks)) {
    const real = measured(list)
    const good = real.filter((c) => c.status !== 'down')
    const only = list.length === 1 ? nameOf(list[0].service) : null
    const text = !real.length ? `${only ?? 'Nothing'} ${only ? 'is not connected' : 'to check'}`
      : only ? `${only} ${good.length ? `answered in ${good[0].ms} ms` : 'did not answer'}`
      : `${good.length} of ${real.length} answered${good.length ? `, ${mean(good.map((c) => c.ms))} ms on average` : ''}`
    out.push({ id: `r${run}`, t, text, kind: auto ? 'Automatic' : 'Manual' })
    for (const c of list) {
      const was = before[c.service]
      before[c.service] = c.status
      if (!was || was === c.status) continue
      const what = { down: 'went down', degraded: `became slow, ${c.ms} ms`, operational: was === 'down' ? 'recovered' : 'is back to normal speed', not_configured: 'was disconnected' }[c.status]
      out.push({ id: `c${run}${c.service}`, t: c.t, text: `${nameOf(c.service)} ${what}`, kind: 'Change', detail: c.error })
    }
  }
  return out.reverse()
}

const quote = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`
export const toCsv = (checks) => ['time,service,status,response_ms,error', ...checks.map((c) => [new Date(c.t).toISOString(), nameOf(c.service), STATUS[c.status], c.ms ?? '', quote(c.error)].join(','))].join('\n')

/** Where everything goes, in pixels. Wide: left to right. Narrow: one column with the lines beside it. */
export const R = 34
export function plan(width) {
  if (width < 620) {
    const step = 104
    const points = Object.fromEntries(SERVICES.map(({ id }, i) => [id, { x: 64 + (i ? 28 : 0), y: 54 + i * step }]))
    const { website } = points
    const path = (a, b) => (a === 'website'
      ? `M${website.x - 28} ${website.y + 19}V${points[b].y - 12}q0 12 12 12H${points[b].x - R}`
      : `M${points[a].x} ${points[a].y + R}V${points[b].y - R}`)
    return { narrow: true, height: 54 + 4 * step + 54, points, lines: LINKS.map(([a, b, via]) => ({ id: `${a}-${b}`, from: a, to: b, via, d: path(a, b) })) }
  }
  const at = (x, y) => ({ x: Math.round(width * x), y })
  const points = { website: at(0.14, 250), api: at(0.48, 84), auth: at(0.48, 412), database: at(0.84, 164), storage: at(0.84, 344) }
  const path = (a, b) => {
    const [p, q] = [points[a], points[b]]
    const [x0, x1] = [p.x + R, q.x - R]
    const mid = (x0 + x1) / 2
    return `M${x0} ${p.y}C${mid} ${p.y} ${mid} ${q.y} ${x1} ${q.y}`
  }
  return { narrow: false, height: 544, points, lines: LINKS.map(([a, b, via]) => ({ id: `${a}-${b}`, from: a, to: b, via, d: path(a, b) })) }
}
