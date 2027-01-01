/* Rules for the education page. No JSX. */
const plain = (s) => s.trim().replace(/\s+/g, ' ')

/** Splits on commas, except inside brackets: "OOP (C++, Java), SQL" is two areas. The last part may be unfinished. */
export function splitAreas(text) {
  const parts = ['']
  let depth = 0
  for (const c of text) {
    if (c === '(') depth++
    if (c === ')') depth = Math.max(0, depth - 1)
    if (c === ',' && !depth) parts.push('')
    else parts[parts.length - 1] += c
  }
  return parts
}

/** Adds each name once, ignoring case and spacing. `repeated` is the last one that was already there. */
export function addAreas(list, names) {
  const next = [...list]
  let repeated = ''
  for (const name of names.map(plain).filter(Boolean)) {
    const found = next.find((x) => plain(x).toLowerCase() === name.toLowerCase())
    if (found) repeated = found
    else next.push(name)
  }
  return { next, repeated }
}

/** What gets saved: no blank points, and no groups with nothing in them. */
export const tidy = (value) => ({
  ...value,
  school: value.school.trim(),
  degree: value.degree.trim(),
  highlights: value.highlights
    .map((h) => ({ ...h, title: h.title.trim(), bullets: h.bullets.map((b) => b.trim()).filter(Boolean) }))
    .filter((h) => h.title || h.bullets.length),
})

/** Same rules as src/schemas/education.schema.js, worded for the field they belong to. */
export function problems(value) {
  const found = {}
  if (!value.school.trim()) found.school = 'Enter your school.'
  if (!value.degree.trim()) found.degree = 'Enter your degree.'
  if (value.progress === '') found.progress = 'Enter a number from 0 to 100.'
  return found
}

export const percent = (text) => (text === '' ? '' : Math.min(100, Math.max(0, Math.trunc(Number(text)) || 0)))
