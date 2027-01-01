import { expect, test } from 'vitest'
import { byDay, count, joined, shares, within } from './visits'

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
test('shares, and new rows joined to the ones already here', () => {
  expect(shares([{ k: 'x' }, { k: 'x' }, { k: 'y' }, { k: 'x' }], (r) => r.k)).toEqual([['x', 75, 3], ['y', 25, 1]])
  expect(joined([{ id: 3 }, { id: 2 }], [{ id: 2 }, { id: 1 }]).map((r) => r.id)).toEqual([3, 2, 1])
  expect(joined([rows[0]], rows)).toHaveLength(4)
})
