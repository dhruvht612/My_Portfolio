import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'
import { supabaseAnonKey, supabaseUrl } from '../lib/supabaseEnv'
import { POLL_INTERVAL_MS } from '../hooks/useSystemHealth'
import { SERVICES, toCheck } from './healthChecks'

/* The live page's checks (src/hooks/useSystemHealth.js), run one by one so each service can report
   on its own. Two are stricter than there. Authentication asks the login service; getSession() only
   reads this browser. The API is judged by /api/health alone, with no second address to fall back to. */
const LIMIT_MS = 10_000
const KEEP = 60 * SERVICES.length

const request = (url, opts) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(LIMIT_MS), ...opts })
const httpError = (res) => (res.ok ? null : `Answered with an error (${res.status})`)
const needsSupabase = (probe) => () => (supabase ? probe() : { setup: true, error: 'No Supabase settings here' })

const PROBES = {
  website: async () => ({ error: httpError(await request(`${window.location.origin}/`)) }),
  api: async () => {
    const res = await request('/api/health')
    const body = /json/i.test(res.headers.get('content-type') ?? '') ? await res.json() : null
    if (!body) return { error: 'The API is not running at this address' }
    if (body.database === 'not_configured') return { setup: true, error: 'The API has no database settings here' }
    return { error: body.database === 'down' ? 'The API answered, but it could not reach the database' : httpError(res) }
  },
  database: needsSupabase(async () => {
    const { error } = await supabase.from('profile').select('id').limit(1).abortSignal(AbortSignal.timeout(LIMIT_MS)).maybeSingle()
    return { error: error?.message ?? null }
  }),
  storage: needsSupabase(async () => {
    const list = (bucket) => supabase.storage.from(bucket).list('', { limit: 1 }, { signal: AbortSignal.timeout(LIMIT_MS) })
    let { error } = await list('logos')
    if (error) ({ error } = await list('project-images'))
    return { error: error?.message ?? null }
  }),
  auth: needsSupabase(async () => ({ error: httpError(await request(`${supabaseUrl}/auth/v1/health`, { headers: { apikey: supabaseAnonKey } })) })),
}

async function probe(id) {
  const start = performance.now()
  try {
    const answer = await PROBES[id]()
    return toCheck({ ms: Math.round(performance.now() - start), ...answer })
  } catch (e) {
    return toCheck({ error: e.name === 'TimeoutError' ? `No answer within ${LIMIT_MS / 1000} seconds` : 'Could not be reached' })
  }
}

/* Outside React, so measurements last while you move around the admin. A reload starts again. */
let state = { checks: [], busy: [], started: {}, run: 0, auto: true }
const listeners = new Set()
const set = (change) => { state = { ...state, ...change }; listeners.forEach((f) => f()) }
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }

/** Checks the given services, or all of them. Resolves when every one has reported. */
export async function runChecks(ids = SERVICES.map((s) => s.id), auto = false) {
  const todo = ids.filter((id) => !state.busy.includes(id))
  if (!todo.length) return
  const run = state.run + 1
  const t = Date.now()
  set({ run, busy: [...state.busy, ...todo], started: { ...state.started, ...Object.fromEntries(todo.map((id) => [id, run])) } })
  await Promise.all(todo.map(async (service) => {
    const result = await probe(service)
    set({ checks: [...state.checks, { service, run, t, auto, ...result }].slice(-KEEP), busy: state.busy.filter((id) => id !== service) })
  }))
}
/** The checks so far, without starting any. */
export const useChecks = () => useSyncExternalStore(subscribe, () => state)
export const setAuto = (auto) => set({ auto })

/** Checks once, then every 12 seconds while the page is open and visible unless `repeat` is false. */
export function useObservatory(repeat = true) {
  const now = useSyncExternalStore(subscribe, () => state)
  const { auto } = now
  useEffect(() => {
    if (!state.checks.length) runChecks(undefined, true)
    if (!auto || !repeat) return undefined
    const due = () => !document.hidden && Date.now() - (state.checks.at(-1)?.t ?? 0) >= POLL_INTERVAL_MS - 500
    const tick = () => { if (due()) runChecks(undefined, true) }
    if (state.checks.length) tick()
    const id = setInterval(tick, POLL_INTERVAL_MS)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [auto, repeat])
  return now
}
