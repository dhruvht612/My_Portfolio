import { addWidget, boardOf, derive, layoutFor, load, nudge, orderFor, PRESETS, removeWidget, reorder, resetAll, save, SAVED, settle, STARTERS, WIDGETS } from './layouts'

const KEY = 'admin.dashboard'
const ids = (list) => list.map((o) => o.i).sort()
const clashes = (list) => list.some((a, n) => list.slice(n + 1).some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))
const at = (list, id) => list.find((o) => o.i === id)

beforeEach(() => localStorage.clear())

test('presets are already settled, on desktop and tablet', () => {
  for (const b of [...Object.values(PRESETS), ...STARTERS.map((s) => s.board)]) {
    expect(settle(b.lg, 12)).toEqual(b.lg)
    expect(clashes(derive(b.lg))).toBe(false)
    expect(ids(derive(b.lg))).toEqual(ids(b.lg))
  }
})

test('any run of adds, removes and moves keeps every widget once, in bounds, with no overlap', () => {
  let b = PRESETS.custom
  for (const id of Object.keys(WIDGETS)) b = addWidget(b, id)
  expect(b.lg).toHaveLength(Object.keys(WIDGETS).length)
  let seed = 7
  const next = (n) => (seed = (seed * 48271) % 2147483647) % n
  for (let n = 0; n < 400; n++) {
    const cols = n % 2 ? 12 : 6
    const list = nudge(layoutFor(b, cols === 12 ? 'lg' : 'md', true), Object.keys(WIDGETS)[next(12)], ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][next(4)], cols)
    expect(clashes(list)).toBe(false)
    expect(ids(list)).toEqual(ids(b.lg))
    expect(list.every((o) => o.x >= 0 && o.x + o.w <= cols)).toBe(true)
    b = { ...b, [cols === 12 ? 'lg' : 'md']: list }
  }
  b = removeWidget(b, 'traffic')
  expect([b.lg.length, b.md.length]).toEqual(Array(2).fill(Object.keys(WIDGETS).length - 1))
})

test('up and down trade places with the neighbour', () => {
  const start = PRESETS.overview.lg
  const down = nudge(start, 'kpis', 'ArrowDown', 12)
  expect(at(down, 'kpis').y).toBeGreaterThan(at(down, 'intelligence').y)
  expect(at(nudge(down, 'kpis', 'ArrowUp', 12), 'kpis').y).toBeLessThan(at(down, 'kpis').y)
  expect(nudge(start, 'overview', 'ArrowUp', 12)).toBe(start)
})

test('hiding keeps the place, adding again brings it back, and nothing is added twice', () => {
  const hidden = { ...PRESETS.overview, hidden: ['matrix'] }
  expect(ids(layoutFor(hidden, 'lg'))).not.toContain('matrix')
  expect(at(layoutFor(hidden, 'lg', true), 'matrix')).toEqual(at(PRESETS.overview.lg, 'matrix'))
  const back = addWidget(hidden, 'matrix')
  expect(back.hidden).toEqual([])
  expect(back.lg).toHaveLength(PRESETS.overview.lg.length)
})

test('phone order is its own arrangement', () => {
  const b = reorder(PRESETS.overview, 'kpis', -2)
  expect(orderFor(b)[0]).toBe('kpis')
  expect(b.lg).toBe(PRESETS.overview.lg)
})

test('each preset saves on its own and survives a reload', () => {
  const edited = removeWidget(PRESETS.analytics, 'system')
  expect(save({ ...load().data, preset: 'analytics', boards: { analytics: edited } })).toBe(true)
  const { data, recovered } = load()
  expect(recovered).toBe(false)
  expect(data.preset).toBe('analytics')
  expect(boardOf(data)).toEqual(edited)
  expect(boardOf(data, 'overview')).toBe(PRESETS.overview)
})

test('broken saved data falls back to defaults and is kept as a backup', () => {
  localStorage.setItem(KEY, '{nope')
  expect(load()).toMatchObject({ recovered: true, data: { preset: 'overview', boards: {} } })
  expect(localStorage.getItem(`${KEY}.backup`)).toBe('{nope')
})

test('saved data is cleaned: unknown and repeated widgets go, sizes return to their limits', () => {
  const lg = [{ i: 'traffic', x: 40, y: 0, w: 1, h: 1 }, { i: 'traffic', x: 0, y: 0, w: 4, h: 8 }, { i: 'constructor', x: 0, y: 0, w: 4, h: 8 }, { i: 'kpis', x: 0, y: 0, w: 'x', h: 4 }]
  localStorage.setItem(KEY, JSON.stringify({ v: 1, preset: 'toString', boards: { overview: { lg, hidden: ['kpis', 'traffic'] } } }))
  const { data } = load()
  expect(data.preset).toBe('overview')
  expect(boardOf(data)).toEqual({ lg: [{ i: 'traffic', x: 8, y: 0, w: 4, h: 8 }], hidden: ['traffic'] })
})

test('when storage refuses, the change is reported and still held for this visit', () => {
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
  expect(save({ ...load().data, preset: 'custom' })).toBe(false)
  expect(load().data.preset).toBe('custom')
  setItem.mockRestore()
  expect(save(load().data)).toBe(true)
})

test('a reset is heard on the same page and can be undone', () => {
  let heard = 0
  const count = () => { heard++ }
  window.addEventListener(SAVED, count)
  save({ v: 1, preset: 'custom', at: null, boards: { overview: STARTERS[3].board } })
  const undo = resetAll()
  expect([heard, Object.keys(load().data.boards)]).toEqual([2, []])
  undo()
  expect([heard, ids(load().data.boards.overview.lg)]).toEqual([3, ids(STARTERS[3].board.lg)])
  window.removeEventListener(SAVED, count)
})
