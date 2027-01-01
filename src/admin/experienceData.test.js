import { expect, test } from 'vitest'
import { experienceByOrg } from '../data/experience'
import { experienceLog } from '../components/futuristic/portfolioSystems'
import { duration, formatDates, initials, move, parseDates, place, problems, statusOf, timeline, typeOf } from './experienceData'

const now = new Date(2026, 11, 30)
const rows = experienceByOrg.flatMap((o) => o.roles).map((r, i) => ({ ...r, id: `e${i}`, dates: r.dateRange, order: i + 1 }))

test('every real date can be read, and writing it back means the same to the public site', () => {
  const site = (dates) => { const [r] = experienceLog([{ org: 'o', roles: [{ title: 't', dateRange: dates }] }]); return [r.start, r.end, r.live, r.incoming] }
  for (const { dates } of rows) expect(site(formatDates(parseDates(dates)))).toEqual(site(dates))
  expect(parseDates('2024')).toBeNull()
  expect(parseDates('Sometime 2024 - Present')).toBeNull()
})

test('durations count both end months and never guess', () => {
  expect(duration('Nov 2025 - Jan 2026 · 3 mos', now)).toBe('3 mos')
  expect(duration('Jun 2025 - Aug 2026', now)).toBe('1 yr 3 mos')
  expect(duration('Dec 2026 - Present', now)).toBe('1 mo')
  expect(duration('Winter 2027 - Incoming', now)).toBe('')
})

test('status follows the shared checks', () => {
  expect(statusOf({ dates: 'x', bullets: ['a'] })).toBe('complete')
  expect(statusOf({ dates: 'Winter 2027 - Incoming' })).toBe('complete')
  expect(statusOf({ dates: 'Jun 2026 - Present', bullets: [] })).toBe('description')
  expect(statusOf({ dates: '', description: 'd' })).toBe('info')
})

test('timeline keeps every role, newest year first, inside the scale', () => {
  const t = timeline([...rows, { id: 'u', dates: '' }], now)
  expect(t.years.map((y) => y.year)).toEqual([2027, 2026, 2025])
  const all = t.years.flatMap((y) => y.rows)
  expect(all).toHaveLength(rows.length)
  for (const r of all) { expect(r.left).toBeGreaterThanOrEqual(0); expect(r.width).toBeGreaterThan(0); expect(r.left + r.width).toBeLessThanOrEqual(100.001) }
  expect(t.undated).toHaveLength(1)
  expect(timeline([], now).years).toEqual([])
})

test('moving renumbers without losing a row', () => {
  const list = rows
  const next = move(list, list[1].id, -1)
  expect(next[0].id).toBe(list[1].id)
  expect(next.map((x) => x.order)).toEqual(list.map((_, i) => i + 1))
  expect(move(list, list[0].id, -1)).toBe(list)
})

test('small rules', () => {
  expect(['AB', 'AcmeIT', 'Computing Councils of Canada', 'acme', ''].map(initials)).toEqual(['AB', 'AI', 'CC', 'A', '?'])
  expect(['Permanent Part-time · 5 mos', '7 mos', 'Internship'].map((type) => typeOf({ type }))).toEqual(['Permanent Part-time', '', 'Internship'])
  const p = (unit, year) => ({ unit, year })
  expect(Object.keys(problems({ title: ' ', org: '' }, { start: p('', ''), end: p('', ''), state: 'ended' }))).toEqual(['title', 'org', 'start', 'end'])
  expect(problems({ title: 'T', org: 'O' }, { start: p('Jun', '2026'), end: p('May', '2026'), state: 'ended' })).toEqual({ end: 'The end is before the start.' })
  expect(problems({ title: 'T', org: 'O', dates: '2024' })).toEqual({})
})

test('puts a row at a typed place and leaves no shared numbers', () => {
  const rows = [{ id: 'a', order: 0 }, { id: 'b', order: 3 }, { id: 'c', order: 3 }, { id: 'd', order: 4 }]
  const order = (list) => list.map((x) => `${x.order}${x.id}`).join(' ')
  expect(order(place(rows, 'd', 2))).toBe('1a 2d 3b 4c')
  expect(order(place(rows, 'a', 99))).toBe('1b 2c 3d 4a')
  expect(order(place(rows, 'c', 0))).toBe('1c 2a 3b 4d')
})
