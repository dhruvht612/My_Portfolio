import { CHECKS, CONTENT, TYPES } from './config'

/* Every number on the dashboard that describes the portfolio comes from here,
   and every one is a share of passed checks. No weights, targets or grades. */

const rows = (db, type) => (type === 'profile' ? [db.profile] : db[type])
const pct = (passed, total) => (total ? Math.round((passed / total) * 100) : 0)

export const missing = (type, item) => (CHECKS[type] || []).filter((c) => !c.ok(item))

/** "No card image, no repository link", or "Finished". */
export const gapText = (type, item) =>
  missing(type, item).map((c, i) => (i ? c.gap[0].toLowerCase() + c.gap.slice(1) : c.gap)).join(', ') || 'Finished'

function tally(db, types) {
  let passed = 0
  let total = 0
  for (const type of types) {
    for (const item of rows(db, type)) {
      total += CHECKS[type].length
      passed += CHECKS[type].length - missing(type, item).length
    }
  }
  return { passed, total, pct: pct(passed, total) }
}

export function finishedCount(db, type) {
  const list = rows(db, type)
  return { finished: list.filter((x) => !missing(type, x).length).length, total: list.length }
}

export function portfolioScores(db) {
  return {
    health: tally(db, [...CONTENT, 'profile']),
    content: tally(db, CONTENT),
    profile: tally(db, ['profile']),
    projects: tally(db, ['projects']),
    experiences: tally(db, ['experiences']),
  }
}

/** One entry per gap that actually exists, largest first. */
export function recommendations(db) {
  const { total } = portfolioScores(db).health
  return [...CONTENT, 'profile']
    .flatMap((type) =>
      CHECKS[type].map((check) => {
        const items = rows(db, type).filter((x) => !check.ok(x))
        return {
          id: `${type}-${check.key}`,
          type,
          text: check.todo(items.length),
          items,
          points: (items.length / total) * 100,
          to: type === 'profile' ? '/admin/profile' : `${TYPES[type].path}?gap=${check.key}`,
        }
      }),
    )
    .filter((r) => r.items.length)
    .sort((a, b) => b.points - a.points)
}

/** Change against the previous period of the same length, or null when there is no such history. */
export function trend(views, days) {
  if (views.length < days * 2) return null
  const sum = (list) => list.reduce((n, d) => n + d.count, 0)
  const now = sum(views.slice(-days))
  const before = sum(views.slice(-days * 2, -days))
  return before ? Math.round(((now - before) / before) * 100) : null
}

/** Notices are derived from messages, errors and drafts; none are stored or made up. */
export function notices(db) {
  return [
    ...db.messages.filter((m) => m.unread).map((m) => ({ id: `msg-${m.id}`, kind: 'Message', title: `Message from ${m.name}`, detail: m.text, at: m.at, to: `/admin/messages?id=${m.id}` })),
    ...db.errors.map((e) => ({ id: `err-${e.id}`, kind: 'Error', title: 'A page crashed for a visitor', detail: `${e.message} on ${e.path}`, at: e.at, to: '/admin/logs' })),
    ...db.blog.filter((b) => !b.published).map((b) => ({ id: `draft-${b.id}`, kind: 'Draft', title: 'Unpublished draft', detail: b.title, at: b.at, to: `/admin/blog/edit/${b.id}` })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at))
}
