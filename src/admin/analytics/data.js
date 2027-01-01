/* Every analytics number comes from here, so a figure means the same thing on every page. No JSX.

   Pageview   one row of page_views without `project_clicked`.
   Visit      a run of pageviews by one visitor with no gap over 30 minutes.
   Visitor    a distinct visitor_id: one browser, not one person.
   Event      a project click, or a row of site_events once that table exists.
   A visit belongs to the day it started. */

export const GAP_MS = 30 * 60_000
const DAY = 864e5
const pad = (n) => String(n).padStart(2, '0')
/** The day a moment falls on where you are, as "2026-12-31". */
export const dayOf = (at) => { const d = new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const noon = (day) => new Date(`${day}T12:00:00`)
export const addDays = (day, n) => { const d = noon(day); d.setDate(d.getDate() + n); return dayOf(d) }
export const daysBetween = (from, to) => Math.round((noon(to) - noon(from)) / DAY) + 1
export const showDay = (day, options = { month: 'short', day: 'numeric' }) => noon(day).toLocaleDateString('en-CA', options)

const LONG = { day: { weekday: 'long', month: 'short', day: 'numeric' }, week: { month: 'short', day: 'numeric' }, month: { month: 'long', year: 'numeric' } }
/** A day, or the start of a week or month, in words. */
export const keyText = (key, grain) => (grain === 'week' ? `Week of ${showDay(key)}` : showDay(key, LONG[grain]))

const SITES = { linkedin: 'LinkedIn', 'lnkd.in': 'LinkedIn', github: 'GitHub', google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo' }
const SEARCH = new Set(['Google', 'Bing', 'DuckDuckGo'])
export function hostOf(referrer) {
  if (!referrer || referrer === 'direct') return null
  try { return new URL(referrer).hostname.replace(/^www\./, '') } catch { return 'unreadable address' }
}
export function sourceOf(row) {
  const host = hostOf(row.referrer)
  if (!host) return 'Direct'
  return Object.entries(SITES).find(([k]) => host.includes(k))?.[1] ?? host
}
export const channelOf = (source, campaign) => (campaign ? 'Campaign' : source === 'Direct' ? 'Direct' : SEARCH.has(source) ? 'Organic search' : source === 'LinkedIn' || source === 'GitHub' ? source : 'Other sites')

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const known = (v) => (v && v !== 'unknown' ? v : null)
const regions = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (code) => { try { return regions.of(code) } catch { return code } }
export const pageName = (path) => (path === '/' ? 'Home' : cap(path.replace(/^\/|\/$/g, '').replaceAll('/', ' / ').replaceAll('-', ' ')))
/** Screen widths in the steps the site's own layout changes at. */
export const screenOf = (width) => (!width ? null : width < 480 ? 'Under 480' : width < 768 ? '480 to 767' : width < 1024 ? '768 to 1023' : width < 1440 ? '1024 to 1439' : width < 1920 ? '1440 to 1919' : '1920 and over')
export const SCREENS = ['Under 480', '480 to 767', '768 to 1023', '1024 to 1439', '1440 to 1919', '1920 and over']

export const EVENT_NAMES = { project_click: 'Project link', github_click: 'GitHub link', resume_download: 'Resume download', contact_click: 'Contact button', external_link: 'External link', navigation: 'Menu link', scroll_depth: 'Scroll depth' }
export const eventName = (name) => EVENT_NAMES[name] ?? cap(name.replaceAll('_', ' '))

/** Rows from the database into visits, pageviews and events, oldest first. */
export function buildModel(rows = [], siteEvents = [], projectTitle = () => 'A deleted project') {
  const views = []
  const events = siteEvents.map((e) => ({ name: e.name, label: e.label || '', value: e.value ?? null, path: e.path, visitor: e.visitor_id, at: +new Date(e.created_at) }))
  for (const r of rows) {
    const at = +new Date(r.viewed_at)
    if (r.project_clicked) events.push({ name: 'project_click', label: projectTitle(r.project_clicked), value: null, path: r.path, visitor: r.visitor_id, at })
    else views.push({ path: r.path, visitor: r.visitor_id, at, row: r })
  }
  views.sort((a, b) => a.at - b.at)
  events.sort((a, b) => a.at - b.at)
  const open = new Map()
  const visits = []
  for (const v of views) {
    let visit = open.get(v.visitor)
    if (!visit || v.at - visit.end > GAP_MS) {
      const source = sourceOf(v.row)
      const campaign = v.row.utm_campaign || null
      const earlier = visit
      visit = {
        id: visits.length, visitor: v.visitor, start: v.at, end: v.at, day: dayOf(v.at), pages: [], events: 0,
        returning: Boolean(earlier), sinceLast: earlier ? v.at - earlier.start : null,
        source, campaign, medium: v.row.utm_medium || null, utmSource: v.row.utm_source || null, channel: channelOf(source, campaign), host: hostOf(v.row.referrer),
        device: cap(known(v.row.device_type)) ?? 'Unknown', browser: known(v.row.browser), os: known(v.row.os), screen: screenOf(v.row.screen_width),
        country: known(v.row.country), region: known(v.row.region), city: known(v.row.city),
      }
      visits.push(visit)
      open.set(v.visitor, visit)
    }
    visit.end = v.at
    visit.pages.push(v)
    v.visit = visit
    v.day = dayOf(v.at)
  }
  /* An event belongs to the visit going on at the time. */
  const byVisitor = Map.groupBy(visits, (v) => v.visitor)
  for (const e of events) {
    e.day = dayOf(e.at)
    e.visit = byVisitor.get(e.visitor)?.findLast((v) => v.start <= e.at && e.at - v.end <= GAP_MS) ?? null
    if (e.visit && e.name !== 'scroll_depth') e.visit.events += 1
  }
  const any = (key) => rows.some((r) => known(r[key]))
  return {
    views, visits, events, first: views[0]?.day ?? null,
    /* Which optional details have ever been recorded. A page says so when one has not. */
    has: { browser: any('browser'), os: any('os'), screen: any('screen_width'), country: any('country'), city: any('city'), campaign: any('utm_campaign'), events: siteEvents.length > 0, scroll: siteEvents.some((e) => e.name === 'scroll_depth') },
  }
}

export const PRESETS = { 7: '7 days', 30: '30 days', 90: '90 days' }
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d ?? '') && !Number.isNaN(+noon(d)) && dayOf(noon(d)) === d
/** { from, to, days, preset } from what was saved. Anything unreadable becomes the last 30 days. */
export function rangeOf(saved, today = dayOf(Date.now())) {
  if (saved?.preset === 'custom' && isDay(saved.from) && isDay(saved.to)) {
    const [a, b] = [saved.from, saved.to].sort()
    const to = b > today ? today : b
    const from = a > to ? to : a
    return { preset: 'custom', from, to, days: daysBetween(from, to) }
  }
  const days = PRESETS[saved?.preset] ? Number(saved.preset) : 30
  return { preset: days, from: addDays(today, 1 - days), to: today, days }
}
/** The same number of days just before. */
export const before = ({ from, days }) => ({ from: addDays(from, -days), to: addDays(from, -1), days })
export const rangeText = ({ from, to }) => { const y = { month: 'short', day: 'numeric', year: 'numeric' }; return from === to ? showDay(from, y) : `${showDay(from, from.slice(0, 4) === to.slice(0, 4) ? undefined : y)} to ${showDay(to, y)}` }

export const NO_FILTERS = { device: '', source: '', country: '', visitor: '' }
const passes = (v, f) => (!f.device || v.device === f.device) && (!f.source || v.source === f.source) && (!f.country || v.country === f.country) && (!f.visitor || v.returning === (f.visitor === 'returning'))

/** Everything in a period for the visits that pass the filters. */
export function slice(model, { from, to }, filters = NO_FILTERS) {
  const inside = (x) => x.day >= from && x.day <= to
  const plain = !Object.values(filters).some(Boolean)
  return {
    from, to, days: daysBetween(from, to),
    visits: model.visits.filter((v) => inside(v) && passes(v, filters)),
    views: model.views.filter((v) => inside(v) && passes(v.visit, filters)),
    events: model.events.filter((e) => inside(e) && (e.visit ? passes(e.visit, filters) : plain)),
  }
}
/** The period before, or null when recording had not started by then: half a period is not a comparison. */
export const sliceBefore = (model, range, filters) => { const b = before(range); return model.first && model.first <= b.from ? slice(model, b, filters) : null }

const people = (list) => new Set(list.map((x) => x.visitor).filter(Boolean)).size
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null)
export const median = (list) => { if (!list.length) return null; const s = [...list].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
export function totals(s) {
  const n = s.visits.length
  const deep = s.visits.filter((v) => v.pages.length > 1)
  return {
    visits: n, views: s.views.length, visitors: people(s.visits), perDay: n / s.days,
    pagesPerVisit: mean(s.visits.map((v) => v.pages.length)),
    onePage: n ? ((n - deep.length) / n) * 100 : null,
    /* Time between the first and last page, so visits of one page have none and are left out. */
    length: median(deep.map((v) => v.end - v.start)),
    returning: n ? (s.visits.filter((v) => v.returning).length / n) * 100 : null,
    interactions: s.events.filter((e) => e.name !== 'scroll_depth').length,
  }
}
/** Percent change, or null when there is nothing to compare with. */
export const change = (now, then) => (then === null || then === undefined || then === 0 || now === null ? null : ((now - then) / then) * 100)

/** Largest first: { name, count, share }. Blank keys are counted out of the shares. */
export function rank(list, key, most = Infinity) {
  const counts = new Map()
  for (const x of list) { const k = key(x); if (k) counts.set(k, (counts.get(k) ?? 0) + 1) }
  const all = [...counts.values()].reduce((a, b) => a + b, 0)
  return [...counts].map(([name, count]) => ({ name, count, share: (count / all) * 100 })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, most)
}
/** Adds `was` and `change` to a ranking from the period before. */
export const against = (list, earlier) => { const was = new Map((earlier ?? []).map((x) => [x.name, x.count])); return list.map((x) => ({ ...x, was: earlier ? was.get(x.name) ?? 0 : null, change: earlier ? change(x.count, was.get(x.name) ?? 0) : null })) }

const startOf = { day: (d) => d, week: (d) => addDays(d, -((noon(d).getDay() + 6) % 7)), month: (d) => `${d.slice(0, 7)}-01` }
const nextOf = { day: (d) => addDays(d, 1), week: (d) => addDays(d, 7), month: (d) => { const x = noon(d); x.setMonth(x.getMonth() + 1); return dayOf(x) } }
export const MEASURES = { visits: 'Visits', visitors: 'Visitors', views: 'Pageviews' }
/** One entry per day, week or month, quiet ones included: { key, visits, visitors, views }. `part` marks a cut-off week or month. */
export function series(s, grain = 'day') {
  const groups = (list) => Map.groupBy(list, (x) => startOf[grain](x.day))
  const [visits, views] = [groups(s.visits), groups(s.views)]
  const out = []
  for (let key = startOf[grain](s.from); key <= s.to; key = nextOf[grain](key)) {
    const v = visits.get(key) ?? []
    out.push({ key, visits: v.length, visitors: people(v), views: views.get(key)?.length ?? 0, part: key < s.from || addDays(nextOf[grain](key), -1) > s.to })
  }
  return out
}
/** Up to 12 equal steps through a period, for a small line. Days left over at the start are dropped, so no step reads low. */
export function pulse(list, { from, to, days }, steps = 12) {
  const n = Math.min(steps, days)
  const size = Math.floor(days / n)
  const out = Array(n).fill(0)
  for (const x of list) { const i = n - 1 - Math.floor((daysBetween(x.day, to) - 1) / size); if (i >= 0 && x.day >= from) out[i] += 1 }
  return out
}
/** Counts for each weekday, Monday first, and hour. */
export function clock(visits) {
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0))
  for (const v of visits) { const d = new Date(v.start); grid[(d.getDay() + 6) % 7][d.getHours()] += 1 }
  return grid
}

/** One entry per page: views, visitors, entries, exits, share of its views that ended the visit. */
export function pageStats(s) {
  const stats = new Map()
  const of = (path) => { if (!stats.has(path)) stats.set(path, { path, name: pageName(path), views: 0, people: new Set(), entries: 0, exits: 0, onePage: 0 }); return stats.get(path) }
  for (const v of s.views) { const p = of(v.path); p.views += 1; p.people.add(v.visitor) }
  for (const v of s.visits) { const p = of(v.pages[0].path); p.entries += 1; of(v.pages.at(-1).path).exits += 1; if (v.pages.length === 1) p.onePage += 1 }
  return [...stats.values()].map(({ people: who, onePage, ...p }) => ({ ...p, visitors: who.size, exitRate: p.views ? Math.min(100, (p.exits / p.views) * 100) : null, onePageRate: p.entries ? (onePage / p.entries) * 100 : null })).sort((a, b) => b.views - a.views)
}
/** What people opened just before and just after a page. */
export function around(visits, path) {
  const [from, to] = [[], []]
  for (const { pages } of visits) pages.forEach((p, i) => { if (p.path === path) { from.push(pages[i - 1]?.path ?? 'Arrived here'); to.push(pages[i + 1]?.path ?? 'Left the site') } })
  return { from: rank(from, (x) => x), to: rank(to, (x) => x) }
}

/** How many visits each visitor made: [label, visitors]. */
export function frequency(visits) {
  const counts = [...Map.groupBy(visits, (v) => v.visitor).values()].map((l) => l.length)
  return [['1 visit', 1, 1], ['2 visits', 2, 2], ['3 to 5', 3, 5], ['6 to 10', 6, 10], ['11 or more', 11, Infinity]].map(([name, low, high]) => ({ name, count: counts.filter((n) => n >= low && n <= high).length }))
}
/** Weekly retention: of the visitors first seen in a week, the percent who came back 1, 2, … weeks later.
    null for weeks that are not over yet. "First seen" means since recording, or the loaded 180 days, began. */
export function cohorts(visits, most = 8, today = dayOf(Date.now())) {
  const mine = Map.groupBy(visits, (v) => v.visitor)
  const groups = new Map()
  for (const list of mine.values()) { const w = startOf.week(list[0].day); if (!groups.has(w)) groups.set(w, []); groups.get(w).push(new Set(list.map((v) => startOf.week(v.day)))) }
  const thisWeek = startOf.week(today)
  return Array.from({ length: most }, (_, i) => addDays(thisWeek, -7 * (most - i))).filter((w) => groups.has(w)).map((week) => {
    const set = groups.get(week)
    return { week, size: set.length, kept: Array.from({ length: most }, (_, n) => { const w = addDays(week, 7 * (n + 1)); return w >= thisWeek ? null : (set.filter((x) => x.has(w)).length / set.length) * 100 }) }
  })
}

/** Visitors with a pageview in the last five minutes, and what they last opened. */
export function live(model, now = Date.now()) {
  const recent = model.views.filter((v) => now - v.at < 5 * 60_000 && v.at <= now)
  const here = [...new Map(recent.map((v) => [v.visitor, v])).values()]
  return { here, pages: rank(here, (v) => v.path), sources: rank(here, (v) => v.visit.source), devices: rank(here, (v) => v.visit.device) }
}
export const minutes = (views, now = Date.now(), n = 30) => { const out = Array(n).fill(0); for (const v of views) { const ago = Math.floor((now - v.at) / 60_000); if (ago >= 0 && ago < n) out[n - 1 - ago] += 1 } return out }

/** Plain statements that are true of the numbers shown. Small samples say nothing. */
export function insights(s, prev) {
  const out = []
  const t = totals(s)
  if (t.visits < 20) return out
  const growth = prev && prev.visits.length >= 20 ? change(t.visits, prev.visits.length) : null
  if (growth !== null && Math.abs(growth) >= 5) out.push({ id: 'growth', to: 'traffic', title: `Visits are ${growth > 0 ? 'up' : 'down'} ${Math.abs(Math.round(growth))}%`, note: `${t.visits.toLocaleString('en-CA')} against ${prev.visits.length.toLocaleString('en-CA')} in the ${s.days} days before.` })
  if (prev) {
    const moved = against(rank(s.visits, (v) => v.source), rank(prev.visits, (v) => v.source)).filter((x) => Math.max(x.count, x.was) >= 10).sort((a, b) => Math.abs(b.count - b.was) - Math.abs(a.count - a.was))[0]
    if (moved && moved.count !== moved.was) out.push({ id: 'source', to: 'acquisition', title: `${moved.name} changed the most`, note: `${moved.count} visits, ${moved.was} before.` })
  }
  const [busy] = [...series(s)].sort((a, b) => b.visits - a.visits)
  if (busy.visits > t.perDay * 1.5) out.push({ id: 'peak', to: 'traffic', title: `${showDay(busy.key, { weekday: 'long', month: 'short', day: 'numeric' })} was the busiest day`, note: `${busy.visits} visits, when a usual day has ${Math.round(t.perDay)}.` })
  const leaky = pageStats(s).filter((p) => p.entries >= 15 && p.onePageRate >= 60).sort((a, b) => b.onePageRate - a.onePageRate)[0]
  if (leaky) out.push({ id: 'leaky', to: 'pages', title: `${leaky.name} is often the only page seen`, note: `${Math.round(leaky.onePageRate)}% of visits that start there go no further.` })
  const back = [t.returning, prev && totals(prev).returning]
  if (back[1] && Math.abs(back[0] - back[1]) >= 2) out.push({ id: 'back', to: 'audience', title: `${back[0] > back[1] ? 'More' : 'Fewer'} people came back`, note: `${Math.round(back[0])}% of visits, ${Math.round(back[1])}% before.` })
  const [top] = pageStats(s)
  out.push({ id: 'top', to: 'pages', title: `${top.name} is opened the most`, note: `${Math.round((top.views / t.views) * 100)}% of all pageviews.` })
  const phones = s.visits.filter((v) => v.device === 'Mobile')
  if (phones.length >= 20) {
    const rest = s.visits.filter((v) => v.device === 'Desktop')
    const [a, b] = [phones, rest].map((l) => mean(l.map((v) => v.pages.length)))
    if (b && Math.abs(a - b) / b > 0.15) out.push({ id: 'phones', to: 'devices', title: `Phone visitors open ${a < b ? 'fewer' : 'more'} pages`, note: `${a.toFixed(1)} a visit, against ${b.toFixed(1)} on a computer.` })
  }
  return out
}

/** Text a spreadsheet opens as text: quotes doubled, and a leading = + - @ kept from running as a formula. */
export function toCsv(columns, rows) {
  const cell = (v) => { if (v === null || v === undefined) return ''; if (typeof v === 'number') return String(Math.round(v * 100) / 100); const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v); return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
  return [columns.map((c) => cell(c.label)), ...rows.map((r) => columns.map((c) => cell(r[c.key])))].map((r) => r.join(',')).join('\r\n')
}

export const number = (n) => (n === null || n === undefined ? 'No data' : Math.round(n).toLocaleString('en-CA'))
export const decimal = (n) => (n === null ? 'No data' : n.toFixed(1))
export const percent = (n) => (n === null ? 'No data' : n > 0 && n < 1 ? 'Under 1%' : `${Math.round(n)}%`)
export const duration = (ms) => { if (ms === null) return 'No data'; const s = Math.round(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${pad(s % 60)}s` }

/** One entry per value of `key`, with how those visits went. `earlier` adds `was` and `change`. */
export function groups(s, key, earlier) {
  const was = earlier ? new Map([...Map.groupBy(earlier.visits.filter(key), key)].map(([k, l]) => [k, l.length])) : null
  const all = s.visits.filter(key)
  return [...Map.groupBy(all, key)].map(([name, visits]) => {
    return { name, ...totals({ days: s.days, visits, views: visits.flatMap((v) => v.pages), events: [] }), share: (visits.length / all.length) * 100, was: was ? was.get(name) ?? 0 : null, change: was ? change(visits.length, was.get(name) ?? 0) : null, interactions: (visits.reduce((n, v) => n + v.events, 0) / visits.length) * 100 }
  }).sort((a, b) => b.visits - a.visits || String(a.name).localeCompare(String(b.name)))
}
/** Places with fewer visitors than this are only shown together, so nobody can be picked out. */
export const FEWEST = 3
export function places(visits, key) {
  const list = [...Map.groupBy(visits.filter(key), key)].map(([name, l]) => ({ name, count: l.length, visitors: people(l) }))
  const all = list.reduce((n, p) => n + p.count, 0)
  const shown = list.filter((p) => p.visitors >= FEWEST).sort((a, b) => b.count - a.count)
  const rest = list.filter((p) => p.visitors < FEWEST)
  const other = rest.length ? [{ name: 'Other places', count: rest.reduce((n, p) => n + p.count, 0), visitors: null, other: true }] : []
  return [...shown, ...other].map((p) => ({ ...p, share: (p.count / all) * 100 }))
}
export const eventGroups = (events, visits, earlier) => against(rank(events.filter((e) => e.name !== 'scroll_depth'), (e) => e.name), earlier && rank(earlier.events.filter((e) => e.name !== 'scroll_depth'), (e) => e.name)).map((e) => ({ ...e, title: eventName(e.name), per100: visits.length ? (e.count / visits.length) * 100 : null }))
/** Share of pageviews that got at least this far down the page. */
export function scrollDepth(events) {
  const list = events.filter((e) => e.name === 'scroll_depth')
  return { count: list.length, steps: [25, 50, 75, 100].map((at) => ({ at, share: list.length ? (list.filter((e) => e.value >= at).length / list.length) * 100 : null })) }
}

/* What a report can hold. The same tables fill the export menus, so a file always matches a screen. */
const col = (key, label, format, shown = label) => ({ key, label, format, shown })
const WAS = [col('was', 'Period before', number), col('change', 'Change %', (n) => (n === null ? 'No data' : `${n > 0 ? '+' : ''}${Math.round(n)}%`))]
const HOW = [col('visits', 'Visits', number), col('visitors', 'Visitors', number), col('share', 'Share %', percent), col('pagesPerVisit', 'Pages a visit', decimal), col('onePage', 'One page only %', percent), col('seconds', 'Time on site (s)', (s) => duration(s === null ? null : s * 1000), 'Time on site')]
const seconds = (list) => list.map((x) => ({ ...x, seconds: x.length === null ? null : x.length / 1000 }))
const dates = (grain) => ({ columns: () => [col('key', grain === 'day' ? 'Date' : `${cap(grain)} starting`), col('visits', 'Visits', number), col('visitors', 'Visitors', number), col('views', 'Pageviews', number)], rows: (s) => series(s, grain) })
const grouped = (label, key, needs) => ({ needs, columns: () => [col('name', label), ...HOW], rows: (s, prev) => seconds(groups(s, key, prev)) })
export const REPORTS = {
  days: { title: 'Daily totals', compare: false, ...dates('day') },
  weeks: { title: 'Weekly totals', compare: false, ...dates('week') },
  months: { title: 'Monthly totals', compare: false, ...dates('month') },
  pages: {
    title: 'Pages', compare: true,
    columns: () => [col('path', 'Page'), col('views', 'Pageviews', number), col('visitors', 'Visitors', number), col('entries', 'Visits started here', number), col('exits', 'Visits ended here', number), col('exitRate', 'Ended here %', percent)],
    rows: (s, prev) => { const was = prev && new Map(pageStats(prev).map((p) => [p.path, p.views])); return pageStats(s).map((p) => ({ ...p, was: was ? was.get(p.path) ?? 0 : null, change: was ? change(p.views, was.get(p.path) ?? 0) : null })) },
  },
  sources: { title: 'Sources', compare: true, ...grouped('Source', (v) => v.source) },
  channels: { title: 'Channels', compare: true, ...grouped('Channel', (v) => v.channel) },
  campaigns: { title: 'Campaigns', compare: true, ...grouped('Campaign', (v) => v.campaign, 'campaign') },
  devices: { title: 'Devices', compare: true, ...grouped('Device', (v) => v.device) },
  browsers: { title: 'Browsers', compare: true, ...grouped('Browser', (v) => v.browser, 'browser') },
  countries: { title: 'Countries', compare: true, ...grouped('Country', (v) => (v.country ? countryName(v.country) : null), 'country') },
  events: {
    title: 'Interactions', compare: true,
    columns: () => [col('title', 'Interaction'), col('count', 'Count', number), col('share', 'Share %', percent), col('per100', 'Per 100 visits', decimal)],
    rows: (s, prev) => eventGroups(s.events, s.visits, prev),
  },
}
/** { title, columns, rows } for one report. */
export function report(kind, s, prev) {
  const r = REPORTS[kind]
  return { title: r.title, columns: [...r.columns(), ...(r.compare && prev ? WAS : [])], rows: r.rows(s, prev) }
}
