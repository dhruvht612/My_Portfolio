import { flushSync } from 'react-dom'
import { load, save } from './layouts'
import { clean } from './prefs'
import { createSaver } from './saver'

/* The one copy of the browser preferences, outside React so every control reads the same thing.
   saved: what is kept. trial: changes being tried on the whole admin and not kept yet, as { name, set }. */
const KEY = 'admin.prefs'

export function createPrefs() {
  const read = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))) } catch { return clean(null) } }
  const listeners = new Set()
  const first = read()
  const saved = first.sidebarStart === 'last' ? first : { ...first, collapsed: first.sidebarStart === 'collapsed' }
  let state = { saved, trial: null, prefs: saved, save: 'saved', error: null, previewing: false }
  const set = (change) => {
    const next = { ...state, ...change }
    state = { ...next, prefs: next.trial ? { ...next.saved, ...next.trial.set } : next.saved }
    listeners.forEach((f) => f())
  }
  const saver = createSaver((value) => localStorage.setItem(KEY, JSON.stringify(value)), (how, error = null) => set({ save: how, error }))
  /* Keeps only what differs from the saved values. */
  const trialOf = (name, change) => {
    const left = Object.entries(change).filter(([k, v]) => v !== state.saved[k])
    return left.length ? { name, set: Object.fromEntries(left) } : null
  }
  const keep = (change) => {
    const next = { ...state.saved, ...change }
    const rest = state.trial && Object.fromEntries(Object.entries(state.trial.set).filter(([k, v]) => !(k in change) && v !== next[k]))
    set({ saved: next, trial: rest && Object.keys(rest).length ? { ...state.trial, set: rest } : null })
    saver.push(next)
  }
  const look = (change) => ({ ...state.prefs, ...change })

  window.addEventListener('pagehide', saver.flush)
  window.addEventListener('storage', (e) => { if (e.key === KEY) set({ saved: read() }) })

  return {
    get: () => state,
    subscribe: (f) => { listeners.add(f); return () => listeners.delete(f) },
    /** Keep a change. Anything else being tried stays on trial. */
    setPref: (change) => fade(state.prefs, look(change), () => keep(change)),
    /** Try changes on the whole admin. They join what is already being tried unless `fresh`. */
    tryOut: (change, name = 'Your changes', fresh = false) => {
      const next = () => ({ ...(fresh ? {} : state.trial?.set), ...change })
      fade(state.prefs, { ...state.saved, ...next() }, () => set({ trial: trialOf(name, next()) }))
    },
    /** Put back an earlier trial, or none. */
    setTrial: (trial) => fade(state.prefs, { ...state.saved, ...trial?.set }, () => set({ trial })),
    /** Keep what is being tried. Returns a function that undoes it. */
    applyTrial: () => {
      if (!state.trial) return undefined
      const { set: change } = state.trial
      const before = Object.fromEntries(Object.keys(change).map((k) => [k, state.saved[k]]))
      keep(change)
      return () => fade(state.prefs, look(before), () => keep(before))
    },
    retry: saver.retry,
    setPreviewing: (previewing) => set({ previewing }),
  }
}

/* Crossfades a change of look with the browser's own view transition, where there is one. */
const SEEN = ['theme', 'contrast', 'border', 'card', 'radius', 'sidebar', 'backdrop', 'density', 'tables', 'hints']
function fade(from, to, change) {
  const still = to.motion === 'reduced' || from.motion === 'reduced' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (still || !document.startViewTransition || !SEEN.some((k) => from[k] !== to[k])) { change(); return }
  const t = document.startViewTransition(() => flushSync(change))
  /* A quick second choice skips the first fade. That is fine. */
  t.ready.catch(() => {})
  t.finished.catch(() => {})
}

/** On opening: show the dashboard layout chosen in Settings. */
export function openBoard({ board }) {
  const { data, recovered } = load()
  if (!recovered && board !== 'last' && data.preset !== board) save({ ...data, preset: board })
}
