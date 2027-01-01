import { ensureClient } from '../lib/admin/queries'

/* Visits, from the page_views table. A row with `project_clicked` is a click on a project, not a visit. */
export const WINDOW = 180 /* days: the longest period, 90 days, and the one before it */
const PAGE = 1000 /* the most rows Supabase returns at once */
const MOST = 20

const idOf = (r) => r.id ?? JSON.stringify(r)
/** New rows first, each once. */
export const joined = (fresh, known) => { const seen = new Set(fresh.map(idOf)); return [...fresh, ...known.filter((r) => !seen.has(idOf(r)))] }

/** The rows of the window, newest first. With `known` rows, asks only for later ones: they are read every
    15 seconds on Realtime. The extra minute catches a row that was stored a little after its own time.
    ponytail: counted in the browser, up to 20,000 rows. Past that, group by day in a database view. */
async function loadRecent(table, time, known) {
  const since = new Date(known.length ? new Date(known[0][time]) - 60_000 : Date.now() - WINDOW * 864e5).toISOString()
  const rows = []
  for (let i = 0; i < MOST; i += 1) {
    const { data, error } = await ensureClient().from(table)
      .select('*').gte(time, since).order(time, { ascending: false }).range(i * PAGE, (i + 1) * PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return joined(rows, known)
}
export const loadVisits = (known = []) => loadRecent('page_views', 'viewed_at', known)
/** Interactions. None while the table does not exist: see supabase/sql/p3-01-analytics-tracking.sql. */
export async function loadEvents(known = []) {
  try { return await loadRecent('site_events', 'created_at', known) } catch (e) {
    if (['42P01', 'PGRST205'].includes(e?.code)) return []
    throw e
  }
}

const pad = (n) => String(n).padStart(2, '0')
/** The day a moment falls on where you are. */
export const dayOf = (at) => { const d = new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

const MEASURES = {
  visits: (rows) => rows.filter((r) => !r.project_clicked).length,
  visitors: (rows) => new Set(rows.map((r) => r.visitor_id).filter(Boolean)).size,
  clicks: (rows) => rows.filter((r) => r.project_clicked).length,
}

export const count = (rows, measure) => MEASURES[measure](rows)

/** One entry per day from the first recorded visit to today, quiet days included. Empty when nothing was recorded. */
export function byDay(rows, measure = 'visits', all = rows, now = new Date()) {
  if (!all.length) return []
  const days = new Map()
  /* `all` keeps the start the same when `rows` is a filtered part of it. */
  const first = all.reduce((least, r) => Math.min(least, new Date(r.viewed_at)), Infinity)
  for (const r of rows) {
    const day = dayOf(r.viewed_at)
    if (days.has(day)) days.get(day).push(r); else days.set(day, [r])
  }
  const out = []
  const d = new Date(first)
  d.setHours(12, 0, 0, 0)
  for (const last = dayOf(now); out.length <= WINDOW + 1; d.setDate(d.getDate() + 1)) {
    const day = dayOf(d)
    out.push({ day, count: MEASURES[measure](days.get(day) ?? []) })
    if (day >= last) break
  }
  return out
}

export const within = (rows, days, now = Date.now()) => { const d = new Date(now); d.setDate(d.getDate() - days + 1); const from = dayOf(d); return rows.filter((r) => dayOf(r.viewed_at) >= from) }

/** [name, share in percent, count], largest first. */
export function shares(rows, key, most = 8) {
  const counts = new Map()
  for (const r of rows) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, most).map(([name, n]) => [name, Math.round((n / rows.length) * 100), n])
}

/** The last change to each item, from the dates stored on the rows. */
const NAMES = { projects: ['Project', 'title'], experiences: ['Experience', 'role_title'], certifications: ['Certification', 'title'], skills: ['Skill', 'name'], blog_posts: ['Post', 'title'] }
export function history(raw) {
  const rows = [['projects', 'projects'], ['experiences', 'experiences'], ['certifications', 'certifications'], ['skills', 'skills'], ['blog', 'blog_posts']].flatMap(([type, table]) => raw[type].flatMap((r) => {
    const at = r.updated_at ?? r.created_at
    if (!at) return []
    const [label, title] = NAMES[table]
    const isNew = !r.updated_at || new Date(r.updated_at) - new Date(r.created_at) < 2000
    return [{ id: `${type}-${r.id}`, kind: type, text: `${label} ${isNew ? 'added' : 'updated'}`, subject: r[title], at, to: type === 'blog' ? `/admin/blog/edit/${r.id}` : `/admin/${type}?edit=${r.id}` }]
  }))
  const mail = raw.messages.map((m) => ({ id: `message-${m.id}`, kind: 'message', text: 'Message received', subject: m.name, at: m.received_at, to: `/admin/messages?id=${m.id}` }))
  return [...rows, ...mail].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 40)
}
