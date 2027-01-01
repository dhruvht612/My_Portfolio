/* Shapes and sums for the Education visuals. No JSX. Every part has an id: `t37` is the tile for 37%,
   `g0` a highlight group, `g0p1` a point in it, `f2` a focus area and `root` the degree. */
export const partOf = (id) => {
  const [, kind, i, , p] = /^([tgf])(\d+)(p(\d+))?$/.exec(id ?? '') ?? []
  return { kind: p === undefined ? kind ?? id : 'p', i: Number(i), p: p === undefined ? null : Number(p) }
}

const parentOf = (id) => { const { kind, i } = partOf(id); return kind === 'p' ? `g${i}` : id === 'root' ? null : 'root' }

/** Whether a part lies on the branch through `hot`: the part, what it hangs from and what hangs from it. */
export const traced = (id, hot) => id === 'root' || hot === 'root' || id === hot || parentOf(hot) === id || parentOf(id) === hot

export function describe(id, value) {
  const { kind, i, p } = partOf(id)
  if (kind === 't') return { name: `${i}%`, note: i === (value.progress || 0) ? 'Your progress now' : 'Click to set your progress' }
  if (kind === 'f') return { name: value.focus[i], note: 'Focus area' }
  if (kind === 'g') return { name: value.highlights[i]?.title || 'Untitled group', note: `${value.highlights[i]?.bullets.length} points` }
  if (kind === 'p') return { name: value.highlights[i]?.bullets[p] || 'Empty point', note: value.highlights[i]?.title || 'Untitled group' }
  return { name: value.degree, note: value.school }
}

/* Campus: towers at the back, 100 tiles in the middle, focus areas in front. The three strips never overlap,
   and the camera stays in one quarter turn, so drawing in list order always puts near things on top. */
export const DEPTH = 10
export const LENGTH = 15
export const BASE = 0.3
export const FLOOR = 0.75
export function campus({ highlights, progress, focus }) {
  const row = (count, i, most, share) => { const slot = DEPTH / count; const w = Math.min(most, slot * share); return { w, y: slot * i + (slot - w) / 2 } }
  const towers = highlights.flatMap((g, i) => {
    const at = row(highlights.length, i, 2, 0.7)
    const box = { ...at, x: 1 - at.w / 2, kind: 'tower' }
    return [{ ...box, id: `g${i}`, h: BASE }, ...g.bullets.map((_, p) => ({ ...box, id: `g${i}p${p}`, h: FLOOR, stacked: true }))]
  })
  const tiles = Array.from({ length: 100 }, (_, n) => {
    const on = n < (progress || 0)
    return { id: `t${n + 1}`, kind: 'tile', x: 3 + Math.floor(n / 10), y: n % 10, w: 0.88, h: on ? 0.45 : 0.08, on }
  })
  const blocks = focus.map((_, i) => ({ ...row(focus.length, i, 1, 0.75), x: 14, id: `f${i}`, kind: 'focus', h: 0.6 }))
  return { towers, tiles, blocks }
}

/** Percent for a point on the dial, clockwise from the top. Stops at the ends instead of jumping between them. */
export function dialPercent(dx, dy, before) {
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1
  const next = Math.round(turn * 100)
  return Math.abs(next - before) > 60 ? (before > 50 ? 100 : 0) : next
}

/** Where each part of the map goes, and the lines between them. Wide: branches both ways. Narrow: an indented list. */
export function mapLayout({ focus, highlights }, width) {
  const nodes = []
  const links = []
  const add = (id, x, y, w, from) => {
    const node = { id, x, y, w }
    nodes.push(node)
    if (from) links.push({ id, from, to: node })
    return node
  }
  if (width < 720) {
    let y = 26
    const root = add('root', 0, y, width)
    y += 14
    focus.forEach((_, i) => add(`f${i}`, 24, (y += 44), width - 24, root))
    highlights.forEach((g, i) => {
      const group = add(`g${i}`, 24, (y += 44), width - 24, root)
      g.bullets.forEach((_, p) => add(`g${i}p${p}`, 48, (y += 44), width - 48, group))
    })
    return { nodes, links, height: y + 26, narrow: true }
  }
  const STEP = 36
  const rows = highlights.map((g) => Math.max(1, g.bullets.length))
  const right = rows.reduce((a, b) => a + b, 0) * STEP + Math.max(0, rows.length - 1) * 14
  const left = focus.length * STEP
  const height = Math.max(left, right, 120) + 16
  const root = add('root', width * 0.27, height / 2, width * 0.19)
  focus.forEach((_, i) => add(`f${i}`, 0, (height - left) / 2 + STEP * (i + 0.5), width * 0.21, root))
  let top = (height - right) / 2
  highlights.forEach((g, i) => {
    const group = add(`g${i}`, width * 0.52, top + (rows[i] * STEP) / 2, width * 0.17, root)
    g.bullets.forEach((_, p) => add(`g${i}p${p}`, width * 0.75, top + STEP * (p + 0.5), width * 0.25, group))
    top += rows[i] * STEP + 14
  })
  return { nodes, links, height, narrow: false }
}

export function linkPath({ from, to }, narrow) {
  if (narrow) return `M${from.x + 10} ${from.y + 18}V${to.y}H${to.x}`
  const leftward = to.x < from.x
  const [a, b] = leftward ? [from.x, to.x + to.w] : [from.x + from.w, to.x]
  const mid = (a + b) / 2
  return `M${a} ${from.y}C${mid} ${from.y} ${mid} ${to.y} ${b} ${to.y}`
}
