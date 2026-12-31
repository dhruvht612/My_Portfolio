/* GET /api/pipeline: recent CI runs, how long each step took, and the deployment each one made.
   Public data only. GITHUB_TOKEN is optional and never leaves the server. */
import process from 'node:process'
import { GithubError, cached, config } from './_lib/github.js'
import { shapeDeployment, shapeRun } from './_lib/pipeline.js'

const REPO = 'My_Portfolio'
const kept = new Map() /* finished jobs and deployments never change, so each is fetched once */

async function gh(path, token) {
  let res
  try {
    res = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-github-proxy', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(8000),
    })
  } catch (e) {
    throw new GithubError(e?.name === 'TimeoutError' ? 'timeout' : 'network', 504)
  }
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
    throw new GithubError('rate_limited', 503, Math.max(60, Math.ceil(Number(res.headers.get('x-ratelimit-reset')) - Date.now() / 1000) || 60))
  }
  if (res.status === 401) throw new GithubError('bad_token', 502)
  if (!res.ok) throw new GithubError(res.status === 404 ? 'not_found' : 'upstream', 502)
  return res.json()
}

async function once(path, token, finished) {
  if (kept.has(path)) return kept.get(path)
  const data = await gh(path, token)
  if (finished(data)) kept.set(path, data)
  return data
}

async function load({ username, token }) {
  const base = `/repos/${username}/${REPO}`
  const [{ workflow_runs: all }, deployments] = await Promise.all([gh(`${base}/actions/runs?per_page=100`, token), gh(`${base}/deployments?per_page=40`, token)])
  const ci = all.filter((r) => r.path?.endsWith('/ci.yml'))
  /* Two requests per run. Without a token GitHub allows 60 an hour, so fewer runs are opened. */
  const runs = await Promise.all(ci.slice(0, token ? 24 : 12).map(async (r) => {
    const d = deployments.find((x) => x.sha === r.head_sha && (x.environment === 'Production') === (r.event === 'push' && r.head_branch === 'main'))
    const [jobs, statuses] = await Promise.all([
      once(`${base}/actions/runs/${r.id}/attempts/${r.run_attempt}/jobs`, token, (x) => x.jobs.length > 0 && x.jobs.every((j) => j.status === 'completed')),
      d && once(`${base}/deployments/${d.id}/statuses`, token, (x) => x.some((s) => ['success', 'failure', 'error'].includes(s.state))),
    ])
    return shapeRun(r, jobs.jobs, d && shapeDeployment(d, statuses))
  }))
  const others = [['Lighthouse', '/lighthouse.yml'], ['Security audit', '/audit.yml'], ['Dependabot', 'dependabot-updates']].flatMap(([name, path]) => {
    const r = all.find((x) => x.path?.endsWith(path))
    return r ? [{ name, ...shapeRun(r) }] : []
  })
  const finished = ci.filter((r) => ['success', 'failure', 'timed_out'].includes(r.conclusion))
  return { runs, others, passed: finished.filter((r) => r.conclusion === 'success').length, finished: finished.length, repo: `https://github.com/${username}/${REPO}`, token: Boolean(token), fetchedAt: new Date().toISOString() }
}

export default async function handler(req, res) {
  const send = (status, body) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', status === 200 ? 'public, max-age=30, s-maxage=60' : 'no-store')
    res.end(JSON.stringify(body))
  }
  if (req.method !== 'GET') return send(405, { error: 'method_not_allowed' })
  try {
    const cfg = config(process.env)
    const { data, stale } = await cached('pipeline', cfg.token ? 60 : 300, () => load(cfg))
    return send(200, { ...data, stale })
  } catch (e) {
    if (!(e instanceof GithubError)) console.error('[api/pipeline]', e?.message)
    return send(e.status ?? 500, { error: e.code ?? 'internal', retryAfter: e.retryAfter ?? null })
  }
}
