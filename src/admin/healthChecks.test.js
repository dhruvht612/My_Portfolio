import { describe, expect, it } from 'vitest'
import { activity, headline, overview, plan, R, runs, SERVICES, stats, toCheck, toCsv } from './healthChecks'

const check = (service, run, probe) => ({ service, run, t: run * 1000, auto: run > 1, ...toCheck(probe) })
const good = (run, ms = 100) => SERVICES.map((s) => check(s.id, run, { ms }))

describe('observatory', () => {
  it('never shows a number that was not measured', () => {
    const none = overview([])
    expect([none.score, none.average, none.errorRate]).toEqual([null, null, null])
    const off = [check('database', 1, { setup: true, ms: 5 })]
    expect(off[0].ms).toBe(null)
    expect(overview(off)).toMatchObject({ score: null, connected: 0, unconnected: 1 })
    expect(stats(off)).toMatchObject({ total: 0, errorRate: null, typical: null, lastGood: null })
    expect(headline(overview(off))).toBe('Nothing is connected')
  })
  it('sums up', () => {
    const list = [...good(1), ...good(2).map((c) => (c.service === 'api' ? check('api', 2, { ms: 30, error: 'HTTP 500' }) : c.service === 'auth' ? check('auth', 2, { ms: 900 }) : c))]
    expect(overview(list)).toMatchObject({ score: 80, total: 10, failed: 1, errorRate: 10, operational: 3, slow: 1, down: 1, average: 300 })
    expect(headline(overview(list))).toBe('1 service is down')
    expect(headline(overview(good(1)))).toBe('All services operational')
    expect(stats(list.filter((c) => c.service === 'api'))).toMatchObject({ total: 2, failed: 1, lastGood: 1000 })
  })
  it('takes the middle as typical', () => {
    const typical = (...list) => stats(list.map((ms, i) => check('api', i + 1, { ms }))).typical
    expect([typical(9), typical(10, 20), typical(500, 10, 20), typical(1, 10, 20, 900)]).toEqual([9, 15, 20, 15])
  })
  it('keeps a log of runs and changes', () => {
    const list = [...good(1), check('api', 2, { error: 'x' }), check('api', 3, { ms: 50 })]
    expect(runs(list)).toHaveLength(3)
    expect(activity(list).map((a) => a.text)).toEqual(['Backend API recovered', 'Backend API answered in 50 ms', 'Backend API went down', 'Backend API did not answer', '5 of 5 answered, 100 ms on average'])
    expect(toCsv([check('api', 1, { error: '=1+"a"' })])).toContain(`Down,,"'=1+""a"""`)
  })
  it('keeps every node inside and apart at any width', () => {
    for (const w of [270, 343, 457, 619, 620, 800, 1077, 1400]) {
      const { points, height, narrow } = plan(w)
      const list = Object.values(points)
      for (const p of list) expect(p.x - R >= 0 && p.x + R <= w && p.y - R >= 0 && p.y + R + (narrow ? 0 : 60) <= height).toBe(true)
      for (const a of list) for (const b of list) if (a !== b) expect(Math.abs(a.x - b.x) > 130 || Math.abs(a.y - b.y) >= (narrow ? 90 : 150)).toBe(true)
    }
  })
})
