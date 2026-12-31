import { expect, it } from 'vitest'
import { summary, verdict } from './endpoints'

it('reads each kind of answer', () => {
  const state = (s, b) => verdict(s, b).state
  expect(state(200, { stale: false })).toBe('ok')
  expect(state(200, { stale: true })).toBe('warn')
  expect(state(200, { partial: true })).toBe('warn')
  expect(state(503, { error: 'no_token' })).toBe('setup')
  expect(state(503, { status: 'down', database: 'not_configured' })).toBe('setup')
  expect(state(503, { status: 'down', database: 'down' })).toBe('down')
  expect(state(502, { error: 'bad_token' })).toBe('down')
  expect(state(200, null)).toBe('down')
  expect(verdict(503, { error: 'rate_limited', retryAfter: 125 }).note).toBe('Try again in 3 min.')
  expect(verdict(500, {}).note).toContain('500')
})

it('sums up', () => {
  expect(summary([{ state: 'ok' }, { state: 'warn' }, { state: 'setup' }, { state: 'down' }])).toBe('2 of 4 working, 1 not set up, 1 failing')
})
