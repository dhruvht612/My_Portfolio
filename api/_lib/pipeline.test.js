import { describe, expect, it } from 'vitest'
import { early, median, onlineAfter, rowAt, shapeDeployment, shapeRun, span, stateText, STOPS, track, typical } from './pipeline'

const T = Date.parse('2026-12-28T22:57:00Z')
const iso = (s) => new Date(T + s * 1000).toISOString()
const step = (name, a, b, conclusion = 'success') => ({ name, status: 'completed', conclusion, started_at: iso(a), completed_at: iso(b) })
const raw = (conclusion, over) => ({ id: 1, run_number: 9, display_title: 'A change', head_branch: 'main', head_sha: 'abcdef0123', html_url: 'u', run_started_at: iso(0), updated_at: iso(70), status: 'completed', conclusion, ...over })
const good = [step('Install', 10, 15), step('Lint', 15, 25), step('Test', 25, 36), step('Build', 36, 43), step('Bundle budget and secret scan', 43, 43)]
const job = (steps) => [{ steps, completed_at: iso(45) }]
const live = shapeDeployment({ environment: 'Production', sha: 'abcdef0123', created_at: iso(26) }, [{ state: 'success', created_at: iso(26), environment_url: 'https://x' }])

describe('pipeline', () => {
  it('reads a run that passed', () => {
    const r = shapeRun(raw('success'), job(good), live)
    expect(r).toMatchObject({ result: 'passed', seconds: 45, sha: 'abcdef0' })
    expect(track(r)).toHaveLength(STOPS.length + 2)
    expect(rowAt(track(r), 20)).toBe(2.5)
    expect([rowAt(track(r), 0), rowAt(track(r), 999)]).toEqual([0, 6])
    expect(onlineAfter(r)).toBe(26)
    expect(early([r])).toEqual({ of: 1, count: 1 })
    expect(typical([r])).toMatchObject({ install: 5, test: 11 })
  })
  it('stops a failed run where it broke, and skipped steps never count', () => {
    const r = shapeRun(raw('failure'), job([good[0], step('Lint', 15, 30, 'failure'), step('Test', 30, 30, 'skipped')]))
    expect(r.stops.map((s) => s.key)).toEqual(['install', 'lint'])
    expect(stateText(r)).toBe('Failed at lint')
    expect(track(r).at(-1)).toEqual({ t: 30, row: 2.5, end: 'failed' })
    expect(typical([r]).test).toBe(null)
  })
  it('follows a run in progress', () => {
    const r = shapeRun(raw(null, { status: 'in_progress' }), job([good[0], { name: 'Lint', status: 'in_progress', conclusion: null, started_at: iso(15), completed_at: null }]))
    expect(r).toMatchObject({ result: 'running', seconds: null })
    expect(track(r, 20).at(-1)).toEqual({ t: 20, row: 2.5, end: 'running' })
  })
  it('uses the first time a commit went online when it was deployed twice', () => {
    const twice = shapeDeployment({ environment: 'Production', sha: 'abcdef0123', created_at: iso(26) }, [{ state: 'success', created_at: iso(676), environment_url: 'new' }, { state: 'success', created_at: iso(26), environment_url: 'old' }])
    expect(twice).toMatchObject({ at: iso(26), url: 'new' })
  })
  it('claims nothing it cannot know', () => {
    expect(onlineAfter({ at: iso(100), deployment: live })).toBe(null)
    expect(onlineAfter({ at: iso(0), deployment: null })).toBe(null)
    expect([median([]), median([1, 2, 9]), median([10, 20]), span(null), span(64), span(60)]).toEqual([null, 2, 15, 'No time', '1 min 4 s', '1 min'])
    expect(shapeRun(raw('success')).stops).toEqual([])
  })
})
