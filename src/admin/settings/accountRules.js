/* The account page's rules, worked out without React or the network so they can be tested. */

export const nameOf = (user) => user?.user_metadata?.full_name ?? ''

export function checkDetails({ name, email }) {
  const wrong = {}
  if (!name.trim()) wrong.name = 'Enter your name.'
  else if (name.trim().length > 80) wrong.name = 'Use 80 characters or fewer.'
  if (!email.trim()) wrong.email = 'Enter your email. You sign in with it.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) wrong.email = 'This does not look like an email address, such as name@example.com.'
  return wrong
}

/** Only what changed, in the shape updateUser takes. Null when there is nothing to save. */
export function changedDetails(user, { name, email }) {
  const change = {}
  if (name.trim() !== nameOf(user)) change.data = { full_name: name.trim() }
  if (email.trim().toLowerCase() !== user.email.toLowerCase()) change.email = email.trim()
  return Object.keys(change).length ? change : null
}

export const SHORTEST = 8
/* Supabase hashes with bcrypt, which reads the first 72 bytes only. */
const LONGEST = 72
const bytes = (s) => new TextEncoder().encode(s).length
const COMMON = /password|passw0rd|qwerty|letmein|welcome|admin|iloveyou|123456|abc123|portfolio/i

/** { score: 0 to 4, word, tip }. Length counts most; a guessable part holds the score down. */
export function strengthOf(password, known = []) {
  if (!password) return { score: 0, word: '', tip: '' }
  if (password.length < SHORTEST) return { score: 1, word: 'Too short', tip: `Use at least ${SHORTEST} characters.` }
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length
  let score = password.length >= 20 ? 4 : password.length >= 14 ? 3 : 2
  if (kinds >= 3 && score < 4) score += 1
  const low = password.toLowerCase()
  const personal = known.flatMap((k) => (k ?? '').toLowerCase().split(/[\s@.]+/)).some((part) => part.length > 3 && low.includes(part))
  const guess = personal ? 'Leave out your name and email.' : COMMON.test(password) ? 'Leave out common words and number runs.' : new Set(low).size < 6 ? 'Repeat fewer characters.' : ''
  if (guess) score = Math.min(score, password.length >= 20 && !personal ? 2 : 1)
  return { score, word: ['', 'Weak', 'Fair', 'Good', 'Strong'][score], tip: guess || (score < 4 ? 'Longer is stronger. Three or four unrelated words work well.' : '') }
}

export function checkPassword({ current, next, again }, needsCurrent = true) {
  const wrong = {}
  if (needsCurrent && !current) wrong.current = 'Enter the password you use now.'
  if (next.length < SHORTEST) wrong.next = `Use at least ${SHORTEST} characters.`
  else if (bytes(next) > LONGEST) wrong.next = `Use ${LONGEST} characters or fewer.`
  else if (needsCurrent && next === current) wrong.next = 'This is the password you use now. Choose a different one.'
  if (next !== again) wrong.again = 'The two new passwords do not match.'
  return wrong
}

const ENDED = ['session_not_found', 'session_expired', 'refresh_token_not_found', 'refresh_token_already_used', 'bad_jwt', 'no_authorization', 'user_not_found']
export const hasEnded = (e) => ENDED.includes(e?.code) || e?.name === 'AuthSessionMissingError'

const SAYS = {
  email_exists: 'Another account already uses this email.',
  email_address_invalid: 'This email address cannot be used.',
  over_email_send_rate_limit: 'Too many emails were sent just now. Wait a few minutes, then try again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  current_password_invalid: 'The current password is not right.',
  current_password_required: 'Enter the password you use now.',
  same_password: 'This is the password you use now. Choose a different one.',
  reauthentication_not_valid: 'That emailed code is not right, or it has run out.',
  mfa_verification_failed: 'That code is not right. Codes change every 30 seconds, so enter the newest one.',
  mfa_challenge_expired: 'That took too long. Enter the newest code.',
  mfa_factor_name_conflict: 'You already have an authenticator with this name.',
  too_many_enrolled_mfa_factors: 'You have as many authenticators as the sign-in service allows. Remove one first.',
  mfa_totp_enroll_not_enabled: 'Authenticator apps are turned off in the Supabase dashboard.',
  insufficient_aal: 'Log out, then sign in again with your authenticator code to do this.',
}
/** What went wrong, in words that say what to do next. */
export function explain(e) {
  if (e?.name === 'AuthRetryableFetchError' || /fetch|network/i.test(e?.message ?? '')) return 'The sign-in service did not answer. Nothing was changed. Check your connection and try again.'
  if (e?.code === 'weak_password') return e.reasons?.includes('pwned') ? 'This password has appeared in a data leak. Choose a different one.' : e.message || 'Choose a stronger password.'
  return SAYS[e?.code] ?? e?.message ?? 'Something went wrong. Nothing was changed. Try again.'
}

/** Authenticators added before this page existed have no name. */
export const labelOf = (f) => f.friendly_name || 'Authenticator app'

/** A free name for the next authenticator. Supabase refuses two with the same name. */
export function nextName(factors) {
  const taken = factors.map(labelOf)
  const names = ['Authenticator app', 'Backup authenticator']
  let n = 2
  while (names.every((x) => taken.includes(x))) names.push(`Backup authenticator ${n++}`)
  return names.find((x) => !taken.includes(x))
}

/* amr is a list of { method, timestamp } in seconds, or of plain words without times. */
const methods = (claims) => (claims?.amr ?? []).filter((m) => m.timestamp).map((m) => ({ method: m.method, at: new Date(m.timestamp * 1000).toISOString() }))

/** True when an emailed link, such as a password reset, opened this session. Supabase then does not ask for the current password. */
export const fromEmailLink = (claims) => (claims?.amr ?? []).some((m) => ['otp', 'recovery', 'magiclink'].includes(m.method ?? m))

/** When this browser signed in, which is not always the account's newest sign-in. */
export const startedAt = (claims) => methods(claims).map((m) => m.at).sort()[0] ?? null

const METHOD = { password: 'Signed in with your password', totp: 'Authenticator code accepted', 'mfa/totp': 'Authenticator code accepted', otp: 'Signed in from an emailed link', magiclink: 'Signed in from an emailed link', recovery: 'Signed in from an emailed link' }

/** Security dates the sign-in service gives for this account, newest first. Nothing is guessed: no date, no line. */
export function activityOf(user, factors, claims) {
  const here = methods(claims).map((m) => ({ what: METHOD[m.method] ?? 'Signed in', where: 'This browser', at: m.at, kind: /totp/.test(m.method) ? 'code' : 'in' }))
  const near = (a, b) => Math.abs(new Date(a) - new Date(b)) < 60_000
  const last = user.last_sign_in_at && !here.some((h) => near(h.at, user.last_sign_in_at)) ? [{ what: 'Newest sign-in to this account', where: 'Another browser or device', at: user.last_sign_in_at, kind: 'in' }] : []
  return [
    ...here,
    ...last,
    ...factors.map((f) => ({ what: 'Two-factor authenticator added', where: labelOf(f), at: f.created_at, kind: 'factor' })),
    user.new_email && user.email_change_sent_at && { what: 'Email change asked for', where: user.new_email, at: user.email_change_sent_at, kind: 'mail' },
    user.recovery_sent_at && { what: 'Password reset email sent', where: user.email, at: user.recovery_sent_at, kind: 'mail' },
    user.email_confirmed_at && !near(user.email_confirmed_at, user.created_at) && { what: 'Email confirmed', where: user.email, at: user.email_confirmed_at, kind: 'mail' },
    { what: 'Account created', where: user.email, at: user.created_at, kind: 'made' },
  ].filter((x) => x && x.at).sort((a, b) => new Date(b.at) - new Date(a.at))
}

export function deviceOf(ua, touch = 0) {
  const tablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobi/i.test(ua)) || (/Macintosh/i.test(ua) && touch > 1)
  const os = /iPhone|iPad/i.test(ua) || (tablet && /Macintosh/i.test(ua)) ? 'iOS' : /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Mac OS X/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : null
  const browser = /Edg/i.test(ua) ? 'Edge' : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : null
  return { browser, os, kind: tablet ? 'tablet' : /Mobi/i.test(ua) ? 'mobile' : 'desktop' }
}
