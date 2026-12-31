/* The site's real pipeline: .github/workflows/ci.yml on GitHub, and Vercel's deployments.
   Shared by the server (shape*) and the page (everything else). All times are seconds after the push. */
export const STOPS = [
  { key: 'install', step: 'Install', name: 'Install', doing: 'Installing packages', about: 'npm ci' },
  { key: 'lint', step: 'Lint', name: 'Lint', doing: 'Checking the code style', about: 'npm run lint:ci' },
  { key: 'test', step: 'Test', name: 'Test', doing: 'Running the tests', about: 'npm run test:run' },
  { key: 'build', step: 'Build', name: 'Build', doing: 'Building the site', about: 'npm run build' },
  { key: 'size', step: 'Bundle budget and secret scan', name: 'Size and secrets', doing: 'Checking size and leaked keys', about: 'npm run size' },
]
export const stopOf = (key) => STOPS.find((s) => s.key === key)

/* ---------------------------------------------------------- server side */

const after = (from, to) => (to ? Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000)) : null)
const RESULT = { success: 'passed', failure: 'failed', timed_out: 'failed', startup_failure: 'failed', cancelled: 'cancelled', skipped: 'skipped', neutral: 'passed' }
const resultOf = (x) => (x.status === 'completed' ? RESULT[x.conclusion] ?? 'failed' : 'running')

export function shapeRun(r, jobs, deployment) {
  const job = jobs?.find((j) => STOPS.some((s) => j.steps?.some((x) => x.name === s.step)))
  const at = r.run_started_at
  const stops = job ? STOPS.flatMap(({ key, step }) => {
    const x = job.steps.find((s) => s.name === step)
    return x?.started_at && x.conclusion !== 'skipped' ? [{ key, from: after(at, x.started_at), to: x.status === 'completed' ? after(at, x.completed_at) : null, result: resultOf(x) }] : []
  }) : []
  return {
    id: r.id, number: r.run_number, title: String(r.display_title ?? '').split('\n')[0].trim(), branch: r.head_branch, sha: r.head_sha.slice(0, 7),
    url: r.html_url, at, result: resultOf(r), seconds: r.status === 'completed' ? after(at, job?.completed_at ?? r.updated_at) : null, stops,
    deployment: deployment ?? null,
  }
}

/* Statuses come newest first. A commit deployed again keeps the time it first went online, and links to the newest copy. */
export function shapeDeployment(d, statuses) {
  const good = statuses.find((s) => s.state === 'success')
  const first = statuses.findLast((s) => s.state === 'success')
  const bad = statuses.find((s) => s.state === 'failure' || s.state === 'error')
  return { live: d.environment === 'Production', sha: d.sha.slice(0, 7), at: first?.created_at ?? d.created_at, result: good ? 'passed' : bad ? 'failed' : 'running', url: good?.environment_url || null }
}

/* ------------------------------------------------------------ page side */

export const median = (list) => {
  if (!list.length) return null
  const s = [...list].sort((a, b) => a - b)
  return Math.round((s[Math.ceil(s.length / 2) - 1] + s[Math.floor(s.length / 2)]) / 2)
}

export const span = (s) => (s === null ? 'No time' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`)

/** Seconds from push to being online, or null when that cannot be said: a commit can be deployed before its run starts. */
export function onlineAfter(run) {
  const { deployment: d } = run
  if (d?.result !== 'passed') return null
  const s = Math.round((Date.parse(d.at) - Date.parse(run.at)) / 1000)
  return s >= 0 ? s : null
}

export function stateText(run) {
  const last = run.stops.at(-1)
  const where = last && last.result === run.result ? ` at ${stopOf(last.key).name.toLowerCase()}` : ''
  return { passed: 'Passed', failed: `Failed${where}`, cancelled: `Cancelled${where}`, running: 'Running' }[run.result] ?? 'Failed'
}

/** Typical seconds at each stop, from the runs that passed it. */
export const typical = (runs) => Object.fromEntries(STOPS.map(({ key }) => [key, median(runs.flatMap((r) => r.stops.filter((s) => s.key === key && s.result === 'passed').map((s) => s.to - s.from)))]))

/** Releases to the live site that were online before their own checks had finished. */
export function early(runs) {
  const releases = runs.filter((r) => r.deployment?.live && r.seconds !== null && onlineAfter(r) !== null)
  return { of: releases.length, count: releases.filter((r) => onlineAfter(r) < r.seconds).length }
}

/** A run as points on the timetable: row 0 is the push, row 1 the runner, then one row per stop. */
export function track(run, now = null) {
  const points = [{ t: 0, row: 0 }]
  if (run.stops.length) points.push({ t: run.stops[0].from, row: 1 })
  for (const s of run.stops) {
    const row = STOPS.findIndex((x) => x.key === s.key) + 2
    if (s.result === 'passed') points.push({ t: s.to, row })
    else {
      /* Stopped between two stations. How far through is not known, so it is drawn halfway. */
      const t = s.to ?? now
      if (t !== null) points.push({ t: Math.max(t, s.from), row: row - 0.5, end: s.result })
      break
    }
  }
  return points
}

/** Which row the run is at after t seconds. */
export function rowAt(points, t) {
  const i = points.findIndex((p) => p.t >= t)
  if (i === 0) return points[0].row
  if (i < 0) return points.at(-1).row
  const [a, b] = [points[i - 1], points[i]]
  return a.row + (b.t === a.t ? 1 : (t - a.t) / (b.t - a.t)) * (b.row - a.row)
}
