import { verticalCompactor } from 'react-grid-layout/core'

/* Which widgets are on each board, where, and how big. Only placement lives here:
   nothing in this file can touch portfolio content. */

export const ROW = 24
export const GAP = 16
export const COLS = { lg: 12, md: 6 }

/** size and min are [columns, rows] on the 12-column grid. */
export const WIDGETS = {
  overview: { title: 'Portfolio overview', about: 'How much is finished, and shortcuts to add more', size: [7, 11], min: [4, 7] },
  matrix: { title: 'Completion matrix', about: 'One square per item. Select a square to edit it', size: [5, 11], min: [4, 7] },
  kpis: { title: 'Key numbers', about: 'Completion, content counts, unread messages and visits', size: [12, 4], min: [4, 4] },
  intelligence: { title: 'Portfolio intelligence', about: 'Scores from your content and what would raise them most', size: [7, 10], min: [4, 7] },
  traffic: { title: 'Portfolio traffic', about: 'Visits per day against the period before', size: [8, 11], min: [4, 8] },
  activity: { title: 'Recent activity', about: 'What changed, newest first', size: [5, 10], min: [3, 5] },
  messages: { title: 'Messages', about: 'The latest messages, unread first', size: [4, 7], min: [3, 5] },
  projects: { title: 'Recent projects', about: 'Your latest edits first, then site order', size: [7, 12], min: [3, 6] },
  certifications: { title: 'Certifications', about: 'Counts by issuer and your newest certificates', size: [5, 10], min: [3, 6] },
  productivity: { title: 'Productivity', about: 'What is waiting, what to do next, what you just edited', size: [4, 11], min: [3, 6] },
  actions: { title: 'Quick actions', about: 'Create content or jump to a page', size: [4, 7], min: [2, 4] },
  system: { title: 'System status', about: 'Service checks, errors and the latest deployment', size: [4, 10], min: [3, 6] },
  /* The analytics overview. */
  'an-figures': { title: 'Key figures', about: 'Visits, visitors, pageviews, daily average and growth', size: [12, 4], min: [4, 3] },
  'an-traffic': { title: 'Traffic', about: 'Visits, visitors or pageviews over time', size: [8, 11], min: [4, 7] },
  'an-insights': { title: 'What changed', about: 'The largest changes, in words', size: [4, 11], min: [3, 5] },
  'an-pages': { title: 'Top pages', about: 'The pages opened most', size: [5, 8], min: [3, 5] },
  'an-sources': { title: 'Where visits start', about: 'Direct, search, LinkedIn, GitHub and other sites', size: [4, 8], min: [3, 5] },
  'an-devices': { title: 'Devices', about: 'Computers, phones and tablets', size: [3, 8], min: [3, 5] },
  'an-clock': { title: 'When people visit', about: 'Visits by weekday and hour', size: [7, 10], min: [4, 10] },
  'an-activity': { title: 'Recent activity', about: 'The latest pages opened and links selected', size: [5, 10], min: [3, 5] },
}

const board = (...cells) => ({ lg: cells.map(([i, x, y, w, h]) => ({ i, x, y, w, h })), hidden: [] })

export const PRESETS = {
  overview: board(
    ['overview', 0, 0, 7, 11], ['matrix', 7, 0, 5, 11], ['kpis', 0, 11, 12, 4],
    ['intelligence', 0, 15, 7, 10], ['activity', 7, 15, 5, 10], ['traffic', 0, 25, 8, 11], ['productivity', 8, 25, 4, 11],
  ),
  analytics: board(
    ['traffic', 0, 0, 8, 11], ['system', 8, 0, 4, 11], ['kpis', 0, 11, 12, 4],
    ['intelligence', 0, 15, 7, 10], ['certifications', 7, 15, 5, 10],
  ),
  productivity: board(
    ['productivity', 0, 0, 7, 13], ['actions', 7, 0, 5, 7], ['messages', 7, 7, 5, 6],
    ['projects', 0, 13, 7, 12], ['activity', 7, 13, 5, 12],
  ),
  custom: board(),
  visits: board(
    ['an-figures', 0, 0, 12, 4], ['an-traffic', 0, 4, 8, 11], ['an-insights', 8, 4, 4, 11],
    ['an-pages', 0, 15, 5, 8], ['an-sources', 5, 15, 4, 8], ['an-devices', 9, 15, 3, 8],
    ['an-clock', 0, 23, 7, 10], ['an-activity', 7, 23, 5, 10],
  ),
}
/* Arrangements offered in Settings. Applying one replaces a single tab, and can be undone. */
export const STARTERS = [
  { id: 'standard', name: 'Standard', about: 'The arrangement the dashboard starts with', board: PRESETS.overview },
  { id: 'compact', name: 'Compact', about: 'Seven widgets in short rows, most of it on one screen', board: board(
    ['kpis', 0, 0, 12, 4], ['traffic', 0, 4, 5, 8], ['activity', 5, 4, 4, 8], ['messages', 9, 4, 3, 8],
    ['projects', 0, 12, 5, 8], ['productivity', 5, 12, 4, 8], ['system', 9, 12, 3, 8],
  ) },
  { id: 'analytics', name: 'Analytics Focus', about: 'Traffic, system status and scores first', board: PRESETS.analytics },
  { id: 'minimal', name: 'Minimal Workspace', about: 'What is waiting, and your messages', board: board(
    ['productivity', 0, 0, 7, 11], ['messages', 7, 0, 5, 11],
  ) },
]
/* The dashboard's own tabs. `visits` is the analytics overview, so it is not one of them. */
export const PRESET_NAMES = [['overview', 'Overview'], ['analytics', 'Analytics'], ['productivity', 'Productivity'], ['custom', 'Custom']]

const clamp = (n, low, high) => Math.min(Math.max(n, low), high)
const pick = ({ i, x, y, w, h }) => ({ i, x, y, w, h })
const byPlace = (a, b) => a.y - b.y || a.x - b.x
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
export const minSize = (id, cols) => [Math.min(WIDGETS[id].min[0], cols === 12 ? 12 : 3), WIDGETS[id].min[1]]

/** Drop items upward into free space, with sizes inside their limits. Never leaves an overlap. */
export function settle(items, cols) {
  const inside = items.map((item) => {
    const [minW, minH] = minSize(item.i, cols)
    const w = clamp(item.w, minW, cols)
    return { i: item.i, w, h: clamp(item.h, minH, 40), x: clamp(item.x, 0, cols - w), y: item.y }
  })
  return verticalCompactor.compact(inside, cols).map(pick)
}

/** First free slot that fits, scanning left to right and then down. */
function place(items, id, cols) {
  const [w, h] = [Math.min(WIDGETS[id].size[0], cols), WIDGETS[id].size[1]]
  for (let y = 0; ; y++) {
    for (let x = 0; x <= cols - w; x++) {
      const spot = { i: id, x, y, w, h }
      if (!items.some((o) => overlaps(o, spot))) return settle([...items, spot], cols)
    }
  }
}

/** Tablet arrangement worked out from the desktop one: narrow neighbours share a row, the rest go full width. */
export function derive(items) {
  const list = [...items].sort(byPlace)
  const out = []
  let y = 0
  for (let n = 0; n < list.length; n++) {
    const [a, b] = [list[n], list[n + 1]]
    if (a.w <= 5 && b?.w <= 5) {
      const h = Math.max(a.h, b.h)
      out.push({ i: a.i, x: 0, y, w: 3, h }, { i: b.i, x: 3, y, w: 3, h })
      y += h
      n++
    } else {
      out.push({ i: a.i, x: 0, y, w: 6, h: a.h })
      y += a.h
    }
  }
  return settle(out, 6)
}

/** size is 'lg' or 'md'. Hidden widgets keep their place but are left out unless asked for. */
export function layoutFor(b, size, withHidden = false) {
  const show = (list) => (withHidden ? list : list.filter((o) => !b.hidden.includes(o.i)))
  return size === 'md' ? (b.md ? settle(show(b.md), 6) : derive(show(b.lg))) : settle(show(b.lg), 12)
}

/** Phone order: one column, top to bottom. */
export function orderFor(b, withHidden = false) {
  return (b.sm ?? [...b.lg].sort(byPlace).map((o) => o.i)).filter((id) => withHidden || !b.hidden.includes(id))
}

export function addWidget(b, id) {
  if (b.lg.some((o) => o.i === id)) return { ...b, hidden: b.hidden.filter((x) => x !== id) }
  return { ...b, lg: place(b.lg, id, 12), ...(b.md && { md: place(b.md, id, 6) }), ...(b.sm && { sm: [...b.sm, id] }) }
}

export function removeWidget(b, id) {
  const without = (list) => list.filter((o) => o.i !== id)
  return { ...b, lg: settle(without(b.lg), 12), ...(b.md && { md: settle(without(b.md), 6) }), ...(b.sm && { sm: b.sm.filter((x) => x !== id) }), hidden: b.hidden.filter((x) => x !== id) }
}

export function reorder(b, id, by) {
  const sm = orderFor(b, true)
  const from = sm.indexOf(id)
  const to = clamp(from + by, 0, sm.length - 1)
  sm.splice(to, 0, ...sm.splice(from, 1))
  return { ...b, sm }
}

/** Keyboard move. Up and down swap with the neighbour in that direction; left and right step one column. */
export function nudge(items, id, key, cols) {
  const list = items.map(pick)
  const me = list.find((o) => o.i === id)
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const up = key === 'ArrowUp'
    const near = list
      .filter((o) => o !== me && o.x < me.x + me.w && me.x < o.x + o.w && (up ? o.y < me.y : o.y > me.y))
      .sort((a, b) => (up ? b.y - a.y : a.y - b.y))[0]
    if (!near) return items
    if (up) { me.y = near.y; near.y = me.y + me.h } else { near.y = me.y; me.y = near.y + near.h }
  } else {
    const x = clamp(me.x + (key === 'ArrowLeft' ? -1 : 1), 0, cols - me.w)
    if (x === me.x) return items
    me.x = x
    const hit = list.find((o) => o !== me && overlaps(o, me))
    if (hit && key === 'ArrowLeft' && me.x + me.w + hit.w <= cols) hit.x = me.x + me.w
    else if (hit) hit.y = me.y + me.h
  }
  return settle(list, cols)
}

/* Saving, in this browser. `boards` holds only presets the user has changed. */
const KEY = 'admin.dashboard'
const FRESH = { v: 1, preset: 'overview', at: null, boards: {} }
let unsaved = null

function cleanItems(list, cols) {
  if (!Array.isArray(list)) return null
  const seen = new Set()
  const good = list.filter((o) => {
    if (!o || !Object.hasOwn(WIDGETS, o.i) || seen.has(o.i) || ![o.x, o.y, o.w, o.h].every((n) => Number.isInteger(n) && n >= 0)) return false
    seen.add(o.i)
    return true
  })
  return settle(good, cols)
}

function cleanBoard(raw) {
  const lg = cleanItems(raw?.lg, 12)
  if (!lg) return null
  const ids = lg.map((o) => o.i)
  const same = (list) => list?.length === ids.length && list.every((id) => ids.includes(id))
  const md = cleanItems(raw.md, 6)
  const sm = Array.isArray(raw.sm) ? [...new Set(raw.sm)] : null
  return {
    lg,
    ...(md && same(md.map((o) => o.i)) && { md }),
    ...(same(sm) && { sm }),
    hidden: Array.isArray(raw.hidden) ? ids.filter((id) => raw.hidden.includes(id)) : [],
  }
}

/** Returns { data, recovered }. Unreadable data is set aside under a backup key, never silently dropped. */
export function load() {
  if (unsaved) return { data: unsaved, recovered: false }
  let raw = null
  try {
    raw = localStorage.getItem(KEY)
    if (!raw) return { data: FRESH, recovered: false }
    const saved = JSON.parse(raw)
    if (saved?.v !== 1 || typeof saved.boards !== 'object' || !saved.boards) throw new Error('Unknown layout format')
    const boards = {}
    let recovered = false
    for (const name of Object.keys(PRESETS)) {
      if (!Object.hasOwn(saved.boards, name)) continue
      const b = cleanBoard(saved.boards[name])
      if (b) boards[name] = b
      else recovered = true
    }
    if (recovered) localStorage.setItem(`${KEY}.backup`, raw)
    return { data: { v: 1, preset: PRESET_NAMES.some(([id]) => id === saved.preset) ? saved.preset : 'overview', at: saved.at ?? null, boards }, recovered }
  } catch {
    try { if (raw) localStorage.setItem(`${KEY}.backup`, raw) } catch { /* storage is blocked, nothing to keep */ }
    return { data: FRESH, recovered: Boolean(raw) }
  }
}

/** True when it reached storage. When it did not, the change still holds until the page is closed. */
export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    unsaved = null
  } catch {
    unsaved = data
  }
  /* Browsers tell only the other tabs. Everything on this page that shows a layout hears it here. */
  window.dispatchEvent(new Event(SAVED))
  return !unsaved
}
export const SAVED = 'admin-layouts-saved'
export const isUnsaved = () => unsaved !== null

/** Every tab of the dashboard and the analytics overview back to its default. Returns a function that undoes it. */
export function resetAll() {
  const before = load().data
  save(FRESH)
  return () => save(before)
}

export const isLayoutKey = (key) => key === KEY
export const boardOf = (data, preset = data.preset) => data.boards[preset] ?? PRESETS[preset]
