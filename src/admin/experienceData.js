import { missing } from './insights'

/* Rules for experiences. No JSX. Dates are stored as one line of text, such as
   "Feb 2026 - Present", which the public site reads (stamp() in portfolioSystems.js). */
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/* A term counts from the month it starts, as on the public site. */
const TERMS = { Winter: 1, Spring: 5, Summer: 5, Fall: 9 }
export const STARTS = [...MONTHS, ...Object.keys(TERMS)]
const unitOf = (word) => STARTS.find((u) => u.slice(0, 3).toLowerCase() === word.slice(0, 3).toLowerCase())
const at = (unit, year) => Number(year) * 12 + (TERMS[unit] ?? MONTHS.indexOf(unit) + 1) - 1

/** "Feb 2026 - Present · 1 mo" → its parts, or null when the text is something else. */
export function parseDates(text = '') {
  const point = (s) => { const m = /^([A-Za-z]{3,})\.?\s+(\d{4})$/.exec(s?.trim() ?? ''); const unit = m && unitOf(m[1]); return unit ? { unit, year: m[2] } : null }
  const [from, to] = text.split('·')[0].split(/\s+[-–—]\s+/)
  const start = point(from)
  if (!start) return null
  const state = /present/i.test(to ?? '') ? 'current' : /incoming/i.test(to ?? '') ? 'incoming' : 'ended'
  const end = state === 'ended' ? point(to) : null
  if (state === 'ended' && !end) return null
  return { start, end, state }
}

export function formatDates({ start, end, state }) {
  const last = state === 'current' ? 'Present' : state === 'incoming' ? 'Incoming' : `${end.unit} ${end.year}`
  return `${start.unit} ${start.year} - ${last}`
}

const thisMonth = (now) => now.getFullYear() * 12 + now.getMonth()

/** Months counted from year 0, both ends included. Null when the dates cannot be read. */
export function span(text, now = new Date()) {
  const d = parseDates(text)
  if (!d) return null
  const from = at(d.start.unit, d.start.year)
  const to = d.state === 'current' ? Math.max(from, thisMonth(now)) : d.state === 'incoming' ? from : at(d.end.unit, d.end.year)
  return { from, to, state: d.state, exact: !(d.start.unit in TERMS) && !(d.end?.unit in TERMS) }
}

/** "1 yr 3 mos". Empty for terms and roles that have not started, where a count would be a guess. */
export function duration(text, now) {
  const s = span(text, now)
  if (!s || !s.exact || s.state === 'incoming') return ''
  const n = s.to - s.from + 1
  const part = (v, unit) => (v ? `${v} ${unit}${v > 1 ? 's' : ''}` : '')
  return [part(Math.floor(n / 12), 'yr'), part(n % 12, 'mo')].filter(Boolean).join(' ')
}

/** Some types carry a copied length, such as "Permanent Part-time · 5 mos". Only the type counts. */
export const typeOf = (x) => { const t = (x.type ?? '').split('·')[0].trim(); return /^\d+\s*(mo|yr)s?$/i.test(t) ? '' : t }

/** From the same checks the dashboard counts, so the two always agree. */
export const STATUS = { complete: 'Complete', description: 'Needs description', info: 'Missing information' }
export function statusOf(x) {
  const gaps = missing('experiences', x).map((g) => g.key)
  return gaps.some((k) => k !== 'description') ? 'info' : gaps.length ? 'description' : 'complete'
}

export function initials(org = '') {
  const words = org.split(/\s+/).filter((w) => w && !/^(of|the|and|for|at|&)$/i.test(w))
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0]?.match(/[A-Z]/g)?.slice(0, 2).join('') || words[0]?.[0]) ?? '?').toUpperCase()
}

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0)

/** Puts one row at a place, counted from 1, and numbers the list again so no two share a number. */
export function place(rows, id, at) {
  const list = rows.filter((x) => x.id !== id).sort(byOrder)
  list.splice(Math.max(0, at - 1), 0, rows.find((x) => x.id === id))
  return list.map((x, n) => (x.order === n + 1 ? x : { ...x, order: n + 1 }))
}

/** Moves one row a place up or down. */
export function move(rows, id, step) {
  const list = [...rows].sort(byOrder)
  const i = list.findIndex((x) => x.id === id)
  return i < 0 || !list[i + step] ? rows : place(rows, id, i + step + 1)
}

/** Rows by the year they started, newest first, on one shared scale. Roles may overlap freely. */
export function timeline(rows, now = new Date()) {
  const placed = rows.map((x) => ({ x, s: span(x.dates, now) }))
  const dated = placed.filter((p) => p.s).sort((a, b) => b.s.from - a.s.from || b.s.to - a.s.to || byOrder(a.x, b.x))
  const undated = placed.filter((p) => !p.s).map((p) => p.x)
  if (!dated.length) return { years: [], ticks: [], undated }
  const first = Math.min(...dated.map((p) => p.s.from))
  /* Room after a role that has not started, so its bar can be seen. */
  const last = Math.max(thisMonth(now), ...dated.map((p) => p.s.to + (p.s.state === 'incoming' ? 3 : 0))) + 1
  const pct = (n) => ((n - first) / (last - first)) * 100
  const years = []
  for (const { x, s } of dated) {
    const year = Math.floor(s.from / 12)
    if (years.at(-1)?.year !== year) years.push({ year, rows: [] })
    years.at(-1).rows.push({ x, state: s.state, left: pct(s.from), width: (s.state === 'incoming' ? 100 : pct(s.to + 1)) - pct(s.from) })
  }
  const ticks = []
  for (let y = Math.ceil(first / 12); y * 12 < last; y += 1) ticks.push({ year: y, left: pct(y * 12) })
  return { years, ticks, undated, today: pct(thisMonth(now) + now.getDate() / 31) }
}

/** The fields src/schemas/experience.schema.js requires, and dates that make sense. `when` is the date picker. */
export function problems(draft, when) {
  const found = {}
  if (!draft.title?.trim()) found.title = 'Enter the position title.'
  if (!draft.org?.trim()) found.org = 'Enter the organization.'
  if (when) {
    const year = (p) => /^(19|20)\d{2}$/.test(p.year)
    if (!when.start.unit || !year(when.start)) found.start = 'Choose a start month and a four-digit year.'
    if (when.state === 'ended') {
      if (!when.end.unit || !year(when.end)) found.end = 'Choose an end month and a four-digit year.'
      else if (!found.start && at(when.end.unit, when.end.year) < at(when.start.unit, when.start.year)) found.end = 'The end is before the start.'
    }
  } else if (!draft.dates?.trim()) found.start = 'Choose when you started.'
  return found
}
