import { afterEach, describe, expect, it, vi } from 'vitest'
import handler from '../github.js'
import { _resetCache, cached, config, loadActivity, loadOverview, parseQuery, shapeCommit, shapeContributions, shapeEvent, shapeLanguages } from './github.js'

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers })

function call(url, method = 'GET') {
  return new Promise((resolve) => {
    const headers = {}
    const res = { setHeader: (k, v) => (headers[k] = v), end: (b) => resolve({ status: res.statusCode, headers, body: JSON.parse(b) }) }
    handler({ method, url }, res)
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  _resetCache()
})

describe('hidden repos', () => {
  it('drops hidden repos from the feed and repo list, by default ZenduIT', async () => {
    const cfg = config({})
    expect(cfg.hide).toEqual(['zenduit'])
    const ev = (id, repo) => ({ id, type: 'CreateEvent', repo: { name: repo }, created_at: '2026-12-01T00:00:00Z', payload: { ref_type: 'repository' } })
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (url.includes('/events/public')) return json([ev('1', 'u/Zenduit_Operations_Dashboard'), ev('2', 'u/Wisely')])
      if (url.includes('/repos?type=owner')) return json([{ name: 'Zenduit_Operations_Dashboard', full_name: 'u/Zenduit_Operations_Dashboard' }, { name: 'Wisely', full_name: 'u/Wisely' }])
      if (url.includes('/commits')) return json([])
      return json({ login: 'u', public_repos: 2 })
    }))
    const { items } = await loadActivity({ ...cfg, username: 'u' })
    expect(items.map((i) => i.repo)).toEqual(['u/Wisely'])
    expect(fetch.mock.calls.some(([u]) => u.includes('Zenduit_Operations_Dashboard/commits'))).toBe(false)
    const { repos, totals } = await loadOverview({ ...cfg, username: 'u' })
    expect(repos.map((r) => r.name)).toEqual(['Wisely'])
    expect(totals.publicRepos).toBe(2)
    expect(config({ GITHUB_HIDE_REPOS: '' }).hide).toEqual([])
  })
})

describe('parseQuery', () => {
  it('accepts the known scopes and validates the year', () => {
    expect(parseQuery('/api/github')).toMatchObject({ scope: 'overview' })
    expect(parseQuery('/api/github?scope=activity')).toMatchObject({ scope: 'activity', key: 'activity' })
    expect(parseQuery('/api/github?scope=calendar&year=2025', 2026)).toMatchObject({ year: 2025, key: 'calendar:2025' })
    expect(parseQuery('/api/github?scope=repos')).toEqual({ error: 'bad_scope' })
    expect(parseQuery('/api/github?scope=__proto__')).toEqual({ error: 'bad_scope' })
    for (const y of ['', '2007', '2027', '20x5', '2025.5', '-2025']) expect(parseQuery(`/api/github?scope=calendar&year=${y}`, 2026).error).toBe('bad_year')
  })
})

describe('shaping', () => {
  it('maps calendar levels and keeps counts as reported', () => {
    const c = shapeContributions({
      contributionYears: [2026],
      totalCommitContributions: 3, totalPullRequestContributions: 1, totalIssueContributions: 0, totalPullRequestReviewContributions: 0,
      contributionCalendar: { totalContributions: 4, weeks: [{ contributionDays: [
        { date: '2026-01-04', contributionCount: 0, contributionLevel: 'NONE' },
        { date: '2026-01-05', contributionCount: 4, contributionLevel: 'FOURTH_QUARTILE' },
      ] }] },
    })
    expect(c).toMatchObject({ total: 4, commits: 3, from: '2026-01-04', to: '2026-01-05' })
    expect(c.days.map((d) => d.level)).toEqual([0, 4])
  })

  it('never carries commit author emails', () => {
    const c = shapeCommit({ sha: 'abcdef1234', html_url: 'https://github.com/u/r/commit/abcdef1234', commit: { message: 'Fix it\n\nbody', author: { name: 'U', email: 'u@example.com', date: '2026-01-01T00:00:00Z' } } }, 'u/r')
    expect(c).toMatchObject({ label: 'Commit abcdef1', text: 'Fix it', at: '2026-01-01T00:00:00Z' })
    expect(JSON.stringify(c)).not.toContain('@')
  })

  it('describes events and skips commit-less pushes', () => {
    const base = { id: '1', created_at: '2026-01-01T00:00:00Z', repo: { name: 'u/r' } }
    expect(shapeEvent({ ...base, type: 'PullRequestEvent', payload: { action: 'merged', number: 11 } })).toMatchObject({ kind: 'pr', label: 'Merged pull request #11', url: 'https://github.com/u/r/pull/11' })
    expect(shapeEvent({ ...base, type: 'PullRequestEvent', payload: { action: 'closed', number: 2, pull_request: { merged: true, title: 'T' } } })).toMatchObject({ label: 'Merged pull request #2', text: 'T' })
    expect(shapeEvent({ ...base, type: 'CreateEvent', payload: { ref_type: 'repository' } })).toMatchObject({ kind: 'repo', url: 'https://github.com/u/r' })
    expect(shapeEvent({ ...base, type: 'PushEvent', payload: { head: 'x' } })).toBeNull()
  })

  it('folds languages past the top six into Other', () => {
    const l = shapeLanguages(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'a'].map((name) => ({ name, size: 1 })), 'repos')
    expect(l.items.map((i) => i.name)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'Other'])
    expect(l.items[0].share).toBe(0.25)
    expect(shapeLanguages([], 'bytes').items).toEqual([])
  })
})

describe('cached', () => {
  it('de-duplicates concurrent loads, refreshes after the TTL and serves stale on failure', async () => {
    let t = 0
    const now = () => t
    const load = vi.fn().mockResolvedValue('v1')
    const [a, b] = await Promise.all([cached('k', 10, load, now), cached('k', 10, load, now)])
    expect(load).toHaveBeenCalledTimes(1)
    expect(a).toEqual({ data: 'v1', stale: false })
    expect(b.data).toBe('v1')

    t = 5000
    await cached('k', 10, load, now)
    expect(load).toHaveBeenCalledTimes(1)

    t = 11000
    expect(await cached('k', 10, () => Promise.reject(new Error('down')), now)).toEqual({ data: 'v1', stale: true })
    await expect(cached('other', 10, () => Promise.reject(new Error('down')), now)).rejects.toThrow('down')
  })
})

describe('handler', () => {
  it('serves public REST data without a token and marks contributions unavailable', async () => {
    vi.stubEnv('GITHUB_TOKEN', '')
    const fetch = vi.fn((url) => {
      if (url.endsWith('/users/dhruvht612')) return Promise.resolve(json({ login: 'dhruvht612', name: 'D', html_url: 'https://github.com/dhruvht612', public_repos: 2, followers: 0 }))
      if (url.includes('/repos?')) return Promise.resolve(json([
        { name: 'a', html_url: 'https://github.com/dhruvht612/a', stargazers_count: 2, forks_count: 1, language: 'JavaScript', fork: false },
        { name: 'b', html_url: 'https://github.com/dhruvht612/b', stargazers_count: 9, forks_count: 9, language: 'Go', fork: true },
      ]))
      return Promise.reject(new Error(`unexpected ${url}`))
    })
    vi.stubGlobal('fetch', fetch)
    const r = await call('/api/github?scope=overview')
    expect(r.status).toBe(200)
    expect(r.headers['Cache-Control']).toContain('s-maxage=21600')
    expect(r.body).toMatchObject({ contributions: null, unavailable: { contributions: 'no_token' }, totals: { publicRepos: 2, stars: 2, forks: 1, commits30d: null } })
    expect(fetch.mock.calls.every(([, init]) => !init.headers.Authorization)).toBe(true)
  })

  it('reports rate limits with Retry-After and never caches errors', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'secret-token')
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(json({ message: 'rate limited' }, 403, { 'x-ratelimit-remaining': '0', 'retry-after': '120' }))))
    const r = await call('/api/github?scope=activity')
    expect(r).toMatchObject({ status: 503, body: { error: 'rate_limited', retryAfter: 120 } })
    expect(r.headers).toMatchObject({ 'Cache-Control': 'no-store', 'Retry-After': '120' })
    expect(JSON.stringify(r)).not.toContain('secret-token')
  })

  it('rejects bad input', async () => {
    expect((await call('/api/github?scope=x')).status).toBe(400)
    expect((await call('/api/github', 'POST')).status).toBe(405)
  })
})
