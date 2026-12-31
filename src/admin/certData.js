import { missing } from './insights'

/* A certificate is stored as two files: the original as uploaded, and a picture of it beside it with
   this ending. The record's one image address points at the picture, so anything showing it as an
   image keeps working, and the original is found by dropping the ending. No extra column. */
const PREVIEW = '.preview.webp'
export const previewPath = (original) => `${original}${PREVIEW}`
export const originalOf = (image = '') => (image.endsWith(PREVIEW) ? image.slice(0, -PREVIEW.length) : image)
export const isPdf = (path = '') => /\.pdf$/i.test(path.split('?')[0])

/** What a file really is, from its first bytes. Names and browser types can be wrong. */
export function sniff(bytes) {
  const b = new Uint8Array(bytes)
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if ([0x89, 0x50, 0x4e, 0x47].every((x, i) => b[i] === x)) return 'image/png'
  if (new TextDecoder('latin1').decode(b.slice(0, 1024)).includes('%PDF-')) return 'application/pdf'
  return null
}

/** Only web addresses are linked. The table uses "#" for none. */
export const linkOf = (url) => (/^https?:\/\//i.test(url || '') ? url : '')

/* The table has no status. A certification with a completion date is completed; without one it is in progress. */
export const isDone = (c) => Boolean(c.issued?.trim())
export const statusOf = (c) => (isDone(c) ? 'Completed' : 'In progress')
export const timeOf = (c) => (isDone(c) ? Date.parse(`1 ${c.issued}`) || Date.parse(c.issued) || 0 : Infinity)

const byTime = (a, b) => (timeOf(a) === timeOf(b) ? 0 : timeOf(a) < timeOf(b) ? -1 : 1)
export const SORTS = {
  newest: ['Newest', (a, b) => byTime(b, a)],
  oldest: ['Oldest', byTime],
  title: ['Name', (a, b) => a.title.localeCompare(b.title)],
}

export const SHOW = {
  done: ['Completed', isDone],
  progress: ['In progress', (c) => !isDone(c)],
  file: ['Has a certificate', (c) => Boolean(c.image)],
  nofile: ['Needs a certificate', (c) => !c.image],
  gaps: ['Needs details', (c) => missing('certifications', c).length > 0],
}

export function find(list, { query = '', category = '', issuer = '', show = '', sort = 'newest', gap } = {}) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return list
    .filter((c) => {
      const text = [c.title, c.issuer, c.category, c.issued, c.credentialId, ...(c.tags || [])].join(' ').toLowerCase()
      return words.every((w) => text.includes(w))
        && (!category || c.category === category)
        && (!issuer || c.issuer === issuer)
        && (!SHOW[show] || SHOW[show][1](c))
        && (!gap || !gap.ok(c))
    })
    .sort((SORTS[sort] || SORTS.newest)[1])
}

/** Runs of the same date, for the timeline. */
export function byDate(list) {
  const groups = []
  for (const c of list) {
    const label = isDone(c) ? c.issued : 'In progress'
    if (groups.at(-1)?.label === label) groups.at(-1).rows.push(c)
    else groups.push({ label, rows: [c] })
  }
  return groups
}
