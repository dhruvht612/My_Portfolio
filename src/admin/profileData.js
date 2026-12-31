import { safeName, uploadToBucket } from '../lib/admin/storage'

/* Drafts, uploads and checks for the profile. No JSX. A draft is kept in this browser until it is saved. */
const DRAFT_KEY = 'admin.profile.draft'
export const MAX_MB = 8

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

/**
 * Bring an edit up to date with what is saved now. Untouched fields take the saved value, so an old
 * tab cannot put old text back. `clashes` lists fields changed both here and there.
 */
export function rebase({ base, value }, saved) {
  const next = { base: { ...saved }, value: { ...saved }, clashes: [] }
  for (const key of Object.keys(value)) {
    if (same(value[key], base[key]) || same(value[key], saved[key])) continue
    next.value[key] = value[key]
    if (!same(base[key], saved[key])) {
      next.clashes.push(key)
      next.base[key] = base[key]
    }
  }
  return next
}

/** Keeps the edited fields, each with the value it started from. Throws when the browser refuses. */
export function writeDraft({ base, value }) {
  const keys = Object.keys(value).filter((k) => !same(value[k], base[k]))
  if (!keys.length) return localStorage.removeItem(DRAFT_KEY)
  const pick = (from) => Object.fromEntries(keys.map((k) => [k, from[k]]))
  return localStorage.setItem(DRAFT_KEY, JSON.stringify({ base: pick(base), value: pick(value) }))
}

/** The edit in progress, or a fresh one when there is no draft. */
export function readDraft(saved) {
  const draft = read(DRAFT_KEY)
  if (!draft?.value || !draft.base) return { base: saved, value: saved, clashes: [] }
  return rebase({ base: { ...saved, ...draft.base }, value: { ...saved, ...draft.value } }, saved)
}

/** What gets saved: no blank roles, badges or cards. */
export function tidy(value) {
  const lines = (list) => list.map((s) => s.trim()).filter(Boolean)
  const cards = (list) => list.filter((c) => c.title.trim() || c.copy.trim())
  return { ...value, name: value.name.trim(), roles: lines(value.roles), badges: lines(value.badges), interests: cards(value.interests), facts: cards(value.facts) }
}

const isUrl = (text) => { try { return /^https?:$/.test(new URL(text).protocol) } catch { return false } }

/** Same rules as src/schemas/profile.schema.js, plus an email check and a title for every card. */
export function problems(value) {
  const found = {}
  const v = tidy(value)
  if (!v.name) found.name = 'Enter your name.'
  if (!v.roles.length) found.roles = 'Add at least one role.'
  for (const key of ['github', 'linkedin', 'instagram']) if (v[key] && !isUrl(v[key])) found[key] = 'Enter a full web address, such as https://example.com.'
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) found.email = 'Enter an email address, such as name@example.com.'
  if (v.badges.some((b) => !isUrl(b))) found.badges = 'Every badge needs a full image address.'
  for (const key of ['interests', 'facts']) if (v[key].some((c) => !c.title.trim())) found[key] = 'Every card needs a title.'
  return found
}

export const paragraphs = (text) => text.split(/\n+/).map((s) => s.trim()).filter(Boolean)
export const moved = (list, from, to) => { const next = [...list]; next.splice(to, 0, ...next.splice(from, 1)); return next }

/* The public About page skips paragraphs that start with a greeting (FuturisticAbout.jsx). */
export const publicStory = (story) => story.filter((p) => !/^(hey|hi|hello)\b/i.test(p))

/** Stores a PDF under its own name and returns its public address. The file is never altered. */
export async function uploadPdf(file) {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Choose a PDF under ${MAX_MB} MB.`)
  if (!(await file.slice(0, 1024).text()).includes('%PDF-')) throw new Error('That file is not a PDF.')
  return (await uploadToBucket('resumes', file, { path: `${crypto.randomUUID()}/${safeName(file.name)}` })).publicUrl
}
export const fileName = (path) => decodeURIComponent(path.split('?')[0].split('/').at(-1))
export const fetchFile = async (path) => { const res = await fetch(path); return res.ok && !/html/.test(res.headers.get('content-type')) ? res.blob() : undefined }
export const sizeText = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
