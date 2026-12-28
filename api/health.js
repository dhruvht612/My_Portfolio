/* GET /api/health: 200 when the site's database answers, 503 when it does not.
   For uptime monitors and the /admin/system-health API card. */
export default async function handler(req, res) {
  const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const key = (process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim()
  let database = 'not_configured'
  if (url && key) {
    try {
      const r = await fetch(`${url}/rest/v1/profile?select=id&limit=1`, {
        headers: { apikey: key },
        signal: AbortSignal.timeout(5000),
      })
      database = r.ok ? 'ok' : 'down'
    } catch {
      database = 'down'
    }
  }
  const ok = database === 'ok'
  res.statusCode = ok ? 200 : 503
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ status: ok ? 'ok' : 'down', database }))
}
