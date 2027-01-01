import { describe, expect, it } from 'vitest'
import { activityOf, changedDetails, checkDetails, checkPassword, deviceOf, explain, fromEmailLink, hasEnded, nextName, startedAt, strengthOf } from './accountRules'

const user = { email: 'you@example.com', user_metadata: { full_name: 'Sam Lee' }, created_at: '2026-01-01T00:00:00Z', email_confirmed_at: '2026-01-01T00:05:00Z', last_sign_in_at: '2026-03-01T10:00:10Z' }
const at = (iso) => new Date(iso).getTime() / 1000

describe('details', () => {
  it('needs a name and a real address', () => {
    expect(checkDetails({ name: ' ', email: 'x@y' })).toHaveProperty('name')
    expect(checkDetails({ name: 'Sam', email: 'x@y' })).toHaveProperty('email')
    expect(checkDetails({ name: 'Sam', email: 'x@y.co' })).toEqual({})
  })
  it('sends only what changed', () => {
    expect(changedDetails(user, { name: 'Sam Lee ', email: 'YOU@example.com' })).toBeNull()
    expect(changedDetails(user, { name: 'Sam L', email: 'you@example.com' })).toEqual({ data: { full_name: 'Sam L' } })
    expect(changedDetails(user, { name: 'Sam Lee', email: 'new@example.com' })).toEqual({ email: 'new@example.com' })
  })
})

describe('password', () => {
  it('rates length up and guessable parts down', () => {
    expect(strengthOf('short').word).toBe('Too short')
    expect(strengthOf('copper lantern river moth').word).toBe('Strong')
    expect(strengthOf('password123').score).toBe(1)
    expect(strengthOf('SamRiver-2291-Lane', ['Sam River']).tip).toMatch(/name/)
    expect(strengthOf('aaaaaaaaaaaaaa').score).toBe(1)
  })
  it('checks the three boxes', () => {
    expect(Object.keys(checkPassword({ current: '', next: 'abc', again: 'abd' }))).toEqual(['current', 'next', 'again'])
    expect(checkPassword({ current: 'same-one-here', next: 'same-one-here', again: 'same-one-here' })).toHaveProperty('next')
    expect(checkPassword({ current: '', next: 'x'.repeat(73), again: 'x'.repeat(73) }, false)).toHaveProperty('next')
    expect(checkPassword({ current: 'old-one', next: 'a better one', again: 'a better one' })).toEqual({})
  })
})

describe('activity', () => {
  const claims = { amr: [{ method: 'totp', timestamp: at('2026-03-01T10:00:40Z') }, { method: 'password', timestamp: at('2026-03-01T10:00:10Z') }] }
  it('lists real dates once, newest first', () => {
    const list = activityOf(user, [{ friendly_name: 'Phone', created_at: '2026-02-01T00:00:00Z' }], claims)
    expect(list.map((x) => x.kind)).toEqual(['code', 'in', 'factor', 'mail', 'made'])
  })
  it('shows a newer sign-in from elsewhere', () => {
    const list = activityOf({ ...user, last_sign_in_at: '2026-03-02T09:00:00Z' }, [], claims)
    expect(list[0].what).toMatch(/Newest sign-in/)
  })
  it('copes with plain words instead of times', () => {
    expect(startedAt({ amr: ['password'] })).toBeNull()
    expect(activityOf(user, [], { amr: ['password'] })).toHaveLength(3)
  })
  it('takes the start of this session from the first step', () => expect(startedAt(claims)).toBe('2026-03-01T10:00:10.000Z'))
})

it('explains errors and spots an ended session', () => {
  expect(hasEnded({ code: 'session_expired' })).toBe(true)
  expect(hasEnded({ code: 'current_password_invalid' })).toBe(false)
  expect(explain({ message: 'Failed to fetch' })).toMatch(/did not answer/)
  expect(explain({ code: 'weak_password', reasons: ['pwned'] })).toMatch(/leak/)
})

it('names a backup authenticator without a clash', () => {
  expect(nextName([])).toBe('Authenticator app')
  expect(nextName([{ id: 'made before names' }])).toBe('Backup authenticator')
  expect(nextName([{ friendly_name: 'Authenticator app' }, { friendly_name: 'Backup authenticator' }])).toBe('Backup authenticator 2')
})

it('knows a session that an emailed link opened', () => {
  expect(fromEmailLink({ amr: [{ method: 'otp', timestamp: 1 }, { method: 'totp', timestamp: 2 }] })).toBe(true)
  expect(fromEmailLink({ amr: [{ method: 'password', timestamp: 1 }] })).toBe(false)
  expect(fromEmailLink(null)).toBe(false)
})

it('names the browser and system', () => {
  expect(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0')).toEqual({ browser: 'Edge', os: 'Windows', kind: 'desktop' })
  expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1')).toEqual({ browser: 'Safari', os: 'iOS', kind: 'mobile' })
})
