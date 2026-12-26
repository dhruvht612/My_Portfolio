/* GET /api/github?scope=overview | activity | calendar&year=YYYY
   Vercel serverless function (Node runtime). The browser only ever talks to
   this endpoint; GITHUB_TOKEN stays in the function's environment. */
import { GithubError, TTL, cached, config, loadActivity, loadCalendar, loadOverview, parseQuery } from './_lib/github.js'

const LOADERS = {
  overview: (cfg) => loadOverview(cfg),
  activity: (cfg) => loadActivity(cfg),
  calendar: (cfg, q) => loadCalendar(cfg, q.year),
}

function send(res, status, body, cacheControl) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', cacheControl)
  res.end(JSON.stringify(body))
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return send(res, 405, { error: 'method_not_allowed' }, 'no-store')
  }
  const q = parseQuery(req.url)
  if (q.error) return send(res, 400, { error: q.error }, 'no-store')

  try {
    const cfg = config()
    const ttl = TTL[q.scope]
    const { data, stale } = await cached(q.key, ttl, () => LOADERS[q.scope](cfg, q))
    /* browsers revalidate every minute; the CDN holds the copy for the TTL and
       keeps serving it for a day while it refreshes in the background */
    const edge = stale ? 60 : ttl
    return send(res, 200, { ...data, stale }, `public, max-age=60, s-maxage=${edge}, stale-while-revalidate=86400`)
  } catch (e) {
    const err = e instanceof GithubError ? e : new GithubError('internal', 500)
    if (!(e instanceof GithubError)) console.error('[api/github]', e?.message)
    if (err.retryAfter) res.setHeader('Retry-After', String(err.retryAfter))
    return send(res, err.status, { error: err.code, retryAfter: err.retryAfter ?? null }, 'no-store')
  }
}
