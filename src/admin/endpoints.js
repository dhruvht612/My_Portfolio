/* Health of the site's own API. Asks each endpoint the same way the site does. The GitHub
   endpoints answer from a cache, so checking does not use up the GitHub request limit. */
export const ENDPOINTS = [
  ['GitHub overview', '/api/github?scope=overview', 'Profile, repositories and languages'],
  ['GitHub activity', '/api/github?scope=activity', 'Recent commits and pull requests'],
  ['GitHub contributions', `/api/github?scope=calendar&year=${new Date().getUTCFullYear()}`, 'Daily contribution counts'],
  ['Site database', '/api/health', 'The database behind your site'],
]

const FAILURES = {
  bad_token: 'GitHub rejected the token. Replace GITHUB_TOKEN.',
  bad_config: 'GITHUB_USERNAME is not valid.',
  not_found: 'GitHub has no such account.',
  timeout: 'GitHub took too long to answer.',
  network: 'GitHub could not be reached.',
  upstream: 'GitHub returned an error.',
}

/** What an answer means. state: ok, warn (works, but look at it), setup (never configured), down. */
export function verdict(status, body) {
  if (!body) return { state: 'down', label: 'Not running', note: 'This address did not return data.' }
  const { error, database } = body
  if (error === 'no_token') return { state: 'setup', label: 'Needs a token', note: 'Add GITHUB_TOKEN to the server settings.' }
  if (database === 'not_configured') return { state: 'setup', label: 'Not connected', note: 'No database settings on this server.' }
  if (error === 'rate_limited') return { state: 'down', label: 'Rate limited', note: `Try again in ${Math.max(1, Math.ceil((body.retryAfter ?? 60) / 60))} min.` }
  if (status >= 400) return { state: 'down', label: 'Failing', note: FAILURES[error] ?? (database === 'down' ? 'The database did not answer.' : `The server answered with ${status}.`) }
  if (body.stale) return { state: 'warn', label: 'Using a saved copy', note: 'GitHub is not answering, so older data is shown.' }
  if (body.partial) return { state: 'warn', label: 'Partly working', note: 'Some of the activity could not be loaded.' }
  return { state: 'ok', label: 'Working', note: '' }
}

export async function checkEndpoint(url) {
  const start = performance.now()
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15000) })
    const body = /json/i.test(res.headers.get('content-type') ?? '') ? await res.json() : null
    return { ...verdict(res.status, body), ms: Math.round(performance.now() - start), dataAt: body?.fetchedAt ?? null }
  } catch {
    return { state: 'down', label: 'No answer', note: 'The request failed or took over 15 seconds.', ms: null, dataAt: null }
  }
}

export function summary(results) {
  const n = (state) => results.filter((r) => r.state === state).length
  const working = `${n('ok') + n('warn')} of ${results.length} working`
  return [working, n('setup') && `${n('setup')} not set up`, n('down') && `${n('down')} failing`].filter(Boolean).join(', ')
}
