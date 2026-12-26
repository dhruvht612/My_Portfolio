/* Client side of the GitHub integration: everything goes through our own
   /api/github function (see api/github.js), never api.github.com directly. */

const memo = new Map()

/* One request per query per page load, shared by every component asking for
   it; a failure is forgotten so the next mount can try again. */
export function fetchGithub(query) {
  if (!memo.has(query)) {
    const p = fetch(`/api/github?${query}`)
      .then(async (r) => {
        /* An SPA fallback or proxy error page answers with HTML and a 200: that is
           not data, and treating it as {} crashes every panel reading it. */
        if (!/json/i.test(r.headers.get('content-type') ?? '')) throw Object.assign(new Error('not_json'), { code: 'not_json' })
        const body = await r.json().catch(() => ({}))
        if (!r.ok) throw Object.assign(new Error(body.error || `http_${r.status}`), { code: body.error || 'http' })
        return body
      })
      .catch((e) => {
        memo.delete(query)
        throw e
      })
    memo.set(query, p)
  }
  return memo.get(query)
}

/* A project's code link → that repo's live metadata, only for the account the
   API serves. Placeholder or third-party links match nothing. */
export function repoFor(url, overview) {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/#?]+)/i.exec(url ?? '')
  if (!m || !overview?.repos || m[1].toLowerCase() !== overview.username?.toLowerCase()) return null
  const name = m[2].replace(/\.git$/i, '').toLowerCase()
  return overview.repos.find((r) => r.name.toLowerCase() === name) ?? null
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const STEPS = [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]

export function timeAgo(iso, now = Date.now()) {
  const s = (new Date(iso).getTime() - now) / 1000
  for (const [unit, size] of STEPS) if (Math.abs(s) >= size) return rtf.format(Math.round(s / size), unit)
  return 'just now'
}

export const formatDay = (iso, opts = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(new Date(iso))

export const formatNumber = (n) => new Intl.NumberFormat('en-US').format(n)
