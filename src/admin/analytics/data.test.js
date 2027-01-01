import { expect, test } from 'vitest'
import { addDays, against, around, before, buildModel, change, clock, cohorts, dayOf, frequency, groups, insights, live, pageStats, places, pulse, rangeOf, rank, report, REPORTS, scrollDepth, series, slice, sliceBefore, sourceOf, toCsv, totals } from './data'

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
const view = (visitor_id, path, viewed_at, more = {}) => ({ visitor_id, path, viewed_at, referrer: 'direct', device_type: 'desktop', ...more })
const rows = [
  view('a', '/', at(10, 9), { referrer: 'https://www.linkedin.com/feed' }), view('a', '/projects', at(10, 9, 10)),
  view('a', '/', at(10, 12)), // over 30 minutes later: a second visit
  view('b', '/about', at(12, 9), { device_type: 'mobile' }),
  { visitor_id: 'a', path: '/projects', viewed_at: at(10, 9, 12), project_clicked: 'p1' },
]
const model = buildModel(rows, [], (id) => (id === 'p1' ? 'Site' : '?'))
const range = { from: '2026-12-10', to: '2026-12-12', days: 3 }

test('a visit ends after 30 quiet minutes, and a project click is an event, not a pageview', () => {
  expect(totals(slice(model, range))).toMatchObject({ visits: 3, views: 4, visitors: 2, perDay: 1, interactions: 1, length: 600_000 })
  expect(model.visits.map((v) => [v.visitor, v.returning, v.source])).toEqual([['a', false, 'LinkedIn'], ['a', true, 'Direct'], ['b', false, 'Direct']])
  expect(model.events[0]).toMatchObject({ name: 'project_click', label: 'Site' })
  expect(model.events[0].visit).toBe(model.visits[0])
})
test('quiet days are zero, weeks start on Monday, and cut-off weeks are marked', () => {
  expect(series(slice(model, range)).map((d) => d.visits)).toEqual([2, 0, 1])
  const [week] = series(slice(model, range), 'week')
  expect(week).toMatchObject({ key: '2026-12-07', visits: 3, visitors: 2, part: true })
  expect(series(slice(model, { from: '2026-11-30', to: '2026-12-12' }), 'month').map((m) => m.key)).toEqual(['2026-11-01', '2026-12-01'])
})
test('a small line has equal steps that end today', () => {
  const day = (d) => ({ day: `2026-12-${d}` })
  expect(pulse([day(10), day(11), day(12), day(14)], { from: '2026-12-10', to: '2026-12-14', days: 5 }, 2)).toEqual([2, 1])
})
test('filters apply to whole visits, on every measure', () => {
  const s = slice(model, range, { device: '', source: 'LinkedIn', country: '', visitor: '' })
  expect([s.visits.length, s.views.length, s.events.length]).toEqual([1, 2, 1])
})
test('periods: presets include today, custom ones are put in order and end today at the latest', () => {
  expect(rangeOf({ preset: 7 }, '2026-12-31')).toEqual({ preset: 7, from: '2026-12-25', to: '2026-12-31', days: 7 })
  expect(rangeOf({ preset: 'custom', from: '2027-01-09', to: '2026-12-01' }, '2026-12-31')).toEqual({ preset: 'custom', from: '2026-12-01', to: '2026-12-31', days: 31 })
  for (const bad of [null, { preset: 'x' }, { preset: 'custom', from: '2026-02-31', to: 'no' }]) expect(rangeOf(bad, '2026-12-31').days).toBe(30)
  expect(before({ from: '2026-12-10', days: 3 })).toEqual({ from: '2026-12-07', to: '2026-12-09', days: 3 })
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
})
test('no comparison is made with a time before recording began, or with zero', () => {
  expect(sliceBefore(model, range)).toBeNull()
  expect(sliceBefore(model, { from: '2026-12-11', to: '2026-12-11', days: 1 }).visits).toHaveLength(2)
  expect(change(5, 0)).toBeNull()
  expect(change(5, 4)).toBe(25)
})
test('page figures: entries, exits and what comes next', () => {
  const s = slice(model, range)
  expect(pageStats(s).find((p) => p.path === '/')).toMatchObject({ name: 'Home', views: 2, visitors: 1, entries: 2, exits: 1, onePageRate: 50 })
  expect(around(s.visits, '/projects')).toEqual({ from: [{ name: '/', count: 1, share: 100 }], to: [{ name: 'Left the site', count: 1, share: 100 }] })
})
test('rankings leave out blanks and compare by name', () => {
  const list = rank([{ k: 'x' }, { k: 'x' }, { k: null }, { k: 'y' }], (r) => r.k)
  expect(list.map((x) => [x.name, x.count, Math.round(x.share)])).toEqual([['x', 2, 67], ['y', 1, 33]])
  expect(against(list, [{ name: 'x', count: 1 }]).map((x) => [x.was, x.change])).toEqual([[1, 100], [0, null]])
})
test('frequency, clock and weekly retention', () => {
  expect(frequency(model.visits).map((f) => f.count)).toEqual([1, 1, 0, 0, 0])
  expect(clock(model.visits)[3][9]).toBe(1) // Thursday 10 December, 9:00
  const back = buildModel([view('a', '/', at(1, 9)), view('b', '/', at(2, 9)), view('a', '/', at(8, 9))])
  expect(cohorts(back.visits, 3, '2026-12-24').find((c) => c.week === '2026-11-30')).toMatchObject({ size: 2, kept: [50, 0, null] })
})
test('people here now are counted once, by their last page', () => {
  const now = +new Date(at(10, 9, 11))
  expect(live(model, now)).toMatchObject({ here: [{ path: '/projects' }], pages: [{ name: '/projects', count: 1 }] })
  expect(live(model, +new Date(at(10, 11))).here).toEqual([])
})
test('few visits give no insights, and details never recorded are known to be missing', () => {
  expect(insights(slice(model, range), null)).toEqual([])
  expect(model.has).toMatchObject({ country: false, campaign: false, events: false, screen: false })
  expect(buildModel([]).first).toBeNull()
})
test('sources are named, and odd addresses do not break anything', () => {
  expect([undefined, 'direct', 'https://github.com/x', 'https://www.example.com/a', 'junk'].map((referrer) => sourceOf({ referrer }))).toEqual(['Direct', 'Direct', 'GitHub', 'example.com', 'unreadable address'])
})
test('a spreadsheet cannot be made to run a visitor\'s text', () => {
  expect(toCsv([{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], [{ a: '=HYPERLINK("x")', b: -1.234 }, { a: 'x,y', b: null }])).toBe('A,B\r\n"\'=HYPERLINK(""x"")",-1.23\r\n"x,y",')
  expect(dayOf(at(10, 23, 59))).toBe('2026-12-10')
})

test('groups describe their own visits, and rare places are only shown together', () => {
  const s = slice(model, range)
  expect(groups(s, (v) => v.device).map((g) => [g.name, g.visits, g.pagesPerVisit, g.interactions])).toEqual([['Desktop', 2, 1.5, 50], ['Mobile', 1, 1, 0]])
  const at3 = ['a', 'b', 'c'].map((visitor) => ({ visitor, city: 'Toronto' }))
  expect(places([...at3, { visitor: 'd', city: 'Elora' }, { visitor: 'e', city: null }], (v) => v.city)).toMatchObject([{ name: 'Toronto', count: 3, share: 75 }, { name: 'Other places', count: 1, visitors: null }])
})
test('scroll depth counts everyone who got at least that far', () => {
  const steps = scrollDepth([25, 50, 100].map((value) => ({ name: 'scroll_depth', value }))).steps
  expect(steps.map((x) => Math.round(x.share))).toEqual([100, 67, 33, 33])
})
test('every report agrees with the totals, on six months of made-up rows', () => {
  const now = new Date(2026, 11, 31, 15)
  const [views, events] = [[], []]
  for (let d = 0; d < 181; d++) for (let n = 0; n < 12; n++) {
    const start = +new Date(2026, 11, 31 - d, n)
    const who = { visitor_id: `v${(d * 5 + n) % 700}`, device_type: ['desktop', 'mobile', 'tablet'][n % 3], browser: 'Chrome', os: 'Windows', screen_width: 1920, country: n % 4 ? 'CA' : 'US', region: 'Ontario', city: 'Toronto', referrer: ['direct', 'https://github.com/', 'https://www.google.com/'][(n + d) % 3], utm_campaign: n % 5 ? null : 'launch' }
    for (let p = 0; p <= n % 4; p++) views.push({ ...who, path: ['/', '/projects', '/about', '/contact'][p], viewed_at: new Date(start + p * 60_000).toISOString() })
    events.push({ visitor_id: who.visitor_id, name: n % 2 ? 'scroll_depth' : 'github_click', label: 'x', value: n % 2 ? 50 : null, path: '/', created_at: new Date(start + 5000).toISOString() })
  }
  const m = buildModel(views, events)
  const r = rangeOf({ preset: 90 }, dayOf(now))
  const [s, prev] = [slice(m, r), sliceBefore(m, r)]
  const t = totals(s)
  expect(prev.visits.length).toBeGreaterThan(500)
  const sum = (kind, key) => report(kind, s, prev).rows.reduce((n, x) => n + x[key], 0)
  for (const kind of ['days', 'weeks', 'months', 'sources', 'channels', 'devices']) expect(sum(kind, 'visits')).toBe(t.visits)
  expect(sum('pages', 'views')).toBe(t.views)
  expect(sum('pages', 'exits')).toBe(t.visits)
  expect(sum('events', 'count')).toBe(t.interactions)
  for (const kind of Object.keys(REPORTS)) { const { columns, rows: list } = report(kind, s, prev); expect(toCsv(columns, list).split('\r\n')).toHaveLength(list.length + 1); for (const c of columns) expect(list[0]).toHaveProperty(c.key) }
})
