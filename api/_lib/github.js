/* GitHub data for the portfolio, fetched server-side only.
   The token never leaves this module: it is read from the environment, sent
   to api.github.com, and nothing derived from it (or any header, email or
   private field) is copied into a response. Only public repositories and
   public events are requested, so nothing private can be served. */

const API = 'https://api.github.com'
const TIMEOUT_MS = 8000

/* seconds each scope stays fresh, here and on the Vercel CDN */
export const TTL = { overview: 6 * 3600, calendar: 6 * 3600, activity: 20 * 60 }

export class GithubError extends Error {
  constructor(code, status = 502, retryAfter) {
    super(code)
    this.code = code
    this.status = status
    this.retryAfter = retryAfter
  }
}

export function config(env = process.env) {
  const username = (env.GITHUB_USERNAME || 'dhruvht612').trim()
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(username)) throw new GithubError('bad_config', 500)
  /* Repos never shown by name or link (feed, repo list). Comma-separated, case-insensitive
     substrings of "owner/name". Totals and language shares still count them. */
  const hide = (env.GITHUB_HIDE_REPOS ?? 'zenduit').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  return { username, token: env.GITHUB_TOKEN?.trim() || null, hide }
}

const hidden = (cfg, fullName) => (cfg.hide ?? []).some((h) => String(fullName).toLowerCase().includes(h))

/* ------------------------------------------------------------ transport */

async function gh(path, { token, body } = {}) {
  let res
  try {
    res = await fetch(API + path, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'portfolio-github-proxy',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    throw new GithubError(e?.name === 'TimeoutError' ? 'timeout' : 'network', 504)
  }
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
    const reset = Number(res.headers.get('x-ratelimit-reset'))
    const after = Number(res.headers.get('retry-after')) || (reset ? Math.max(1, Math.ceil(reset - Date.now() / 1000)) : 60)
    throw new GithubError('rate_limited', 503, after)
  }
  if (res.status === 401) throw new GithubError('bad_token', 502)
  if (res.status === 404) throw new GithubError('not_found', 404)
  if (!res.ok) throw new GithubError('upstream', 502)
  const json = await res.json()
  if (json?.errors?.length) throw new GithubError('upstream', 502) /* GraphQL reports errors with a 200 */
  return json
}

/* ---------------------------------------------------------------- shape */

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }

export function shapeContributions(c) {
  const days = c.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 })),
  )
  return {
    total: c.contributionCalendar.totalContributions,
    commits: c.totalCommitContributions,
    pullRequests: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    reviews: c.totalPullRequestReviewContributions,
    years: c.contributionYears ?? [],
    from: days[0]?.date ?? null,
    to: days.at(-1)?.date ?? null,
    days,
  }
}

export function shapeRepo(r) {
  return {
    name: r.name,
    url: r.html_url,
    description: r.description || null,
    stars: r.stargazers_count,
    forks: r.forks_count,
    language: r.language || null,
    fork: Boolean(r.fork),
    pushedAt: r.pushed_at,
    updatedAt: r.updated_at,
  }
}

/* [{name, size}] → top six by share, the rest folded into "Other" */
export function shapeLanguages(sizes, basis) {
  const totals = new Map()
  for (const { name, size } of sizes) totals.set(name, (totals.get(name) ?? 0) + size)
  const sum = [...totals.values()].reduce((a, b) => a + b, 0)
  if (!sum) return { basis, items: [] }
  const sorted = [...totals].sort((a, b) => b[1] - a[1])
  const items = sorted.slice(0, 6).map(([name, value]) => ({ name, share: value / sum }))
  const rest = sorted.slice(6).reduce((a, [, v]) => a + v, 0)
  if (rest) items.push({ name: 'Other', share: rest / sum })
  return { basis, items }
}

const firstLine = (s, max = 140) => {
  const line = String(s ?? '').split('\n')[0].trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/* Public events → feed items. PushEvent is left out: since late 2025 its
   payload carries no commits, so commits come from the commits API instead. */
export function shapeEvent(e) {
  const repo = e.repo?.name
  if (!repo) return null
  const p = e.payload ?? {}
  const repoUrl = `https://github.com/${repo}`
  const base = { id: e.id, repo, repoUrl, at: e.created_at }
  switch (e.type) {
    case 'PullRequestEvent': {
      const merged = p.action === 'merged' || (p.action === 'closed' && p.pull_request?.merged)
      return { ...base, kind: 'pr', label: `${merged ? 'Merged' : cap(p.action)} pull request #${p.number}`, text: firstLine(p.pull_request?.title) || null, url: `${repoUrl}/pull/${p.number}` }
    }
    case 'PullRequestReviewEvent':
      return { ...base, kind: 'review', label: `Reviewed pull request #${p.pull_request?.number}`, text: firstLine(p.pull_request?.title) || null, url: `${repoUrl}/pull/${p.pull_request?.number}` }
    case 'IssuesEvent':
      return { ...base, kind: 'issue', label: `${cap(p.action)} issue #${p.issue?.number}`, text: firstLine(p.issue?.title) || null, url: `${repoUrl}/issues/${p.issue?.number}` }
    case 'CreateEvent':
      if (p.ref_type === 'repository') return { ...base, kind: 'repo', label: 'Created repository', text: firstLine(p.description) || null, url: repoUrl }
      if (p.ref_type === 'tag') return { ...base, kind: 'tag', label: `Tagged ${p.ref}`, text: null, url: `${repoUrl}/releases/tag/${encodeURIComponent(p.ref)}` }
      return { ...base, kind: 'branch', label: `Created branch ${p.ref}`, text: null, url: `${repoUrl}/tree/${encodeURIComponent(p.ref)}` }
    case 'ReleaseEvent':
      return { ...base, kind: 'release', label: `Published release ${p.release?.tag_name ?? ''}`.trim(), text: firstLine(p.release?.name) || null, url: p.release?.html_url || `${repoUrl}/releases` }
    case 'PublicEvent':
      return { ...base, kind: 'repo', label: 'Made repository public', text: null, url: repoUrl }
    case 'ForkEvent':
      return { ...base, kind: 'fork', label: 'Forked repository', text: null, url: p.forkee?.html_url || repoUrl }
    case 'WatchEvent':
      return { ...base, kind: 'star', label: 'Starred repository', text: null, url: repoUrl }
    default:
      return null
  }
}

/* only sha, message, link and date: author emails never leave the server */
export function shapeCommit(c, repo) {
  return {
    id: c.sha,
    kind: 'commit',
    repo,
    repoUrl: `https://github.com/${repo}`,
    label: `Commit ${c.sha.slice(0, 7)}`,
    text: firstLine(c.commit?.message),
    url: c.html_url,
    at: c.commit?.author?.date ?? c.commit?.committer?.date,
  }
}

/* --------------------------------------------------------------- loaders */

const CONTRIB_QUERY = `query($login: String!, $from: DateTime, $to: DateTime, $recentFrom: DateTime!, $now: DateTime!, $extras: Boolean!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionYears
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
    }
    recent: contributionsCollection(from: $recentFrom, to: $now) @include(if: $extras) { totalCommitContributions }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) @include(if: $extras) {
      nodes { languages(first: 10) { edges { size node { name } } } }
    }
  }
}`
/* ponytail: language bytes read from the first 100 public repos; paginate when the account passes 100 */

async function graphql({ username, token }, { year, extras }) {
  const now = new Date()
  const variables = {
    login: username,
    from: year ? `${year}-01-01T00:00:00Z` : null,
    to: year ? `${year}-12-31T23:59:59Z` : null,
    recentFrom: new Date(now - 30 * 864e5).toISOString(),
    now: now.toISOString(),
    extras,
  }
  const json = await gh('/graphql', { token, body: { query: CONTRIB_QUERY, variables } })
  if (!json.data?.user) throw new GithubError('not_found', 404)
  return json.data.user
}

async function listRepos({ username, token }) {
  const all = []
  for (let page = 1; page <= 3; page++) {
    const batch = await gh(`/users/${username}/repos?type=owner&sort=pushed&per_page=100&page=${page}`, { token })
    all.push(...batch)
    if (batch.length < 100) break
  }
  return all.filter((r) => !r.private)
}

export async function loadOverview(cfg) {
  const [user, rawRepos, gql] = await Promise.all([
    gh(`/users/${cfg.username}`, { token: cfg.token }),
    listRepos(cfg),
    /* GraphQL needs a token. Without one the REST data still serves and the
       contribution parts are reported as unavailable, never as zero. With a
       token, a GraphQL failure fails the load, so the cache serves the last
       good copy instead of pinning a hollow one for six hours. */
    cfg.token ? graphql(cfg, { extras: true }) : Promise.resolve(null),
  ])
  const repos = rawRepos.map(shapeRepo)
  const own = repos.filter((r) => !r.fork)
  const gqlOk = Boolean(gql)

  return {
    username: cfg.username,
    fetchedAt: new Date().toISOString(),
    profile: {
      login: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatar_url,
      url: user.html_url,
      bio: user.bio || null,
      followers: user.followers,
      createdAt: user.created_at,
    },
    totals: {
      publicRepos: user.public_repos,
      stars: own.reduce((a, r) => a + r.stars, 0),
      forks: own.reduce((a, r) => a + r.forks, 0),
      commits30d: gqlOk ? gql.recent.totalCommitContributions : null,
    },
    languages: gqlOk
      ? shapeLanguages(gql.repositories.nodes.flatMap((n) => n.languages.edges.map((e) => ({ name: e.node.name, size: e.size }))), 'bytes')
      : shapeLanguages(own.filter((r) => r.language).map((r) => ({ name: r.language, size: 1 })), 'repos'),
    contributions: gqlOk ? shapeContributions(gql.contributionsCollection) : null,
    unavailable: gqlOk ? null : { contributions: 'no_token' },
    repos: repos.filter((r) => !hidden(cfg, `${cfg.username}/${r.name}`)),
  }
}

export async function loadCalendar(cfg, year) {
  if (!cfg.token) throw new GithubError('no_token', 503)
  const user = await graphql(cfg, { year, extras: false })
  return { username: cfg.username, fetchedAt: new Date().toISOString(), year, contributions: shapeContributions(user.contributionsCollection) }
}

export async function loadActivity(cfg) {
  const { username, token } = cfg
  const [events, recent] = await Promise.allSettled([
    gh(`/users/${username}/events/public?per_page=60`, { token }),
    gh(`/users/${username}/repos?type=owner&sort=pushed&per_page=3`, { token }),
  ])
  const commitLists = recent.status === 'fulfilled'
    ? await Promise.allSettled(
        recent.value.filter((r) => !r.private && !hidden(cfg, r.full_name)).map((r) =>
          gh(`/repos/${r.full_name}/commits?author=${username}&per_page=6`, { token }).then((cs) => cs.map((c) => shapeCommit(c, r.full_name))),
        ),
      )
    : []
  const parts = [events, recent, ...commitLists]
  if (parts.every((p) => p.status === 'rejected')) throw events.reason

  const items = [
    ...(events.status === 'fulfilled' ? events.value.map(shapeEvent).filter(Boolean) : []),
    ...commitLists.flatMap((c) => (c.status === 'fulfilled' ? c.value : [])),
  ]
    .filter((i) => i.at && !hidden(cfg, i.repo))
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 16)

  return { username, fetchedAt: new Date().toISOString(), partial: parts.some((p) => p.status === 'rejected'), items }
}

/* ---------------------------------------------------------------- cache */

/* Per-instance memory cache with in-flight de-duplication. The CDN in front
   (Cache-Control s-maxage) absorbs almost all traffic; this covers cold CDN
   regions hitting one warm instance, and keeps the last good copy to serve
   when GitHub is down or rate-limiting. Keys are bounded by validation. */
const store = new Map()
const inflight = new Map()

export async function cached(key, ttlSec, load, now = Date.now) {
  const hit = store.get(key)
  if (hit && now() - hit.at < ttlSec * 1000) return { data: hit.data, stale: false }
  let p = inflight.get(key)
  if (!p) {
    p = load().finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  try {
    const data = await p
    store.set(key, { at: now(), data })
    return { data, stale: false }
  } catch (e) {
    if (hit) return { data: hit.data, stale: true }
    throw e
  }
}

export function _resetCache() {
  store.clear()
  inflight.clear()
}

/* -------------------------------------------------------------- request */

/* '?scope=overview' | '?scope=activity' | '?scope=calendar&year=2025' */
export function parseQuery(url, year = new Date().getUTCFullYear()) {
  const q = new URL(url, 'http://local').searchParams
  const scope = q.get('scope') || 'overview'
  if (!Object.hasOwn(TTL, scope)) return { error: 'bad_scope' }
  if (scope !== 'calendar') return { scope, key: scope }
  const y = q.get('year')
  if (!/^\d{4}$/.test(y ?? '') || +y < 2008 || +y > year) return { error: 'bad_year' }
  return { scope, year: +y, key: `calendar:${y}` }
}
