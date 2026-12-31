import { byOrder, move } from './experienceData'
import { missing } from './insights'

/* Rules for skills and their groups, and where each star sits. No JSX. A skill names its group by title, as in src/data. */
export const LEVELS = ['Intermediate', 'Advanced', 'Expert']
/** 1 to 3, or 0 when the level is empty or is some other text. Only an order, never a score. */
export const rank = (level) => LEVELS.indexOf(level) + 1
export const levelText = (level) => level || 'No proficiency set'

export const nextOrder = (rows, group) => Math.max(0, ...rows.filter((x) => x.group === group).map((x) => Number(x.order) || 0)) + 1

/** Moves skills to the end of another group, keeping their order. */
export function assign(rows, ids, group) {
  let order = nextOrder(rows, group)
  const moved = new Map(rows.filter((x) => ids.includes(x.id) && x.group !== group).sort(byOrder).map((x) => [x.id, order++]))
  return rows.map((x) => (moved.has(x.id) ? { ...x, group, order: moved.get(x.id) } : x))
}

/** One place earlier or later inside its own group. */
export function moveInGroup(rows, id, step) {
  const group = rows.find((x) => x.id === id)?.group
  const next = new Map(move(rows.filter((x) => x.group === group), id, step).map((x) => [x.id, x]))
  return rows.map((x) => next.get(x.id) ?? x)
}

export const SORTS = {
  order: ['Display order', byOrder],
  title: ['Name', (a, b) => a.title.localeCompare(b.title)],
  level: ['Proficiency', (a, b) => rank(b.level) - rank(a.level) || byOrder(a, b)],
}

/** What every view shows: the groups in order, each with the skills that pass the filters. */
export function clusters(groups, skills, { query = '', facet = '', level = '', gaps = false, sort = 'order' } = {}) {
  const q = query.trim().toLowerCase()
  const filtered = Boolean(q || level || gaps)
  return [...groups].sort(byOrder)
    .map((group, i) => {
      const own = skills.filter((x) => x.group === group.title)
      const rows = own.filter((x) => (!q || x.title.toLowerCase().includes(q)) && (!level || x.level === level) && (!gaps || missing('skills', x).length))
      return { group, tone: i % 4, total: own.length, rows: rows.sort(SORTS[sort][1]) }
    })
    .filter((c) => (!facet || c.group.title === facet) && (c.rows.length || !filtered))
}

export function problems(type, draft, db) {
  const found = {}
  const title = draft.title.trim()
  if (!title) found.title = 'Enter a name to save this.'
  if (type === 'skills' && !db.groups.some((g) => g.title === draft.group)) found.group = db.groups.length ? 'Choose a group.' : 'Create a group first.'
  /* Skills find their group by its name here, so two groups cannot share one. */
  if (type === 'groups' && db.groups.some((g) => g.id !== draft.id && g.title.toLowerCase() === title.toLowerCase())) found.title = 'Another group has this name.'
  return found
}

/* ---- Star positions ---- */

/* More proficient sits closer to the group. */
const ORBIT = [1.1, 1.1, 1, 0.88]
const labelWidth = (text) => Math.min(124, Math.max(40, text.length * 7 + 10))
const hubWidth = (text) => text.length * 7.6 + 58

/** Points spaced evenly along an ellipse, by distance rather than angle. */
function ellipse(rx, ry, n, shift) {
  const steps = 360
  const at = (i) => { const a = (i / steps) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * rx, Math.sin(a) * ry] }
  const length = [0]
  for (let i = 1; i <= steps; i += 1) length.push(length[i - 1] + Math.hypot(at(i)[0] - at(i - 1)[0], at(i)[1] - at(i - 1)[1]))
  const total = length[steps]
  return { total, points: Array.from({ length: n }, (_, k) => at(length.findIndex((l) => l >= (((k + shift) / n) % 1) * total))) }
}

/** The space a star and its label take. Labels point away from the group, so its line never crosses them. */
export function boxOf(n) {
  const w = labelWidth(n.title) / 2
  return n.label === 'above' ? [n.x - w, n.y - 32, n.x + w, n.y + 13] : [n.x - w, n.y - 13, n.x + w, n.y + 32]
}
const overlap = (a, b) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])]

function orbit({ group, rows }, width, shift) {
  const n = rows.length
  if (!n) return { top: -40, height: 80, nodes: [] }
  const rx = Math.min(width / 2 - 62, 300) / 1.1
  let ry = 108
  let rings
  /* Taller, then more rings, until every star has room. */
  for (;; ry += 14) {
    rings = []
    for (let k = 0; rx - k * 96 >= 104 && ry - k * 78 >= 96; k += 1) rings.push({ rx: rx - k * 96, ry: ry - k * 78 })
    if (!rings.length) rings.push({ rx: Math.max(rx, 60), ry })
    for (const r of rings) r.room = Math.floor(ellipse(r.rx, r.ry, 0, 0).total / 80)
    if (rings.reduce((sum, r) => sum + r.room, 0) >= n) break
  }
  const half = ry * 1.1 + 36
  const nodes = []
  let from = 0
  for (const r of rings) {
    const some = rows.slice(from, from + r.room)
    from += some.length
    ellipse(r.rx, r.ry, some.length, shift).points.forEach(([x, y], i) => {
      const k = ORBIT[rank(some[i].level)]
      nodes.push({ id: some[i].id, title: some[i].title, x: x * k, y: y * k, label: y < -12 ? 'above' : 'below' })
    })
  }
  /* Nudge apart anything that still touches. The group itself stays put. */
  const w = hubWidth(group.title) / 2 + 6
  const hub = [-w, -28, w, 28]
  for (let pass = 0; pass < 80; pass += 1) {
    let moved = false
    nodes.forEach((a, i) => {
      for (const b of [hub, ...nodes.slice(i + 1)]) {
        const [dx, dy] = overlap(boxOf(a), b === hub ? hub : boxOf(b))
        if (dx <= -4 || dy <= -2) continue
        moved = true
        const from = b === hub ? { x: 0, y: 0 } : b
        const share = b === hub ? 1 : 0.5
        const axis = dx + 4 < dy + 2 ? 'x' : 'y'
        const push = ((axis === 'x' ? dx + 4 : dy + 2) * share + 0.5) * (a[axis] < from[axis] ? -1 : 1)
        a[axis] += push
        if (b !== hub) b[axis] -= push
      }
    })
    for (const a of nodes) {
      const edge = width / 2 - labelWidth(a.title) / 2 - 4
      a.x = Math.max(-edge, Math.min(edge, a.x))
    }
    if (!moved) break
  }
  const top = Math.min(-half, ...nodes.map((a) => boxOf(a)[1] - 8))
  const bottom = Math.max(half, ...nodes.map((a) => boxOf(a)[3] + 8))
  return { top, height: bottom - top, nodes }
}

/** A trunk with skills on both sides, for narrow screens. */
function branch({ rows }, width) {
  const nodes = rows.map((x, i) => ({ id: x.id, title: x.title, x: i % 2 ? 26 : -26, y: 62 + Math.floor(i / 2) * 48, label: i % 2 ? 'right' : 'left' }))
  return { top: -30, height: 30 + 62 + Math.ceil(rows.length / 2) * 48, nodes, width }
}

/** Every position, worked out for the real width so nothing is ever scaled down. */
export function layout(list, width) {
  const narrow = width < 600
  const hubs = []
  const nodes = []
  let y = narrow ? 8 : 16
  let row = []
  const place = () => {
    const height = Math.max(0, ...row.map((r) => r.height))
    let x = 0
    for (const r of row) {
      const cx = x + r.width / 2
      const cy = y + (height - r.height) / 2 - r.top
      hubs.push({ id: r.group.id, x: cx, y: cy })
      for (const n of r.nodes) nodes.push({ ...n, group: r.group.id, x: cx + n.x, y: cy + n.y })
      x += r.width
    }
    y += height + (narrow ? 8 : 12)
    row = []
  }
  list.forEach((c, i) => {
    if (narrow) { row = [{ ...branch(c, width), group: c.group }]; place(); return }
    /* A crowded group, or a last one with no neighbour, gets the full width. */
    const full = c.rows.length > 12 || (!row.length && (!list[i + 1] || list[i + 1].rows.length > 12))
    if (full && row.length) place()
    const w = full ? width : width / 2
    row.push({ ...orbit(c, w, 0.5 + (i % 2) * 0.25), width: w, group: c.group })
    if (full || row.length === 2) place()
  })
  if (row.length) place()
  return { narrow, height: Math.round(y + 8), hubs, nodes }
}

/** The curve from a group to a skill. Same shape every time, so it can be animated. */
export function thread(hub, node, narrow) {
  const [dx, dy] = [node.x - hub.x, node.y - hub.y]
  const [cx, cy] = narrow ? [hub.x, node.y] : [hub.x + dx * 0.5 - dy * 0.16, hub.y + dy * 0.5 + dx * 0.16]
  return `M${[hub.x, hub.y, cx, cy, node.x, node.y].map((v) => v.toFixed(1)).join(' ').replace(/^(\S+ \S+) /, '$1Q')}`
}

/** The nearest point in the direction of an arrow key. */
export function nearest(points, from, key) {
  const [ax, sign] = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }[key]
  const other = ax === 'x' ? 'y' : 'x'
  let best = null
  for (const p of points) {
    const ahead = (p[ax] - from[ax]) * sign
    const score = ahead + Math.abs(p[other] - from[other]) * 2
    if (ahead > Math.max(4, Math.abs(p[other] - from[other]) * 0.35) && (!best || score < best.score)) best = { p, score }
  }
  return best?.p ?? null
}
