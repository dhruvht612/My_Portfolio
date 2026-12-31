import { expect, test } from 'vitest'
import { bounceRate, byDay, count, liveVisitors, shares, sourceOf, within } from './visits'

const now = new Date(2026, 11, 30, 12)
const row = (daysAgo, visitor_id = 'a', more = {}) => ({ viewed_at: new Date(2026, 11, 30 - daysAgo, 10).toISOString(), visitor_id, path: '/', ...more })
const rows = [row(0), row(0, 'b'), row(2), row(2, 'a', { project_clicked: 'p' })]

test('quiet days count as zero, and a click is not a visit', () => {
  expect(byDay(rows, 'visits', rows, now)).toEqual([{ day: '2026-12-28', count: 1 }, { day: '2026-12-29', count: 0 }, { day: '2026-12-30', count: 2 }])
  expect(count(rows, 'visitors')).toBe(2)
  expect(count(rows, 'clicks')).toBe(1)
  expect(byDay([], 'visits', [], now)).toEqual([])
})
test('a filter does not move the first day', () => {
  expect(byDay([rows[0]], 'visits', rows, now)).toHaveLength(3)
})
test('periods include today', () => {
  expect(within(rows, 1, now)).toHaveLength(2)
  expect(within(rows, 3, now)).toHaveLength(4)
})
test('shares, bounces and people here now', () => {
  expect(shares([{ k: 'x' }, { k: 'x' }, { k: 'y' }, { k: 'x' }], (r) => r.k)).toEqual([['x', 75, 3], ['y', 25, 1]])
  expect(bounceRate([row(0), row(1), row(0, 'b')])).toBe(50)
  expect(bounceRate([])).toBeNull()
  expect(liveVisitors(rows, new Date(rows[0].viewed_at).getTime() + 1000)).toBe(2)
})
test('sources are named by site', () => {
  expect([undefined, 'direct', 'https://www.linkedin.com/feed', 'https://github.com/x', 'https://www.example.com/a', 'junk'].map(sourceOf)).toEqual(['Direct', 'Direct', 'LinkedIn', 'GitHub', 'example.com', 'Other'])
})
